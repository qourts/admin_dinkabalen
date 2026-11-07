-- Applied remotely as restricted_server_publisher_lookup on 2026-11-07.
-- Historical reference only; do not reapply to the same project.
create function public.is_dinkabalen_publisher(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (
  select 1 from match_control_private.publisher_members as m
  where m.user_id = p_user_id and m.active = true
); $$;
revoke all on function public.is_dinkabalen_publisher(uuid) from public, anon, authenticated;
grant execute on function public.is_dinkabalen_publisher(uuid) to service_role;