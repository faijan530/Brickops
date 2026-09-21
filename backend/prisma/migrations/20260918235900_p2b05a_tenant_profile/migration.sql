-- P2B-05A A02 — additive tenant business profile/settings.
-- Existing tenant rows remain valid: address/contact/legal fields are nullable,
-- while timezone/locale receive safe BrickOps defaults.
ALTER TABLE "Tenant"
  ADD COLUMN "legalName" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "district" TEXT,
  ADD COLUMN "pincode" TEXT,
  ADD COLUMN "mobile" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "defaultTimezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN "defaultLocale" TEXT NOT NULL DEFAULT 'en-IN';
