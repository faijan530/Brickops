import { inflateSync } from "node:zlib";
import { AppError } from "../../../core/exceptions/app-error";

export const MAX_TENANT_LOGO_BYTES = 512 * 1024;
export const MAX_TENANT_LOGO_DIMENSION = 2048;
export const MIN_TENANT_LOGO_DIMENSION = 16;
export const MAX_TENANT_LOGO_BASE64_CHARS = 700_000;

export type TenantLogoMimeType = "image/png" | "image/jpeg";

type ImageInfo = {
  mimeType: TenantLogoMimeType;
  width: number;
  height: number;
};

function crc32(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function logoValidationError(message: string) {
  return new AppError(message, 422, "TENANT_LOGO_INVALID");
}

export function decodeTenantLogoBase64(value: string) {
  const normalized = value.trim();
  if (
    !normalized
    || normalized.length > MAX_TENANT_LOGO_BASE64_CHARS
    || normalized.length % 4 !== 0
    || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)
  ) {
    throw logoValidationError("Logo data is invalid.");
  }

  const bytes = Buffer.from(normalized, "base64");
  if (!bytes.length || bytes.length > MAX_TENANT_LOGO_BYTES) {
    throw logoValidationError(`Logo must be no larger than ${Math.round(MAX_TENANT_LOGO_BYTES / 1024)} KB.`);
  }

  return bytes;
}

function validateDimensions(width: number, height: number) {
  if (
    !Number.isInteger(width)
    || !Number.isInteger(height)
    || width < MIN_TENANT_LOGO_DIMENSION
    || height < MIN_TENANT_LOGO_DIMENSION
    || width > MAX_TENANT_LOGO_DIMENSION
    || height > MAX_TENANT_LOGO_DIMENSION
  ) {
    throw logoValidationError(
      `Logo dimensions must be between ${MIN_TENANT_LOGO_DIMENSION} and ${MAX_TENANT_LOGO_DIMENSION} pixels.`
    );
  }
}

function inspectPng(bytes: Buffer): ImageInfo {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(signature)) {
    throw logoValidationError("PNG logo content does not match its MIME type.");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let sawHeader = false;
  let sawData = false;
  let sawEnd = false;
  let colorChannels = 0;
  const idatChunks: Buffer[] = [];

  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const typeStart = offset + 4;
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const next = dataEnd + 4;
    if (length > MAX_TENANT_LOGO_BYTES || next > bytes.length) {
      throw logoValidationError("PNG logo structure is invalid.");
    }

    const storedCrc = bytes.readUInt32BE(dataEnd);
    const calculatedCrc = crc32(bytes.subarray(typeStart, dataEnd));
    if (storedCrc !== calculatedCrc) {
      throw logoValidationError("PNG logo chunk integrity check failed.");
    }

    const type = bytes.toString("ascii", typeStart, typeStart + 4);
    if (!sawHeader && type !== "IHDR") {
      throw logoValidationError("PNG logo is missing its header.");
    }

    if (type === "IHDR") {
      if (sawHeader || length !== 13) throw logoValidationError("PNG logo header is invalid.");
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      const bitDepth = bytes[dataStart + 8];
      const colorType = bytes[dataStart + 9];
      const compression = bytes[dataStart + 10];
      const filter = bytes[dataStart + 11];
      const interlace = bytes[dataStart + 12];
      if (
        bitDepth !== 8
        || (colorType !== 2 && colorType !== 6)
        || compression !== 0
        || filter !== 0
        || interlace !== 0
      ) {
        throw logoValidationError("PNG logo must be a non-interlaced 8-bit RGB or RGBA image.");
      }
      colorChannels = colorType === 6 ? 4 : 3;
      sawHeader = true;
    } else if (type === "IDAT") {
      sawData = true;
      idatChunks.push(bytes.subarray(dataStart, dataEnd));
    } else if (type === "IEND") {
      if (length !== 0) throw logoValidationError("PNG logo end marker is invalid.");
      sawEnd = true;
      offset = next;
      break;
    }

    offset = next;
  }

  if (!sawHeader || !sawData || !sawEnd || offset !== bytes.length || !colorChannels) {
    throw logoValidationError("PNG logo is incomplete or contains trailing data.");
  }

  validateDimensions(width, height);

  try {
    const decoded = inflateSync(Buffer.concat(idatChunks), {
      maxOutputLength: height * (1 + width * colorChannels)
    });
    const expectedLength = height * (1 + width * colorChannels);
    if (decoded.length !== expectedLength) {
      throw logoValidationError("PNG logo pixel data does not match its dimensions.");
    }
    const rowLength = 1 + width * colorChannels;
    for (let row = 0; row < height; row += 1) {
      if (decoded[row * rowLength] > 4) {
        throw logoValidationError("PNG logo uses an invalid scanline filter.");
      }
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw logoValidationError("PNG logo pixel data is corrupt.");
  }

  return { mimeType: "image/png", width, height };
}

function inspectJpeg(bytes: Buffer): ImageInfo {
  if (
    bytes.length < 4
    || bytes[0] !== 0xff
    || bytes[1] !== 0xd8
    || bytes[bytes.length - 2] !== 0xff
    || bytes[bytes.length - 1] !== 0xd9
  ) {
    throw logoValidationError("JPEG logo content does not match its MIME type.");
  }

  let offset = 2;
  let width = 0;
  let height = 0;
  const sofMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3,
    0xc5, 0xc6, 0xc7,
    0xc9, 0xca, 0xcb,
    0xcd, 0xce, 0xcf
  ]);

  while (offset + 4 <= bytes.length - 2) {
    while (offset < bytes.length && bytes[offset] !== 0xff) offset += 1;
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset += 1;

    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) break;

    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      throw logoValidationError("JPEG logo structure is invalid.");
    }

    if (sofMarkers.has(marker)) {
      if (segmentLength < 8) throw logoValidationError("JPEG logo dimensions are invalid.");
      height = bytes.readUInt16BE(offset + 3);
      width = bytes.readUInt16BE(offset + 5);
      break;
    }

    offset += segmentLength;
  }

  if (!width || !height) throw logoValidationError("JPEG logo dimensions could not be verified.");
  validateDimensions(width, height);
  return { mimeType: "image/jpeg", width, height };
}

export function inspectTenantLogo(bytes: Buffer, mimeType: TenantLogoMimeType): ImageInfo {
  if (!bytes.length || bytes.length > MAX_TENANT_LOGO_BYTES) {
    throw logoValidationError(`Logo must be no larger than ${Math.round(MAX_TENANT_LOGO_BYTES / 1024)} KB.`);
  }
  return mimeType === "image/png" ? inspectPng(bytes) : inspectJpeg(bytes);
}
