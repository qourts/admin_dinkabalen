# Dinkabalen Supabase publication foundation

Project: `dinkabalen-match-control` (`uiymcsbioevuyyoeirba`) · organization `qourts's Org` · `ap-southeast-1`.

**Status: database foundation only. Not activated as a score source, publisher or website backend.**

## Intent

- Match Control Admin remains the sole **offline-first source of editable results** on the designated operator device until a separate release is approved.
- Supabase is for **approved, immutable public snapshots**. Never write individual in-progress results directly from a public browser.
- Public Player Portal remains GitHub Pages with the existing static schedule/results until its Supabase integration passes a full regression and explicit approval.
- No actual tournament results, rosters, accounts or keys were imported during setup.

## Schema deployed

`public.player_publications`: append-only by database privilege for ordinary API users; positive unique revision, source revision, SHA-256 source digest, required snapshot objects `results`, `roster`, `fixtures`, published/inserted timestamps.

`match_control_private.publisher_members`: private Auth-linked allowlist, initially **empty**, RLS enabled, no client grants or policies.

See `supabase/schema/publication_only_security_foundation.sql` for the exact already-applied SQL. **Do not reapply as a new migration** to this live project.

## Verified security state

- Project active/healthy, PostgreSQL 17 in Singapore.
- Public and private tables both have RLS enabled.
- `anon` and `authenticated`: SELECT only on published snapshots; no INSERT/UPDATE/DELETE. Private schema inaccessible to `anon`.
- Private publisher allowlist has no entries; player publications table has **zero** entries.
- Security advisor reported one **INFO**: private allowlist has RLS enabled and no policy, intentionally denying direct client access. This is expected, not a request to add a permissive policy.

## Before any activation

1. Create a distinct authenticated publisher identity and a least-privilege, server-side-only publishing endpoint. Authorize by verified Auth user ID against the private allowlist, not user-editable metadata. Secrets must never be embedded in HTML or GitHub.
2. Define a canonical snapshot contract and enforce it server-side: event ID, 67 known fixture IDs, 30 slots, 26 schedule validations, valid match states/scores, complete standings/semifinal dependencies, approved roster content, zero critical reviews.
3. Enforce monotonic publication revisions **atomically** on the server with a per-event lock/transaction and source-state digest. Reject stale, same-revision-different-data, and duplicate submissions; preserve audit evidence. The current table's unique revision alone is **not** a complete concurrency protocol.
4. Test Auth refusal, anonymous write refusal, role escalation, malformed score/roster, stale export, repeated publish, concurrent publishers, network loss and operator recovery. Test independent browser profiles.
5. Player Portal must show last verified revision; use the most recent approved snapshot; handle offline/network errors safely without silently implying fresh scores. Do not fetch or display rehearsal records.
6. Obtain tournament organizer approval and a rollback plan before changing `qourts/dinkabalen` or the authoritative scoring Admin.

## Operational warning

As of this setup, Supabase is **not connected to the Admin or Player Portal**. GitHub Pages publication remains manual. The foundation itself has no impact on the existing local scoring system.
