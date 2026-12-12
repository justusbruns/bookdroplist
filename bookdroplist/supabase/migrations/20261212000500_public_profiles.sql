-- Public profile pages: leesplank/<handle> shows the lists you made public.
-- A handle is chosen by the user; lists are private to their link until
-- marked public.

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS handle TEXT;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_handle_format;
ALTER TABLE public.users ADD CONSTRAINT users_handle_format CHECK (
  handle IS NULL OR (
    handle ~ '^[a-z0-9][a-z0-9_-]{1,29}$'
    AND handle NOT IN ('api', 'l', 'u', 'zoek', 'nieuw', 'mijn', 'profiel', 'inloggen', 'dashboard',
                       'admin', 'leesplank', 'over', 'help', 'privacy', 'voorwaarden', 'instellingen')
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS users_handle_key ON public.users (handle);
GRANT UPDATE (handle) ON public.users TO authenticated;

ALTER TABLE public.lists ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;

-- The public face of a user: only for users who chose a handle
CREATE OR REPLACE FUNCTION public.public_profile(p_handle TEXT)
RETURNS TABLE (id UUID, handle TEXT, display_name TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id, u.handle, u.display_name FROM public.users u WHERE u.handle = lower(p_handle);
$$;

-- Who made a list, for its "van Sanne" link: only with a handle and a public list
CREATE OR REPLACE FUNCTION public.list_owner_profile(p_list_id UUID)
RETURNS TABLE (handle TEXT, display_name TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.handle, u.display_name
    FROM public.lists l JOIN public.users u ON u.id = l.user_id
   WHERE l.id = p_list_id AND l.is_public AND u.handle IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.public_profile(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_owner_profile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_profile(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_owner_profile(UUID) TO anon, authenticated;
