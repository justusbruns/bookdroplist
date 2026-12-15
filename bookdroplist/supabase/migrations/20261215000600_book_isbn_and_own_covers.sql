-- 1. upsert_work also keeps a book's ISBN, when it is found while loading
--    books: later cover lookups then ask by ISBN (Biblion, DNB, Open Library).
-- 2. Own covers: someone who keeps a list (owner or member) can upload a photo
--    of a book's cover, stored in the public "covers" bucket under their id.

drop function if exists public.upsert_work(text, text, text, text, int);

create function public.upsert_work(
  p_work_id text,
  p_title text,
  p_author text,
  p_cover_url text default null,
  p_publication_year int default null,
  p_isbn text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
  v_author text := coalesce(nullif(trim(p_author), ''), 'Onbekend');
  v_isbn text := case when p_isbn ~ '^97[89][0-9]{10}$' then p_isbn end;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if nullif(trim(p_title), '') is null then
    raise exception 'title required';
  end if;

  if p_work_id is not null then
    select id into v_id from public.books where openlibrary_work_id = p_work_id;
    if v_id is not null then
      update public.books
         set cover_url = coalesce(cover_url, p_cover_url),
             isbn = coalesce(isbn, v_isbn)
       where id = v_id;
      return v_id;
    end if;
  end if;

  select id into v_id from public.books
   where lower(title) = lower(trim(p_title)) and lower(author) = lower(v_author)
   order by (openlibrary_work_id is null) limit 1;
  if v_id is not null then
    update public.books
       set openlibrary_work_id = coalesce(openlibrary_work_id, p_work_id),
           cover_url = coalesce(cover_url, p_cover_url),
           publication_year = coalesce(publication_year, p_publication_year),
           isbn = coalesce(isbn, v_isbn)
     where id = v_id;
    return v_id;
  end if;

  insert into public.books (title, author, cover_url, publication_year, openlibrary_work_id, isbn)
  values (trim(p_title), v_author, p_cover_url, p_publication_year, p_work_id, v_isbn)
  returning id into v_id;
  return v_id;
end;
$function$;

revoke all on function public.upsert_work(text, text, text, text, int, text) from public, anon;
grant execute on function public.upsert_work(text, text, text, text, int, text) to authenticated;

-- Covers people photograph themselves: public to read, at most 2 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers', 'covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Each person writes only in their own folder: covers/<user id>/...
create policy covers_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- A book's cover, set to a photo the caller uploaded. Only for someone who
-- keeps a list with this book on it (owner or member), and only where the
-- book has no cover yet or the caller's own earlier photo: the book row is
-- shared, so nobody replaces a cover other people see.
create or replace function public.set_own_cover(p_book_id uuid, p_url text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_url not like 'https://quzpptectbkpetyhvqrh.supabase.co/storage/v1/object/public/covers/' || auth.uid()::text || '/%' then
    raise exception 'not your upload' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.list_books lb
     where lb.book_id = p_book_id and public.can_manage_list(lb.list_id)
  ) then
    raise exception 'not on a list you keep' using errcode = '42501';
  end if;
  update public.books set cover_url = p_url, updated_at = now()
   where id = p_book_id
     and (cover_url is null
          or cover_url like 'https://quzpptectbkpetyhvqrh.supabase.co/storage/v1/object/public/covers/' || auth.uid()::text || '/%');
  if not found then
    raise exception 'this book has a cover' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_own_cover(uuid, text) from public, anon;
grant execute on function public.set_own_cover(uuid, text) to authenticated;

-- And may take their own uploads away again (a cover that could not be set)
create policy covers_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- (removing needs to see the file too; everyone else reads by public address)
create policy covers_select_own on storage.objects for select to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
