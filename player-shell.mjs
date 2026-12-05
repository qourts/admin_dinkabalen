// Dinkabalen 2026 · Player Portal app shell. build-player-portal.mjs adds this to the public file only;
// the Admin file is not changed. Layout follows the ALL-OUT player portal (sticky header with a team chip
// and More button, bottom tab bar with a raised Live button, More sheet, outlined page titles),
// in Dinkabalen navy and lime. Light by default; the header switch turns on the dark theme (kept per device).
// Phone first; wider screens are added with min-width queries.
import { WELCOME_JS, WELCOME_CSS } from './welcome.mjs';

const THEME_SWITCH = `<button type="button" class="theme-switch" id="themeBtn" role="switch" aria-checked="false" aria-label="Dark mode" title="Dark mode"><span class="knob" aria-hidden="true"><svg class="i-sun" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></span></button>`;

// Runs in <head> before the page draws: applies the saved theme (light unless this device chose dark) and
// handles the switch. Replaces the source's theme-color meta (build-player-portal.mjs).
export const THEME_HEAD = `<meta name="theme-color" content="#f4f6f8">
<script>
(function () {
  var KEY = 'dinkabalen-portal.theme', root = document.documentElement;
  function apply(theme) {
    root.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#04101f' : '#f4f6f8';
    var btn = document.getElementById('themeBtn');
    if (btn) btn.setAttribute('aria-checked', String(theme === 'dark'));
  }
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage blocked: light */ }
  apply(saved === 'dark' ? 'dark' : 'light');
  document.addEventListener('DOMContentLoaded', function () { apply(root.dataset.theme); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#themeBtn')) return;
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e2) { /* private browsing: lasts until reload */ }
    apply(next);
  });
})();
</script>`;

const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const headerHtml = brand => `<header class="topbar"><div class="in">
  ${brand}
  <nav class="desk-nav" id="nav" aria-label="Sections"></nav>
  <div class="top-actions"><a class="team-chip is-empty" id="tchip" href="#/teams"><b>Find my team</b></a>${THEME_SWITCH}<button type="button" class="icon-btn" id="more" aria-label="More" aria-haspopup="dialog" aria-controls="sheet">${SVG('<path d="M4 6h16M4 12h16M4 18h16"/>')}<span>More</span></button></div>
</div><div class="upnext" id="upnext" hidden></div></header>`;

export const BOTTOM_HTML = '<nav class="bottom-nav" id="tabbar" aria-label="Sections"></nav>\n<dialog class="sheet" id="sheet" aria-labelledby="sheet-t"></dialog>';

/* ---- code that runs inside the portal page ----
   These functions use the portal's own globals ($, esc, ICON, MY, LIVE, TOURNAMENT, clubName, freshness).
   They are copied into the page as source text (toString) and never run in this module. */
