-- P2A-E12 Phase 1: admin-assisted password recovery.
-- Plaintext recovery codes are never persisted. The challenge table stores only an HMAC digest.
-- These recovery objects are intentionally migration-managed and accessed only through
-- parameterized Prisma raw SQL, matching BrickOps' existing custom-SQL persistence pattern.
-- Do not drop or rewrite them from an unrelated schema-generated migration.

CREATE TYPE "PasswordRecoveryMethod" AS ENUM ('ADMIN_ASSISTED', 'SMS_OTP', 'EMAIL_OTP');
CREATE TYPE "PasswordRecoveryRequestStatus" AS ENUM ('PENDING', 'VERIFIED', 'CODE_ISSUED', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "PasswordRecoveryChallengeType" AS ENUM ('ADMIN_TEMP_CODE', 'SMS_OTP', 'EMAIL_OTP');

CREATE TABLE "PasswordRecoveryRequest" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tenantId" UUID,
    "status" "PasswordRecoveryRequestStatus" NOT NULL DEFAULT 'PENDING',
    "method" "PasswordRecoveryMethod" NOT NULL DEFAULT 'ADMIN_ASSISTED',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedByAdminId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "verificationNote" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordRecoveryRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PasswordRecoveryChallenge" (
    "id" UUID NOT NULL,
    "recoveryRequestId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "PasswordRecoveryChallengeType" NOT NULL DEFAULT 'ADMIN_TEMP_CODE',
    "codeDigest" VARCHAR(128) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "generatedByAdminId" UUID,
    "deliveryChannel" VARCHAR(40),
    "sharedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "supersededAt" TIMESTAMP(3),
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordRecoveryChallenge_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PasswordRecoveryRequest_userId_status_idx" ON "PasswordRecoveryRequest"("userId", "status");
CREATE INDEX "PasswordRecoveryRequest_status_requestedAt_idx" ON "PasswordRecoveryRequest"("status", "requestedAt");
CREATE INDEX "PasswordRecoveryRequest_requestedAt_idx" ON "PasswordRecoveryRequest"("requestedAt");
CREATE INDEX "PasswordRecoveryChallenge_recoveryRequestId_idx" ON "PasswordRecoveryChallenge"("recoveryRequestId");
CREATE INDEX "PasswordRecoveryChallenge_userId_consumedAt_supersededAt_idx" ON "PasswordRecoveryChallenge"("userId", "consumedAt", "supersededAt");
CREATE INDEX "PasswordRecoveryChallenge_expiresAt_idx" ON "PasswordRecoveryChallenge"("expiresAt");

ALTER TABLE "PasswordRecoveryRequest"
  ADD CONSTRAINT "PasswordRecoveryRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "PasswordRecoveryRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "PasswordRecoveryRequest_reviewedByAdminId_fkey" FOREIGN KEY ("reviewedByAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PasswordRecoveryChallenge"
  ADD CONSTRAINT "PasswordRecoveryChallenge_recoveryRequestId_fkey" FOREIGN KEY ("recoveryRequestId") REFERENCES "PasswordRecoveryRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "PasswordRecoveryChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "PasswordRecoveryChallenge_generatedByAdminId_fkey" FOREIGN KEY ("generatedByAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
