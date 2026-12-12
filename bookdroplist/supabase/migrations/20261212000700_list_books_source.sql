-- The source belongs to each book, not the list: one list can hold books
-- from several articles, photos and scans
alter table public.list_books
  add column if not exists source_url text,
  add column if not exists source_title text;
alter table public.list_books
  add constraint list_books_source_url_format check (source_url is null or (source_url ~ '^https?://' and length(source_url) <= 2000)),
  add constraint list_books_source_title_length check (source_title is null or length(source_title) <= 200);
comment on column public.list_books.source_url is 'The web page this book on this list came from (an article, a list), if any';
comment on column public.list_books.source_title is 'Title of that page';