function shellNav(tab) {
  const cur = k => (k === tab ? ' aria-current="page"' : '');
  $('#nav').innerHTML = DESK.map(([k, v]) => `<a href="#/${k}"${cur(k)}>${v}</a>`).join('');
  $('#tabbar').innerHTML = `<div class="in">${BOTTOM.map(([k, v]) => k === 'live'
    ? `<a href="#/live" class="bn-live${LIVE.length ? ' is-on' : ''}"${cur(k)}><span class="bn-orb">${ICON.live}</span><span>${v}</span></a>`
    : `<a href="#/${k}"${cur(k)}>${ICON[k]}<span>${v}</span></a>`).join('')}</div>`;
  const chip = $('#tchip');
  chip.className = MY ? 'team-chip' : 'team-chip is-empty';
  chip.href = MY ? '#/my' : '#/teams';
  chip.innerHTML = MY ? `<span class="dot" aria-hidden="true"></span><b>${esc(label(MY))}</b>` : `${ICON.search}<b>Find my team</b>`; // player names: players don't know their codes
  chip.setAttribute('aria-label', MY ? 'My team: ' + label(MY) : 'Find my team');
  chip.title = MY ? label(MY) : '';
  document.body.classList.toggle('no-team-home', !MY && tab === 'home');
  const sheet = $('#sheet');
  if (sheet.open) sheet.close();
}
function openSheet() {
  const tab = document.body.dataset.tab, sheet = $('#sheet');
  const item = (href, icon, title, sub, current, external) => `<a href="${href}"${current ? ' aria-current="page"' : ''}${external ? ' target="_blank" rel="noopener"' : ''}>${icon}<span><strong>${title}</strong><small>${sub}</small></span></a>`;
  sheet.innerHTML = `<div class="sheet-head"><div><p class="eyebrow">${esc(TOURNAMENT.name)}</p><h2 id="sheet-t">All sections</h2></div><button type="button" class="icon-btn" data-close aria-label="Close">${ICON.close}</button></div>
    <div class="sheet-body"><nav class="menu-list" aria-label="All sections">${MENU.map(([k, v, d]) => item('#/' + k, ICON[k], v, d, k === tab)).join('')}${item(GUIDE_URL, ICON.guide, 'Player guide', 'Rules, format and tiebreakers', false, true)}</nav>
    <p class="sheet-fresh">${esc(freshness())}</p></div>`;
  sheet.showModal();
}
function sheetClick(e) {
  const sheet = e.currentTarget;
  if (e.target === sheet || e.target.closest('[data-close]') || e.target.closest('.menu-list a')) sheet.close();
}
function heroStats(app) { // the hero sentence as a scoreboard strip: courts, teams, matches, first serve
  const logo = app.querySelector('.hero-logo');
  if (logo) logo.src = './logo-sticker.webp'; // die-cut sticker version of the logo, supplied as an image
  const lead = app.querySelector('.hero-lead');
  if (!lead) return;
  const [clock, half] = fmtTime(START).split(' ');
  const stat = (value, name) => `<li><b>${value}</b><span>${name}</span></li>`;
  lead.outerHTML = `<ul class="hero-stats" aria-label="Tournament at a glance">${stat(TOURNAMENT.courts, 'Courts')}${stat(TEAMS.length, 'Teams')}${stat(MATCHES.length, 'Matches')}${stat(esc(clock) + (half ? `<small>${esc(half)}</small>` : ''), 'First serve')}</ul>`;
}
function poCard(x, tag) { // one playoff match: seed tags, team names (seeds stand in until known), scores, a lime bar on the winner
  const multi = CAT[x.cat].groups.length > 1, done = x.status === 'completed', st = statusOf(x);
  const seed = i => (multi ? `${x.seeds[i][0].slice(-1)} #${x.seeds[i][1]}` : `#${x.seeds[i][1]}`);
  const tbd = i => (x.seeds ? `${x.seeds[i][0]} #${x.seeds[i][1]}` : `${x.round === 'BRONZE' ? 'Loser' : 'Winner'} SF${i + 1}`);
  const side = i => {
    const code = i ? x.b : x.a, p = i ? x.sb : x.sa, o = i ? x.sa : x.sb;
    const cls = (done ? (p > o ? ' win' : ' lose') : '') + (isMine(code) ? ' me' : '');
    const name = code ? `<a href="#/team/${esc(code)}">${esc(label(code))}</a>` : `<span class="tbd">${esc(tbd(i))}</span>`;
    return `<div class="po-t${cls}">${code && x.seeds ? `<i>${esc(seed(i))}</i>` : ''}<span class="po-n">${name}</span><b class="po-s">${p ?? ''}</b></div>`;
  };
  return `<div data-m="${esc(x.id)}" class="po-m po-${st} po-${x.round}"><div class="po-mh"><b>${tag}</b><span>${esc(fmtTime(x.start))} · Court ${x.court}</span>${st === 'scheduled' ? '' : chip(x)}</div>${side(0)}${side(1)}</div>`;
}
function playoffTree(c) { // one category's bracket (Schedule, Live): semifinals joined to the Championship, Bronze beneath
  const m = r => MATCH[`${c.id}-${r}`], champ = winner(m('CHAMPIONSHIP'));
  return `<div class="po po-${c.id}"><header class="po-h"><b>${esc(c.name)}</b><span>Playoffs</span></header><div class="po-tree">` +
    `<div class="po-sf">${poCard(m('SF1'), 'Semifinal 1')}${poCard(m('SF2'), 'Semifinal 2')}</div>` +
    `<div class="po-f">${poCard(m('CHAMPIONSHIP'), 'Championship')}</div><div class="po-b">${poCard(m('BRONZE'), 'Bronze medal')}</div></div>` +
    (champ ? `<p class="po-champ"><span>Champion</span><b>${esc(label(champ))}</b></p>` : '') + '</div>';
}
function podium(c) { // final places from the two medal matches; each place says where it comes from until decided
  const ch = MATCH[`${c.id}-CHAMPIONSHIP`], br = MATCH[`${c.id}-BRONZE`];
  const row = (cls, place, code, from) => `<li class="pd-${cls}"><span class="pd-p">${place}</span><span class="pd-n">${code ? `<a href="#/team/${esc(code)}">${esc(label(code))}</a>` : `<span class="tbd">${from}</span>`}</span></li>`;
  return `<ol class="pd" aria-label="${esc(c.name)} final places">${row('g', '1st', winner(ch), 'Championship winner')}${row('s', '2nd', loser(ch), 'Championship runner-up')}${row('b', '3rd', winner(br), 'Bronze medal winner')}${row('x', '4th', loser(br), 'Bronze medal runner-up')}</ol>`;
}
function standingsLevels() { return seg('sstage', [['rr', 'Prelims'], ['sf', 'Semifinals'], ['medal', 'Medal matches']], 'Level'); }
function standingsByLevel() { // Standings by level: Prelims (the group tables), Semifinals, Medal matches; the category chips filter every level
  if (!state.sstage) state.sstage = 'rr';
  if (state.sstage === 'rr') return standingsView();
  const cats = CATEGORIES.filter(c => state.cat === 'all' || c.id === state.cat), m = (c, r) => MATCH[`${c.id}-${r}`];
  const box = (c, tag, inner) => `<div class="po po-${c.id}"><header class="po-h"><b>${esc(c.name)}</b><span>${tag}</span></header><div class="po-lvl">${inner}</div></div>`;
  if (state.sstage === 'sf') {
    const next = c => { const w1 = winner(m(c, 'SF1')), w2 = winner(m(c, 'SF2')); return `<p class="po-next">Championship: <b>${w1 ? esc(label(w1)) : 'Winner SF1'}</b> v <b>${w2 ? esc(label(w2)) : 'Winner SF2'}</b></p>`; };
    return standingsView(`<p class="prov">Each group winner meets the other group's runner-up; Team of 6 plays 1st v 4th and 2nd v 3rd. Winners play for the title, the other two for bronze.</p><div class="brk-grid">${cats.map(c => box(c, 'Semifinals', poCard(m(c, 'SF1'), 'Semifinal 1') + poCard(m(c, 'SF2'), 'Semifinal 2') + next(c))).join('')}</div>`);
  }
  return standingsView(`<p class="prov">Places are final once the Championship and Bronze medal results are confirmed.</p><div class="brk-grid">${cats.map(c => box(c, 'Medal matches', podium(c) + poCard(m(c, 'CHAMPIONSHIP'), 'Championship') + poCard(m(c, 'BRONZE'), 'Bronze medal'))).join('')}</div>`);
}
function twoTone(app) { // last word of a page title in lime, as on the ALL-OUT portal
  app.querySelectorAll('.page-h h1, .hero h1').forEach(h => { if (!h.children.length) h.innerHTML = h.innerHTML.replace(/ (\S+)$/, ' <em>$1</em>'); });
}
function motion(app, tab) { // motion only on a change (a new page, the next Live page, a score that just arrived), never on a data refresh
  const key = location.hash.split('?')[0] || '#/home';
  if (motionKey === null) scoreBumps(app); // first draw after a load or a live reload
  else if (key !== motionKey) [...app.children].forEach(el => el.classList.add('view-in'));
  else if (tab === 'live' && state.lcat !== motionCat) { const f = app.querySelector('.lv-fit'); if (f) f.classList.add('lv-swap'); }
  motionKey = key; motionCat = state.lcat;
}
function scoreBumps(app) { // pulse the matches whose status or score changed since this browser tab last drew the page
  const KEY = 'dinkabalen-2026-dec5-scores', now = {};
  for (const m of MATCHES) now[m.id] = `${statusOf(m)}:${m.sa ?? ''}-${m.sb ?? ''}`;
  let before = null;
  try { before = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { before = null; }
  try { sessionStorage.setItem(KEY, JSON.stringify(now)); } catch (e) { /* storage blocked: no pulses */ }
  if (!before) return;
  app.querySelectorAll('[data-m]').forEach(el => { const id = el.dataset.m; if (id in before && before[id] !== now[id]) el.classList.add('bump'); });
}
function upNext(tab) { // the saved team's live or next match: a band under the header on every page but My team and the venue TV; × hides it until that match changes
  const bar = $('#upnext'), HIDE = 'dinkabalen-portal.upnext-hide';
  const un = MY && tab !== 'my' && !(tab === 'live' && FIT.matches) ? upNextOf(CLUBS[MY].codes) : null;
  let hid = null; try { hid = localStorage.getItem(HIDE); } catch { /* private browsing: nothing hidden */ }
  bar.hidden = !un || un.key === hid;
  if (bar.hidden) return;
  bar.innerHTML = `<a class="un-link" href="#/my">${un.html}</a><button type="button" class="un-x" aria-label="Hide next match">${ICON.close}</button>`;
  bar.querySelector('.un-x').onclick = () => { try { localStorage.setItem(HIDE, un.key); } catch { /* private browsing: hidden until reload */ } bar.hidden = true; };
}
function upNextOf(codes) { // the most urgent pair: on court now, else the earliest next match and how many matches are still ahead on that court
  const items = codes.map(c => { const ms = teamMatches(c); const m = ms.find(x => x.status === 'live') || ms.find(x => x.status === 'scheduled' && !PENDING.has(x.id)); return m && { c, m }; })
    .filter(Boolean).sort((x, y) => (y.m.status === 'live') - (x.m.status === 'live') || x.m.start - y.m.start);
  if (!items.length) return null;
  const { c, m } = items[0], mine = m.a === c, o = mine ? m.b : m.a, opp = o ? label(o) : placeholder(m, mine ? 1 : 0);
  const who = codes.length > 1 ? `${esc(c)} · ` : '';
  if (m.status === 'live') {
    const s = mine ? [m.sa, m.sb] : [m.sb, m.sa];
    return { key: `${m.id}:live`, html: `<b class="un-tag un-live">On court</b><span class="un-main"><b>${who}Court ${m.court} · ${s.map(v => v ?? 0).join('–')}</b><small>v ${esc(opp)}</small></span>` };
  }
  const ahead = MATCHES.filter(x => x.court === m.court && x !== m && x.status !== 'completed' && x.start < m.start).length; // schedules slip: the queue says more than the clock
  return { key: `${m.id}:next`, html: `<b class="un-tag">${ahead ? 'Next match' : 'On deck'}</b><span class="un-main"><b>${who}${esc(fmtTime(m.start))} · Court ${m.court}</b><small>v ${esc(opp)} · ${ahead ? `${ahead} ${ahead === 1 ? 'match' : 'matches'} ahead on this court` : 'next on this court'}</small></span>` };
}
function qrDock(tab) { // the portal's QR code on every page, open or folded (kept per device); on the venue TV it sits in the Live header
  let dock = $('#qrdock');
  if (!dock) {
    document.body.insertAdjacentHTML('beforeend', `<aside class="qr-dock" id="qrdock" aria-label="Open this portal on a phone"><div class="qr-card"><img src="./qr-portal.svg" width="120" height="120" alt="QR code: ${esc(PORTAL_URL)}"><p><b>Scan for live scores</b><span>${esc(PORTAL_URL.replace(/^https:\/\/|\/$/g, '')).replace('/', '/<wbr>')}</span></p></div><button type="button" class="qr-toggle"></button></aside>`);
    dock = $('#qrdock');
    dock.querySelector('.qr-toggle').addEventListener('click', () => {
      try { localStorage.setItem(QR_KEY, dock.classList.contains('is-open') ? 'hide' : 'show'); } catch (e) { /* storage blocked: lasts until reload */ dock.dataset.pref = dock.classList.contains('is-open') ? 'hide' : 'show'; }
      qrDock(document.body.dataset.tab);
    });
  }
  let pref = dock.dataset.pref || null;
  try { pref = localStorage.getItem(QR_KEY) || pref; } catch (e) { /* use the in-page choice */ }
  const open = pref ? pref === 'show' : matchMedia('(min-width:1024px)').matches; // until chosen: open on big screens, folded on phones
  const btn = dock.querySelector('.qr-toggle');
  dock.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', open ? 'Hide the QR code' : 'Show the QR code');
  btn.innerHTML = open ? ICON.close : `${ICON.qr}<span>QR</span>`;
  const head = tab === 'live' && FIT.matches && $('#app .page-h');
  if (head) head.appendChild(dock); else if (dock.parentNode !== document.body) document.body.appendChild(dock);
  dock.classList.toggle('qr-inline', !!head);
}
function fireOf(code) { // on fire: no loss, at least 2 wins, and a big average winning margin; groups and playoffs both count
  let w = 0, pd = 0;
  for (const m of MATCHES) {
    if (statusOf(m) !== 'completed' || (m.a !== code && m.b !== code)) continue;
    if (winner(m) !== code) return null;
    w++; pd += Math.abs(m.sa - m.sb);
  }
  return w >= 2 && pd / w >= FIRE_MARGIN[TEAM[code].cat] ? { w, pd } : null;
}
function fireMarks(root) { // a flame after every on-fire team's name, and one line saying what it means
  const seen = {}; let any = false;
  root.querySelectorAll('a[href^="#/team/"]:not(.pairc):not(.hit)').forEach(a => {
    const code = decodeURIComponent(a.getAttribute('href').slice(7));
    if (!TEAM[code]) return;
    const f = code in seen ? seen[code] : (seen[code] = fireOf(code));
    if (!f) return;
    any = true;
    const text = `On fire: unbeaten ${f.w}–0, +${f.pd} points`;
    (a.querySelector('b') || a).insertAdjacentHTML('beforeend', `<span class="fire" role="img" aria-label="${text}" title="${text}">${FLAME}</span>`);
  });
  const ctl = root.querySelector('.controls');
  if (any && ctl && !root.querySelector('.fire-key')) ctl.insertAdjacentHTML('afterend', `<p class="fire-key">${FLAME}<span>On fire: unbeaten with 2+ wins, winning by ${FIRE_MARGIN.A}+ points a game on average (${FIRE_MARGIN.R}+ in Team of 6)</span></p>`);
}

const NAV = {
  DESK: [['home', 'Home'], ['live', 'Live'], ['my', 'My team'], ['matches', 'Schedule'], ['teams', 'Teams'], ['standings', 'Standings']],
  BOTTOM: [['home', 'Home'], ['my', 'My team'], ['live', 'Live'], ['matches', 'Schedule'], ['standings', 'Standings']],
  MENU: [['home', 'Home', 'Event details and what is next'], ['live', 'Live', 'Courts, scores and what is next'], ['my', 'My team', 'Your team and its matches'],
    ['matches', 'Schedule', 'Every match by time and court'], ['teams', 'Teams', 'Find a team or player'], ['standings', 'Standings', 'Groups and the semifinal race']],
  GUIDE_URL: 'https://qourts.github.io/dinkabalen_playerguide/'
};
const ICONS = {
  my: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  guide: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7M8 11h5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v7M14 20h3"/>'
};
// The QR image (qr-portal.svg) encodes this address; make it again with segno if the portal moves.
const PORTAL_URL = 'https://qourts.github.io/dinkabalen/';
// On fire: the smallest average winning margin per game, about 45% of the race (11 → 5; Team of 6 races to 31 → 14).
const FIRE_MARGIN = { A: 5, L: 5, R: 14 };
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ff5a1f" d="M12 1.5c1 3.6-1.6 5.4-1.6 8.3 0 1.4 1 2.4 2.2 2.4 1.6 0 2.5-1.3 2.2-3.4 2.6 1.9 4.2 4.6 4.2 7.6 0 4-3.3 6.6-7 6.6s-7-2.5-7-6.5c0-5 4.8-7.5 7-15z"/><path fill="#ffc83d" d="M12 22.2c-2 0-3.5-1.3-3.5-3.2 0-2.1 1.8-3.2 2.7-5.3 1 1.6 4.3 2.7 4.3 5.4 0 1.8-1.5 3.1-3.5 3.1z"/></svg>';
export const PLAYER_JS = [
  `const FIRE_MARGIN = ${JSON.stringify(FIRE_MARGIN)};`, `const FLAME = ${JSON.stringify(FLAME)};`, 'let motionKey = null, motionCat = null;',
  `const PORTAL_URL = ${JSON.stringify(PORTAL_URL)};`, "const QR_KEY = 'dinkabalen-portal.qr';",
  ...Object.entries(NAV).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`),
  ...Object.entries(ICONS).map(([k, d]) => `ICON.${k} = svg('${d}');`),
  'const VIEWS = { home: homeView, my: myView, live: liveView, teams: teamsView, matches: matchesView, standings: standingsByLevel };',
  shellNav, openSheet, sheetClick, twoTone, heroStats, poCard, playoffTree, podium, standingsLevels, standingsByLevel,
  motion, scoreBumps, fireOf, fireMarks, upNext, upNextOf, qrDock
].map(String).join('\n') + '\n' + WELCOME_JS;

export const PLAYER_CSS = `/* ===================== PLAYER APP SHELL: navy and lime, light or dark (added by build-player-portal.mjs) ===================== */
:root{color-scheme:light;--header-h:64px;--nav-h:68px;
  --bg:#f4f6f8;--card:#fff;--card-2:#eef2f7;--line-2:#cfd8e3;--text-2:#344054;--ink-strong:#0b1f3a;
  --page-glow:rgba(200,240,0,.16);--page-glow-2:rgba(29,95,184,.07);--bar-bg:rgba(255,255,255,.92);--bar-line:#e3e8ee;--bnav-bg:rgba(255,255,255,.97);
  --foot-bg:var(--navy);--faint:#687587;--sport-blue:#1f6bff;--sport-blue-ink:#1a56c9;--sheet-bg:#fff;--backdrop:rgba(11,31,58,.45);--img-ring:rgba(11,31,58,.1);--hover-tint:rgba(11,31,58,.05);
  --nav-cur-bg:rgba(200,240,0,.32);--nav-cur-ring:rgba(120,150,0,.55);--title-ring:#a8d000;--soft-tint:rgba(11,31,58,.07);
  --mine-bg:rgba(31,107,255,.08);--focus-bg:rgba(29,95,184,.08);--court-q-bg:rgba(11,31,58,.04);--ok-bg:rgba(15,122,61,.1);--ok-ring:rgba(15,122,61,.3);
  --pin:rgba(11,31,58,.055);--rev-bg:rgba(217,45,32,.1);--rev-ink:#b42318;--logo-shadow:0 24px 50px -26px rgba(11,31,58,.5),0 0 0 1px rgba(11,31,58,.08)}
:root[data-theme=dark]{color-scheme:dark;--bg:#04101f;--card:#0d2343;--card-2:#12305a;--canvas:#071730;--line:#1d3658;--line-2:#2c4c75;--ink:#eef3f9;--text-2:#c3d0e0;--muted:#93a7c0;--faint:#6f86a6;--blue:#a9d2ff;--amber:#f3c063;--amber-bg:rgba(243,192,99,.12);--ok:#62d08f;--lime-dk:var(--lime);--lift:0 18px 44px -26px rgba(0,0,0,.8);
  --ink-strong:#fff;--page-glow:rgba(200,240,0,.09);--page-glow-2:rgba(29,95,184,.16);--bar-bg:rgba(4,16,31,.9);--bar-line:rgba(255,255,255,.07);--bnav-bg:rgba(4,14,28,.96);
  --foot-bg:#030b17;--sheet-bg:#0a1c35;--sport-blue:#2f7bff;--sport-blue-ink:#7fb0ff;--backdrop:rgba(2,8,18,.72);--img-ring:rgba(255,255,255,.08);--hover-tint:rgba(255,255,255,.06);
  --nav-cur-bg:rgba(200,240,0,.14);--nav-cur-ring:rgba(200,240,0,.55);--title-ring:var(--lime);--soft-tint:rgba(255,255,255,.08);
  --mine-bg:rgba(47,123,255,.15);--focus-bg:rgba(169,210,255,.08);--court-q-bg:rgba(0,0,0,.2);--ok-bg:rgba(98,208,143,.12);--ok-ring:rgba(98,208,143,.3);
  --pin:rgba(255,255,255,.045);--rev-bg:rgba(217,45,32,.2);--rev-ink:#ff9a90;--logo-shadow:0 24px 50px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.07)}
body{background:repeating-linear-gradient(120deg,transparent 0 15px,var(--pin) 15px 16px),radial-gradient(900px 520px at 88% -8%,var(--page-glow),transparent 60%),radial-gradient(760px 520px at -12% 28%,var(--page-glow-2),transparent 65%),var(--bg);color:var(--ink)}
a:hover{color:var(--lime-dk)}
:focus-visible{outline-color:var(--lime-dk)}
h1,h2,h3{color:var(--ink)}
::placeholder{color:var(--faint)}
main{padding-bottom:calc(var(--nav-h) + 40px + env(safe-area-inset-bottom))}
.foot{background:var(--foot-bg);border-top:1px solid var(--line);padding-bottom:calc(var(--nav-h) + 28px + env(safe-area-inset-bottom))}

/* header: logo, team chip, More */
.topbar{position:sticky;top:0;z-index:40;background:var(--bar-bg);-webkit-backdrop-filter:saturate(1.4) blur(14px);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid var(--bar-line)}
.topbar .in{display:flex;align-items:center;gap:12px;height:var(--header-h);max-width:1280px;margin:0 auto;padding:0 var(--g)}
.topbar .brand{flex:0 0 auto;color:var(--ink)}
.topbar .brand:hover{color:var(--ink)}
body[data-tab=live] .topbar .brand{order:0}
.topbar .brand img{width:auto;height:46px;border-radius:0;box-shadow:none;filter:drop-shadow(0 2px 4px rgba(11,31,58,.25))}
.topbar .brand span{display:none}
.no-team-home .topbar .brand span{display:block}
.topbar .brand b{font-family:var(--disp);font-style:normal;font-weight:800;font-size:1.3rem;letter-spacing:.03em;line-height:1;text-transform:uppercase;color:var(--ink)}
.topbar .brand small{margin-top:3px;font-family:var(--disp);font-weight:700;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.desk-nav{display:none}
.top-actions{display:flex;align-items:center;gap:8px;min-width:0;margin-left:auto}
.team-chip{display:flex;align-items:center;gap:8px;min-width:0;min-height:40px;padding:5px 14px 5px 10px;border-radius:999px;border:1px solid var(--line-2);background:var(--card);color:var(--ink);font-weight:700;font-size:.88rem;line-height:1.1;text-decoration:none}
.team-chip:hover{color:var(--ink);border-color:var(--lime)}
.team-chip b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.team-chip svg{flex:none;width:16px;height:16px}
.team-chip .dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--lime);box-shadow:0 0 0 3px rgba(200,240,0,.18)}
.team-chip.is-empty{background:var(--lime);border-color:var(--lime);color:var(--navy)}
.team-chip.is-empty:hover{background:#d8ff33;border-color:#d8ff33;color:var(--navy)}
.no-team-home .team-chip{display:none}
.icon-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line-2);background:transparent;color:var(--ink);font:700 .88rem var(--sans);cursor:pointer}
.icon-btn:hover{border-color:var(--lime)}
.icon-btn svg{width:20px;height:20px}
.desk-nav a{white-space:nowrap;padding:9px 12px;border-radius:999px;font-family:var(--disp);font-weight:700;font-size:1.02rem;letter-spacing:.06em;text-transform:uppercase;color:var(--text-2);text-decoration:none}
.desk-nav a:hover{color:var(--ink-strong);background:var(--hover-tint)}
.desk-nav a[aria-current=page]{color:var(--ink-strong);background:var(--nav-cur-bg);box-shadow:inset 0 0 0 1px var(--nav-cur-ring)}

.theme-switch{position:relative;flex:none;width:56px;height:32px;padding:0;border-radius:999px;border:1px solid var(--line-2);background:var(--card-2);cursor:pointer}
.theme-switch .knob{position:absolute;top:3px;left:3px;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--lime);color:var(--navy);transition:transform .2s ease}
:root[data-theme=dark] .theme-switch .knob{transform:translateX(24px);background:var(--ink);color:var(--bg)}
.theme-switch .i-moon,:root[data-theme=dark] .theme-switch .i-sun{display:none}
:root[data-theme=dark] .theme-switch .i-moon{display:block}
@media (max-width:419px){#more{width:40px;padding:0}#more span{display:none}}

/* bottom tab bar with the raised Live button */
.bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:45;background:var(--bnav-bg);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-top:1px solid var(--bar-line);padding-bottom:env(safe-area-inset-bottom)}
.bottom-nav .in{display:grid;grid-template-columns:repeat(5,1fr);height:var(--nav-h);max-width:620px;margin:0 auto}
.bottom-nav a{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:var(--muted);font-size:.8rem;font-weight:600;text-decoration:none}
.bottom-nav a:hover{color:var(--ink-strong)}
.bottom-nav a svg{width:24px;height:24px}
.bottom-nav a[aria-current=page]{color:var(--ink-strong)}
.bottom-nav a[aria-current=page]::before{content:'';position:absolute;top:0;left:28%;right:28%;height:3px;border-radius:0 0 3px 3px;background:var(--lime)}
.bottom-nav a.bn-live{color:var(--ink-strong);justify-content:flex-end;padding-bottom:11px}
.bottom-nav a.bn-live::before{display:none}
.bn-orb{position:absolute;top:-20px;left:50%;width:54px;height:54px;margin-left:-27px;border-radius:50%;display:grid;place-items:center;color:var(--navy);background:radial-gradient(circle at 35% 30%,#eaff7a,var(--lime) 55%,#7a9a00);box-shadow:0 0 0 5px var(--bnav-bg),0 8px 20px rgba(200,240,0,.3)}
.bottom-nav .bn-orb svg{width:26px;height:26px}
.bn-live[aria-current=page] .bn-orb{box-shadow:0 0 0 5px var(--bnav-bg),0 0 0 7px var(--lime),0 8px 22px rgba(200,240,0,.45)}
.bn-live.is-on .bn-orb::after{content:'';position:absolute;inset:-2px;border-radius:50%;border:2px solid rgba(200,240,0,.8);animation:bn-ping 1.8s ease-out infinite}
@keyframes bn-ping{to{transform:scale(1.5);opacity:0}}

/* More sheet */
dialog.sheet{width:min(640px,100vw);max-width:100vw;max-height:88vh;margin:auto auto 0;padding:0;border:0;border-radius:20px 20px 0 0;background:var(--sheet-bg);color:var(--ink);box-shadow:0 -20px 60px rgba(0,0,0,.35);overflow:auto}
dialog.sheet::backdrop{background:var(--backdrop)}
dialog.sheet[open]{animation:sheet-in .26s cubic-bezier(.22,1,.36,1) both}
@keyframes sheet-in{from{transform:translateY(40px);opacity:0}}
.sheet-head{position:sticky;top:0;z-index:1;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 18px 12px;background:var(--sheet-bg);border-bottom:1px solid var(--line)}
.sheet-head .eyebrow{margin-bottom:4px}
.sheet-head h2{font-size:1.9rem;font-style:normal;text-transform:uppercase}
.sheet-head .icon-btn{width:40px;padding:0}
.sheet-body{display:grid;gap:14px;padding:16px 18px calc(24px + env(safe-area-inset-bottom))}
.menu-list{display:grid;gap:8px}
.menu-list a{display:flex;align-items:center;gap:14px;padding:13px 16px;border-radius:12px;background:var(--card);border:1px solid var(--line);color:var(--ink);text-decoration:none}
.menu-list a:hover{border-color:var(--lime);color:var(--ink)}
.menu-list a[aria-current=page]{border-color:var(--lime)}
.menu-list svg{flex:none;width:24px;height:24px;color:var(--lime-dk)}
.menu-list strong{display:block;font-size:1.02rem}
.menu-list small{display:block;font-size:.86rem;color:var(--muted)}
.sheet-fresh{font-size:.86rem;color:var(--muted);text-align:center}

/* page titles: lime eyebrow, outlined condensed title, last word in lime */
.eyebrow{color:var(--lime-dk);font-size:.9rem;letter-spacing:.16em}
.page-h{margin-bottom:24px}
.page-h h1{display:inline-block;margin-top:2px;padding:.1em .34em .04em;border:3px solid var(--title-ring);border-radius:.3em;font-style:normal;font-size:clamp(2.5rem,11vw,4.2rem);line-height:.95;text-transform:uppercase;color:var(--ink-strong)}
.page-h h1 em{font-style:normal;color:var(--lime-dk)}
.team-h h1{font-style:normal;text-transform:uppercase}
.page-h p.muted{margin-top:12px;color:var(--text-2)}
.page-h>div::after,.team-h>div:first-child::after{display:none}
h1,h2,.slot-h,.court-n b,main .tbl-h b,.brk h3,.lv-cat b,.kv dd,.next-t,.next-o{font-style:normal}
.sect-h h2{text-transform:uppercase}
.sect-h h2::before{display:none}
.sect-h a,.back a{color:var(--lime-dk)}

/* home hero: centred on phones, as on ALL-OUT */
.hero{background:transparent;color:var(--ink);text-align:center;justify-items:center;padding:30px var(--g) 28px}
.hero::after{right:-30%;top:-25%;width:120%;height:120%;background:radial-gradient(closest-side,rgba(200,240,0,.12),transparent)}
.hero-in{display:grid;justify-items:center;width:100%}
.hero-logo{order:-1;width:136px;border-radius:28px;box-shadow:var(--logo-shadow)}
.hero h1{font-style:normal;text-transform:uppercase;color:var(--ink-strong)}
.hero .eyebrow{color:var(--lime-dk)}
.hero .btn-ghost{color:var(--ink);border-color:var(--line-2)}
.hero .btn-ghost:hover{color:var(--ink);border-color:var(--lime-dk)}
.hero-lead{color:var(--text-2)}
.find{width:100%}
.hero-cta{justify-content:center}
.hero .btn{min-height:52px;padding:0 26px;font-size:1.15rem}
.status{justify-content:center;background:transparent;border-bottom:1px solid var(--line)}
.hits p{color:var(--text-2)}

/* surfaces */
.note,.empty,.fx-list,.tline,.cats,.court,main .tbl,.prov,.titem,.kv,.qline,.pairc,.pm,.club,.lres li,.brk,.mx-pairs li{background:var(--card);border-color:var(--line)}
main .tbl,.court{border:1px solid var(--line)}
.kv div{background:transparent}
.hit{background:var(--card-2);color:var(--ink)}
input[type=search],select,input[type=number]{background:var(--card);border-color:var(--line-2);color:var(--ink)}
.band{border-bottom:1px solid var(--line)}
.court-n,main .tbl-h,.pairc header{background:linear-gradient(100deg,#12305a,#1a3f72)}
/* one colour per category on group tables: Active blue, Leisure green (white text), Team of 6 lime (navy text); each passes 4.5:1 */
main .tbl-A .tbl-h{background:linear-gradient(100deg,#0b3d9e,#1f5fe0)}
main .tbl-L .tbl-h{background:linear-gradient(100deg,#075238,#0d7a4e)}
main .tbl-R .tbl-h{background:linear-gradient(100deg,#a8d000,#c8f000);color:#0b1f3a}
main .tbl-A .tbl-h span,main .tbl-L .tbl-h span{color:rgba(255,255,255,.9)}
main .tbl-R .tbl-h b,main .tbl-R .tbl-h span{color:#0b1f3a}
.next,.mycard,.pv{border:1px solid var(--line-2)}
.steps li::before{background:var(--card-2);box-shadow:inset 0 0 0 1px var(--line-2)}
.titem:hover,.pairc:hover{border-color:var(--lime)}
td{border-top-color:var(--line)}
th{border-bottom-color:var(--line)}
tr.cut td{border-top-color:var(--line-2)}
/* your team: a light blue wash fading from a lime edge bar (the Live board stays neutral) */
.fx-mine{background:linear-gradient(90deg,var(--mine-bg),transparent 75%),var(--card);box-shadow:inset 5px 0 0 var(--lime)}
tr.mine td{background:var(--mine-bg)}
tr.mine td:first-child{box-shadow:inset 4px 0 0 var(--lime)}
body[data-tab=live] .fx-mine,body[data-tab=live] tr.mine td:first-child{box-shadow:none}
tr.focus td{background:var(--focus-bg)}
.court .fx-s:not(:empty),.lr-s{background:#030b17;color:var(--lime)}
.court .fx-t.lose .fx-s{background:var(--soft-tint);color:var(--muted)}
main .rk{background:var(--soft-tint);color:var(--ink)}
.pm-score i.l{background:var(--soft-tint);color:var(--muted)}
body[data-tab=live] .court-q{background:var(--court-q-bg);border-top-color:var(--line)}
.fx-time,.hit b,.tline time,.court-next b,.titem b,.kv dd,.fx-s,.slot-h,.slot .fx-court,.pc-who,.pv .qline,.pm-vs a,.pm-vs b,.mx-a,.mx-b,.mx-pairs em,.club-h b,.club li b,.lr-t.w,.lv-cat b,.brk h3,body[data-tab=live] .lv-clock,body[data-tab=live] .court-q li,body[data-tab=live] .court-q li.cq-deck time{color:var(--ink)}

/* buttons, filters and chips: rounded pills, no slant */
.btn{border-radius:999px;border-color:var(--line-2);background:transparent;color:var(--ink);text-transform:uppercase}
.btn:hover{border-color:var(--lime);color:var(--ink)}
.btn-lime{background:var(--lime);border-color:var(--lime);color:var(--navy)}
.btn-lime:hover{background:#d8ff33;border-color:#d8ff33;color:var(--navy)}
/* buttons on the navy team cards and page-header bands (dark in both themes): white outline, solid lime once saved */
.pv .btn,.mycard .btn,body:not([data-tab=live]) .page-h .btn{color:#fff;border-color:rgba(255,255,255,.5)}
/* team card stats: record (Rank W L) over points (PE PC PD PQ) on phones, one row of seven from 600px; label and number centred */
.pv-kv{display:grid;grid-template-columns:repeat(12,minmax(0,1fr))}
.pv-kv div{grid-column:span 3;min-width:0;display:grid;justify-items:center;padding:8px 4px;text-align:center}
.pv-kv div:nth-child(-n+3){grid-column:span 4}
@media (min-width:600px){.pv-kv{grid-template-columns:repeat(7,minmax(0,1fr))}.pv-kv div,.pv-kv div:nth-child(-n+3){grid-column:auto}}
.pv .btn:hover,.mycard .btn:hover,body:not([data-tab=live]) .page-h .btn:hover{color:#fff;border-color:var(--lime)}
.pv .mybtn[aria-pressed=true],.mycard .mybtn[aria-pressed=true],body:not([data-tab=live]) .page-h .mybtn[aria-pressed=true]{background:var(--lime);border-color:var(--lime);color:var(--navy)}
.seg button{transform:skewX(-12deg);min-height:40px;padding:0 18px;border-radius:6px;border-color:var(--line-2);background:var(--card);color:var(--text-2);font-size:1rem}
.seg button:hover{color:var(--ink-strong);border-color:var(--lime)}
.seg button[aria-pressed=true]{background:var(--lime);border-color:var(--lime);color:var(--navy)}
.st,.deck{transform:none;border-radius:999px}
.st{background:var(--soft-tint);color:var(--text-2)}
.st-live{background:var(--live);color:#fff}
.st-completed{background:var(--ok-bg);color:var(--ok);box-shadow:inset 0 0 0 1px var(--ok-ring)}
.st-pending{background:var(--amber-bg);color:var(--amber)}
.st-review{background:var(--rev-bg);color:var(--rev-ink)}
.ph{background:var(--soft-tint);color:var(--ink)}
.ph-rr,.ph-po{background:var(--lime);color:var(--navy)}

/* home: an arena panel in navy and electric blue (dark in both themes), court lines, speed stripes, slanted edge */
.hero{background:linear-gradient(115deg,#051228 0%,#0a2350 40%,#0f3f9e 76%,#1a5fe6 100%);color:#fff;isolation:isolate;
  clip-path:polygon(0 0,100% 0,100% calc(100% - 30px),0 100%);padding-bottom:62px}
.hero::before{content:'';display:none;position:absolute;z-index:0;left:50%;bottom:-4%;width:min(820px,140%);aspect-ratio:2.2/1;pointer-events:none;
  transform:translateX(-50%) perspective(700px) rotateX(58deg);border:2px solid rgba(255,255,255,.16);
  background:linear-gradient(90deg,transparent calc(50% - 2px),rgba(200,240,0,.55) calc(50% - 2px) calc(50% + 2px),transparent 0),
    linear-gradient(90deg,transparent 34%,rgba(255,255,255,.16) 34% 34.4%,transparent 34.4% 65.6%,rgba(255,255,255,.16) 65.6% 66%,transparent 0),
    linear-gradient(0deg,transparent calc(50% - 1px),rgba(255,255,255,.16) calc(50% - 1px) calc(50% + 1px),transparent 0) left/34% 100% no-repeat,
    linear-gradient(0deg,transparent calc(50% - 1px),rgba(255,255,255,.16) calc(50% - 1px) calc(50% + 1px),transparent 0) right/34% 100% no-repeat}
.hero::after{z-index:0;right:-4%;top:0;width:48%;height:100%;background:repeating-linear-gradient(115deg,transparent 0 22px,rgba(255,255,255,.06) 22px 27px);
  -webkit-mask:linear-gradient(90deg,transparent,#000 70%);mask:linear-gradient(90deg,transparent,#000 70%)}
.hero .eyebrow{display:inline-flex;align-items:center;gap:10px;color:var(--lime)}
.hero .eyebrow::before{content:'';display:none;flex:none;width:24px;height:5px;background:linear-gradient(90deg,var(--sport-blue) 0 50%,var(--lime) 50%);transform:skewX(-24deg)}
.hero h1{color:#fff;font-style:italic;text-shadow:0 6px 30px rgba(0,0,0,.35)}
.hero h1 em{font-style:inherit;color:var(--lime)}
.hero-stats{display:grid;grid-template-columns:repeat(4,auto);justify-content:center;margin:20px 0 24px;padding:0;list-style:none}
.hero-stats li{display:grid;justify-items:center;padding:0 12px;border-left:1px solid rgba(255,255,255,.2)}
.hero-stats li:first-child{border-left:0}
.hero-stats b{font-family:var(--ui);font-weight:700;font-size:clamp(1.7rem,6vw,2.7rem);line-height:1;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
.hero-stats b small{margin-left:3px;font-size:.42em;color:var(--lime)}
.hero-stats span{margin-top:5px;font-family:var(--disp);font-weight:700;font-size:.74rem;letter-spacing:.16em;text-transform:uppercase;color:#c4dbff}
.hero .find input{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.24);border-radius:14px;color:#fff}
.hero .find input::placeholder{color:rgba(255,255,255,.7)}
.hero .find input:focus{border-color:var(--sport-blue);box-shadow:0 0 0 3px rgba(47,123,255,.45);outline:0}
.hero .hits p{color:rgba(255,255,255,.85)}
.hero .btn-ghost,.hero .btn-ghost:hover{color:#fff;border-color:rgba(255,255,255,.4)}
.hero .btn-ghost:hover{border-color:var(--lime)}
.hero .btn-lime{box-shadow:0 10px 28px -10px rgba(200,240,0,.7)}
.hero-logo{height:auto;border-radius:0;box-shadow:none;transform:rotate(-5deg);filter:drop-shadow(0 4px 2px rgba(0,0,0,.25)) drop-shadow(0 22px 26px rgba(0,0,0,.5))}
.status{box-shadow:inset 4px 0 0 var(--sport-blue)}
.note{border:1px solid var(--line);border-left:4px solid var(--sport-blue);background:var(--card);color:var(--text-2)}
.sect-h h2{display:flex;align-items:center;gap:12px}
.sect-h h2::before{display:block;content:'';flex:none;width:16px;height:.7em;background:linear-gradient(90deg,var(--sport-blue) 0 50%,var(--lime) 50%);transform:skewX(-18deg)}
.sect-h a,.back a{color:var(--sport-blue-ink)}
body[data-tab=home] .fx-list{border-top:3px solid var(--sport-blue)}
.tline li{position:relative}
.tline li::before{content:'';position:absolute;left:0;top:12px;bottom:12px;width:4px;border-radius:0 4px 4px 0;background:var(--sport-blue)}
.tline li:first-child::before{background:var(--lime)}
.tline time{font-family:var(--ui);font-size:1.1rem;color:var(--sport-blue-ink)}
.steps li::before{background:var(--sport-blue);color:#fff;box-shadow:none;font-family:var(--ui);border-radius:10px;transform:skewX(-8deg)}
.topbar::after{content:'';position:absolute;left:0;right:0;bottom:-3px;height:3px;background:linear-gradient(90deg,var(--sport-blue) 0 62%,var(--lime) 62%);pointer-events:none}
.fx-list{border-top:3px solid var(--sport-blue)}
/* page titles: italic, no box; on every page but Live (a full-screen board) they sit on the same arena band as the home hero */
.page-h h1{border:0;padding:0;border-radius:0;font-style:italic}
.page-h .eyebrow{display:flex;align-items:center;gap:10px}
.page-h .eyebrow::before{content:'';flex:none;width:24px;height:5px;background:linear-gradient(90deg,var(--sport-blue) 0 50%,var(--lime) 50%);transform:skewX(-24deg)}
body:not([data-tab=live]) .page-h{position:relative;isolation:isolate;overflow:hidden;margin:-36px calc(var(--g) * -1) 28px;padding:34px var(--g) 50px;
  background:linear-gradient(115deg,#051228 0%,#0a2350 45%,#0f3f9e 82%,#1a5fe6 100%);clip-path:polygon(0 0,100% 0,100% calc(100% - 24px),0 100%)}
body:not([data-tab=live]) .page-h::after{content:'';position:absolute;z-index:-1;right:-4%;top:0;width:52%;height:100%;background:repeating-linear-gradient(115deg,transparent 0 22px,rgba(255,255,255,.06) 22px 27px);
  -webkit-mask:linear-gradient(90deg,transparent,#000 70%);mask:linear-gradient(90deg,transparent,#000 70%);pointer-events:none}
body:not([data-tab=live]) .page-h .eyebrow{color:var(--lime)}
body:not([data-tab=live]) .page-h h1{color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.35)}
body:not([data-tab=live]) .page-h h1 em{font-style:inherit;color:var(--lime)}
body:not([data-tab=live]) .page-h p,body:not([data-tab=live]) .page-h .muted{color:#c4dbff}
body:not([data-tab=live]) .page-h a{color:#fff}
/* playoff bracket (Standings, Schedule, Live): category-coloured header, semifinals joined to the final, gold champion strip */
.po{container-type:inline-size;border:1px solid var(--line);border-radius:18px;background:var(--card);box-shadow:var(--lift);overflow:hidden}
.po-h{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:13px 16px;background:linear-gradient(100deg,#12305a,#1a3f72);color:#fff}
.po-h::after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 62%,rgba(255,255,255,.07) 62% 74%,transparent 74%);pointer-events:none}
.po-A .po-h{background:linear-gradient(100deg,#0b3d9e,#1f5fe0)}
.po-L .po-h{background:linear-gradient(100deg,#075238,#0d7a4e)}
.po-R .po-h{background:linear-gradient(100deg,#a8d000,#c8f000);color:#0b1f3a}
.po-R .po-h span{color:#0b1f3a}
.po-h b{font-family:var(--disp);font-weight:800;font-size:1.25rem;letter-spacing:.02em;text-transform:uppercase}
.po-h span{font-family:var(--disp);font-weight:700;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.9)}
.po-tree{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"sf f" ". b";column-gap:30px;row-gap:14px;padding:16px}
.po-sf{grid-area:sf;position:relative;display:grid;gap:12px}
.po-f{grid-area:f;position:relative;align-self:center}
.po-b{grid-area:b}
.po-sf::after{content:'';position:absolute;top:calc(25% - 3px);bottom:calc(25% - 3px);right:-16px;width:15px;border:2px solid var(--sport-blue);border-left:0;border-radius:0 10px 10px 0;opacity:.7}
.po-f::before{content:'';position:absolute;left:-16px;top:50%;width:16px;border-top:2px solid var(--sport-blue);opacity:.7}
.po-m{border:1px solid var(--line);border-radius:12px;background:var(--card-2);overflow:hidden}
.po-CHAMPIONSHIP{border:2px solid var(--title-ring)}
.po-live{border-color:var(--live);box-shadow:0 0 0 1px var(--live)}
.po-mh{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;padding:7px 10px;border-bottom:1px solid var(--line);font-size:.74rem;color:var(--muted)}
.po-mh b{font-family:var(--disp);font-weight:800;font-size:.82rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.po-CHAMPIONSHIP .po-mh b::before,.po-BRONZE .po-mh b::before{content:'';display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;vertical-align:1px;background:#f5c518}
.po-BRONZE .po-mh b::before{background:#cd7f32}
.po-lvl{display:grid;gap:12px;padding:16px}
.po-next{font-size:.9rem;color:var(--text-2)}
.po-next b{color:var(--ink)}
.pd{display:grid;gap:6px;margin:0;padding:0;list-style:none}
.pd li{display:flex;align-items:center;gap:12px;min-height:42px;padding:6px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card-2)}
.pd-p{flex:none;display:grid;place-items:center;width:44px;height:26px;border-radius:6px;transform:skewX(-12deg);background:var(--soft-tint);color:var(--ink);font:800 .92rem var(--disp);letter-spacing:.04em}
.pd-g .pd-p{background:linear-gradient(100deg,#f5c518,#ffe27a);color:#1a1400}
.pd-s .pd-p{background:linear-gradient(100deg,#aeb6c2,#e3e8ee);color:#1a2230}
.pd-b .pd-p{background:linear-gradient(100deg,#b8682a,#e0a06a);color:#1f0f00}
.pd-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
.pd-n a{color:var(--ink);text-decoration:none}
.pd-n a:hover{color:var(--sport-blue-ink)}
.pd-n .tbd{color:var(--muted);font-weight:600;font-style:italic}
.po-mh .st{margin-left:auto}
.po-t{display:flex;align-items:center;gap:8px;min-height:38px;padding:6px 10px;border-left:3px solid transparent}
.po-t + .po-t{border-top:1px solid var(--line)}
.po-t i{flex:none;padding:1px 6px;border-radius:4px;background:var(--soft-tint);color:var(--text-2);font:700 .72rem var(--disp);font-style:normal;letter-spacing:.06em}
.po-n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
.po-n a{color:var(--ink);text-decoration:none}
.po-n a:hover,.po-t.me .po-n a{color:var(--sport-blue-ink)}
.po-n .tbd{color:var(--muted);font-weight:600;font-style:italic}
.po-s{flex:none;min-width:2ch;text-align:right;font-family:var(--ui);font-size:1.15rem;font-variant-numeric:tabular-nums;color:var(--ink)}
.po-t.win{border-left-color:var(--lime);background:var(--mine-bg)}
.po-t.lose .po-n a,.po-t.lose .po-s{color:var(--muted)}
.po-champ{display:flex;align-items:center;gap:12px;margin:0 16px 16px;padding:10px 14px;border-radius:12px;background:linear-gradient(100deg,#f5c518,#ffe27a);color:#1a1400}
.po-champ span{flex:none;font:800 .74rem var(--disp);letter-spacing:.14em;text-transform:uppercase}
.po-champ b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:800 1.2rem var(--disp);text-transform:uppercase}
@container (max-width:360px){.po-tree{grid-template-columns:minmax(0,1fr);grid-template-areas:"sf" "f" "b"}.po-sf::after,.po-f::before{display:none}}
/* Live board: the same bracket, tighter, so three categories fit beside the courts */
body[data-tab=live] .lv-st .po-h{padding:7px 12px}
body[data-tab=live] .lv-st .po-h b{font-size:1.05rem}
body[data-tab=live] .lv-st .po-tree{column-gap:26px;row-gap:8px;padding:10px}
body[data-tab=live] .lv-st .po-sf{gap:8px}
body[data-tab=live] .lv-st .po-mh{padding:3px 8px}
body[data-tab=live] .lv-st .po-t{min-height:28px;padding:2px 8px}
body[data-tab=live] .lv-st .po-champ{margin:0 10px 10px;padding:5px 10px}
@media (min-width:760px){
  .hero{padding-bottom:84px;clip-path:polygon(0 0,100% 0,100% calc(100% - 44px),0 100%)}
  .hero .eyebrow::before{display:block}
  .hero::before{display:block;left:auto;right:-2%;bottom:-16%;transform:perspective(700px) rotateX(60deg);width:48%}
  .hero-stats{justify-content:start}
  .hero-stats li{justify-items:start;padding:0 22px}
  .hero-stats li:first-child{padding-left:0}
}
@media (min-width:1440px){ /* five Up next cards in a row: time and court keep their width; category and status wrap */
  body[data-tab=home] .fx{grid-template-columns:auto minmax(0,1fr)}
  body[data-tab=home] .fx-info{flex-wrap:wrap;row-gap:4px}
}

/* Motion, only on a change: a new page fades up, the next Live page slides in, a score that just arrived pulses */
@keyframes view-in{from{opacity:0;transform:translateY(10px)}}
.view-in{animation:view-in .2s ease-out}
@keyframes lv-swap{from{opacity:0;transform:translateX(28px)}}
.lv-swap{animation:lv-swap .45s cubic-bezier(.22,1,.36,1)}
@keyframes bump{0%,100%{box-shadow:0 0 0 0 rgba(200,240,0,0)}18%{box-shadow:0 0 0 3px var(--lime)}}
.bump{animation:bump 1.4s ease-out 2}
@keyframes num-pop{30%{transform:scale(1.35)}}
.bump .fx-s,.bump .lr-s,.bump .po-s{display:inline-block;animation:num-pop .55s ease-out 2}

/* Up next: the saved team's live or next match, a navy band inside the sticky header (content lines up with the header's) */
.upnext{display:flex;align-items:center;gap:8px;padding:6px max(var(--g), calc((100% - 1280px) / 2 + var(--g)));background:var(--navy);color:#fff;line-height:1.25}
.un-link{flex:1;display:flex;align-items:center;gap:10px;min-width:0;color:#fff;text-decoration:none}
.un-link:hover{color:#fff}
.un-x{flex:none;display:grid;place-items:center;width:36px;height:36px;margin-right:-8px;padding:0;border:0;border-radius:50%;background:none;color:#c4dbff;cursor:pointer}
.un-x:hover{background:rgba(255,255,255,.12);color:#fff}
.un-x svg{width:18px;height:18px}
.upnext[hidden]{display:none}
.un-tag{flex:none;padding:3px 8px;border-radius:6px;background:var(--lime);color:var(--navy);font-size:.68rem;font-weight:900;letter-spacing:.06em;text-transform:uppercase;transform:skewX(-10deg)}
.un-tag.un-live{background:#ff3b3b;color:#fff}
.un-main{display:grid;min-width:0}
.un-main b{font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.un-main small{font-size:.75rem;color:#c4dbff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* QR code: sticky in a corner (above the bottom tabs on phones), or inside the Live header on the venue TV */
.qr-dock{position:fixed;z-index:41;right:10px;bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 8px)}
.qr-card{display:none;align-items:center;gap:12px;padding:10px 12px 10px 10px;border-radius:16px;background:#fff;color:var(--navy);border:1px solid rgba(11,31,58,.12);box-shadow:0 10px 28px rgba(11,31,58,.28)}
.qr-dock.is-open .qr-card{display:flex}
.qr-card img{display:block;width:120px;height:120px;padding:6px;background:#fff;image-rendering:pixelated}
.qr-card p{margin:0;display:grid;gap:3px;max-width:120px}
.qr-card b{font-size:.95rem;line-height:1.15}
.qr-card span{font-size:.72rem;color:#5a6d88}
.qr-toggle{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:var(--navy);color:#fff;font-weight:800;font-size:.8rem;letter-spacing:.06em;box-shadow:0 8px 22px rgba(11,31,58,.3);cursor:pointer}
.qr-toggle svg{width:18px;height:18px}
.qr-dock.is-open .qr-toggle{position:absolute;top:-12px;right:-8px;width:32px;min-height:32px;height:32px;padding:0;justify-content:center}
.qr-dock.is-open .qr-toggle svg{width:15px;height:15px}
.qr-toggle:focus-visible{outline:3px solid var(--lime);outline-offset:2px}
.qr-dock.qr-inline{position:relative;right:auto;bottom:auto;z-index:auto;margin-left:16px;flex:none}
.qr-inline .qr-card img{width:clamp(96px,8vw,180px);height:clamp(96px,8vw,180px)} /* bigger on a TV, to scan from a few metres */
@media (min-width:1024px){.qr-dock{right:auto;left:20px;bottom:20px}}
@media print{.qr-dock{display:none}}

/* On fire: unbeaten with a big winning margin */
.fire{display:inline-flex;width:1.05em;height:1.05em;margin-left:5px;vertical-align:-.15em;flex:none}
.fire svg{width:100%;height:100%;filter:drop-shadow(0 1px 2px rgba(255,90,31,.35))}
.fire-key{display:flex;align-items:center;gap:8px;margin:10px 0 0;font-size:.85rem;color:var(--faint)}
.fire-key svg{width:16px;height:16px;flex:none}

@media (prefers-reduced-motion:reduce){.bn-live.is-on .bn-orb::after{animation:none;opacity:.6}dialog.sheet[open]{animation:none}.theme-switch .knob{transition:none}
  .view-in,.lv-swap,.bump,.bump .fx-s,.bump .lr-s,.bump .po-s{animation:none}.bump{box-shadow:0 0 0 2px var(--lime)}}
@media (min-width:520px){.topbar .brand span{display:block}}
@media (min-width:600px){dialog.sheet{margin:auto;border-radius:20px;border:1px solid var(--line-2)}}
@media (min-width:760px){
  .hero{text-align:left;justify-items:stretch;border-radius:0}
  .hero-in{justify-items:start}
  .hero-logo{order:0;width:220px}
  .hero-cta,.status{justify-content:flex-start}
  .slot-h{border-top-color:var(--sport-blue)}
}
@media (min-width:1024px){
  .desk-nav{display:flex;gap:2px;margin-left:auto}
  .desk-nav + .top-actions{margin-left:8px}
  .topbar .brand span,.no-team-home .topbar .brand span{display:none}
  .team-chip{max-width:220px}
  .bottom-nav{display:none}
  .hero-logo{width:clamp(300px,25vw,360px)}
  main{padding-bottom:56px}
  .foot{padding-bottom:28px}
}
@media (min-width:1300px){.topbar .brand span,.no-team-home .topbar .brand span{display:block}}
` + WELCOME_CSS;
