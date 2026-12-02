# Dinkabalen 2026 · Match Control Admin

Organizers only. Keep this repository private and never publish `Dinkabalen-Admin.html`:
it holds the scoring console, registration and the results saved in this browser.

- `Dinkabalen-Admin.html` opens in a browser and works offline. Scores are saved in that browser only.
- `build-player-portal.mjs` turns the Admin (or its verified export) into the public portal in `../player-portal/index.html`.
- `player-shell.mjs` is the portal's look: dark navy and lime, a bottom tab bar and a More menu. The builder needs it in this folder.

## Build the Player Portal (needs Node.js)

Before results, schedule only:

    node build-player-portal.mjs --schedule-only Dinkabalen-Admin.html ../player-portal/index.html

Event day: in the Admin, use "Prepare verified player export", save the file here, then:

    node build-player-portal.mjs Dinkabalen-Portal.html ../player-portal/index.html ../player-portal/index.html

The last argument is the portal that is live now; the build refuses an export that is not newer.
