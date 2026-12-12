-- Samen beheren: members keep a list with its owner (add and take off books),
-- and an open list (edit_mode 'anyone_with_link') takes books from anyone
-- signed in. Only the owner changes the list itself (name, settings).

create table if not exists public.list_members (
  list_id uuid not null references public.lists(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index if not exists list_members_user_idx on public.list_members(user_id);

-- One invite link per list; a new token makes the old link stop working
create table if not exists public.list_invites (
  list_id uuid primary key references public.lists(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

-- Owner or member: may add and take off any book
create or replace function public.can_manage_list(p_list_id uuid)
returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (select 1 from public.lists l where l.id = p_list_id and l.user_id = (select auth.uid()))
      or exists (select 1 from public.list_members m where m.list_id = p_list_id and m.user_id = (select auth.uid()));
$$;

-- Managers, and anyone signed in on an open list: may add books
create or replace function public.can_add_to_list(p_list_id uuid)
returns boolean language sql stable security definer set search_path to ''
as $$
  select (select auth.uid()) is not null and (
    public.can_manage_list(p_list_id)
    or exists (select 1 from public.lists l where l.id = p_list_id and l.edit_mode = 'anyone_with_link')
  );
$$;

alter table public.list_members enable row level security;
alter table public.list_invites enable row level security;

-- Members see who else keeps the list; the owner removes members, a member can leave
drop policy if exists list_members_select on public.list_members;
create policy list_members_select on public.list_members for select to authenticated
  using (user_id = (select auth.uid()) or public.can_manage_list(list_id));
drop policy if exists list_members_delete on public.list_members;
create policy list_members_delete on public.list_members for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));
-- Joining goes through join_list(), with the token

drop policy if exists list_invites_owner on public.list_invites;
create policy list_invites_owner on public.list_invites for all to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lists l where l.id = list_id and l.user_id = (select auth.uid())));

grant select, delete on public.list_members to authenticated;
grant select, insert, update, delete on public.list_invites to authenticated;

-- Books on a list: the adder is always the one signed in
drop policy if exists list_books_write_owner_or_open on public.list_books;
drop policy if exists list_books_insert on public.list_books;
create policy list_books_insert on public.list_books for insert to authenticated
  with check (added_by = (select auth.uid()) and public.can_add_to_list(list_id));
drop policy if exists list_books_update on public.list_books;
create policy list_books_update on public.list_books for update to authenticated
  using (public.can_manage_list(list_id)) with check (public.can_manage_list(list_id));
-- Managers take off any book; anyone their own
drop policy if exists list_books_delete on public.list_books;
create policy list_books_delete on public.list_books for delete to authenticated
  using (public.can_manage_list(list_id) or added_by = (select auth.uid()));

-- What an invite link is for, shown before joining
create or replace function public.invite_preview(p_token text)
returns table(slug text, name text, owner_name text, book_count bigint, joined boolean)
language sql stable security definer set search_path to ''
as $$
  select l.share_url, l.name, coalesce(u.display_name, u.handle),
         (select count(*) from public.list_books lb where lb.list_id = l.id),
         public.can_manage_list(l.id)
    from public.list_invites i
    join public.lists l on l.id = i.list_id
    left join public.users u on u.id = l.user_id
   where i.token = p_token;
$$;

-- Join with an invite token; gives the list's slug
create or replace function public.join_list(p_token text)
returns text language plpgsql volatile security definer set search_path to ''
as $$
declare
  v_list public.lists%rowtype;
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select l.* into v_list from public.list_invites i join public.lists l on l.id = i.list_id where i.token = p_token;
  if not found then return null; end if;
  if v_list.user_id is distinct from v_uid then
    insert into public.list_members(list_id, user_id) values (v_list.id, v_uid) on conflict do nothing;
  end if;
  return v_list.share_url;
end;
$$;

-- Owner and members by name: for a public list, or for the people who keep it
create or replace function public.list_team(p_list_id uuid)
returns table(user_id uuid, handle text, display_name text, is_owner boolean)
language sql stable security definer set search_path to ''
as $$
  select u.id, u.handle, u.display_name, u.id = l.user_id
    from public.lists l
    join public.users u on u.id = l.user_id
       or u.id in (select m.user_id from public.list_members m where m.list_id = l.id)
   where l.id = p_list_id and (l.is_public or public.can_manage_list(l.id))
   order by u.id = l.user_id desc, u.display_name;
$$;

-- Who put books on a list: now also for its members
create or replace function public.list_contributors(p_list_id uuid)
returns table(id uuid, handle text, display_name text)
language sql stable security definer set search_path to ''
as $$
  select distinct u.id, u.handle, u.display_name
    from public.list_books lb
    join public.lists l on l.id = lb.list_id
    join public.users u on u.id = lb.added_by
   where lb.list_id = p_list_id
     and (l.is_public or public.can_manage_list(l.id));
$$;

revoke all on function public.can_manage_list(uuid), public.can_add_to_list(uuid), public.invite_preview(text),
  public.join_list(text), public.list_team(uuid) from public;
grant execute on function public.can_manage_list(uuid), public.can_add_to_list(uuid) to anon, authenticated;
grant execute on function public.invite_preview(text), public.list_team(uuid) to anon, authenticated;
grant execute on function public.join_list(text) to authenticated;
