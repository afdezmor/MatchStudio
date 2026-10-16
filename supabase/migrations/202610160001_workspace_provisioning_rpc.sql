create or replace function public.ensure_personal_workspace()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_workspace_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create a workspace.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(current_user_id::text, 0)
  );

  select wm.workspace_id
    into current_workspace_id
    from public.workspace_members as wm
   where wm.user_id = current_user_id
   order by wm.created_at
   limit 1;

  if current_workspace_id is not null then
    return current_workspace_id;
  end if;

  insert into public.workspaces (owner_id, name)
  values (current_user_id, 'Espacio MatchStudio')
  returning id into current_workspace_id;

  return current_workspace_id;
end;
$$;

revoke all on function public.ensure_personal_workspace() from public;
revoke all on function public.ensure_personal_workspace() from anon;
grant execute on function public.ensure_personal_workspace() to authenticated;
