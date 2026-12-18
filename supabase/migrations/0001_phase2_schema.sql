-- WEB TRACK - Phase 2 Schema (Milestone 2.1)
-- Notes:
-- - Separates profiles (login/system identity) from members (church records)
-- - No authorized_devices table / no device_token flow
-- - Minimal member fields per WMSCOG clarification (no email/contact/birthdate required)
-- - Passcode verification uses server-side hashing (pgcrypto); never store plaintext

create extension if not exists pgcrypto;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Groups (7 WMSCOG organizational groups)
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_groups_updated_at
before update on public.groups
for each row execute function public.handle_updated_at();

-- 2. Units (Multiple units per group)
create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete restrict,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_units_group_name unique (group_id, name),
  constraint uq_units_id_group unique (id, group_id)
);

create index if not exists idx_units_group_id on public.units(group_id);

create trigger trg_units_updated_at
before update on public.units
for each row execute function public.handle_updated_at();

-- 3. Profiles (Login identity & account security state)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  watv_id text not null unique,
  full_name text not null,
  passcode_hash text not null,
  is_active boolean not null default false,
  failed_attempts smallint not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_watv_id_normalized check (watv_id = lower(btrim(watv_id)) and length(watv_id) >= 3)
);

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.handle_updated_at();

-- 4. User Assignments (Role + Group/Unit scope)
create table if not exists public.user_assignments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'group_leader', 'unit_leader')),
  group_id uuid references public.groups(id) on delete restrict,
  unit_id uuid references public.units(id) on delete restrict,
  is_active boolean not null default true,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_assignment_scope check (
    (role = 'admin' and group_id is null and unit_id is null)
    or (role = 'group_leader' and group_id is not null and unit_id is null)
    or (role = 'unit_leader' and group_id is not null and unit_id is not null)
  )
);

create index if not exists idx_user_assignments_profile_active
  on public.user_assignments(profile_id) where is_active = true;
create index if not exists idx_user_assignments_scope
  on public.user_assignments(group_id, unit_id);

create trigger trg_user_assignments_updated_at
before update on public.user_assignments
for each row execute function public.handle_updated_at();

-- 5. Members (Church member records, separate from login profiles)
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete restrict,
  unit_id uuid references public.units(id) on delete restrict,
  full_name text not null,
  membership_status text not null default 'active'
    check (membership_status in ('active', 'inactive', 'transferred')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fk_members_unit_group foreign key (unit_id, group_id)
    references public.units(id, group_id)
);

create index if not exists idx_members_group_unit on public.members(group_id, unit_id);
create index if not exists idx_members_status on public.members(membership_status);
create index if not exists idx_members_full_name on public.members(full_name);

create trigger trg_members_updated_at
before update on public.members
for each row execute function public.handle_updated_at();

-- 6. Audit Logs (Append-only change history; never stores raw passcodes)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_actor_created
  on public.audit_logs(actor_id, created_at desc);