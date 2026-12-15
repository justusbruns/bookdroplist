-- Sign-in links are sent by the send-login-link Edge Function (through
-- Resend, from mail.rangeur.com), not by Supabase's own mailer. This table
-- only counts what was sent, to keep the function from being used to flood
-- someone's inbox. Only the function (service role) reads or writes it.
CREATE TABLE IF NOT EXISTS public.login_link_sends (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_link_sends_email ON public.login_link_sends (email_hash, created_at);
CREATE INDEX IF NOT EXISTS login_link_sends_time ON public.login_link_sends (created_at);
ALTER TABLE public.login_link_sends ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_link_sends FROM anon, authenticated;

-- Count a link to be sent, unless that address or the whole site has had
-- too many lately: true when it may be sent
CREATE OR REPLACE FUNCTION public.count_login_link(p_email_hash TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.login_link_sends WHERE created_at < now() - interval '1 day';
  IF (SELECT count(*) FROM public.login_link_sends WHERE email_hash = p_email_hash AND created_at > now() - interval '1 hour') >= 5
     OR (SELECT count(*) FROM public.login_link_sends WHERE created_at > now() - interval '1 hour') >= 300 THEN
    RETURN FALSE;
  END IF;
  INSERT INTO public.login_link_sends (email_hash) VALUES (p_email_hash);
  RETURN TRUE;
END $$;
REVOKE ALL ON FUNCTION public.count_login_link(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_login_link(TEXT) TO service_role;
