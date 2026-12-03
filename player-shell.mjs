// Dinkabalen 2026 · Player Portal app shell. build-player-portal.mjs adds this to the public file only;
// the Admin file is not changed. Layout follows the ALL-OUT player portal (sticky header with a team chip
// and More button, bottom tab bar with a raised Live button, More sheet, outlined page titles),
// in Dinkabalen navy and lime. Light by default; the header switch turns on the dark theme (kept per device).
// Phone first; wider screens are added with min-width queries.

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
</div></header>`;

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
  chip.innerHTML = MY ? `<span class="dot" aria-hidden="true"></span><b>${esc(clubName(MY))}</b>` : `${ICON.search}<b>Find my team</b>`;
  chip.setAttribute('aria-label', MY ? 'My team: ' + clubName(MY) : 'Find my team');
  document.body.classList.toggle('no-team-home', !MY && tab === 'home');
  const sheet = $('#sheet');
  if (sheet.open) sheet.close();
}
function openSheet() {
  const tab = document.body.dataset.tab, sheet = $('#sheet');
  const item = (href, icon, title, sub, current, external) => `<a href="${href}"${current ? ' aria-current="page"' : ''}${external ? ' target="_blank" rel="noopener"' : ''}>${icon}<span><strong>${title}</strong><small>${sub}</small></span></a>`;
  sheet.innerHTML = `<div class="sheet-head"><div><p class="eyebrow">${esc(TOURNAMENT.name)}</p><h2 id="sheet-t">All sections</h2></div><button type="button" class="icon-btn" data-close aria-label="Close">${ICON.close}</button></div>
    <div class="sheet-body"><nav class="menu-list" aria-label="All sections">${MENU.map(([k, v, d]) => item('#/' + k, ICON[k], v, d, k === tab)).join('')}${item(GUIDE_URL, ICON.guide, 'Player guide', 'Rules, format and tiebreakers', false, true)}</nav>
    <button type="button" class="btn btn-lime" data-reload>Reload for the latest results</button><p class="sheet-fresh">${esc(freshness())}</p></div>`;
  sheet.showModal();
}
function sheetClick(e) {
  const sheet = e.currentTarget;
  if (e.target.closest('[data-reload]')) { location.reload(); return; }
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
function twoTone(app) { // last word of a page title in lime, as on the ALL-OUT portal
  app.querySelectorAll('.page-h h1, .hero h1').forEach(h => { if (!h.children.length) h.innerHTML = h.innerHTML.replace(/ (\S+)$/, ' <em>$1</em>'); });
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
  close: '<path d="M6 6l12 12M18 6 6 18"/>'
};
export const PLAYER_JS = [
  ...Object.entries(NAV).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`),
  ...Object.entries(ICONS).map(([k, d]) => `ICON.${k} = svg('${d}');`),
  'const VIEWS = { home: homeView, my: myView, live: liveView, teams: teamsView, matches: matchesView, standings: standingsView };',
  shellNav, openSheet, sheetClick, twoTone, heroStats
].map(String).join('\n') + '\n';

