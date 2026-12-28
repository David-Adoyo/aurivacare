-- Never let one stuck query or abandoned transaction hold a database connection
-- for minutes: cancel statements after 20s and idle transactions after 30s.
-- Applies to new connections made by the site's database role. Skipped safely
-- where the role may not change its own settings.
DO $$
BEGIN
  EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', current_user, '20s');
  EXECUTE format('ALTER ROLE %I SET idle_in_transaction_session_timeout = %L', current_user, '30s');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not set role timeouts: %', SQLERRM;
END $$;
