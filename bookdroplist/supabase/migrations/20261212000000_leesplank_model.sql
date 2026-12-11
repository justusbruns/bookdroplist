-- Leesplank MVP data model (see SPEC). Additive: the code live before this
-- deploy keeps working. Existing tables map onto the spec:
--   lists      = List   (name = title, share_url = slug)
--   books      = Work   (+ openlibrary_work_id, the canonical match key)
--   list_books = Entry  (+ id, status, price, isbn, last_seen_at, added_by)

-- 1. Lists ---------------------------------------------------------------------

ALTER TABLE public.lists
  ADD COLUMN IF NOT EXISTS default_status TEXT NOT NULL DEFAULT 'have',
  ADD COLUMN IF NOT EXISTS edit_mode TEXT NOT NULL DEFAULT 'owner',
  ADD COLUMN IF NOT EXISTS location_kind TEXT NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS auto_kind TEXT;

ALTER TABLE public.lists
  ADD CONSTRAINT lists_default_status_check CHECK (default_status IN ('have','lend','sell','give','want')),
  ADD CONSTRAINT lists_edit_mode_check CHECK (edit_mode IN ('owner','anyone_with_link')),
  ADD CONSTRAINT lists_location_kind_check CHECK (location_kind IN ('private','public')),
  ADD CONSTRAINT lists_auto_kind_check CHECK (auto_kind IS NULL OR auto_kind IN ('have','want'));

-- One automatic "Heb ik" and one "Gezocht" list per user (Heb ik / Wil ik buttons)
CREATE UNIQUE INDEX IF NOT EXISTS lists_user_auto_kind_key
  ON public.lists (user_id, auto_kind) WHERE auto_kind IS NOT NULL;

-- Backfills below must not bump "laatst bijgewerkt"
ALTER TABLE public.lists DISABLE TRIGGER update_lists_updated_at;

-- Old purposes onto the new fields
UPDATE public.lists SET default_status = CASE purpose
    WHEN 'pickup' THEN 'give'
    WHEN 'borrowing' THEN 'lend'
    WHEN 'buying' THEN 'sell'
    WHEN 'searching' THEN 'want'
    WHEN 'minilibrary' THEN 'give'
    ELSE 'have' END;
UPDATE public.lists SET edit_mode = 'anyone_with_link', location_kind = 'public'
 WHERE purpose = 'minilibrary';

-- Public lists show an exact pin: carry exact coordinates over
UPDATE public.lists l SET public_latitude = e.latitude, public_longitude = e.longitude
  FROM public.list_exact_locations e
 WHERE e.list_id = l.id AND l.location_kind = 'public';

-- Private locations are stored rounded to a ~500 m grid, so no query or API can
-- ever reveal more. Enforced in the database, not only in the app.
CREATE OR REPLACE FUNCTION public.lists_round_private_location()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Lists created by the old app still send purpose = 'minilibrary'
  IF TG_OP = 'INSERT' AND NEW.purpose = 'minilibrary' THEN
    NEW.location_kind := 'public';
    NEW.edit_mode := 'anyone_with_link';
  END IF;

  IF NEW.location_kind = 'private' THEN
    -- 0.005 deg latitude ~ 555 m; 0.0075 deg longitude ~ 500 m at 52 N
    IF NEW.public_latitude IS NOT NULL THEN
      NEW.public_latitude := round(NEW.public_latitude / 0.005) * 0.005;
    END IF;
    IF NEW.public_longitude IS NOT NULL THEN
      NEW.public_longitude := round(NEW.public_longitude / 0.0075) * 0.0075;
    END IF;
    -- Clear the old exact_* columns if they still exist (phase B drops them)
    NEW := jsonb_populate_record(NEW, '{"exact_latitude": null, "exact_longitude": null}'::jsonb);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lists_round_private_location ON public.lists;
CREATE TRIGGER lists_round_private_location
  BEFORE INSERT OR UPDATE ON public.lists
  FOR EACH ROW EXECUTE FUNCTION public.lists_round_private_location();

-- Apply the rounding to what is already there
UPDATE public.lists SET public_latitude = public_latitude WHERE location_kind = 'private';
DELETE FROM public.list_exact_locations e USING public.lists l
 WHERE e.list_id = l.id AND l.location_kind = 'private';

ALTER TABLE public.lists ENABLE TRIGGER update_lists_updated_at;

-- 2. Works ---------------------------------------------------------------------

ALTER TABLE public.books ADD COLUMN IF NOT EXISTS openlibrary_work_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS books_openlibrary_work_id_key
  ON public.books (openlibrary_work_id) WHERE openlibrary_work_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_books_title_lower ON public.books (lower(title));
CREATE INDEX IF NOT EXISTS idx_books_author_lower ON public.books (lower(author));

-- 3. Entries -------------------------------------------------------------------

