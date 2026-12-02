#!/usr/bin/env node
// Dinkabalen 2026 (December 5) · build the public, read-only Player Portal.
//
// Run from the admin folder; the public file is ../player-portal/index.html.
// Release (event day):  node build-player-portal.mjs <export>.html ../player-portal/index.html ../player-portal/index.html
//   input  = the file the Admin downloads from "Prepare verified player export"
//   3rd    = optional: the portal that is live now; refuses an export that is not newer
// Before results:       node build-player-portal.mjs --schedule-only Dinkabalen-Admin.html ../player-portal/index.html
//
// It removes the Match Control console, registration, local storage and demo mode, and switches
// to the player tabs. It fails closed: if any expected part of the source is missing, nothing is written.
// It also gives the public file its app shell and dark navy/lime theme (player-shell.mjs, kept beside this file).
// No dependencies; also importable in a browser for testing (buildPlayerPortal).

import { PLAYER_CSS, PLAYER_JS, headerHtml, BOTTOM_HTML } from './player-shell.mjs';

function exactly(s, before, after, label) {
  const n = s.split(before).length - 1;
  if (n !== 1) throw new Error(`${label}: expected exactly one anchor, found ${n}`);
  return s.replace(before, () => after);
}
function section(s, begin, end, replacement, label) {
  const a = s.indexOf(begin);
  if (a < 0 || s.indexOf(begin, a + 1) >= 0) throw new Error(`${label}: start marker missing or repeated`);
  const b = s.indexOf(end, a);
  if (b < 0) throw new Error(`${label}: end marker missing`);
  return s.slice(0, a) + replacement + s.slice(b);
}
function constant(s, name) {
  const m = [...s.matchAll(new RegExp(`^const ${name} = ([^;\\n]+);`, 'gm'))];
  if (m.length !== 1) throw new Error(`${name}: expected one declaration, found ${m.length}`);
  return m[0][1].trim();
}

