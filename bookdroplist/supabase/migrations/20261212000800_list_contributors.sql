-- Who put each book on a list: names of the people behind list_books.added_by,
-- for a public list or for its owner (users itself is private to each user)
create or replace function public.list_contributors(p_list_id uuid)
returns table(id uuid, handle text, display_name text)
language sql stable security definer set search_path to ''
as $$
  select distinct u.id, u.handle, u.display_name
    from public.list_books lb
    join public.lists l on l.id = lb.list_id
    join public.users u on u.id = lb.added_by
   where lb.list_id = p_list_id
     and (l.is_public or l.user_id = (select auth.uid()));
$$;
revoke all on function public.list_contributors(uuid) from public;
grant execute on function public.list_contributors(uuid) to anon, authenticated;
comment on function public.list_contributors(uuid) is 'Names of the people who put books on a list: for a public list, or for its owner';
