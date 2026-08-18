-- Preserve public commercial intent (for example enterprise enquiries) without overloading UTM fields.
ALTER TABLE "marketing"."PublicLead"
ADD COLUMN IF NOT EXISTS "intent" TEXT;

CREATE INDEX IF NOT EXISTS "PublicLead_intent_createdAt_idx"
ON "marketing"."PublicLead"("intent", "createdAt");
