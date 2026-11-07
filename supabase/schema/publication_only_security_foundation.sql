-- Applied to Supabase project uiymcsbioevuyyoeirba on 2026-11-07.
-- Historical reference: already applied remotely. Do not run again as a new migration.
-- No tournament data or publication has been inserted.
create table public.player_publications (
  revision bigint primary key check (revision > 0),
  event_id text not null default 'dinkabalen-2026'
    check (event_id = 'dinkabalen-2026'),
  source_revision bigint not null check (source_revision >= 0),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  published_at timestamptz not null default now(),
  inserted_at timestamptz not null default now(),
  constraint snapshot_required_fields check (
    snapshot ?& array['results','roster','fixtures'] and
    jsonb_typeof(snapshot->'results') = 'object' and
    jsonb_typeof(snapshot->'roster') = 'object' and
    jsonb_typeof(snapshot->'fixtures') = 'array'
  )
);
comment on table public.player_publications is
  'Future verified read-only player releases. No production release is present until specifically approved and inserted by an authenticated server-side publisher.';
alter table public.player_publications enable row level security;
revoke all on table public.player_publications from public, anon, authenticated;
grant select on table public.player_publications to anon, authenticated;
create policy "Published snapshots are publicly readable"
  on public.player_publications for select to anon, authenticated
  using (true);

create schema if not exists match_control_private;
revoke all on schema match_control_private from public, anon, authenticated;
create table match_control_private.publisher_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default false,
  added_at timestamptz not null default now()
);
alter table match_control_private.publisher_members enable row level security;
revoke all on table match_control_private.publisher_members from public, anon, authenticated;
comment on table match_control_private.publisher_members is
  'Publisher allowlist for a future server-side publish function; empty by default, never exposed to client API.';
