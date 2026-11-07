# Dinkabalen 2026 — Qourts Match Control Admin

**Private source repository. Not a hosted scoring console.**

This repository is the authoritative development home for Dinkabalen's offline-first match operations. It will retain the stabilized operator master and later house a dedicated five-court Admin interface.

## Recovery baseline
- `baseline/Dinkabalen-Portal.stabilized.html` — unmodified stabilized master supplied by the organizer on November 7, 2026. Preserve this as an immutable reference; do not publish it.
- Match data saved in a browser's local storage is **not** contained in the baseline file. Export a separate verified results backup from the authoritative tournament laptop.
- Never revert to the pre-stabilization copy for live operations: that version contains known score/publication defects.

## Deployment boundary
- Do **not** enable GitHub Pages for this repository or make the scoring console publicly accessible.
- The Admin is single-writer/offline-first. Independent laptops are not synchronized.
- Player-facing files must be generated and verified from one authoritative results snapshot before being published to `qourts/dinkabalen`.
- The official schedule: 30 teams, 51 preliminary matches, 16 playoff matches, five courts. The 20-minute slot is **not** a match time cap.
- Ranking order (Win Rate → PE → PC) remains provisional unless confirmed by the organizer/committee.

## Release status
**Baseline captured only.** No dedicated Admin build, no cloud synchronization, and no deployment are implied by this initial commit. The earlier report of 56 passing browser checks is not independently reproduced here.

## Next implementation checkpoints
1. Preserve original bytes/checksum and recoverable operator backup.
2. Create reproducible regression tests and a verified offline operator rehearsal.
3. Extract an explicit, versioned publication contract while maintaining backward compatibility.
4. Implement a separate Admin interface only after the stabilized operator-to-player workflow is verified.
