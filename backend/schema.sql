-- Amigo Secreto MVP — Postgres reference DDL + deny-all RLS for client roles.
-- Prefer SQLAlchemy create_all / migrations for day-to-day; this file documents
-- the intended Postgres shape and locks down Supabase anon/authenticated access.
-- Backend must use service_role / direct DATABASE_URL (bypasses RLS).

create extension if not exists "pgcrypto";

-- Reference DDL (idempotent-ish via IF NOT EXISTS where practical)
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  nickname text not null default '',
  photo_url text,
  motto text,
  wishlist text,
  phone text,
  notify_sino boolean not null default true,
  notify_email_digest boolean not null default true,
  notify_operational_email boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cover_url text,
  invite_code text not null unique,
  draw_at timestamptz,
  delivery_at timestamptz,
  reveal_mode text not null default 'scratch',
  status text not null default 'draft',
  admin_id uuid not null references profiles(id),
  exclude_pairs_from_group_id uuid references groups(id),
  created_at timestamptz not null default now()
);

create table if not exists group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  role text not null default 'member',
  status text not null default 'invited',
  assisted_confirm boolean not null default false,
  invited_at timestamptz,
  accepted_at timestamptz,
  unique (group_id, profile_id)
);

create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  token text not null unique,
  email text,
  phone text,
  status text not null default 'pending',
  sent_at timestamptz,
  accepted_at timestamptz
);

create table if not exists draw_exclusions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  restriction_id uuid not null,
  giver_id uuid not null references profiles(id),
  forbidden_receiver_id uuid not null references profiles(id)
);

create table if not exists draw_runs (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  admin_id uuid not null references profiles(id),
  active boolean not null default true,
  justification text,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);

create table if not exists draw_results (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  draw_run_id uuid not null references draw_runs(id) on delete cascade,
  giver_id uuid not null references profiles(id),
  receiver_id uuid not null references profiles(id),
  unique (draw_run_id, giver_id)
);

create table if not exists reveals (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  first_revealed_at timestamptz not null default now(),
  unique (group_id, profile_id)
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  type text not null,
  title text not null,
  body text,
  group_id uuid references groups(id),
  read boolean not null default false,
  digest_pending boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists group_event_log (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  event_type text not null,
  actor_id uuid references profiles(id),
  details text,
  created_at timestamptz not null default now()
);

create table if not exists email_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  to_email text not null,
  subject text not null,
  template text not null,
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists nickname_history (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id),
  nickname text not null,
  photo_url text,
  created_at timestamptz not null default now()
);

-- Enable RLS and deny all for anon/authenticated on sensitive tables.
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
