-- Find or create a work (book) by its Open Library work id. Books are shared
-- between lists and not editable through RLS; this function only ever fills
-- in a missing work id or cover, never changes existing data.
CREATE OR REPLACE FUNCTION public.upsert_work(
  p_work_id TEXT,
  p_title TEXT,
  p_author TEXT,
  p_cover_url TEXT DEFAULT NULL,
  p_publication_year INT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
  v_author TEXT := coalesce(nullif(trim(p_author), ''), 'Onbekend');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;
  IF nullif(trim(p_title), '') IS NULL THEN
    RAISE EXCEPTION 'title required';
  END IF;

  IF p_work_id IS NOT NULL THEN
    SELECT id INTO v_id FROM public.books WHERE openlibrary_work_id = p_work_id;
    IF v_id IS NOT NULL THEN
      UPDATE public.books SET cover_url = coalesce(cover_url, p_cover_url) WHERE id = v_id;
      RETURN v_id;
    END IF;
  END IF;

  SELECT id INTO v_id FROM public.books
   WHERE lower(title) = lower(trim(p_title)) AND lower(author) = lower(v_author)
   ORDER BY (openlibrary_work_id IS NULL) LIMIT 1;
  IF v_id IS NOT NULL THEN
    UPDATE public.books
       SET openlibrary_work_id = coalesce(openlibrary_work_id, p_work_id),
           cover_url = coalesce(cover_url, p_cover_url),
           publication_year = coalesce(publication_year, p_publication_year)
     WHERE id = v_id;
    RETURN v_id;
  END IF;

  INSERT INTO public.books (title, author, cover_url, publication_year, openlibrary_work_id)
  VALUES (trim(p_title), v_author, p_cover_url, p_publication_year, p_work_id)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_work(TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_work(TEXT, TEXT, TEXT, TEXT, INT) TO authenticated;
