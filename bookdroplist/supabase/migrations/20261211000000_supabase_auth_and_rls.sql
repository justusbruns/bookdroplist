-- Phase A of moving from the custom magic-link login + service-role key to
-- Supabase Auth + RLS. Everything here is additive: the old open policies stay
-- until phase B, so the code that is live before the deploy keeps working.

-- 1. Link Supabase Auth users to public.users ---------------------------------
-- public.users.id becomes the auth.users id. Existing accounts are matched on
-- email the first time that person logs in with Supabase Auth; ON UPDATE CASCADE
-- carries their lists and favorites along.

ALTER TABLE public.lists DROP CONSTRAINT lists_user_id_fkey,
  ADD CONSTRAINT lists_user_id_fkey FOREIGN KEY (user_id)
  REFERENCES public.users(id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE public.favorites DROP CONSTRAINT favorites_user_id_fkey,
  ADD CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id)
  REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE public.magic_links DROP CONSTRAINT magic_links_user_id_fkey,
  ADD CONSTRAINT magic_links_user_id_fkey FOREIGN KEY (user_id)
  REFERENCES public.users(id) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.email IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.users
     SET id = NEW.id
   WHERE email = lower(NEW.email)
     AND id <> NEW.id;

  INSERT INTO public.users (id, email)
  VALUES (NEW.id, lower(NEW.email))
  ON CONFLICT (email) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 2. Exact locations in their own table ----------------------------------------
-- Column-level hiding is fragile (select('*') breaks), so the private
-- coordinates move to a table whose RLS shows them only to the list owner, or
-- to everyone for mini libraries (a public book box, shown on the map).

CREATE TABLE IF NOT EXISTS public.list_exact_locations (
  list_id UUID PRIMARY KEY REFERENCES public.lists(id) ON DELETE CASCADE,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO public.list_exact_locations (list_id, latitude, longitude)
SELECT id, exact_latitude, exact_longitude
  FROM public.lists
 WHERE exact_latitude IS NOT NULL AND exact_longitude IS NOT NULL
ON CONFLICT (list_id) DO NOTHING;

ALTER TABLE public.list_exact_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exact_location_select_owner_or_minilibrary" ON public.list_exact_locations
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_exact_locations.list_id
       AND (l.purpose = 'minilibrary' OR l.user_id = (SELECT auth.uid()))
  ));

CREATE POLICY "exact_location_write_owner" ON public.list_exact_locations
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_exact_locations.list_id AND l.user_id = (SELECT auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_exact_locations.list_id AND l.user_id = (SELECT auth.uid())
  ));

REVOKE ALL ON public.list_exact_locations FROM anon, authenticated;
GRANT SELECT ON public.list_exact_locations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.list_exact_locations TO authenticated;

-- 3. The updated_at trigger must work for community edits ----------------------
-- Anyone logged in may edit a mini library's books, but only the owner may
-- update the list row, so the trigger runs as its owner.

ALTER FUNCTION public.update_parent_list_updated_at() SECURITY DEFINER;
ALTER FUNCTION public.update_parent_list_updated_at() SET search_path = public;

-- 4. RLS policies keyed on auth.uid() -------------------------------------------

CREATE POLICY "users_select_own" ON public.users
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "books_select_all" ON public.books
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "books_insert_authenticated" ON public.books
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Books are shared between lists: nobody may edit them, and only books that
-- no list uses any more may be deleted (orphan cleanup).
CREATE POLICY "books_delete_orphans" ON public.books
  FOR DELETE TO authenticated
  USING (NOT EXISTS (SELECT 1 FROM public.list_books lb WHERE lb.book_id = books.id));

CREATE POLICY "lists_select_all" ON public.lists
  FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "lists_insert_own" ON public.lists
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "lists_update_own" ON public.lists
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "lists_delete_own" ON public.lists
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "list_books_select_all" ON public.list_books
  FOR SELECT TO anon, authenticated
  USING (true);

-- The owner edits their list; mini libraries are community managed.
CREATE POLICY "list_books_write_owner_or_minilibrary" ON public.list_books
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_books.list_id
       AND (l.user_id = (SELECT auth.uid()) OR l.purpose = 'minilibrary')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.lists l
     WHERE l.id = list_books.list_id
       AND (l.user_id = (SELECT auth.uid()) OR l.purpose = 'minilibrary')
  ));

-- favorites already has "Users can manage their own favorites" on auth.uid().
