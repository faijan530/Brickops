-- New tenants should be able to evaluate the existing product without inheriting
-- arbitrary commercial limits that were not part of the legacy registration contract.
-- Paid/public plans remain configurable and can enforce concrete quotas.
UPDATE "SaasPlan"
SET
  "maxPlants" = NULL,
  "maxUsers" = NULL,
  "features" = '{"advancedReports":true,"exports":true,"offlinePwa":true,"notifications":true,"transport":true}'::jsonb,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'STARTER';