export function buildPlayerPortal(source, { scheduleOnly = false } = {}) {
  let s = source;
  if (!s.includes('DINKABALEN 2026 PLAYER PORTAL') || !s.includes("const EVENT_ID = 'dinkabalen-2026-dec5';"))
    throw new Error('Not the December 5 Dinkabalen Admin or its verified export');
  const flag = scheduleOnly ? 'true' : 'false';
  if (constant(s, 'OPERATOR_ENABLED') !== flag || constant(s, 'ALLOW_DEMO') !== flag)
    throw new Error(scheduleOnly ? 'Schedule-only builds start from the Admin file itself (Dinkabalen-Admin.html)'
      : 'This is not a verified export: use the file downloaded by "Prepare verified player export"');
  const at = constant(s, 'PUBLISHED_AT'), rev = constant(s, 'PUBLISH_REVISION');
  if (scheduleOnly) {
    if (at !== 'null' || rev !== 'null' || !/^const RESULTS = \{\s*\};/m.test(s)) throw new Error('Refusing schedule-only build: the source already holds results or publication data');
  } else {
    if (!/^\d+$/.test(rev) || +rev < 1) throw new Error('Export has no publication number');
    let t; try { t = JSON.parse(at); } catch { throw new Error('Export has a malformed publication time'); }
    if (typeof t !== 'string' || !/^2026-12-0[4-6]T\d\d:\d\d:\d\d\+08:00$/.test(t)) throw new Error(`Export time ${t} is not around the December 5 event`);
  }

  // ---- page shell ----
  s = s.replace(/<title>[^<]*<\/title>/, '<title>Dinkabalen 2026 · Player Portal</title>');
  s = s.replace(/<div class="ribbon" id="ribbon"[^>]*>[^<]*<\/div>\n?/, '');
  s = exactly(s, '<a class="brand" href="#/control">', '<a class="brand" href="#/">', 'brand link');
  const brand = /<a class="brand" href="#\/">[^]*?<\/a>/.exec(s);
  if (!brand) throw new Error('brand link: not found');
  s = section(s, '<header class="top">', '\n<div class="band"', headerHtml(brand[0]), 'header');
  s = exactly(s, '<nav class="tabbar" id="tabbar" aria-label="Sections"></nav>', BOTTOM_HTML, 'tab bar');
  s = section(s, '\n/* DINKABALEN_ADMIN_CSS_START */', '\n</style>', '\n' + PLAYER_CSS, 'admin styles');

  // ---- script: flags, demo, storage ----
  s = section(s, '/* Set to false on the published copy', '/* ---- 2. Categories, groups and teams ---- */',
    '/* Read-only player artifact. No operator functions or sample-data mode. */\n', 'operator flags');
  s = exactly(s, "const demo = ALLOW_DEMO && new URLSearchParams(location.search).has('demo');", 'const demo = false;', 'demo switch');
  s = section(s, '/* Sample data for ?demo only. Never merged with ROSTER or RESULTS. */', 'for (const k of Object.keys(roster))',
    'const roster = { ...ROSTER, ...PUBLISHED_ROSTER_OVERRIDES };\nconst results = RESULTS;\nconst publishedAt = PUBLISHED_AT;\n\n', 'demo and device storage');
  s = exactly(s, "   fixtures, statuses or standings. Results come from RESULTS in this file,\n   or from this device's operator log (see operatorView) when one exists.",
    '   fixtures, statuses or standings. Results come from a verified, embedded publication snapshot.', 'engine comment');
  s = section(s, 'function freshness() {', 'const standNote =',
    "function freshness() {\n  if (pubDate && !isNaN(pubDate)) return `Results updated ${fmtStamp(pubDate)}${PUBLISH_REVISION ? ' · update #' + PUBLISH_REVISION : ''}`;\n  return anyResults ? 'Results published; update time unavailable' : 'No results yet · first serve ' + fmtTime(START);\n}\n", 'freshness');
  s = section(s, 'function notices() {', '/* ---------- views ---------- */',
    "function notices() {\n  const issues = CHECKS.filter(c => !c.pass).length + notes.length;\n  return issues ? '<div class=\"warn\" role=\"status\">Results are under review. Please check with the organizers.</div>' : '';\n}\n\n", 'notices');

  // ---- script: remove operator console, Match Control and registration; player tabs ----
  s = section(s, '/* ---------- operator console (#/operator):', '/* ---------- shell ---------- */',
    '/* Administrative console, backup, storage, registration and publication functions removed from public release. */\n\n', 'admin implementation');
  s = section(s, 'ICON.control = ICON.live;', 'const LISTS = ', PLAYER_JS, 'tabs');
  s = section(s, "  const navTab = tab === 'my'", "  const ph = phase(), band = $('#band');", '  shellNav(tab);\n', 'navigation');
  s = exactly(s, "  app.innerHTML = notices() + (id === 'team' ? teamView(decodeURIComponent(arg || '')) : VIEWS[tab]());\n",
    "  app.innerHTML = notices() + (id === 'team' ? teamView(decodeURIComponent(arg || '')) : VIEWS[tab]());\n  twoTone(app);\n", 'page titles');
  s = section(s, "$('.top-c b').textContent = TOURNAMENT.name;", "$('#app').addEventListener('click',",
    "$('#more').addEventListener('click', openSheet);\n$('#sheet').addEventListener('click', sheetClick);\n", 'header actions');
  s = exactly(s, '<h1>Matches</h1>', '<h1>Schedule</h1>', 'schedule title');
  s = exactly(s, ": VIEWS[id] ? id : 'control';", ": VIEWS[id] ? id : 'home';", 'default tab');
  s = exactly(s, "  if ((tab === 'operator' || tab === 'control' || tab === 'registration') && !demo && OPERATOR_ENABLED) startLock(); else if (lockTimer) stopLock();\n", '', 'writer lock');
  s = exactly(s, "  if (tab === 'operator' && !demo && OPERATOR_ENABLED) bindOperator();\n  if (tab === 'control' && !demo && OPERATOR_ENABLED) bindControl();\n  if (tab === 'registration' && !demo && OPERATOR_ENABLED) bindRegistration();\n", '', 'admin bindings');
  s = exactly(s, "$('#evSub').textContent = `Match Control · ${TOURNAMENT.venue}`;", "$('#evSub').textContent = `Player portal · ${TOURNAMENT.venue}`;", 'header label');
  s = exactly(s, "$('#ribbon').hidden = !demo;\ndocument.body.classList.add('admin');\ndocument.title = TOURNAMENT.name + ' · Match Control Admin';\n", "document.title = TOURNAMENT.name + ' · Player Portal';\n", 'page title');
  s = s.replace(/^\$\('#foot'\)\.innerHTML = .*$/m, () => "$('#foot').innerHTML = `<div class=\"foot-in\"><span><b>${esc(TOURNAMENT.name)}</b> · ${esc(TOURNAMENT.venue)}, ${esc(TOURNAMENT.address)}</span><span>This page does not update by itself. Reload for the latest published results.</span></div>`;");
  s = section(s, '// Another tab on this computer (e.g. the portal on the venue TV) reloads', 'render(false);', '', 'storage listener');

  const forbidden = ['OPERATOR_ENABLED', 'ALLOW_DEMO', 'operatorView', 'controlView', 'registrationView', 'startLock', 'STORE_KEY', 'localStorage.setItem(STORE_KEY', 'portalWithResults', 'downloadBackup', 'DINKABALEN_ADMIN', 'DINKABALEN_REGISTRATION', 'body.admin', 'Sample Player'];
  for (const w of forbidden) if (s.includes(w)) throw new Error(`Private admin code reached the public file: ${w}`);
  return s.endsWith('\n') ? s : s + '\n';
}

if (typeof process !== 'undefined' && process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  const args = process.argv.slice(2), scheduleOnly = args.includes('--schedule-only'), paths = args.filter(a => a !== '--schedule-only');
  if (paths.length < 2 || paths.length > 3) { console.error('Usage: node build-player-portal.mjs [--schedule-only] input.html output.html [current-public-index.html]'); process.exit(2); }
  try {
    const src = readFileSync(paths[0], 'utf8'), out = buildPlayerPortal(src, { scheduleOnly });
    if (paths[2]) {
      const live = /^const PUBLISH_REVISION = ([^;\n]+);/m.exec(readFileSync(paths[2], 'utf8')), rev = /^const PUBLISH_REVISION = ([^;\n]+);/m.exec(out);
      if (live && live[1] !== 'null' && !(rev && +rev[1] > +live[1])) throw new Error(`Stale export: update #${rev && rev[1]} is not newer than the live portal (#${live[1]})`);
    }
    writeFileSync(paths[1], out, 'utf8');
    console.log(`Built ${paths[1]} · ${scheduleOnly ? 'schedule only' : 'update #' + /^const PUBLISH_REVISION = (\d+);/m.exec(out)[1]} · ${out.length} chars`);
  } catch (e) { console.error('Nothing written: ' + e.message); process.exit(1); }
}
