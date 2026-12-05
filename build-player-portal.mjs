#!/usr/bin/env node
// Dinkabalen 2026 (December 5) · build the public, read-only Player Portal.
//
// Run from the admin folder:  node build-player-portal.mjs --schedule-only index.html ../player-portal/index.html
// Results come live from Supabase (config.js + the loader below); when ../player-portal/qourtsadmin/ exists,
// Match Control's engine.js is written there from the same source, so both use the same rules.
// Static release (legacy, only without Supabase):
//   node build-player-portal.mjs <export>.html ../player-portal/index.html ../player-portal/index.html
//   input = the Admin's "Prepare verified player export"; 3rd = the live portal, refuses an export that is not newer
//
// It removes the Match Control console, registration, local storage and demo mode, and switches
// to the player tabs. It fails closed: if any expected part of the source is missing, nothing is written.
// It also gives the public file its app shell and dark navy/lime theme (player-shell.mjs, kept beside this file).
// No dependencies; also importable in a browser for testing (buildPlayerPortal).

import { PLAYER_CSS, PLAYER_JS, headerHtml, BOTTOM_HTML, THEME_HEAD } from './player-shell.mjs';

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
  s = section(s, '<!-- admin-gate', '<div class="ribbon"', '', 'admin sign-in gate');   // the admin-only sign-in screen
  s = s.replace(/<title>[^<]*<\/title>/, '<title>Dinkabalen 2026 · Player Portal</title>');
  s = exactly(s, '<meta name="theme-color" content="#0b1f3a">', THEME_HEAD, 'theme color');
  s = s.replace(/<div class="ribbon" id="ribbon"[^>]*>[^<]*<\/div>\n?/, '');
  s = exactly(s, '<a class="brand" href="#/control">', '<a class="brand" href="#/">', 'brand link');
  const brand = /<a class="brand" href="#\/">[^]*?<\/a>/.exec(s);
  if (!brand) throw new Error('brand link: not found');
  const sticker = brand[0].replace(/<img src="[^"]*"/, '<img src="./logo-sticker.webp"'); // the cut-out sticker, no tile
  if (sticker === brand[0]) throw new Error('brand logo: img not found');
  s = section(s, '<header class="top">', '\n<div class="band"', headerHtml(sticker), 'header');
  s = exactly(s, '<nav class="tabbar" id="tabbar" aria-label="Sections"></nav>', BOTTOM_HTML, 'tab bar');
  s = section(s, '\n/* DINKABALEN_ADMIN_CSS_START */', '\n</style>', '\n' + PLAYER_CSS, 'admin styles');

  // ---- script: flags, demo, storage ----
  s = section(s, '/* Set to false on the published copy', '/* ---- 2. Categories, groups and teams ---- */',
    '/* Read-only player artifact. No operator functions or sample-data mode. */\n', 'operator flags');
  s = exactly(s, "const demo = ALLOW_DEMO && new URLSearchParams(location.search).has('demo');", 'const demo = false;', 'demo switch');
  s = section(s, '/* Sample data for ?demo only. Never merged with ROSTER or RESULTS. */', 'for (const k of Object.keys(roster))',
    '// Live results and rosters from Match Control (read by the loader at the end of the page), else the embedded snapshot.\n' +
    'const LIVE_FEED = window.DK_LIVE || null;\n' +
    'const roster = { ...ROSTER, ...PUBLISHED_ROSTER_OVERRIDES, ...(LIVE_FEED ? LIVE_FEED.roster : {}) };\n' +
    'const results = LIVE_FEED ? LIVE_FEED.results : RESULTS;\nconst publishedAt = LIVE_FEED ? LIVE_FEED.at : PUBLISHED_AT;\n\n', 'demo and device storage');
  s = exactly(s, "   fixtures, statuses or standings. Results come from RESULTS in this file,\n   or from this device's operator log (see operatorView) when one exists.",
    '   fixtures, statuses or standings. Results come from Match Control (live) or the embedded snapshot.', 'engine comment');
  s = section(s, 'function freshness() {', 'const standNote =',
    "function freshness() {\n  if (LIVE_FEED && LIVE_FEED.stale) return 'Offline · showing the last results this phone received' + (pubDate && !isNaN(pubDate) ? ` (${fmtStamp(pubDate)})` : '');\n  if (!anyResults) return 'No results yet · first serve ' + fmtTime(START);\n  if (pubDate && !isNaN(pubDate)) return `Results updated ${fmtStamp(pubDate)}${LIVE_FEED ? ' · live' : PUBLISH_REVISION ? ' · update #' + PUBLISH_REVISION : ''}`;\n  return anyResults ? 'Results published; update time unavailable' : 'No results yet · first serve ' + fmtTime(START);\n}\n", 'freshness');
  s = section(s, 'function notices() {', '/* ---------- views ---------- */',
    "function notices() {\n  const issues = CHECKS.filter(c => !c.pass).length + notes.length;\n  return issues ? '<div class=\"warn\" role=\"status\">Results are under review. Please check with the organizers.</div>' : '';\n}\n\n", 'notices');

  // ---- script: remove operator console, Match Control and registration; player tabs ----
  s = section(s, '/* ---------- operator console (#/operator):', '/* ---------- shell ---------- */',
    '/* Administrative console, backup, storage, registration and publication functions removed from public release. */\n\n', 'admin implementation');
  s = section(s, 'ICON.control = ICON.live;', 'const LISTS = ', PLAYER_JS, 'tabs');
  s = section(s, "  const navTab = tab === 'my'", "  const ph = phase(), band = $('#band');", '  shellNav(tab);\n', 'navigation');
  s = exactly(s, "  app.innerHTML = notices() + (id === 'team' ? teamView(decodeURIComponent(arg || '')) : VIEWS[tab]());\n",
    "  app.innerHTML = notices() + (id === 'team' ? teamView(decodeURIComponent(arg || '')) : VIEWS[tab]());\n  twoTone(app);\n  heroStats(app);\n  fireMarks(app);\n  motion(app, tab);\n  upNext(tab);\n  qrDock(tab);\n  welcomeInit(tab);\n", 'page titles');
  s = exactly(s, '  <section class="sect"><div class="sect-h"><h2>Tournament day</h2>', '  ${walkthrough()}\n  <section class="sect"><div class="sect-h"><h2>Tournament day</h2>', 'home: walkthrough');
  // the walkthrough replaces Home's three "How it works" steps; Categories keeps the row (its closing </div> stays)
  s = section(s, '  <div class="two sect">\n    <section><div class="sect-h"><h2>How it works</h2>', '    <section><div class="sect-h"><h2>Categories</h2>', '  <div class="sect">\n', 'home: one how it works');
  // motion and on fire: match ids for the score pulse, flames again after a Teams search redraws the list
  s = exactly(s, 'return `<article class="fx fx-${statusOf(m)}', 'return `<article data-m="${esc(m.id)}" class="fx fx-${statusOf(m)}', 'fixture id');
  s = exactly(s, "return `<li${isMine(m.a) || isMine(m.b) ? ' class=\"mine\"' : ''}><span class=\"lr-m\">", "return `<li data-m=\"${esc(m.id)}\"${isMine(m.a) || isMine(m.b) ? ' class=\"mine\"' : ''}><span class=\"lr-m\">", 'latest result id');
  s = exactly(s, "$('#list').innerHTML = LISTS[tab](); });", "$('#list').innerHTML = LISTS[tab](); fireMarks($('#list')); });", 'search flames');
  s = exactly(s, '<span>${esc(freshness())} · reload for the latest</span>', '<span>${esc(freshness())}</span>', 'my card: updates by itself');
  s = section(s, "$('.top-c b').textContent = TOURNAMENT.name;", "$('#app').addEventListener('click',",
    "$('#more').addEventListener('click', openSheet);\n$('#sheet').addEventListener('click', sheetClick);\n", 'header actions');
  s = exactly(s, '<h1>Matches</h1>', '<h1>Schedule</h1>', 'schedule title');
  // playoffs: the shell's bracket tree on Schedule and Live, a Playoffs page on Live from the start, and Standings by level (Prelims, Semifinals, Medal matches)
  s = section(s, 'function bracket(c) {', '\nfunction standingsTable(', 'function bracket(c) { return playoffTree(c); }', 'playoff bracket');
  s = exactly(s, "  if (done.length) pages.push({ id: 'PO', name: 'Playoffs', short: 'Playoffs', cats: done });",
    "  pages.push({ id: 'PO', name: 'Playoffs', short: 'Playoffs', cats: CATEGORIES }); // seeds stand in until qualifiers are known", 'live playoffs page');
  s = exactly(s, 'function standingsView() {\n', 'function standingsView(body) { // body: another level (Semifinals, Medal matches) in place of the group tables\n', 'standings levels: signature');
  s = exactly(s, '<p class="eyebrow">Semifinal qualification</p><h1>Standings</h1>', '<p class="eyebrow">${body ? \'Playoffs\' : \'Semifinal qualification\'}</p><h1>Standings</h1>', 'standings levels: eyebrow');
  s = exactly(s, '<div class="controls">${seg(\'cat\', CAT_OPTS, \'Category\')}</div>\n  <p class="prov">', '<div class="controls">${standingsLevels()}${seg(\'cat\', CAT_OPTS, \'Category\')}</div>\n  ${body ?? `<p class="prov">', 'standings levels: switch');
  s = exactly(s, ' qualifying place</p>`;\n}', ' qualifying place</p>`}`;\n}', 'standings levels: body');
  s = exactly(s, ": VIEWS[id] ? id : 'control';", ": VIEWS[id] ? id : 'home';", 'default tab');
  s = exactly(s, "  if ((tab === 'operator' || tab === 'control' || tab === 'registration') && !demo && OPERATOR_ENABLED) startLock(); else if (lockTimer) stopLock();\n", '', 'writer lock');
  s = exactly(s, "  if (tab === 'operator' && !demo && OPERATOR_ENABLED) bindOperator();\n  if (tab === 'control' && !demo && OPERATOR_ENABLED) bindControl();\n  if (tab === 'registration' && !demo && OPERATOR_ENABLED) bindRegistration();\n", '', 'admin bindings');
  s = exactly(s, "$('#evSub').textContent = `Match Control · ${TOURNAMENT.venue}`;", "$('#evSub').textContent = `Player portal · ${TOURNAMENT.venue}`;", 'header label');
  s = exactly(s, "$('#ribbon').hidden = !demo;\ndocument.body.classList.add('admin');\ndocument.title = TOURNAMENT.name + ' · Match Control Admin';\n", "document.title = TOURNAMENT.name + ' · Player Portal';\n", 'page title');
  s = s.replace(/^\$\('#foot'\)\.innerHTML = .*$/m, () => "$('#foot').innerHTML = `<div class=\"foot-in\"><span><b>${esc(TOURNAMENT.name)}</b> · ${esc(TOURNAMENT.venue)}, ${esc(TOURNAMENT.address)}</span><span>${LIVE_FEED ? 'Scores update by themselves while this page is open.' : 'Reload for the latest results.'}</span></div>`;");
  s = section(s, '// Another tab on this computer (e.g. the portal on the venue TV) reloads', 'render(false);', '', 'storage listener');

  // ---- live results: the page script waits for the loader, which reads Match Control first ----
  s = exactly(s, '<script>\n/* =====', '<script type="text/plain" id="dk-main">\n/* =====', 'page script');
  s = exactly(s, '</script>\n</body>', '</script>\n<script src="config.js"></script>\n<script>\n' + LIVE_LOADER + '</script>\n</body>', 'live loader');

  const forbidden = ['OPERATOR_ENABLED', 'ALLOW_DEMO', 'operatorView', 'controlView', 'registrationView', 'startLock', 'STORE_KEY', 'localStorage.setItem(STORE_KEY', 'portalWithResults', 'downloadBackup', 'DINKABALEN_ADMIN', 'DINKABALEN_REGISTRATION', 'body.admin', 'Sample Player'];
  for (const w of forbidden) if (s.includes(w)) throw new Error(`Private admin code reached the public file: ${w}`);
  return s.endsWith('\n') ? s : s + '\n';
}

