# Dinkabalen — verified player publication

**Do not upload the Admin-generated Dinkabalen-Portal.html directly to the public Player repository.** It is an intermediate verified results snapshot, not the finished Player Portal.

## Roles
- Private Admin: qourts/admin_dinkabalen — one authoritative offline scoring device.
- Public Player: qourts/dinkabalen — read-only GitHub Pages.
- A downloaded export does not synchronize the public website. A separately verified, sanitized index.html must be deployed.

## Publication procedure
1. On the authoritative laptop, export a current JSON backup. Resolve critical reviews, qualification decisions, and discrepancies.
2. Select **Prepare verified export** in the private Admin. Confirm its revision and result count. Save the resulting Dinkabalen-Portal.html in a staging folder. Treat it as intermediate only.
3. Obtain the CURRENT public Player index.html from qourts/dinkabalen. Avoid using an outdated downloaded copy for revision comparison.
4. **Simplified preparation (preferred):** with Node.js 18+ and internet available, run from the private Admin repository:

    node scripts/prepare-publication.mjs CANDIDATE.html NEW-PLAYER-INDEX.html

    The helper fetches the current public `qourts/dinkabalen` `index.html`, runs the guarded sanitizer locally, and writes the proposed read-only HTML plus a SHA-256 manifest. It refuses to overwrite an existing output. It does **not** publish, modify the browser log, or send private results to GitHub. Internet is needed only to fetch the current public file. The live GitHub fetch has not yet been exercised on the tournament laptop.
    
    **Manual fallback:** Run the private sanitizer with the FOUR paths in this exact order: the private stabilized baseline HTML, the intermediate candidate HTML, the current public index.html, and the new proposed public index.html.

    node scripts/sanitize-publication.mjs BASELINE.html CANDIDATE.html CURRENT-PUBLIC.html NEW-PUBLIC.html

5. The sanitizer checks fixture identity, results structures, publication timestamp and revision; it rejects stale or reused public revisions. It supports empty and nonempty result sets. Never bypass a validation failure.
6. Open the generated NEW-PUBLIC.html locally. Confirm the Player Portal has Home / Live / Teams / Matches / Standings; no Courts/Operator Console, scoring or backup controls; no temporary HI names; correct schedule, scores, standings, playoff participants, timestamp and update number. Check mobile display.
7. After organizer approval, replace ONLY the public repository's root index.html with the verified output. Do not commit the intermediate candidate or JSON backups. Confirm the hosted page after GitHub Pages deploys.

## Recovery
- If candidate validation fails, stop. Fix the authoritative Admin results, save a fresh backup, and export again.
- Never use the pre-stabilization file as a live fallback.
- Public rollback, if needed, should restore a previously verified read-only public file, not an operator-enabled master.
- Revisions and local storage are NOT cross-device synchronization.
