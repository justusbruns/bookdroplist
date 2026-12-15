-- Rangeur: new API tokens start with "rg_"; "lp_" tokens from before the rename keep working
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
  v_token := 'rg_' || encode(extensions.gen_random_bytes(24), 'hex');
  return query
    insert into public.api_tokens (user_id, name, token_hash, token_prefix)
    values (v_user, v_name, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(v_token, 9))
    returning api_tokens.id, v_token, api_tokens.token_prefix;
end;
$$;

create or replace function public.use_api_token(p_token text)
returns table (token_id uuid, user_id uuid, email text, refresh_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if p_token is null or p_token !~ '^(rg|lp)_[0-9a-f]{48}$' then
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