// Reads dk_public_state_v1 before the page draws (6 s at most). Then, every 5 s while the page is visible, it asks
// dk_public_revision_v1 (a few bytes) and reads the full state only when that number changes, so a crowd of phones
// stays well inside the Supabase free plan. New results redraw the page in place (scroll kept), but not while someone
// is typing or has a sheet open (up to 30 s). Offline: the last results this browser received, marked stale.
const LIVE_LOADER = `(function () {
  'use strict';
  var C = window.DINKABALEN_CONFIG || {}, LAST = 'dinkabalen-2026-dec5-live', HANDOFF = LAST + ':reload', EVERY = 5000, HOLD = 30000;
  var on = /^https:\\/\\/[a-z0-9-]+\\.supabase\\.co$/.test(C.supabaseUrl || '') && String(C.publishableKey || '').length > 20;
  var isMap = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };
  function rpc(name, ms) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, ms);
    return fetch(C.supabaseUrl + '/rest/v1/rpc/' + name, { method: 'POST', cache: 'no-store', signal: ctl.signal,
      headers: { apikey: C.publishableKey, 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); });
  }
  function get(ms) {
    return rpc('dk_public_state_v1', ms)
      .then(function (d) {
        if (!isMap(d) || !isMap(d.results) || !isMap(d.roster)) throw new Error('unexpected reply');
        var v = { revision: Number(d.revision) || 0, at: typeof d.at === 'string' ? d.at : null, results: d.results, roster: d.roster };
        try { localStorage.setItem(LAST, JSON.stringify(v)); } catch (e) { /* private mode: no offline copy */ }
        return v;
      });
  }
  function last() { try { var v = JSON.parse(localStorage.getItem(LAST)); return isMap(v) && isMap(v.results) && isMap(v.roster) ? v : null; } catch (e) { return null; } }
  function boot(feed) {
    window.DK_LIVE = feed;
    var s = document.createElement('script');
    s.textContent = document.getElementById('dk-main').textContent;
    document.body.appendChild(s);
    if (!on) return;
    var y = Number(sessionStorage.getItem(HANDOFF));
    sessionStorage.removeItem(HANDOFF);
    if (y > 0) scrollTo(0, y);
    setInterval(check, EVERY);
    document.addEventListener('visibilitychange', check);
  }
  var checking = false, heldSince = 0, noRev = false, skip = 0;
  function busy() { // typing in a field or a sheet open: a redraw would throw that away
    var a = document.activeElement;
    return !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) || !!document.querySelector('dialog[open]');
  }
  function latest() { // the newest revision: the tiny call, or on a database set up before it existed, the full state every 4th check
    if (!noRev) return rpc('dk_public_revision_v1', 4000).then(Number, function (e) { if (/HTTP 404/.test(e.message)) noRev = true; throw e; });
    if ((skip = (skip + 1) % 4)) return Promise.reject(new Error('not this time'));
    return get(8000).then(function (d) { return d.revision; });
  }
  function check() {
    if (document.hidden || checking) return;
    var cur = window.DK_LIVE;
    checking = true;
    latest().then(function (rev) {
      if (cur && !cur.stale && cur.revision === rev) return;
      if (busy() && (heldSince = heldSince || Date.now()) > Date.now() - HOLD) return; // try again on the next check
      return get(8000).then(function () {
        try { sessionStorage.setItem(HANDOFF, String(Math.max(1, Math.round(scrollY)))); } catch (e) { /* reload anyway */ }
        location.reload();
      });
    }).catch(function () { /* offline: try again next time */ }).finally(function () { checking = false; });
  }
  if (!on) return boot(null);
  var handoff = sessionStorage.getItem(HANDOFF) !== null && last();
  if (handoff) return boot(handoff);   // just fetched before this reload: draw at once
  get(6000).then(boot, function () { var v = last(); boot(v ? Object.assign(v, { stale: true }) : null); });
})();
`;

