# Dinkabalen Supabase publication foundation

Project: `dinkabalen-match-control` (`uiymcsbioevuyyoeirba`) · organization `qourts's Org` · `ap-southeast-1`.

**Status: protected Edge publisher v1 is deployed but not authorized or used. No Admin or Player Portal cloud integration is live.**

## Approved date and immutable fixture identity

- **Event date:** Saturday, December 5, 2026 (`2026-12-05`), Asia/Manila. Previous November 7 event date is superseded.
- **Operational schedule assumptions:** first serve 6:00 PM; Pickle Cave, Mabalacat; five courts; 67 existing matches.
- The fixture SHA-256 is tied to team slots, match identities and relative court times, **not the calendar date**. It remains stable when only the event date changes.
- The server validator **rejects** snapshots with a different event date. The published public reader likewise checks the expected date. A fresh, explicitly approved configuration update is required for any future reschedule.
- Protected `dinkabalen-publish` Edge Function **v2** was deployed with this configuration; zero users are allowlisted and zero snapshots have been published.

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

## Additional staged components

- Protected Edge Function `dinkabalen-publish` v1 is deployed with JWT verification, publisher allowlist check and client-side permission denial. No users are allowlisted.
- `supabase/manifest.json` pins the 30 team codes and 67 fixture IDs independently of the tournament date.
- `supabase/validate-snapshot.mjs` rejects invalid/missing data and unapproved public fields.
- `supabase/test-validate-snapshot.mjs` runs in GitHub Actions; local and CI validations passed.
- Three already-applied migration scripts are retained under `supabase/schema/`.
- Player Portal's separate `qourts/dinkabalen` draft PR #1 contains a tested read-only transport module, **not yet integrated into the live HTML**.
- Supabase tables currently contain **zero** published snapshots and **zero** approved publisher memberships.

## Before any activation

1. Enroll an appropriate Supabase Auth user, verify its identity, and explicitly authorize it in the private publisher allowlist. The secured server endpoint already exists but has **not passed a real authenticated publish test**. Secrets must never be embedded in HTML or GitHub.
2. Define a canonical snapshot contract and enforce it server-side: event ID, 67 known fixture IDs, 30 slots, 26 schedule validations, valid match states/scores, complete standings/semifinal dependencies, approved roster content, zero critical reviews.
3. Enforce monotonic publication revisions **atomically** on the server with a per-event lock/transaction and source-state digest. Reject stale, same-revision-different-data, and duplicate submissions; preserve audit evidence. The current table's unique revision alone is **not** a complete concurrency protocol.
4. Test Auth refusal, anonymous write refusal, role escalation, malformed score/roster, stale export, repeated publish, concurrent publishers, network loss and operator recovery. Test independent browser profiles.
5. Player Portal must show last verified revision; use the most recent approved snapshot; handle offline/network errors safely without silently implying fresh scores. Do not fetch or display rehearsal records.
6. Obtain tournament organizer approval and a rollback plan before changing `qourts/dinkabalen` or the authoritative scoring Admin.

## Operational warning

As of this update, the protected backend endpoint exists but is **not connected to the Admin or Player Portal**. GitHub Pages publication remains manual. Neither application has been changed and no cloud data has been published.
