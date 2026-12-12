-- Who made each public list, for Ontdekken (users itself is private to each user)
create or replace function public.public_list_owners(p_list_ids uuid[])
returns table(list_id uuid, handle text, display_name text)
language sql stable security definer set search_path to ''
as $$
  select l.id, u.handle, u.display_name
    from public.lists l join public.users u on u.id = l.user_id
   where l.id = any(p_list_ids) and l.is_public;
$$;
revoke all on function public.public_list_owners(uuid[]) from public;
grant execute on function public.public_list_owners(uuid[]) to anon, authenticated;
comment on function public.public_list_owners(uuid[]) is 'Who made each public list, for Ontdekken';
