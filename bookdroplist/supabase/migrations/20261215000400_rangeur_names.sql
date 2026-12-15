-- Rangeur: reserved handles as in the app (src/lib/handle.ts), and API tokens only "rg_"
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_handle_format;
ALTER TABLE public.users ADD CONSTRAINT users_handle_format CHECK (
  handle IS NULL OR (
    handle ~ '^[a-z0-9][a-z0-9_-]{1,29}$'
    AND handle NOT IN ('api', 'l', 'u', 'cli', 'mee', 'ontdek', 'zoek', 'nieuw', 'mijn', 'profiel', 'inloggen', 'dashboard',
                       'admin', 'rangeur', 'over', 'help', 'privacy', 'voorwaarden', 'instellingen')
  )
);

create or replace function public.use_api_token(p_token text)
returns table (token_id uuid, user_id uuid, email text, refresh_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if p_token is null or p_token !~ '^rg_[0-9a-f]{48}$' then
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