ALTER TABLE public.list_books
  ADD COLUMN IF NOT EXISTS id UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS status TEXT,
  ADD COLUMN IF NOT EXISTS price NUMERIC(8,2),
  ADD COLUMN IF NOT EXISTS isbn TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS added_by UUID REFERENCES public.users(id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE public.list_books
  ADD CONSTRAINT list_books_status_check CHECK (status IS NULL OR status IN ('have','lend','sell','give','want')),
  ADD CONSTRAINT list_books_price_check CHECK (price IS NULL OR price >= 0);
CREATE UNIQUE INDEX IF NOT EXISTS list_books_id_key ON public.list_books (id);
CREATE INDEX IF NOT EXISTS idx_list_books_book_id ON public.list_books (book_id);

-- Visitors may edit the contents of an anyone_with_link list (e.g. a minibieb)
DROP POLICY IF EXISTS "list_books_write_owner_or_minilibrary" ON public.list_books;
CREATE POLICY "list_books_write_owner_or_open" ON public.list_books
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_books.list_id
       AND (l.user_id = (SELECT auth.uid()) OR l.edit_mode = 'anyone_with_link' OR l.purpose = 'minilibrary')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_books.list_id
       AND (l.user_id = (SELECT auth.uid()) OR l.edit_mode = 'anyone_with_link' OR l.purpose = 'minilibrary')
  ));

-- 4. Users ---------------------------------------------------------------------

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS display_name TEXT;

-- 5. Requests ("Vraag aan") ----------------------------------------------------
-- The requester writes one line. The owner sees it with the requester's email;
-- the owner's own email is never exposed to the requester.

CREATE TABLE IF NOT EXISTS public.book_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES public.list_books(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  emailed_at TIMESTAMP WITH TIME ZONE,
  handled_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_book_requests_entry ON public.book_requests (entry_id);
CREATE INDEX IF NOT EXISTS idx_book_requests_requester ON public.book_requests (requester_id);

ALTER TABLE public.book_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "book_requests_insert_own" ON public.book_requests
  FOR INSERT TO authenticated
  WITH CHECK (requester_id = (SELECT auth.uid()));

CREATE POLICY "book_requests_select_requester_or_owner" ON public.book_requests
  FOR SELECT TO authenticated
  USING (
    requester_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.list_books lb JOIN public.lists l ON l.id = lb.list_id
       WHERE lb.id = book_requests.entry_id AND l.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "book_requests_update_owner" ON public.book_requests
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.list_books lb JOIN public.lists l ON l.id = lb.list_id
     WHERE lb.id = book_requests.entry_id AND l.user_id = (SELECT auth.uid())
  ));

REVOKE ALL ON public.book_requests FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.book_requests TO authenticated;

-- Requests on my lists, with the requester's email (users rows are otherwise private)
CREATE OR REPLACE FUNCTION public.my_incoming_requests()
RETURNS TABLE (
  id UUID, message TEXT, created_at TIMESTAMPTZ, handled_at TIMESTAMPTZ,
  requester_email TEXT, list_slug TEXT, list_name TEXT, book_title TEXT, status TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.id, r.message, r.created_at, r.handled_at, u.email,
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

-- 6. Search nearby ("The Book of Tea" -> 5 min fietsen) -------------------------
-- Runs as the caller, so RLS still applies. Only uses the public coordinates
-- (rounded for private lists). Distance: haversine; cycling at ~15 km/h.

CREATE OR REPLACE FUNCTION public.search_nearby(
  q TEXT,
  lat DOUBLE PRECISION DEFAULT NULL,
  lng DOUBLE PRECISION DEFAULT NULL,
  max_results INT DEFAULT 50
)
RETURNS TABLE (
  entry_id UUID, book_id UUID, title TEXT, author TEXT, cover_url TEXT,
  status TEXT, price NUMERIC, list_slug TEXT, list_name TEXT, location_kind TEXT,
  latitude DOUBLE PRECISION, longitude DOUBLE PRECISION, location_name TEXT,
  distance_km DOUBLE PRECISION, cycling_minutes INT
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH hits AS (
    SELECT lb.id AS entry_id, b.id AS book_id, b.title, b.author, b.cover_url,
           coalesce(lb.status, l.default_status) AS status, lb.price,
           l.share_url AS list_slug, l.name AS list_name, l.location_kind,
           l.public_latitude::double precision AS latitude,
           l.public_longitude::double precision AS longitude,
           coalesce(l.location_name, l.city) AS location_name
      FROM public.list_books lb
      JOIN public.books b ON b.id = lb.book_id
      JOIN public.lists l ON l.id = lb.list_id
     WHERE (b.title ILIKE '%' || q || '%' OR b.author ILIKE '%' || q || '%')
       AND l.public_latitude IS NOT NULL
       AND (coalesce(lb.status, l.default_status) IN ('lend','sell','give')
            OR (l.location_kind = 'public' AND coalesce(lb.status, l.default_status) <> 'want'))
  ), measured AS (
    SELECT h.*,
           CASE WHEN lat IS NULL OR lng IS NULL THEN NULL ELSE
             6371 * 2 * asin(sqrt(
               power(sin(radians(h.latitude - lat) / 2), 2) +
               cos(radians(lat)) * cos(radians(h.latitude)) *
               power(sin(radians(h.longitude - lng) / 2), 2)))
           END AS distance_km
      FROM hits h
  )
  SELECT m.*, CASE WHEN m.distance_km IS NULL THEN NULL
                   ELSE greatest(1, ceil(m.distance_km / 15.0 * 60))::int END
    FROM measured m
   ORDER BY m.distance_km NULLS LAST, m.title
   LIMIT least(coalesce(max_results, 50), 200);
$$;
GRANT EXECUTE ON FUNCTION public.search_nearby(TEXT, DOUBLE PRECISION, DOUBLE PRECISION, INT) TO anon, authenticated;
