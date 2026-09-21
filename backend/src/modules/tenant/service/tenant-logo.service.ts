import { randomUUID } from "node:crypto";
import { AppError } from "../../../core/exceptions/app-error";
import { logger } from "../../../core/logger";
import { tenantLogoRepository } from "../repository/tenant-logo.repository";
import {
  createTenantLogoStorage,
  type TenantLogoStorage
} from "../storage/tenant-logo.storage";
import {
  decodeTenantLogoBase64,
  inspectTenantLogo,
  type TenantLogoMimeType
} from "./tenant-logo.policy";

const LOGO_URL = "/api/v1/tenants/me/logo";

export class TenantLogoService {
  constructor(private readonly storage: TenantLogoStorage = createTenantLogoStorage()) {}

  private assertOwner(roleName?: string) {
    if (roleName !== "Owner") {
      throw new AppError(
        "Only the account Owner can manage the business logo",
        403,
        "TENANT_LOGO_FORBIDDEN"
      );
    }
  }

  private storageUnavailable(operation: string) {
    return new AppError(
      `Logo storage is temporarily unavailable during ${operation}. Please try again.`,
      503,
      "TENANT_LOGO_STORAGE_UNAVAILABLE",
      { userMessage: "Logo storage is temporarily unavailable. Please try again." }
    );
  }

  private async cleanupBestEffort(tenantId: string, storageKey: string, reason: string) {
    try {
      await this.storage.delete(tenantId, storageKey);
    } catch (error) {
      logger.warn({
        module: "tenant-logo",
        action: "LOGO_CLEANUP_FAILED",
        tenantId,
        reason,
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "Tenant logo cleanup failed");
    }
  }

  async status(tenantId: string) {
    const storageKey = await tenantLogoRepository.getStorageKey(tenantId);
    if (!storageKey) return { available: false, url: null };

    try {
      const object = await this.storage.stat(tenantId, storageKey);
      return {
        available: Boolean(object),
        url: object ? LOGO_URL : null
      };
    } catch (error) {
      logger.warn({
        module: "tenant-logo",
        action: "LOGO_STATUS_READ_FAILED",
        tenantId,
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "Tenant logo status lookup failed");
      return { available: false, url: null };
    }
  }

  async upload(input: {
    tenantId: string;
    userId: string;
    roleName?: string;
    mimeType: TenantLogoMimeType;
    dataBase64: string;
    ipAddress?: string;
  }) {
    this.assertOwner(input.roleName);
    const bytes = decodeTenantLogoBase64(input.dataBase64);
    const image = inspectTenantLogo(bytes, input.mimeType);
    const storageKey = `tenant-logo/${randomUUID()}`;

    try {
      await this.storage.put({
        tenantId: input.tenantId,
        storageKey,
        mimeType: image.mimeType,
        bytes,
        sizeBytes: bytes.length
      });
    } catch (error) {
      logger.error({
        module: "tenant-logo",
        action: "LOGO_STORE_FAILED",
        tenantId: input.tenantId,
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "Tenant logo storage failed");
      throw this.storageUnavailable("put");
    }

    let previousStorageKey: string | null;
    try {
      previousStorageKey = await tenantLogoRepository.swapStorageKey({
        tenantId: input.tenantId,
        userId: input.userId,
        storageKey,
        ipAddress: input.ipAddress
      });
    } catch (error) {
      await this.cleanupBestEffort(input.tenantId, storageKey, "tenant-key-swap-failed");
      throw error;
    }

    if (previousStorageKey && previousStorageKey !== storageKey) {
      await this.cleanupBestEffort(input.tenantId, previousStorageKey, "replaced");
    }

    return {
      available: true,
      url: LOGO_URL,
      mimeType: image.mimeType,
      width: image.width,
      height: image.height,
      sizeBytes: bytes.length
    };
  }

  async get(tenantId: string) {
    const storageKey = await tenantLogoRepository.getStorageKey(tenantId);
    if (!storageKey) throw new AppError("Business logo not found", 404, "TENANT_LOGO_NOT_FOUND");

    try {
      const object = await this.storage.get(tenantId, storageKey);
      if (!object) {
        logger.warn({
          module: "tenant-logo",
          action: "LOGO_OBJECT_MISSING",
          tenantId
        }, "Tenant logo key has no stored object");
        throw new AppError("Business logo not found", 404, "TENANT_LOGO_NOT_FOUND");
      }
      return object;
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error({
        module: "tenant-logo",
        action: "LOGO_READ_FAILED",
        tenantId,
        errorName: error instanceof Error ? error.name : "UnknownError"
      }, "Tenant logo read failed");
      throw this.storageUnavailable("get");
    }
  }

  async remove(input: {
    tenantId: string;
    userId: string;
    roleName?: string;
    ipAddress?: string;
  }) {
    this.assertOwner(input.roleName);
    const currentStorageKey = await tenantLogoRepository.getStorageKey(input.tenantId);
    if (!currentStorageKey) return { removed: false, available: false, url: null };

    const previousStorageKey = await tenantLogoRepository.swapStorageKey({
      tenantId: input.tenantId,
      userId: input.userId,
      storageKey: null,
      ipAddress: input.ipAddress
    });

    if (previousStorageKey) {
      await this.cleanupBestEffort(input.tenantId, previousStorageKey, "removed");
    }

    return { removed: true, available: false, url: null };
  }
}
