-- P2A-E12 hardening: there must never be more than one open recovery flow per user.
-- This migration is defensive for databases where the first recovery migration may
-- already have been exercised before this invariant was introduced. If duplicates
-- exist, preserve the most advanced/latest flow and safely cancel the rest first.

WITH ranked_open AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY
        CASE "status"
          WHEN 'CODE_ISSUED'::"PasswordRecoveryRequestStatus" THEN 3
          WHEN 'VERIFIED'::"PasswordRecoveryRequestStatus" THEN 2
          ELSE 1
        END DESC,
        "requestedAt" DESC,
        "createdAt" DESC,
        "id" DESC
    ) AS rn
  FROM "PasswordRecoveryRequest"
  WHERE "status" IN (
    'PENDING'::"PasswordRecoveryRequestStatus",
    'VERIFIED'::"PasswordRecoveryRequestStatus",
    'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
  )
), duplicate_open AS (
  SELECT "id" FROM ranked_open WHERE rn > 1
)
UPDATE "PasswordRecoveryChallenge" c
SET "supersededAt" = COALESCE(c."supersededAt", NOW()),
    "updatedAt" = NOW()
WHERE c."recoveryRequestId" IN (SELECT "id" FROM duplicate_open)
  AND c."consumedAt" IS NULL;

WITH ranked_open AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY
        CASE "status"
          WHEN 'CODE_ISSUED'::"PasswordRecoveryRequestStatus" THEN 3
          WHEN 'VERIFIED'::"PasswordRecoveryRequestStatus" THEN 2
          ELSE 1
        END DESC,
        "requestedAt" DESC,
        "createdAt" DESC,
        "id" DESC
    ) AS rn
  FROM "PasswordRecoveryRequest"
  WHERE "status" IN (
    'PENDING'::"PasswordRecoveryRequestStatus",
    'VERIFIED'::"PasswordRecoveryRequestStatus",
    'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
  )
), duplicate_open AS (
  SELECT "id" FROM ranked_open WHERE rn > 1
)
UPDATE "PasswordRecoveryRequest"
SET "status" = 'CANCELLED'::"PasswordRecoveryRequestStatus",
    "cancelledAt" = COALESCE("cancelledAt", NOW()),
    "updatedAt" = NOW()
WHERE "id" IN (SELECT "id" FROM duplicate_open);

-- This invariant also protects future SMS/email OTP recovery methods from
-- competing challenges for the same user.
CREATE UNIQUE INDEX "PasswordRecoveryRequest_one_open_per_user_idx"
ON "PasswordRecoveryRequest"("userId")
WHERE "status" IN (
  'PENDING'::"PasswordRecoveryRequestStatus",
  'VERIFIED'::"PasswordRecoveryRequestStatus",
  'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
);
