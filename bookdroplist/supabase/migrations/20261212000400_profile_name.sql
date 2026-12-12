-- Profile: a user may set their own display name, and nothing else on their
-- users row. The name is shown to list owners next to a request.

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_display_name_length;
ALTER TABLE public.users ADD CONSTRAINT users_display_name_length
  CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 60);

GRANT UPDATE (display_name) ON public.users TO authenticated;

DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- Requests on my lists now carry the requester's name as well
DROP FUNCTION IF EXISTS public.my_incoming_requests();
CREATE FUNCTION public.my_incoming_requests()
RETURNS TABLE (
  id UUID, message TEXT, created_at TIMESTAMPTZ, handled_at TIMESTAMPTZ,
  requester_email TEXT, requester_name TEXT, list_slug TEXT, list_name TEXT, book_title TEXT, status TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.id, r.message, r.created_at, r.handled_at, u.email, u.display_name,
         l.share_url, l.name, b.title, coalesce(lb.status, l.default_status)
    FROM public.book_requests r
    JOIN public.list_books lb ON lb.id = r.entry_id
    JOIN public.lists l ON l.id = lb.list_id
    JOIN public.books b ON b.id = lb.book_id
    JOIN public.users u ON u.id = r.requester_id
   WHERE l.user_id = auth.uid()
   ORDER BY r.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.my_incoming_requests() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_incoming_requests() TO authenticated;
