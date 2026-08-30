-- P2C-11 compatibility: canonical quota rows use ON DELETE RESTRICT so clean them
-- before deleting an otherwise-deletable SaaS plan. This preserves the existing
-- hard-delete workflow for unused/inactive plans without weakening quota FKs.
CREATE OR REPLACE FUNCTION public."brickops_delete_plan_quota_children"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public."SaasPlanQuota" WHERE "planId" = OLD."id";
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS "p2c11_delete_plan_quota_children" ON public."SaasPlan";
CREATE TRIGGER "p2c11_delete_plan_quota_children"
BEFORE DELETE ON public."SaasPlan"
FOR EACH ROW EXECUTE FUNCTION public."brickops_delete_plan_quota_children"();
