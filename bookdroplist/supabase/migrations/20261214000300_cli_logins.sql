-- Logging in from the command line. The CLI asks for an ordinary magic link
-- whose way back is /api/auth/verify?next=/cli/<code>. When the link is
-- opened (on any device), the site does not log that browser in: it hands the
-- one-time credential from the link to the waiting CLI, which turns it into a
-- session of its own. Only the CLI knows the secret to collect it.
--
-- Nobody reads or writes the table directly; three functions do, and a row
-- lives at most 15 minutes.

CREATE TABLE IF NOT EXISTS public.cli_logins (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9]{24,64}$'),
  secret_hash TEXT NOT NULL CHECK (secret_hash ~ '^[0-9a-f]{64}$'),
  -- 'code' (PKCE) or 'token_hash:<otp type>'
  kind TEXT,
  credential TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.cli_logins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cli_logins FROM anon, authenticated;

-- The CLI starts waiting: a random code (in the link) and the SHA-256 of a secret (kept by the CLI)
CREATE OR REPLACE FUNCTION public.start_cli_login(p_code TEXT, p_secret_hash TEXT)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.cli_logins WHERE created_at < now() - interval '15 minutes';
  INSERT INTO public.cli_logins (code, secret_hash) VALUES (p_code, lower(p_secret_hash));
END $$;

-- The site hands over what the magic link carried; once only, within 15 minutes
CREATE OR REPLACE FUNCTION public.deliver_cli_login(p_code TEXT, p_kind TEXT, p_credential TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_kind IS NULL OR NOT (p_kind = 'code' OR p_kind ~ '^token_hash:[a-z_]{3,20}$') OR length(coalesce(p_credential, '')) NOT BETWEEN 8 AND 512 THEN
    RETURN FALSE;
  END IF;
  UPDATE public.cli_logins
     SET kind = p_kind, credential = p_credential
   WHERE code = p_code AND credential IS NULL AND created_at > now() - interval '15 minutes';
  RETURN FOUND;
END $$;

-- The CLI collects it with its secret; the row is gone afterwards
CREATE OR REPLACE FUNCTION public.claim_cli_login(p_code TEXT, p_secret TEXT)
RETURNS TABLE (kind TEXT, credential TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
    WITH taken AS (
      DELETE FROM public.cli_logins c
       WHERE c.code = p_code
         AND c.credential IS NOT NULL
         AND c.created_at > now() - interval '15 minutes'
         AND c.secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
      RETURNING c.kind, c.credential
    )
    SELECT taken.kind, taken.credential FROM taken;
END $$;

REVOKE ALL ON FUNCTION public.start_cli_login(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.deliver_cli_login(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_cli_login(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_cli_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deliver_cli_login(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_cli_login(TEXT, TEXT) TO anon, authenticated;
