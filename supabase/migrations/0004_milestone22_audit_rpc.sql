-- WEB TRACK - Milestone 2.2 Auth Audit RPCs
-- Note: Logs the WATV ID used (never logs raw passcode).

create or replace function public.log_auth_event(
  p_action text,
  p_watv_id text,
  p_status text default 'success',
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_action not in ('LOGIN', 'LOGOUT', 'FAILED_LOGIN') then
    raise exception 'Invalid auth audit action: %', p_action;
  end if;

  insert into public.audit_logs (
    actor_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data
  )
  values (
    auth.uid(),
    p_action,
    'auth_events',
    null,
    null,
    jsonb_build_object(
      'watv_id_used', lower(btrim(coalesce(p_watv_id, ''))),
      'status', p_status,
      'details', coalesce(p_details, '{}'::jsonb)
    )
  );
end;
$$;

grant execute on function public.log_auth_event(text, text, text, jsonb) to authenticated;