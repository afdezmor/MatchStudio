create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Espacio MatchStudio',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.workspace_documents (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  document_key text not null check (
    document_key in ('teams', 'players', 'designs', 'matches', 'standings', 'crest-adjustments', 'preferences')
  ),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, document_key)
);

create index workspace_members_user_id_idx on public.workspace_members (user_id);

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_workspace is not null and exists (
    select 1
    from public.workspace_members
    where workspace_id = target_workspace
      and user_id = (select auth.uid())
  );
$$;

create or replace function public.can_edit_workspace(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target_workspace is not null and exists (
    select 1
    from public.workspace_members
    where workspace_id = target_workspace
      and user_id = (select auth.uid())
      and role in ('owner', 'editor')
  );
$$;

create or replace function public.is_workspace_owner(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces
    where id = target_workspace and owner_id = (select auth.uid())
  );
$$;

create or replace function public.add_workspace_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger workspace_owner_membership
after insert on public.workspaces
for each row execute function public.add_workspace_owner_membership();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

insert into public.profiles (id, display_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_documents enable row level security;

create policy "Users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "Users can update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Workspace members can read their workspaces"
on public.workspaces for select to authenticated
using (public.is_workspace_member(id));

create policy "Users can create their own workspace"
on public.workspaces for insert to authenticated
with check (owner_id = (select auth.uid()));

create policy "Owners can update their workspaces"
on public.workspaces for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owners can delete their workspaces"
on public.workspaces for delete to authenticated
using (owner_id = (select auth.uid()));

create policy "Members can read workspace membership"
on public.workspace_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_workspace_owner(workspace_id));

create policy "Members can read workspace documents"
on public.workspace_documents for select to authenticated
using (public.is_workspace_member(workspace_id));

create policy "Editors can insert workspace documents"
on public.workspace_documents for insert to authenticated
with check (public.can_edit_workspace(workspace_id));

create policy "Editors can update workspace documents"
on public.workspace_documents for update to authenticated
using (public.can_edit_workspace(workspace_id))
with check (public.can_edit_workspace(workspace_id));

create policy "Editors can delete workspace documents"
on public.workspace_documents for delete to authenticated
using (public.can_edit_workspace(workspace_id));

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.workspaces to authenticated;
grant select on public.workspace_members to authenticated;
grant select, insert, update, delete on public.workspace_documents to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workspace-assets', 'workspace-assets', false, 3145728, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.storage_workspace_id(object_name text)
returns uuid
language sql
immutable
as $$
  select case
    when split_part(object_name, '/', 1) ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid
    else null
  end;
$$;

create policy "Workspace members can read workspace images"
on storage.objects for select to authenticated
using (bucket_id = 'workspace-assets' and public.is_workspace_member(public.storage_workspace_id(name)));

create policy "Workspace editors can upload workspace images"
on storage.objects for insert to authenticated
with check (bucket_id = 'workspace-assets' and public.can_edit_workspace(public.storage_workspace_id(name)));

create policy "Workspace editors can update workspace images"
on storage.objects for update to authenticated
using (bucket_id = 'workspace-assets' and public.can_edit_workspace(public.storage_workspace_id(name)))
with check (bucket_id = 'workspace-assets' and public.can_edit_workspace(public.storage_workspace_id(name)));

create policy "Workspace editors can delete workspace images"
on storage.objects for delete to authenticated
using (bucket_id = 'workspace-assets' and public.can_edit_workspace(public.storage_workspace_id(name)));
