# Dinkabalen 2026 — Qourts Match Control Admin

**Private repository. Offline-first tournament operations. Do not enable public Admin hosting.**

This repository contains a standalone five-court control room built as a presentation layer over the organizer's stabilized v2 results engine. The protected, unchanged source is `baseline/Dinkabalen-Portal.stabilized.html`.

## Contents

- `index.html` — offline Match Control Admin (control board, scoring, status management, standings, backup/import, committee qualification, audit history, verified export).
- `src/admin-ui.js` and `src/admin-ui.css` — separated presentation source. No duplicate scoring engine.
- `scripts/build-admin.mjs` — reproducibly regenerate Admin HTML from the canonical baseline and source files.
- `scripts/build-readonly-player.mjs` — remove private operator functionality from a publication artifact.
- `scripts/sanitize-publication.mjs` — convert an Admin-verified export into a public read-only `index.html`, checking canonical schedule/roster and refusing stale publication revisions.
- `tests/test_admin.py` — isolated Chromium smoke tests for layout, validation, mock persistence, backup, export integrity, stale revision rejection and public-view parity.

## Safe operator setup

1. **First**, export a verified JSON backup from whichever original master/laptop currently has official results. Do not assume two different local HTML file paths share the same browser storage.
2. Download `index.html` to a **fixed local folder** on the authoritative laptop, use normal Chrome or Edge (not Incognito), and open it locally. Do not use GitHub Pages or a second scoring laptop.
3. In **Matches**, import the JSON backup and review the full before/after revision comparison. If a conflicting snapshot requires a deliberate restore, confirm it only after downloading the existing data.
4. Use **Courts** for on-court/up-next status, score editing, and export; **Matches** for all fixtures, committee decisions, imports, and history.
5. Before any actual tournament scoring, complete a browser-close/restart rehearsal, check persistence, export a JSON backup, and verify recovery on a spare device. Clear **rehearsal only**, never real results.
6. Export a backup after each round and store a copy on another device. There is no automatic cross-device sync.

## Prepare public results

The Admin's **Prepare verified player export** action downloads `Dinkabalen-Portal.html` after checking its engine data. **This download is not the public website. Never upload this raw export to the Player repository.**

For releases, clone both repositories locally and run from the Admin repository root:

```bash
node scripts/sanitize-publication.mjs \
  baseline/Dinkabalen-Portal.stabilized.html \
  /path/to/downloaded/Dinkabalen-Portal.html \
  ../dinkabalen/index.html \
  /path/to/staging/index.html
```

The third argument must be the **currently deployed** Player Portal artifact, because the release sanitizer refuses stale/reused revisions. Stage the output; verify it in an offline browser and compare representative scores, standings, playoff teams and publication number. Only then commit the staged `index.html` to `qourts/dinkabalen` and wait for GitHub Pages to deploy.

If the operator cannot run Node, they may upload the verified export here for a separate sanitization/validation and GitHub commit. This still requires an explicit deployment step.

## Rebuild / test

```bash
node scripts/build-admin.mjs baseline/Dinkabalen-Portal.stabilized.html src/admin-ui.js src/admin-ui.css index.html
python tests/test_admin.py
```

Python Playwright and a Chromium browser are needed for the browser tests. The tests simulate browser storage and do **not** prove actual-laptop persistence after restart. Never run experimental tests with an active scoring session.

## Invariants and limitations

- 30 teams · 51 preliminary + 16 playoff matches · 5 courts · 26 canonical schedule checks.
- The 20-minute scheduling slot does **not** define a match time cap.
- Ranking **Win Rate → PE → PC is provisional**. Each semifinal requires a committee decision unless the ranking is approved; unresolved qualification ties must not be auto-selected.
- High Intermediate team names remain unverified placeholders in the private baseline; the public release sanitizer strips them.
- Data is saved in one browser on one authoritative laptop, not synchronized across machines.
- Neither private repository visibility nor GitHub Pages is authentication for the Admin. The control app itself has no operator password.
- The original stabilized master's previously reported 56 checks were not independently reproduced; the checked-in suite covers a smaller explicit smoke/integration set.
- Browser evaluation on the organizer's actual laptop and live backup recovery are still required before operational sign-off.

## Status

**Private Admin prototype committed and smoke-tested.** Public Player repository remains separately maintained. No real event data has been uploaded to GitHub by this project setup.
