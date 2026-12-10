-- Only signed-in users may call get_my_blocks(); anon can no longer execute it.
revoke execute on function public.get_my_blocks() from public, anon;
grant execute on function public.get_my_blocks() to authenticated;
