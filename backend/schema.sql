-- Amigo Secreto MVP — Postgres schema + deny-all RLS for client roles.
-- Backend must use service_role / direct DATABASE_URL (bypasses RLS).

create extension if not exists "pgcrypto";

-- Enable RLS and deny all for anon/authenticated on sensitive tables.
-- (App tables are created by SQLAlchemy create_all or migrations.)

do $$
declare
  t text;
begin
  foreach t in array array[
    'draw_results',
    'draw_runs',
    'invites',
    'group_event_log',
    'email_delivery_logs',
    'draw_exclusions',
    'reveals',
    'notifications',
    'profiles',
    'groups',
    'group_members',
    'nickname_history'
  ]
  loop
    execute format('alter table if exists %I enable row level security', t);
    execute format('drop policy if exists deny_all_%I on %I', t, t);
    execute format(
      'create policy deny_all_%I on %I for all to anon, authenticated using (false) with check (false)',
      t, t
    );
  end loop;
end $$;
