-- Dinkabalen 2026 (December 5) · Match Control database.
-- Run once in the Supabase SQL editor of the Dinkabalen project (safe to run again: it only adds or replaces).
-- Tables are closed to the public. Players read through dk_public_state_v1 only; every write goes through
-- an admin-only function that checks the signed-in account against dk_admins and records it in dk_activity.

-- ------------------------------------------------------------------ tables
create table if not exists public.dk_admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  email    text not null,
  role     text not null default 'scorer' check (role in ('owner', 'scorer')),
  added_at timestamptz not null default now()
);

create table if not exists public.dk_results (
  match_id   text primary key,
  status     text not null check (status in ('scheduled', 'live', 'completed')),
  score_a    int check (score_a between 0 and 99),
  score_b    int check (score_b between 0 and 99),
  teams      text[] check (teams is null or cardinality(teams) = 2),
  decision   jsonb,
  version    int not null default 1,
  updated_at timestamptz not null default now(),
  updated_by text
);
-- Team of 6 lineup: {"a": [...], "b": [...]}, each side's six roster slots (0-5) as
-- Pair 1 even, Pair 1 odd, Pair 2 even, Pair 2 odd, Pair 3 even, Pair 3 odd.
alter table public.dk_results add column if not exists lineup jsonb;
-- Team of 6 pair scores: [[a, b], [a, b]], the board score when Pair 1 and when Pair 2 came off (either may be null).
-- Pair 3 ends at the final score, so each pair's own points are the differences.
alter table public.dk_results add column if not exists relay jsonb;

create table if not exists public.dk_teams (
  code       text primary key,
  name       text,
  players    text[] not null default '{}',
  version    int not null default 1,
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists public.dk_activity (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  actor  text not null,
  kind   text not null check (kind in ('score', 'team', 'clear')),
  ref    text,
  before jsonb,
  after  jsonb,
  reason text
);

alter table public.dk_admins   enable row level security;
alter table public.dk_results  enable row level security;
alter table public.dk_teams    enable row level security;
alter table public.dk_activity enable row level security;

-- ------------------------------------------------------------------ who is an admin
create or replace function public.dk_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dk_admins where user_id = auth.uid());
$$;

create or replace function public.dk_my_access_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', email, 'role', role) from public.dk_admins where user_id = auth.uid();
$$;

-- Admins read the tables directly (this also feeds the live push); nobody writes them directly.
revoke all on table public.dk_admins, public.dk_results, public.dk_teams, public.dk_activity from anon, authenticated;
grant select on table public.dk_results, public.dk_teams, public.dk_activity to authenticated;

drop policy if exists dk_results_admin_read on public.dk_results;
create policy dk_results_admin_read on public.dk_results for select to authenticated using ((select public.dk_is_admin()));
drop policy if exists dk_teams_admin_read on public.dk_teams;
create policy dk_teams_admin_read on public.dk_teams for select to authenticated using ((select public.dk_is_admin()));
drop policy if exists dk_activity_admin_read on public.dk_activity;
create policy dk_activity_admin_read on public.dk_activity for select to authenticated using ((select public.dk_is_admin()));