export const PLAYER_CSS = `/* ===================== PLAYER APP SHELL: navy and lime, light or dark (added by build-player-portal.mjs) ===================== */
:root{color-scheme:light;--header-h:64px;--nav-h:68px;
  --bg:#f4f6f8;--card:#fff;--card-2:#eef2f7;--line-2:#cfd8e3;--text-2:#344054;--ink-strong:#0b1f3a;
  --page-glow:rgba(200,240,0,.16);--page-glow-2:rgba(29,95,184,.07);--bar-bg:rgba(255,255,255,.92);--bar-line:#e3e8ee;--bnav-bg:rgba(255,255,255,.97);
  --foot-bg:var(--navy);--faint:#687587;--sport-blue:#1f6bff;--sport-blue-ink:#1a56c9;--sheet-bg:#fff;--backdrop:rgba(11,31,58,.45);--img-ring:rgba(11,31,58,.1);--hover-tint:rgba(11,31,58,.05);
  --nav-cur-bg:rgba(200,240,0,.32);--nav-cur-ring:rgba(120,150,0,.55);--title-ring:#a8d000;--soft-tint:rgba(11,31,58,.07);
  --mine-bg:rgba(200,240,0,.2);--focus-bg:rgba(29,95,184,.08);--court-q-bg:rgba(11,31,58,.04);--ok-bg:rgba(15,122,61,.1);--ok-ring:rgba(15,122,61,.3);
  --rev-bg:rgba(217,45,32,.1);--rev-ink:#b42318;--logo-shadow:0 24px 50px -26px rgba(11,31,58,.5),0 0 0 1px rgba(11,31,58,.08)}
:root[data-theme=dark]{color-scheme:dark;--bg:#04101f;--card:#0d2343;--card-2:#12305a;--canvas:#071730;--line:#1d3658;--line-2:#2c4c75;--ink:#eef3f9;--text-2:#c3d0e0;--muted:#93a7c0;--faint:#6f86a6;--blue:#a9d2ff;--amber:#f3c063;--amber-bg:rgba(243,192,99,.12);--ok:#62d08f;--lime-dk:var(--lime);--lift:0 18px 44px -26px rgba(0,0,0,.8);
  --ink-strong:#fff;--page-glow:rgba(200,240,0,.09);--page-glow-2:rgba(29,95,184,.16);--bar-bg:rgba(4,16,31,.9);--bar-line:rgba(255,255,255,.07);--bnav-bg:rgba(4,14,28,.96);
  --foot-bg:#030b17;--sheet-bg:#0a1c35;--sport-blue:#2f7bff;--sport-blue-ink:#7fb0ff;--backdrop:rgba(2,8,18,.72);--img-ring:rgba(255,255,255,.08);--hover-tint:rgba(255,255,255,.06);
  --nav-cur-bg:rgba(200,240,0,.14);--nav-cur-ring:rgba(200,240,0,.55);--title-ring:var(--lime);--soft-tint:rgba(255,255,255,.08);
  --mine-bg:rgba(200,240,0,.07);--focus-bg:rgba(169,210,255,.08);--court-q-bg:rgba(0,0,0,.2);--ok-bg:rgba(98,208,143,.12);--ok-ring:rgba(98,208,143,.3);
  --rev-bg:rgba(217,45,32,.2);--rev-ink:#ff9a90;--logo-shadow:0 24px 50px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.07)}
body{background:radial-gradient(900px 520px at 88% -8%,var(--page-glow),transparent 60%),radial-gradient(760px 520px at -12% 28%,var(--page-glow-2),transparent 65%),var(--bg);color:var(--ink)}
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
.topbar .brand img{width:40px;height:40px;border-radius:10px;box-shadow:0 0 0 1px var(--img-ring)}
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
.note,.empty,.fx-list,.tline,.cats,.court,main .tbl,.prov,.titem,.kv,.qline,.pairc,.pm,.club,.lres li,.brk{background:var(--card);border-color:var(--line)}
main .tbl,.court{border:1px solid var(--line)}
.kv div{background:transparent}
.hit{background:var(--card-2);color:var(--ink)}
input[type=search],select,input[type=number]{background:var(--card);border-color:var(--line-2);color:var(--ink)}
.band{border-bottom:1px solid var(--line)}
.court-n,main .tbl-h,.pairc header{background:linear-gradient(100deg,#12305a,#1a3f72)}
.next,.mycard,.pv{border:1px solid var(--line-2)}
.steps li::before{background:var(--card-2);box-shadow:inset 0 0 0 1px var(--line-2)}
.titem:hover,.pairc:hover{border-color:var(--lime)}
td{border-top-color:var(--line)}
th{border-bottom-color:var(--line)}
tr.cut td{border-top-color:var(--line-2)}
.fx-mine,tr.mine td{background:var(--mine-bg)}
tr.focus td{background:var(--focus-bg)}
.court .fx-s:not(:empty),.lr-s{background:#030b17;color:var(--lime)}
.court .fx-t.lose .fx-s{background:var(--soft-tint);color:var(--muted)}
main .rk{background:var(--soft-tint);color:var(--ink)}
.pm-score i.l{background:var(--soft-tint);color:var(--muted)}
body[data-tab=live] .court-q{background:var(--court-q-bg);border-top-color:var(--line)}
.fx-time,.hit b,.tline time,.court-next b,.titem b,.kv dd,.fx-s,.slot-h,.slot .fx-court,.pc-who,.pv .qline,.pm-vs a,.pm-vs b,.club-h b,.club li b,.lr-t.w,.lv-cat b,.brk h3,body[data-tab=live] .lv-clock,body[data-tab=live] .court-q li,body[data-tab=live] .court-q li.cq-deck time{color:var(--ink)}

/* buttons, filters and chips: rounded pills, no slant */
.btn{border-radius:999px;border-color:var(--line-2);background:transparent;color:var(--ink);text-transform:uppercase}
.btn:hover{border-color:var(--lime);color:var(--ink)}
.btn-lime{background:var(--lime);border-color:var(--lime);color:var(--navy)}
.btn-lime:hover{background:#d8ff33;border-color:#d8ff33;color:var(--navy)}
.seg button{transform:none;min-height:40px;padding:0 16px;border-radius:999px;border-color:var(--line-2);background:var(--card);color:var(--text-2);font-size:1rem}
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

@media (prefers-reduced-motion:reduce){.bn-live.is-on .bn-orb::after{animation:none;opacity:.6}dialog.sheet[open]{animation:none}.theme-switch .knob{transition:none}}
@media (min-width:520px){.topbar .brand span{display:block}}
@media (min-width:600px){dialog.sheet{margin:auto;border-radius:20px;border:1px solid var(--line-2)}}
@media (min-width:760px){
  .hero{text-align:left;justify-items:stretch;border-radius:0}
  .hero-in{justify-items:start}
  .hero-logo{order:0;width:220px}
  .hero-cta,.status{justify-content:flex-start}
  .slot-h{border-top-color:var(--line-2)}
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
`;
