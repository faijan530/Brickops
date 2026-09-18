import { config } from "../../../core/config";
import { prisma } from "../../../core/prisma/client";
import type { TenantLogoMimeType } from "../service/tenant-logo.policy";

export type TenantLogoObject = {
  storageKey: string;
  mimeType: TenantLogoMimeType;
  bytes: Buffer;
  sizeBytes: number;
};

export interface TenantLogoStorage {
  put(input: TenantLogoObject & { tenantId: string }): Promise<void>;
  stat(tenantId: string, storageKey: string): Promise<Omit<TenantLogoObject, "bytes"> | null>;
  get(tenantId: string, storageKey: string): Promise<TenantLogoObject | null>;
  delete(tenantId: string, storageKey: string): Promise<void>;
}

export class DatabaseTenantLogoStorage implements TenantLogoStorage {
  async put(input: TenantLogoObject & { tenantId: string }) {
    await prisma.tenantLogoAsset.create({
      data: {
        tenantId: input.tenantId,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        bytes: input.bytes,
        sizeBytes: input.sizeBytes
      }
    });
  }

  async stat(tenantId: string, storageKey: string) {
    const row = await prisma.tenantLogoAsset.findFirst({
      where: { tenantId, storageKey },
      select: {
        storageKey: true,
        mimeType: true,
        sizeBytes: true
      }
    });
    if (!row) return null;
    return {
      storageKey: row.storageKey,
      mimeType: row.mimeType as TenantLogoMimeType,
      sizeBytes: row.sizeBytes
    };
  }

  async get(tenantId: string, storageKey: string) {
    const row = await prisma.tenantLogoAsset.findFirst({
      where: { tenantId, storageKey },
      select: {
        storageKey: true,
        mimeType: true,
        bytes: true,
        sizeBytes: true
      }
    });
    if (!row) return null;

    return {
      storageKey: row.storageKey,
      mimeType: row.mimeType as TenantLogoMimeType,
      bytes: Buffer.from(row.bytes),
      sizeBytes: row.sizeBytes
    };
  }

  async delete(tenantId: string, storageKey: string) {
    await prisma.tenantLogoAsset.deleteMany({
      where: { tenantId, storageKey }
    });
  }
}

export function createTenantLogoStorage(): TenantLogoStorage {
  switch (config.TENANT_LOGO_STORAGE_PROVIDER) {
    case "database":
      return new DatabaseTenantLogoStorage();
    default: {
      const exhaustive: never = config.TENANT_LOGO_STORAGE_PROVIDER;
      throw new Error(`Unsupported tenant logo storage provider: ${exhaustive}`);
    }
  }
}
