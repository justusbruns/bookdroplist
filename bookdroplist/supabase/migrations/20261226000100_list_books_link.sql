-- A link per book on a list: a bookshop, a review, an interview, anything about
-- that book. Owners and members set it; the list_books_update policy covers that.
alter table public.list_books add column if not exists link_url text;
alter table public.list_books add column if not exists link_title text;
alter table public.list_books add constraint list_books_link_url_check
  check (link_url is null or (length(link_url) <= 500 and link_url ~ '^https?://'));
alter table public.list_books add constraint list_books_link_title_length
  check (link_title is null or length(link_title) <= 160);
