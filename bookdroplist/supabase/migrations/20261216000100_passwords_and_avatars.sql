-- Signing in with a password, next to the magic link, and a profile photo.

-- 1. Password attempts: at most 10 per address per 15 minutes, so a password
--    cannot be guessed by trying (Supabase sees every attempt come from the
--    server, so its own limit per IP does not help here). The address is
--    stored hashed, and only for a day.
create table if not exists public.password_attempts (
  email_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists password_attempts_idx on public.password_attempts (email_hash, created_at);
alter table public.password_attempts enable row level security;

create or replace function public.count_password_attempt(p_email_hash text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
begin
  delete from public.password_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.password_attempts
       where email_hash = p_email_hash and created_at > now() - interval '15 minutes') >= 10 then
    return false;
  end if;
  insert into public.password_attempts (email_hash) values (p_email_hash);
  return true;
end;
$$;
revoke all on function public.count_password_attempt(text) from public;
grant execute on function public.count_password_attempt(text) to anon, authenticated;

-- 2. Profile photos: public to read, at most 1 MB, each person in their own folder
alter table public.users add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Set or clear my photo: only a file from my own folder (not any address)
create or replace function public.set_avatar(p_url text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_url is not null and p_url not like
     'https://quzpptectbkpetyhvqrh.supabase.co/storage/v1/object/public/avatars/' || auth.uid()::text || '/%' then
    raise exception 'not your upload' using errcode = '42501';
  end if;
  update public.users set avatar_url = p_url where id = auth.uid();
end;
$$;
revoke all on function public.set_avatar(text) from public, anon;
grant execute on function public.set_avatar(text) to authenticated;

-- The public page shows the photo too
drop function if exists public.public_profile(text);
create function public.public_profile(p_handle text)
returns table(id uuid, handle text, display_name text, avatar_url text)
language sql
stable
security definer
set search_path to ''
as $$
  select u.id, u.handle, u.display_name, u.avatar_url from public.users u where u.handle = lower(p_handle);
$$;
revoke all on function public.public_profile(text) from public;
grant execute on function public.public_profile(text) to anon, authenticated;
