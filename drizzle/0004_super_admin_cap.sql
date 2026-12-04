-- At most two super administrators may exist. Enforced in the database so the
-- admin screens, the create-admin script and any direct SQL all hit the same rule.
CREATE OR REPLACE FUNCTION "enforce_super_admin_cap"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.role = 'super_admin' THEN
    PERFORM pg_advisory_xact_lock(hashtext('super_admin_cap'));
    IF (SELECT count(*) FROM "user_roles" WHERE role = 'super_admin' AND user_id <> NEW.user_id) >= 2 THEN
      RAISE EXCEPTION 'super_admin_limit: at most 2 super administrators may exist' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "user_roles_super_admin_cap" ON "user_roles";
--> statement-breakpoint
CREATE TRIGGER "user_roles_super_admin_cap" BEFORE INSERT OR UPDATE OF role ON "user_roles" FOR EACH ROW EXECUTE FUNCTION "enforce_super_admin_cap"();
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION "enforce_super_admin_cap"() FROM PUBLIC, anon, authenticated';
  END IF;
END $$;
