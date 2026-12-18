-- WEB TRACK - Phase 2 RLS Helpers, Policies & Audit Triggers (Milestone 2.1)

-- Helper functions (SECURITY DEFINER + fixed search_path to prevent recursion/hijacking)
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_assignments ua
    join public.profiles p on p.id = ua.profile_id
    where ua.profile_id = auth.uid()
      and ua.role = 'admin'
      and ua.is_active = true
      and p.is_active = true
  );
$$;

create or replace function public.has_group_access(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
  or exists (
    select 1
    from public.user_assignments ua
    join public.profiles p on p.id = ua.profile_id
    where ua.profile_id = auth.uid()
      and ua.is_active = true
      and p.is_active = true
      and ua.role in ('group_leader', 'unit_leader')
      and ua.group_id = target_group_id
  );
$$;

create or replace function public.has_member_scope(target_group_id uuid, target_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
  or exists (
    select 1
    from public.user_assignments ua
    join public.profiles p on p.id = ua.profile_id
    where ua.profile_id = auth.uid()
      and ua.is_active = true
      and p.is_active = true
      and (
        (ua.role = 'group_leader' and ua.group_id = target_group_id)
        or (
          ua.role = 'unit_leader'
          and ua.group_id = target_group_id
          and target_unit_id is not null
          and ua.unit_id = target_unit_id
        )
      )
  );
$$;

-- Enable RLS on all tables
alter table public.groups enable row level security;
alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.user_assignments enable row level security;
alter table public.members enable row level security;
alter table public.audit_logs enable row level security;

-- groups policies
create policy "groups_select_authenticated"
on public.groups for select
to authenticated
using (public.is_active_user());

create policy "groups_admin_all"
on public.groups for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- units policies
create policy "units_select_authenticated"
on public.units for select
to authenticated
using (public.is_active_user());

create policy "units_admin_all"
on public.units for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- profiles policies (never expose passcode_hash via direct client queries; use views/RPCs)
create policy "profiles_select_self_or_admin"
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_admin());

create policy "profiles_admin_insert"
on public.profiles for insert
to authenticated
with check (public.is_admin());

create policy "profiles_admin_update"
on public.profiles for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "profiles_admin_delete"
on public.profiles for delete
to authenticated
using (public.is_admin());

-- user_assignments policies
create policy "assignments_select_self_or_admin"
on public.user_assignments for select
to authenticated
using (profile_id = auth.uid() or public.is_admin());

create policy "assignments_admin_insert"
on public.user_assignments for insert
to authenticated
with check (public.is_admin());

create policy "assignments_admin_update"
on public.user_assignments for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "assignments_admin_delete"
on public.user_assignments for delete
to authenticated
using (public.is_admin());

-- members policies (strict group/unit scoping)
create policy "members_select_scoped"
on public.members for select
to authenticated
using (public.has_member_scope(group_id, unit_id));

create policy "members_insert_scoped"
on public.members for insert
to authenticated
with check (public.has_member_scope(group_id, unit_id));

create policy "members_update_scoped"
on public.members for update
to authenticated
using (public.has_member_scope(group_id, unit_id))
with check (public.has_member_scope(group_id, unit_id));

create policy "members_delete_admin_only"
on public.members for delete
to authenticated
using (public.is_admin());

-- audit_logs policies (append-only via trigger/server; read-only for admin)
create policy "audit_logs_select_admin"
on public.audit_logs for select
to authenticated
using (public.is_admin());

-- Generic audit trigger for members and user_assignments
create or replace function public.log_row_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record_id uuid;
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op = 'INSERT' then
    v_record_id := new.id;
    v_new := to_jsonb(new);
  elsif tg_op = 'UPDATE' then
    v_record_id := new.id;
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
  elsif tg_op = 'DELETE' then
    v_record_id := old.id;
    v_old := to_jsonb(old);
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name, v_record_id, v_old, v_new);

  return coalesce(new, old);
end;
$$;

create trigger trg_audit_members
after insert or update or delete on public.members
for each row execute function public.log_row_audit();

create trigger trg_audit_user_assignments
after insert or update or delete on public.user_assignments
for each row execute function public.log_row_audit();