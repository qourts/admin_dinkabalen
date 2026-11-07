-- Applied remotely as append_only_publication_api_privileges on 2026-11-07.
-- The privileged Edge publisher only receives SELECT and INSERT access.
revoke update, delete on table public.player_publications from service_role;
grant select, insert on table public.player_publications to service_role;