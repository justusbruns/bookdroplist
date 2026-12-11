-- Phase B: run only AFTER the Supabase Auth code is deployed.
-- Removes everything the old custom login and service-role setup needed.
-- Until this runs, the anon key can still update and delete any list.

-- Lists created by the old code between phase A and the deploy still have their
-- exact coordinates on the lists row: carry them over before dropping the columns.
INSERT INTO public.list_exact_locations (list_id, latitude, longitude)
SELECT id, exact_latitude, exact_longitude
  FROM public.lists
 WHERE exact_latitude IS NOT NULL AND exact_longitude IS NOT NULL
ON CONFLICT (list_id) DO UPDATE
  SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude;

ALTER TABLE public.lists
  DROP COLUMN IF EXISTS exact_latitude,
  DROP COLUMN IF EXISTS exact_longitude;

-- Open policies from the old setup (names as found in production and in the
-- original sql/schema.sql).
DROP POLICY IF EXISTS "Allow public read access on books" ON public.books;
DROP POLICY IF EXISTS "Allow public insert on books" ON public.books;
DROP POLICY IF EXISTS "Allow authenticated insert on books" ON public.books;

DROP POLICY IF EXISTS "Allow public read access on lists" ON public.lists;
DROP POLICY IF EXISTS "Allow public insert on lists" ON public.lists;
DROP POLICY IF EXISTS "Allow public update on lists" ON public.lists;
DROP POLICY IF EXISTS "Allow public delete on lists" ON public.lists;
DROP POLICY IF EXISTS "Users can create lists" ON public.lists;
DROP POLICY IF EXISTS "Users can update their own lists" ON public.lists;
DROP POLICY IF EXISTS "Users can delete their own lists" ON public.lists;

DROP POLICY IF EXISTS "Allow public read access on list_books" ON public.list_books;
DROP POLICY IF EXISTS "Allow public insert on list_books" ON public.list_books;
DROP POLICY IF EXISTS "Allow authenticated insert on list_books" ON public.list_books;
DROP POLICY IF EXISTS "Users can update their list_books" ON public.list_books;
DROP POLICY IF EXISTS "Users can delete their list_books" ON public.list_books;

DROP POLICY IF EXISTS "Allow user creation" ON public.users;
DROP POLICY IF EXISTS "Users can read their own data" ON public.users;

-- The custom magic-link tokens are replaced by Supabase Auth.
DROP TABLE IF EXISTS public.magic_links;

-- Grants: anon only reads the public catalog; nobody gets TRUNCATE, which
-- ignores RLS. Writes are further limited by the policies from phase A.
REVOKE ALL ON public.users, public.favorites FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.books, public.lists, public.list_books, public.list_exact_locations FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON public.books, public.lists, public.list_books, public.list_exact_locations,
     public.users, public.favorites FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.users FROM authenticated;
