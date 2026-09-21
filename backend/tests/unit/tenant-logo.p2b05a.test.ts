import assert from "node:assert/strict";
import test from "node:test";
import { deflateSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { AppError } from "../../src/core/exceptions/app-error";
import { TenantLogoService } from "../../src/modules/tenant/service/tenant-logo.service";
import {
  MAX_TENANT_LOGO_BYTES,
  decodeTenantLogoBase64,
  inspectTenantLogo
} from "../../src/modules/tenant/service/tenant-logo.policy";
import type { TenantLogoStorage } from "../../src/modules/tenant/storage/tenant-logo.storage";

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

function pngChunk(type: string, data: Buffer) {
  const typeBytes = Buffer.from(type, "ascii");
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  typeBytes.copy(output, 4);
  data.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length);
  return output;
}

function validPng(width = 32, height = 32) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLength = 1 + width * 4;
  const pixels = Buffer.alloc(rowLength * height);
  for (let row = 0; row < height; row += 1) {
    pixels[row * rowLength] = 0;
    for (let column = 0; column < width; column += 1) {
      const offset = row * rowLength + 1 + column * 4;
      pixels[offset] = 194;
      pixels[offset + 1] = 65;
      pixels[offset + 2] = 12;
      pixels[offset + 3] = 255;
    }
  }

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(pixels)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

test("tenant logo policy validates real PNG payload and rejects corruption/oversize", () => {
  const png = validPng();
  assert.deepEqual(inspectTenantLogo(png, "image/png"), {
    mimeType: "image/png",
    width: 32,
    height: 32
  });

  const corrupt = Buffer.from(png);
  corrupt[corrupt.length - 1] ^= 0x01;
  assert.throws(() => inspectTenantLogo(corrupt, "image/png"), (error: unknown) => {
    return error instanceof AppError && error.code === "TENANT_LOGO_INVALID";
  });

  const oversized = Buffer.alloc(MAX_TENANT_LOGO_BYTES + 1).toString("base64");
  assert.throws(() => decodeTenantLogoBase64(oversized), (error: unknown) => {
    return error instanceof AppError && error.code === "TENANT_LOGO_INVALID";
  });
});

test("tenant logo service fails closed when configured storage cannot write", async () => {
  const failingStorage: TenantLogoStorage = {
    put: async () => { throw new Error("simulated storage outage"); },
    stat: async () => null,
    get: async () => null,
    delete: async () => undefined
  };
  const service = new TenantLogoService(failingStorage);
  const png = validPng();

  await assert.rejects(
    () => service.upload({
      tenantId: randomUUID(),
      userId: randomUUID(),
      roleName: "Owner",
      mimeType: "image/png",
      dataBase64: png.toString("base64")
    }),
    (error: unknown) => error instanceof AppError
      && error.statusCode === 503
      && error.code === "TENANT_LOGO_STORAGE_UNAVAILABLE"
  );
});