-- ------------------------------------------------------------------ record a match
-- p_version is the version the screen last saw (0 = no record yet). A different version means someone
-- else saved first: the call is refused with DK_CONFLICT and nothing changes.
drop function if exists public.dk_save_result_v1(text, text, int[], text[], text, int, text); -- the version before lineups
drop function if exists public.dk_save_result_v1(text, text, int[], text[], text, int, text, jsonb); -- the version before pair scores
create or replace function public.dk_save_result_v1(
  p_match text, p_status text, p_score int[], p_teams text[], p_decision text, p_version int, p_reason text default null,
  p_lineup jsonb default null, p_relay jsonb default '"keep"'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.dk_results%rowtype;
  v_found boolean;
  v_email text := coalesce(auth.jwt() ->> 'email', 'unknown');
  v_score int[] := case when p_status = 'scheduled' then null else p_score end;
  v_relay jsonb;
  v_dec jsonb;
  v_new jsonb;
begin
  if not public.dk_is_admin() then raise exception 'DK_FORBIDDEN' using errcode = '42501'; end if;
  -- The 42 match codes of the official schedule (the Admin's SCHEDULE), nothing else.
  if p_match is null or not (p_match = any (array[
    'A-1A v A-2A', 'A-3A v A-4A', 'A-1B v A-2B', 'A-3B v A-4B', 'R-1 v R-2', 'R-3 v R-4',
    'L-1A v L-2A', 'L-3A v L-4A', 'L-1B v L-2B', 'L-3B v L-4B', 'A-2A v A-4A', 'A-1A v A-3A',
    'A-2B v A-4B', 'A-1B v A-3B', 'R-1 v R-3', 'R-2 v R-4', 'L-2A v L-4A', 'L-1A v L-3A',
    'L-2B v L-4B', 'L-1B v L-3B', 'A-1A v A-4A', 'A-2A v A-3A', 'A-1B v A-4B', 'A-2B v A-3B',
    'R-1 v R-4', 'R-2 v R-3', 'L-1A v L-4A', 'L-2A v L-3A', 'L-1B v L-4B', 'L-2B v L-3B',
    'A-SF1', 'A-SF2', 'R-SF1', 'R-SF2', 'L-SF1', 'L-SF2',
    'A-BRONZE', 'A-CHAMPIONSHIP', 'L-BRONZE', 'L-CHAMPIONSHIP', 'R-CHAMPIONSHIP', 'R-BRONZE'])) then raise exception 'DK_BAD_MATCH'; end if;
  if p_status is null or p_status not in ('scheduled', 'live', 'completed') then raise exception 'DK_BAD_STATUS'; end if;
  if v_score is not null and (cardinality(v_score) <> 2 or v_score[1] is null or v_score[2] is null
      or v_score[1] not between 0 and 99 or v_score[2] not between 0 and 99) then raise exception 'DK_BAD_SCORE'; end if;
  if p_status = 'completed' and (v_score is null or v_score[1] = v_score[2]) then raise exception 'DK_BAD_FINAL'; end if;
  if p_teams is not null and (cardinality(p_teams) <> 2 or p_teams[1] = p_teams[2]
      or p_teams[1] !~ '^[ALR]-[1-4][AB]?$' or p_teams[2] !~ '^[ALR]-[1-4][AB]?$'
      or left(p_teams[1], 1) <> left(p_match, 1) or left(p_teams[2], 1) <> left(p_match, 1)) then raise exception 'DK_BAD_TEAMS'; end if;
  -- A lineup only for Team of 6, and on each side every player exactly once.
  if p_lineup is not null and (left(p_match, 1) <> 'R' or exists (select 1 from unnest(array['a', 'b']) as side where
      case when jsonb_typeof(p_lineup -> side) = 'array'
        then (select array_agg(e order by e) from jsonb_array_elements_text(p_lineup -> side) as e) end
      is distinct from array['0', '1', '2', '3', '4', '5'])) then raise exception 'DK_BAD_LINEUP'; end if;

  select * into v_old from public.dk_results where match_id = p_match for update;
  v_found := found;
  if coalesce(v_old.version, 0) <> coalesce(p_version, 0) then raise exception 'DK_CONFLICT'; end if;

  -- Pair scores. A screen that predates them sends no p_relay ("keep"): the saved ones stay as they are.
  v_relay := case when p_status = 'scheduled' then null
                  when p_relay is not distinct from '"keep"'::jsonb then v_old.relay
                  when jsonb_typeof(p_relay) = 'null' then null else p_relay end;
  -- Only for Team of 6: two entries, each null or [a, b] with whole numbers 0-99,
  -- never going down from Pair 1 to Pair 2 to the final on either side.
  if v_relay is not null and (left(p_match, 1) <> 'R' or jsonb_typeof(v_relay) <> 'array' or jsonb_array_length(v_relay) <> 2
      or exists (select 1 from jsonb_array_elements(v_relay) as e where jsonb_typeof(e) <> 'null' and not (
        jsonb_typeof(e) = 'array' and jsonb_array_length(e) = 2
        and jsonb_typeof(e -> 0) = 'number' and jsonb_typeof(e -> 1) = 'number'
        and (e ->> 0) ~ '^[0-9]{1,2}$' and (e ->> 1) ~ '^[0-9]{1,2}$'))
      or exists (select 1 from generate_series(0, 1) as i where
        (v_relay -> 0 ->> i)::int > (v_relay -> 1 ->> i)::int
        or (v_relay -> 0 ->> i)::int > v_score[i + 1]
        or (v_relay -> 1 ->> i)::int > v_score[i + 1])) then raise exception 'DK_BAD_RELAY'; end if;
  if v_relay is not null and not exists (select 1 from jsonb_array_elements(v_relay) as e where jsonb_typeof(e) <> 'null') then v_relay := null; end if;

  if v_found and v_old.status = 'completed' and coalesce(btrim(p_reason), '') = ''
     and (p_status <> 'completed' or v_score is distinct from array[v_old.score_a, v_old.score_b] or p_teams is distinct from v_old.teams
          or p_lineup is distinct from v_old.lineup or v_relay is distinct from v_old.relay)
    then raise exception 'DK_REASON_REQUIRED'; end if;

  v_dec := case
    when nullif(btrim(p_decision), '') is null then null
    when v_found and v_old.decision ->> 'note' = left(btrim(p_decision), 200) then v_old.decision
    else jsonb_build_object('note', left(btrim(p_decision), 200),
                            'at', to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD"T"HH24:MI:SS"+08:00"')) end;

  if p_status = 'scheduled' and p_teams is null and p_lineup is null then
    delete from public.dk_results where match_id = p_match;
    v_new := null;
  else
    insert into public.dk_results as r (match_id, status, score_a, score_b, teams, decision, lineup, relay, version, updated_at, updated_by)
    values (p_match, p_status, v_score[1], v_score[2], p_teams, v_dec,
            case when p_lineup is not null then jsonb_build_object('a', p_lineup -> 'a', 'b', p_lineup -> 'b') end, v_relay, 1, now(), v_email)
    on conflict (match_id) do update set status = excluded.status, score_a = excluded.score_a, score_b = excluded.score_b,
      teams = excluded.teams, decision = excluded.decision, lineup = excluded.lineup, relay = excluded.relay,
      version = r.version + 1, updated_at = now(), updated_by = excluded.updated_by
    returning to_jsonb(r) into v_new;
  end if;

  insert into public.dk_activity (actor, kind, ref, before, after, reason)
  values (v_email, 'score', p_match, case when v_found then to_jsonb(v_old) end, v_new, nullif(left(btrim(p_reason), 300), ''));
  return v_new;
end $$;

-- ------------------------------------------------------------------ team name and players
-- Active and Leisure teams have 2 players, Team of 6 teams have 6: all filled in, or all blank.
create or replace function public.dk_save_team_v1(
  p_code text, p_name text, p_players text[], p_version int, p_reason text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.dk_teams%rowtype;
  v_found boolean;
  v_email text := coalesce(auth.jwt() ->> 'email', 'unknown');
  v_n int := case when p_code like 'R-%' then 6 else 2 end;
  v_players text[];
  v_name text := nullif(btrim(p_name), '');
  v_filled int;
  v_new jsonb;
begin
  if not public.dk_is_admin() then raise exception 'DK_FORBIDDEN' using errcode = '42501'; end if;
  if p_code is null or p_code !~ '^([AL]-[1-4][AB]|R-[1-4])$' then raise exception 'DK_BAD_TEAM'; end if;
  if p_players is null or cardinality(p_players) <> v_n then raise exception 'DK_BAD_PLAYERS'; end if;
  select array_agg(coalesce(btrim(x), '') order by i) into v_players from unnest(p_players) with ordinality as t(x, i);
  select count(*) filter (where x <> '') into v_filled from unnest(v_players) as x;
  if v_filled not in (0, v_n) then raise exception 'DK_BAD_PLAYERS'; end if;
  if exists (select 1 from unnest(v_players) as x where char_length(x) > 80 or x ~ '[<>[:cntrl:]]')
     or (v_name is not null and (char_length(v_name) > 80 or v_name ~ '[<>[:cntrl:]]')) then raise exception 'DK_BAD_NAME'; end if;

  select * into v_old from public.dk_teams where code = p_code for update;
  v_found := found;
  if coalesce(v_old.version, 0) <> coalesce(p_version, 0) then raise exception 'DK_CONFLICT'; end if;

  insert into public.dk_teams as r (code, name, players, version, updated_at, updated_by)
  values (p_code, v_name, v_players, 1, now(), v_email)
  on conflict (code) do update set name = excluded.name, players = excluded.players, version = r.version + 1,
    updated_at = now(), updated_by = excluded.updated_by
  returning to_jsonb(r) into v_new;

  insert into public.dk_activity (actor, kind, ref, before, after, reason)
  values (v_email, 'team', p_code, case when v_found then to_jsonb(v_old) end, v_new, nullif(left(btrim(p_reason), 300), ''));
  return v_new;
end $$;

-- ------------------------------------------------------------------ clear every result (owners; for after a rehearsal)
-- Team names and players stay. The cleared results are kept in the activity log.
create or replace function public.dk_clear_results_v1(p_confirm text, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
  v_snap jsonb;
begin
  if not exists (select 1 from public.dk_admins where user_id = auth.uid() and role = 'owner') then raise exception 'DK_FORBIDDEN' using errcode = '42501'; end if;
  if p_confirm is distinct from 'RESET' or coalesce(btrim(p_reason), '') = '' then raise exception 'DK_CONFIRM_REQUIRED'; end if;
  -- "where true": Supabase's safeupdate guard refuses a DELETE with no WHERE, even inside a function
  with d as (delete from public.dk_results where true returning *)
  select count(*), coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) into v_n, v_snap from d;
  insert into public.dk_activity (actor, kind, ref, before, after, reason)
  values (coalesce(auth.jwt() ->> 'email', 'unknown'), 'clear', 'all results', v_snap, null, left(btrim(p_reason), 300));
  return v_n;
end $$;

-- ------------------------------------------------------------------ what players see
-- Results and rosters in the same shape as the portal's RESULTS and ROSTER. Never who saved what.
create or replace function public.dk_public_state_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'revision', coalesce((select max(id) from public.dk_activity), 0),
    'at', (select max(at) from public.dk_activity),
    'results', coalesce((select jsonb_object_agg(match_id, jsonb_strip_nulls(jsonb_build_object(
        'status', status,
        'score', case when score_a is not null and score_b is not null then jsonb_build_array(score_a, score_b) end,
        'teams', to_jsonb(teams),
        'decision', decision,
        'lineup', case when status <> 'scheduled' then lineup end, -- hidden until the start, so opponents can't plan against it
        'relay', relay))) from public.dk_results), '{}'::jsonb),
    'roster', coalesce((select jsonb_object_agg(code, jsonb_strip_nulls(jsonb_build_object(
        'name', name, 'players', to_jsonb(players)))) from public.dk_teams), '{}'::jsonb));
$$;

-- The portal asks this every few seconds (a few bytes) and reads dk_public_state_v1 only when the number changes.
create or replace function public.dk_public_revision_v1() returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(max(id), 0) from public.dk_activity;
$$;

-- ------------------------------------------------------------------ who may call what
revoke execute on function public.dk_is_admin(), public.dk_my_access_v1(),
  public.dk_save_result_v1(text, text, int[], text[], text, int, text, jsonb, jsonb),
  public.dk_save_team_v1(text, text, text[], int, text),
  public.dk_clear_results_v1(text, text),
  public.dk_public_state_v1(), public.dk_public_revision_v1() from public, anon, authenticated;
grant execute on function public.dk_is_admin(), public.dk_my_access_v1(),
  public.dk_save_result_v1(text, text, int[], text[], text, int, text, jsonb, jsonb),
  public.dk_save_team_v1(text, text, text[], int, text),
  public.dk_clear_results_v1(text, text) to authenticated;
grant execute on function public.dk_public_state_v1(), public.dk_public_revision_v1() to anon, authenticated;

-- ------------------------------------------------------------------ live push to Match Control screens
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dk_results') then
    alter publication supabase_realtime add table public.dk_results;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dk_teams') then
    alter publication supabase_realtime add table public.dk_teams;
  end if;
end $$;
