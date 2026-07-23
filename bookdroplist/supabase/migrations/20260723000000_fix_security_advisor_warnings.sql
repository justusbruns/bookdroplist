-- Fix Supabase Security & Performance Advisor findings

-- 1. RLS was disabled on users and magic_links (security ERROR:
--    "RLS Disabled in Public"). Both tables hold sensitive data (emails,
--    login tokens) and are only accessed server-side via the service role,
--    which bypasses RLS. Enabling RLS with no policies blocks all
--    anon/authenticated access.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.magic_links ENABLE ROW LEVEL SECURITY;

-- 2. Functions had a mutable search_path (security WARN:
--    "Function Search Path Mutable"). Pin it so they cannot be hijacked
--    by objects in other schemas.
ALTER FUNCTION public.update_parent_list_updated_at() SET search_path = 'public';
ALTER FUNCTION public.update_updated_at() SET search_path = 'public';
ALTER FUNCTION public.update_updated_at_column() SET search_path = 'public';

-- 3. Policy re-evaluated auth.uid() per row (performance WARN:
--    "Auth RLS Initialization Plan"). Wrap in a subselect so it is
--    evaluated once per query.
DROP POLICY IF EXISTS "Users can manage their own favorites" ON public.favorites;
CREATE POLICY "Users can manage their own favorites" ON public.favorites
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- 4. Unindexed foreign keys (performance INFO: "Unindexed Foreign Keys").
CREATE INDEX IF NOT EXISTS idx_favorites_list_id ON public.favorites (list_id);
CREATE INDEX IF NOT EXISTS idx_magic_links_user_id ON public.magic_links (user_id);
CREATE INDEX IF NOT EXISTS idx_lists_user_id ON public.lists (user_id);
CREATE INDEX IF NOT EXISTS idx_list_books_book_id ON public.list_books (book_id);
