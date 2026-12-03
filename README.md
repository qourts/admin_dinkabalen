# Dinkabalen 2026 · Admin source

Organizers only. Keep this repository private and do not turn on GitHub Pages for it.

Scoring on the day happens in **Match Control**, which is part of the player portal:
`https://qourts.github.io/dinkabalen/qourtsadmin/` (sign-in required, results stored in Supabase).
First-time setup: [supabase/SETUP.md](supabase/SETUP.md).

- `index.html` is the master Admin. It holds the format, schedule and ranking rules, and the builder reads it.
  Opened in a browser it is also the offline console: if the internet fails, import the latest backup from
  Match Control (**Matches → Import or restore a backup**) and keep scoring there.
- `build-player-portal.mjs` builds `../player-portal/index.html` and `../player-portal/qourtsadmin/engine.js` from `index.html`.
- `player-shell.mjs` is the portal's look (navy and lime, bottom tab bar). The builder needs it beside it.
- `supabase/dinkabalen-setup.sql` is the database: tables, access rules and the functions Match Control calls.

## Rebuild after changing the format or schedule (needs Node.js)

Run from this folder:

    node build-player-portal.mjs --schedule-only index.html ../player-portal/index.html

This writes the portal and Match Control's `engine.js` together, so both use the same rules. Then push the `player-portal` repository.
If a match code changes, update the list of match codes in `supabase/dinkabalen-setup.sql` too and run it again.
