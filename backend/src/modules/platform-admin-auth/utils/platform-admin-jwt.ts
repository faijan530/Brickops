import jwt, { type SignOptions } from "jsonwebtoken";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import type { PlatformAccessPayload, PlatformMfaChallengePayload, PlatformRefreshPayload } from "../types/platform-admin-auth.types";

const ISSUER = "brickops";
const ACCESS_AUDIENCE = "brickops-platform-admin";
const REFRESH_AUDIENCE = "brickops-platform-admin-refresh";
const MFA_AUDIENCE = "brickops-platform-admin-mfa";

function platformSecret(name: "PLATFORM_ADMIN_JWT_ACCESS_SECRET" | "PLATFORM_ADMIN_JWT_REFRESH_SECRET") {
  const value = process.env[name]?.trim() || config[name];
  if (!value || value.length < 32) {
    throw new AppError("Platform admin authentication is not configured", 503, "PLATFORM_AUTH_NOT_CONFIGURED");
  }
  return value;
}

function accessSecret() {
  return platformSecret("PLATFORM_ADMIN_JWT_ACCESS_SECRET");
}

function refreshSecret() {
  return platformSecret("PLATFORM_ADMIN_JWT_REFRESH_SECRET");
}

export const signPlatformAccessToken = (payload: PlatformAccessPayload) =>
  jwt.sign(payload, accessSecret(), {
    expiresIn: config.PLATFORM_ADMIN_JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: ISSUER,
    audience: ACCESS_AUDIENCE
  });

export const signPlatformRefreshToken = (payload: PlatformRefreshPayload) =>
  jwt.sign(payload, refreshSecret(), {
    expiresIn: config.PLATFORM_ADMIN_JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
    issuer: ISSUER,
    audience: REFRESH_AUDIENCE
  });

export const signPlatformMfaChallenge = (payload: PlatformMfaChallengePayload) =>
  jwt.sign(payload, accessSecret(), { expiresIn: "5m", issuer: ISSUER, audience: MFA_AUDIENCE });

export const verifyPlatformAccessToken = (token: string) =>
  jwt.verify(token, accessSecret(), { issuer: ISSUER, audience: ACCESS_AUDIENCE }) as PlatformAccessPayload;

export const verifyPlatformRefreshToken = (token: string) =>
  jwt.verify(token, refreshSecret(), { issuer: ISSUER, audience: REFRESH_AUDIENCE }) as PlatformRefreshPayload;

export const verifyPlatformMfaChallenge = (token: string) =>
  jwt.verify(token, accessSecret(), { issuer: ISSUER, audience: MFA_AUDIENCE }) as PlatformMfaChallengePayload;
