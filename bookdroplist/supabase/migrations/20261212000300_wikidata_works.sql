-- Wikidata work ids on books. A book row keeps the title as printed (Dutch
-- edition, say); wikidata_qid groups translations of the same work, and
-- work_labels (the title in other languages) lets a search for
-- "Der Zauberberg" find a Dutch "De Toverberg".

ALTER TABLE public.books
  ADD COLUMN IF NOT EXISTS wikidata_qid TEXT CHECK (wikidata_qid ~ '^Q[0-9]+$'),
  ADD COLUMN IF NOT EXISTS work_labels TEXT CHECK (length(work_labels) <= 2000),
  ADD COLUMN IF NOT EXISTS wikidata_checked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS books_wikidata_qid_idx ON public.books (wikidata_qid);

-- Filled in by the app after a list is saved. Only sets what is still empty,
-- so it cannot overwrite an earlier match.
CREATE OR REPLACE FUNCTION public.set_work_wikidata(p_book_id UUID, p_qid TEXT, p_labels TEXT)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.books
     SET wikidata_qid = CASE WHEN p_qid ~ '^Q[0-9]+$' THEN p_qid END,
         work_labels = left(p_labels, 2000),
         wikidata_checked_at = now()
   WHERE id = p_book_id
     AND wikidata_qid IS NULL
     AND (wikidata_checked_at IS NULL OR wikidata_checked_at < now() - interval '30 days');
$$;
REVOKE ALL ON FUNCTION public.set_work_wikidata(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_work_wikidata(UUID, TEXT, TEXT) TO authenticated;

-- Search also matches the work's title in other languages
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
     WHERE (b.title ILIKE '%' || q || '%' OR b.author ILIKE '%' || q || '%'
            OR b.work_labels ILIKE '%' || q || '%')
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
