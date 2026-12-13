-- A short note per book on a list ("aanrader!", "uitgeleend aan Sanne").
-- Owners and members change it; the existing list_books_update policy covers that.
alter table public.list_books add column if not exists note text;
alter table public.list_books add constraint list_books_note_length check (note is null or length(note) <= 280);
