-- Allow the FREE plan to be re-enabled when the application flag enables it.
-- App-level authorization still controls who can activate/deactivate plans.

ALTER TABLE public."SaasPlan"
  DROP CONSTRAINT IF EXISTS "SaasPlan_free_retired_check";
