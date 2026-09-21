CREATE INDEX IF NOT EXISTS "Alert_isResolved_severity_createdAt_idx"
  ON "Alert"("isResolved", "severity", "createdAt");
