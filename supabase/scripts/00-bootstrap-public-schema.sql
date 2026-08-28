-- =============================================================================
-- RUN THIS FIRST in Supabase Dashboard → SQL Editor
-- Bottom-right dropdown MUST say: postgres
-- =============================================================================
-- Fixes: ERROR 42501 permission denied for schema public

grant usage on schema public to postgres, anon, authenticated, service_role;
grant create on schema public to postgres, service_role;

grant all on all tables in schema public to postgres, service_role;
grant all on all sequences in schema public to postgres, service_role;
grant all on all routines in schema public to postgres, service_role;

alter default privileges in schema public
  grant all on tables to postgres, service_role;
alter default privileges in schema public
  grant all on routines to postgres, service_role;

-- Quick check (should return one row with your postgres user):
select current_user, current_setting('is_superuser');
