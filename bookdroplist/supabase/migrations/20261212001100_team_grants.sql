-- New tables get every privilege by default: keep only what the policies of
-- list_members and list_invites are for (joining goes through join_list)
revoke all on public.list_members, public.list_invites from anon, authenticated;
grant select, delete on public.list_members to authenticated;
grant select, insert, update, delete on public.list_invites to authenticated;
