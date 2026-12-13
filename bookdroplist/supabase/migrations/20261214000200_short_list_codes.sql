-- Lists from before short codes have a UUID as their code. Give them a short
-- one like the rest; the old code keeps working and sends you to the new one.
ALTER TABLE public.lists ADD COLUMN IF NOT EXISTS legacy_share_url TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS lists_legacy_share_url_key ON public.lists (legacy_share_url) WHERE legacy_share_url IS NOT NULL;

DO $$
DECLARE
  r record;
  code text;
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
BEGIN
  FOR r IN SELECT id, share_url FROM public.lists WHERE length(share_url) = 36 LOOP
    LOOP
      SELECT string_agg(substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 31), 1), '')
        INTO code FROM generate_series(1, 10);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.lists WHERE share_url = code);
    END LOOP;
    UPDATE public.lists SET legacy_share_url = r.share_url, share_url = code WHERE id = r.id;
  END LOOP;
END $$;
