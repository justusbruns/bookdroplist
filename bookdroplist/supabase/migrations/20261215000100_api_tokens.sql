-- Personal API tokens ("lp_…") for the command line and the user's own agent,
-- made and revoked on the profile page. Only a hash of a token is stored.
-- A request with a token gets a session of its own: the server signs in as the
-- token's user once and keeps that session's refresh token here, so RLS sees
-- the user exactly as with a cookie.

create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_prefix text not null,
  refresh_token text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists api_tokens_user_idx on public.api_tokens (user_id) where revoked_at is null;

alter table public.api_tokens enable row level security;

-- Owners see their tokens, never the hash or the session
revoke all on public.api_tokens from anon, authenticated;
grant select (id, name, token_prefix, created_at, last_used_at, revoked_at) on public.api_tokens to authenticated;

drop policy if exists "Own tokens" on public.api_tokens;
create policy "Own tokens" on public.api_tokens for select to authenticated using (user_id = (select auth.uid()));

-- Make a token: returned once, in full
create or replace function public.create_api_token(p_name text)
returns table (id uuid, token text, token_prefix text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_token text;
  v_name text := left(btrim(coalesce(p_name, '')), 60);
begin
  if v_user is null then
    raise exception 'Not logged in' using errcode = '28000';
  end if;
  if v_name = '' then
    v_name := 'Agent';
  end if;
  if (select count(*) from public.api_tokens t where t.user_id = v_user and t.revoked_at is null) >= 10 then
    raise exception 'At most 10 active tokens' using errcode = 'P0001';
  end if;
  v_token := 'lp_' || encode(extensions.gen_random_bytes(24), 'hex');
  return query
    insert into public.api_tokens (user_id, name, token_hash, token_prefix)
    values (v_user, v_name, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(v_token, 9))
    returning api_tokens.id, v_token, api_tokens.token_prefix;
end;
$$;

-- Revoke one of your tokens: it stops working at once
create or replace function public.revoke_api_token(p_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with done as (
    update public.api_tokens
    set revoked_at = now(), refresh_token = null
    where id = p_id and user_id = auth.uid() and revoked_at is null
    returning 1
  )
  select exists (select 1 from done);
$$;

-- The server, given a token: whose it is, and the session it keeps for it
create or replace function public.use_api_token(p_token text)
returns table (token_id uuid, user_id uuid, email text, refresh_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if p_token is null or p_token !~ '^lp_[0-9a-f]{48}$' then
    return;
  end if;
  v_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');
  update public.api_tokens t
  set last_used_at = now()
  where t.token_hash = v_hash and t.revoked_at is null
    and (t.last_used_at is null or t.last_used_at < now() - interval '1 minute');
  return query
    select t.id, t.user_id, u.email::text, t.refresh_token
    from public.api_tokens t
    join auth.users u on u.id = t.user_id
    where t.token_hash = v_hash and t.revoked_at is null;
end;
$$;

-- The server keeps the newest refresh token of a token's session
create or replace function public.store_api_token_session(p_token text, p_refresh text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.api_tokens
  set refresh_token = p_refresh
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and revoked_at is null
    and p_refresh is not null and char_length(p_refresh) between 8 and 512;
$$;

revoke execute on function public.create_api_token(text) from public, anon;
revoke execute on function public.revoke_api_token(uuid) from public, anon;
revoke execute on function public.use_api_token(text) from public;
revoke execute on function public.store_api_token_session(text, text) from public;
grant execute on function public.create_api_token(text) to authenticated;
grant execute on function public.revoke_api_token(uuid) to authenticated;
grant execute on function public.use_api_token(text) to anon, authenticated;
grant execute on function public.store_api_token_session(text, text) to anon, authenticated;
