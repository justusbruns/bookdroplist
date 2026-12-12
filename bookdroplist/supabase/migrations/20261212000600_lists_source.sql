-- Where a list's books came from, when it was made from a web page
alter table public.lists
  add column if not exists source_url text,
  add column if not exists source_title text;
alter table public.lists
  add constraint lists_source_url_format check (source_url is null or (source_url ~ '^https?://' and length(source_url) <= 2000)),
  add constraint lists_source_title_length check (source_title is null or length(source_title) <= 200);
comment on column public.lists.source_url is 'Where the books came from when the list was made from a web page';
comment on column public.lists.source_title is 'Title of that page';