// The admin at qourtsadmin/ runs this same engine as a function of the live results and rosters.
export function buildAdminEngine(source) {
  if (!source.includes('DINKABALEN 2026 PLAYER PORTAL') || !source.includes("const EVENT_ID = 'dinkabalen-2026-dec5';"))
    throw new Error('Not the December 5 Dinkabalen Admin');
  const a = source.indexOf('/* ---- 1. Tournament configuration ---- */'), endMark = 'const CHECKS = runChecks();\n', b = source.indexOf(endMark);
  if (a < 0 || b < a) throw new Error('engine: configuration or self-check marker missing');
  let e = source.slice(a, b + endMark.length);
  e = exactly(e, "const demo = ALLOW_DEMO && new URLSearchParams(location.search).has('demo');", 'const demo = false;', 'engine demo switch');
  e = section(e, '/* Sample data for ?demo only. Never merged with ROSTER or RESULTS. */', 'for (const k of Object.keys(roster))',
    'const roster = { ...ROSTER, ...(input.roster || {}) };\nconst results = input.results || {};\n\n', 'engine data source');
  for (const w of ['localStorage', 'STORE_KEY', 'Sample Player']) if (e.includes(w)) throw new Error(`engine: unexpected ${w}`);
  return `/* Dinkabalen 2026 engine, generated by build-player-portal.mjs from the Admin master. Do not edit by hand.
   DK_ENGINE({ results, roster }) returns the fixtures, statuses, standings and playoff teams the portal would show. */
window.DK_ENGINE = function (input) {
'use strict';
${e}
return { TOURNAMENT, CATEGORIES, SCHEDULE, RANKING, CRITERIA, ROUNDS, STATUSES, CAT, GROUPS, TEAMS, TEAM, MATCHES, MATCH, STAND, CHECKS, notes,
  roster, results, rosterOf, placeholder, qualStatus, eligibleFor, sfEligibility, needsDecision, hasDecision, winner, loser, advancing, slotStart };
};
`;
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
    const { dirname, join } = await import('node:path'), { existsSync } = await import('node:fs');
    const adminDir = join(dirname(paths[1]), 'qourtsadmin'), engine = existsSync(adminDir) ? buildAdminEngine(src) : null;
    writeFileSync(paths[1], out, 'utf8');
    if (engine) writeFileSync(join(adminDir, 'engine.js'), engine, 'utf8');
    console.log(`Built ${paths[1]} · ${scheduleOnly ? 'schedule only' : 'update #' + /^const PUBLISH_REVISION = (\d+);/m.exec(out)[1]} · ${out.length} chars${engine ? ' · qourtsadmin/engine.js' : ''}`);
  } catch (e) { console.error('Nothing written: ' + e.message); process.exit(1); }
}
