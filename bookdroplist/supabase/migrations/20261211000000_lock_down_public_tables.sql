-- Lock down every public table for the anon and authenticated roles.
--
-- The app uses its own magic-link login, not Supabase Auth, and every database
-- call goes through Next.js API routes with the service-role key (which bypasses
-- RLS). The anon key is public (NEXT_PUBLIC_SUPABASE_ANON_KEY), so anything the
-- anon role can do, anyone on the internet can do through the Supabase REST API.
--
-- Before this migration anyone could:
--   * read exact_latitude / exact_longitude of every list (private home locations)
--   * update or delete any list
--   * insert arbitrary books, lists and list_books rows
--
-- Apply this only AFTER the code that switches all API routes to the
-- service-role client is deployed; older code still reads via the anon key.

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

DROP POLICY IF EXISTS "Allow magic link creation" ON public.magic_links;
DROP POLICY IF EXISTS "Allow magic link verification" ON public.magic_links;
DROP POLICY IF EXISTS "Allow magic link updates" ON public.magic_links;

-- RLS stays enabled with no policies (deny all); revoking the grants as well
-- means a policy added by mistake later still exposes nothing.
REVOKE ALL ON public.books, public.lists, public.list_books, public.users,
  public.magic_links, public.favorites FROM anon, authenticated;
