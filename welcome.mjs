// Walkthrough on the player portal's Home page: a self-playing tour of the portal and of how the chosen group plays.
// Imported by player-shell.mjs; build-player-portal.mjs puts ${walkthrough()} on Home and calls welcomeInit(tab) after each draw.
// Like the shell, the functions below run inside the portal page (copied as source text) and use its globals:
// $, esc, state, MY, TEAM, TEAMS, CAT, CATEGORIES, MATCHES, FINISH, fmtTime, teamMatches, rosterOf, label, seg, FLAME, FIRE_MARGIN.

// What changes per group. Rules wording follows the Player Guide (dinkabalen_playerguide).
const CROSSOVER = 'The top two of Bracket A and Bracket B reach the semifinals, crossed over: A #1 v B #2 and B #1 v A #2.';
const GROUP_INFO = {
  A: { level: 'High Intermediate', fits: 'Faster rallies, tougher competition and a higher-pressure challenge.', field: '8 teams in 2 brackets of 4', advance: CROSSOVER },
  L: { level: 'Novice to Intermediate · mixed pairs', fits: 'A lighter competitive atmosphere with all the fun of tournament play.', field: '8 teams in 2 brackets of 4', advance: CROSSOVER },
  R: { level: 'Open to all levels · 6 players', fits: 'A continuous three-pair relay with rally scoring.', field: '4 teams in 1 group', advance: 'All four teams reach the semifinals, seeded: #1 v #4 and #2 v #3.' }
};
const WT_ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m14.5 6-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m9.5 6 6 6-6 6"/></svg>'
};
const WCAT_KEY = 'dinkabalen-portal.wcat';

/* ---- code that runs inside the portal page ---- */
function wcatInit() { // the group the tour shows: the last one picked on this device, else the saved team's group
  try { const c = localStorage.getItem(WCAT_KEY); state.wcat = CAT[c] ? c : MY && TEAM[MY] ? TEAM[MY].cat : 'A'; } catch { state.wcat = 'A'; }
}
function welcomeFacts(c) { // this group's example team (your team when it is in this group), its first match, and the day's windows
  const code = MY && TEAM[MY] && TEAM[MY].cat === c ? MY : TEAMS.find(t => t.cat === c).code;
  const first = teamMatches(code).find(m => m.stage === 'preliminary');
  const ms = MATCHES.filter(m => m.cat === c), pick = st => ms.filter(m => st.includes(m.stage));
  const span = l => { const a = fmtTime(new Date(Math.min(...l.map(m => +m.start)))), b = fmtTime(new Date(Math.max(...l.map(m => +m.end)))), pm = / [AP]M$/;
    return `${a.slice(-3) === b.slice(-3) ? a.replace(pm, '') : a}–${b}`; };   // 5:00–7:00 PM
  const pre = pick(['preliminary']), games = pre.filter(m => m.a === code || m.b === code).length;
  return { code, first, opp: first.a === code ? first.b : first.a, games,
    day: [['Round robin', span(pre), `${games} matches per team`], ['Semifinals', span(pick(['semifinal'])), 'The qualified teams'],
      ['Medal matches', span(pick(['bronze', 'championship'])), 'Bronze and Championship'], ['Awarding', fmtTime(FINISH), 'Everyone']] };
}
function welcomeScenes(c) { // the walkthrough: [title, caption, mock screen] per scene, filled with this group's real teams and times
  const g = GROUP_INFO[c], f = welcomeFacts(c), m = f.first, name = CAT[c].name, relay = c === 'R';
  const who = (rosterOf(f.code).players || [])[0] || f.code;
  // sample numbers only, so the made-up records and scores never sit next to a real team
  const table = ['Team A', 'Team B', 'Team C', 'Team D'].map((t, i) => { const q = relay || i < 2;
    return `<li class="${q ? 'q' : ''}"><b>${i + 1}</b><span>${t}</span><em>${3 - i}–${i}</em>${q ? '<i>Semis</i>' : '<i hidden></i>'}</li>`; }).join('');
  return [
    [`Welcome to ${esc(name)}`, `${esc(g.level)}. ${esc(g.fits)} This short tour shows how to follow the tournament on this portal.`,
      `<div class="mk-hello"><img src="./logo-sticker.webp" alt=""><b class="mk-chip">${esc(name)}</b><span>${esc(g.field)}</span></div>`],
    ['Find your team', 'Search your name on Home or Teams, then tap ☆ My team. This phone remembers it.',
      `<div class="mk-find"><div class="mk-search"><span class="mk-type" style="--n:${who.length}">${esc(who)}</span></div><div class="mk-row"><b>${esc(f.code)}</b><span>${esc(label(f.code))}</span><i class="mk-star"><s>☆</s><s>★</s> My team</i></div><span class="mk-tap"></span></div>`],
    ['Your next match, always in view', 'A strip at the bottom shows your next court, time and opponent. My team lists all your matches.',
      `<div class="mk-next"><span>Next match</span><b>${esc(fmtTime(m.start))} · Court ${m.court}</b><em>v ${esc(label(f.opp))}</em></div>`],
    ['Live scores, no refresh', 'Scores arrive by themselves within seconds of being recorded. Just keep the page open.',
      `<div class="mk-live"><p><i></i>Live · Court ${m.court}</p><div><span>Your team</span><b class="mk-flip"><s>${relay ? 17 : 7}</s><s>${relay ? 18 : 8}</s></b><b>${relay ? 15 : 5}</b><span>Opponent</span></div></div>`],
    ['How your day runs', `${f.games} round-robin matches, then the semifinals and the medal matches. Times are on every match card.`,
      `<ol class="mk-day">${f.day.map(([a, t]) => `<li><b>${esc(a)}</b><span>${esc(t)}</span></li>`).join('')}</ol>`],
    [relay ? 'Rally scoring relay to 31' : 'Race to 11, no deuce',
      relay ? 'Every rally scores. Pair 1 plays to 10, Pair 2 to 20, Pair 3 to 31. At 30 a team scores only on its own serve.' : 'Side-out scoring to 11 with no deuce. Medal matches go to 15, win by 2.',
      relay ? '<div class="mk-relay"><div><i></i><i></i><i></i></div><p><span>Pair 1 · 0–10</span><span>Pair 2 · 10–20</span><span>Pair 3 · 20–31</span></p></div>'
        : '<div class="mk-race"><b>11</b><span>Prelims and semis · no deuce</span><b>15</b><span>Medal matches · win by 2</span></div>'],
    ['How standings are ranked', `Win rate first, then point difference, points quotient and head-to-head. ${esc(g.advance)}`, `<ol class="mk-tbl">${table}</ol>`],
    ['On fire', `A flame marks a team that is unbeaten with 2+ wins, winning by ${FIRE_MARGIN[c]}+ points a game on average.`,
      `<div class="mk-fire"><b>Your team</b>${FLAME}<span>3–0 · +${FIRE_MARGIN[c] * 3 + 2}</span></div>`]
  ];
}
function walkthrough() { // Home: the group buttons and the tour for the chosen group
  const c = CAT[state.wcat] ? state.wcat : 'A', scenes = welcomeScenes(c);
  return `<section class="sect"><div class="sect-h"><h2>Watch how it works</h2></div>
  <div class="controls wt-pick">${seg('wcat', CATEGORIES.map(x => [x.id, x.name]), 'Your group')}</div>
  <div class="wt" aria-roledescription="walkthrough" aria-label="How to use the portal: ${esc(CAT[c].name)}">
    <div class="wt-stage">${scenes.map(([t, s, mock], i) => `<article class="wt-scene${i ? '' : ' is-on'}" aria-hidden="${i ? 'true' : 'false'}"><div class="wt-mock" aria-hidden="true">${mock}</div><div class="wt-cap"><p class="eyebrow">${i + 1} of ${scenes.length}</p><h3>${t}</h3><p>${s}</p></div></article>`).join('')}</div>
    <div class="wt-bar"><button type="button" class="wt-btn" data-wt="prev" aria-label="Previous">${WT_ICONS.prev}</button><button type="button" class="wt-btn wt-play" data-wt="play" aria-label="Play">${WT_ICONS.play}</button><button type="button" class="wt-btn" data-wt="next" aria-label="Next">${WT_ICONS.next}</button>
      <div class="wt-segs">${scenes.map((x, i) => `<button type="button" class="wt-seg${i ? '' : ' is-on'}" data-wt="${i}" aria-label="Scene ${i + 1}: ${x[0]}"><span class="wt-fill"></span></button>`).join('')}</div></div>
  </div></section>`;
}
function welcomeInit(tab) { // Home: remember the group; run the tour (each progress bar's end moves to the next scene), playing while it is on screen
  if (wtWatch) { wtWatch.disconnect(); wtWatch = null; }
  if (tab !== 'home') return;
  try { localStorage.setItem(WCAT_KEY, state.wcat); } catch { /* private mode: falls back to the saved team's group */ }
  const wt = $('#app .wt');
  if (!wt) return;
  const scenes = [...wt.querySelectorAll('.wt-scene')], segs = [...wt.querySelectorAll('.wt-seg')], btn = wt.querySelector('.wt-play');
  let at = 0, chosen = false;   // chosen: the viewer pressed play or pause, so scrolling no longer starts or stops it
  const ended = () => at === scenes.length - 1 && segs[at].classList.contains('done');
  const playing = on => {
    wt.classList.toggle('paused', !on);
    btn.innerHTML = on ? WT_ICONS.pause : ended() ? WT_ICONS.replay : WT_ICONS.play;
    btn.setAttribute('aria-label', on ? 'Pause' : ended() ? 'Replay' : 'Play');
  };
  const go = n => {
    at = Math.max(0, Math.min(scenes.length - 1, n));
    scenes.forEach((s, i) => { s.classList.toggle('is-on', i === at); s.setAttribute('aria-hidden', String(i !== at)); });
    segs.forEach((s, i) => { s.classList.toggle('done', i < at); s.classList.toggle('is-on', i === at); });
    const fill = segs[at].firstElementChild; fill.style.animation = 'none'; void fill.offsetWidth; fill.style.animation = '';   // restart this scene's clock
  };
  wt.addEventListener('animationend', e => {
    if (e.target.classList.contains('wt-fill')) { if (at < scenes.length - 1) go(at + 1); else { segs[at].classList.add('done'); playing(false); } }
  });
  wt.querySelector('.wt-bar').addEventListener('click', e => {
    const k = e.target.closest('[data-wt]')?.dataset.wt;
    if (k === undefined) return;
    if (k === 'play') { chosen = true; const resume = wt.classList.contains('paused'); if (resume && ended()) go(0); playing(resume); }
    else go(k === 'prev' ? at - 1 : k === 'next' ? at + 1 : +k);
  });
  playing(false);
  // reduced motion: never starts by itself, every scene one tap away
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  wtWatch = new IntersectionObserver(([e]) => { if (!chosen && !ended()) playing(e.isIntersecting); }, { threshold: 0.6 });
  wtWatch.observe(wt);
}

export const WELCOME_JS = [
  `const GROUP_INFO = ${JSON.stringify(GROUP_INFO)};`, `const WT_ICONS = ${JSON.stringify(WT_ICONS)};`, `const WCAT_KEY = ${JSON.stringify(WCAT_KEY)};`, 'let wtWatch = null;',
  wcatInit, welcomeFacts, welcomeScenes, walkthrough, welcomeInit,
  'wcatInit();'
].map(String).join('\n') + '\n';

const SCENE_MS = 5500;   // about 45 seconds for the 8 scenes
export const WELCOME_CSS = `/* Home: the walkthrough player and its mock screens (dark in both themes) */
.wt{margin:0 0 28px;border-radius:18px;overflow:hidden;background:#0b1f3a;color:#fff;box-shadow:var(--lift)}
.wt-stage{display:grid}
.wt-scene{grid-area:1/1;display:grid;grid-template-rows:auto 1fr;opacity:0;visibility:hidden;transition:opacity .45s,visibility .45s}
.wt-scene.is-on{opacity:1;visibility:visible}
.wt-mock{position:relative;display:grid;place-items:center;min-height:230px;padding:22px;overflow:hidden;background:radial-gradient(120% 90% at 20% 0%,#16345e,#0b1f3a 70%)}
.wt-mock::after{content:'';position:absolute;inset:auto -10% -40% -10%;height:60%;background:repeating-linear-gradient(100deg,transparent 0 22px,rgba(200,240,0,.05) 22px 26px);pointer-events:none}
.wt-cap{padding:18px 22px 20px}
.wt-cap .eyebrow{color:#c8f000}
.wt-pick{margin:0 0 12px}
.wt-cap h3{color:#fff;font-size:clamp(1.3rem,3.4vw,1.9rem);font-style:italic;font-weight:800;margin:4px 0 8px}
.wt-cap p:last-child{color:#c3d0e0;max-width:46ch}
.wt-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;background:#071730;border-top:1px solid rgba(255,255,255,.08)}
.wt-btn{flex:none;display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:#fff;cursor:pointer}
.wt-btn svg{width:22px;height:22px}
.wt-btn:hover{background:rgba(255,255,255,.1)}
.wt-play,.wt-play:hover{background:#c8f000;color:#0b1f3a}
.wt-segs{flex:1;display:flex;gap:4px;margin-left:8px}
.wt-seg{flex:1;height:44px;padding:0;border:0;background:transparent;cursor:pointer;display:flex;align-items:center}
.wt-fill{display:block;width:100%;height:4px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden;position:relative}
.wt-fill::after{content:'';position:absolute;inset:0;transform-origin:left;transform:scaleX(0);background:#c8f000}
.wt-seg.done .wt-fill::after{transform:none}
.wt-seg.is-on .wt-fill{animation:wt-clock ${SCENE_MS}ms linear}
.wt-seg.is-on .wt-fill::after{animation:wt-grow ${SCENE_MS}ms linear forwards}
.wt.paused .wt-fill,.wt.paused .wt-fill::after{animation-play-state:paused!important}
@keyframes wt-grow{to{transform:none}}
@keyframes wt-clock{to{opacity:1}}
@keyframes wt-in{from{opacity:0;transform:translateY(14px)}}
@keyframes wt-pop{0%,60%{transform:scale(1)}70%{transform:scale(1.25)}100%{transform:scale(1)}}
.wt-scene.is-on .wt-mock>*{animation:wt-in .6s .15s both}
/* mock screens */
.mk-hello{display:grid;justify-items:center;gap:10px;text-align:center}
.mk-hello img{width:120px;transform:rotate(-4deg);filter:drop-shadow(0 8px 18px rgba(0,0,0,.4))}
.mk-chip{padding:6px 16px;border-radius:999px;background:#c8f000;color:#0b1f3a;font-weight:800;font-style:italic}
.mk-hello span{color:#c3d0e0;font-size:.9rem}
.mk-find{position:relative;display:grid;gap:10px;width:min(100%,320px)}
.mk-search{padding:10px 14px;border-radius:10px;background:#fff;color:#101828;font-weight:600;min-height:44px}
.mk-type{display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:bottom;width:0;border-right:2px solid #1d5fb8}
.wt-scene.is-on .mk-type{animation:mk-type 1.2s .6s steps(var(--n)) forwards}
@keyframes mk-type{to{width:calc(var(--n) * 1ch + 4px)}}
.mk-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:#12305a;font-size:.9rem;opacity:0}
.wt-scene.is-on .mk-row{animation:mk-show .4s 1.9s forwards}
.mk-row b{color:#c8f000}
.mk-row span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#c3d0e0}
.mk-star{position:relative;font-style:normal;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid #c8f000;white-space:nowrap}
.mk-star s,.mk-flip s{text-decoration:none}
.mk-star s+s{position:absolute;left:10px;opacity:0;color:#c8f000}
.wt-scene.is-on .mk-star{animation:mk-fill .3s 3.3s forwards}
.wt-scene.is-on .mk-star s:first-child{animation:mk-out .1s 3.3s forwards}
.wt-scene.is-on .mk-star s+s{animation:mk-show .1s 3.3s forwards}
@keyframes mk-fill{to{background:rgba(200,240,0,.15)}}
@keyframes mk-show{to{opacity:1}}
@keyframes mk-out{to{opacity:0}}
.mk-tap{position:absolute;right:28px;bottom:10px;width:34px;height:34px;border-radius:50%;border:3px solid #fff;opacity:0}
.wt-scene.is-on .mk-tap{animation:mk-tap .9s 2.6s forwards}
@keyframes mk-tap{0%{opacity:0;transform:scale(1.6)}60%{opacity:.9;transform:scale(.8)}100%{opacity:0;transform:scale(1)}}
.mk-next{display:grid;gap:2px;width:min(100%,340px);padding:14px 18px;border-radius:14px;background:#c8f000;color:#0b1f3a;box-shadow:0 16px 30px -12px rgba(0,0,0,.6)}
.mk-next span{font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.mk-next b{font-size:1.35rem;font-style:italic}
.mk-next em{font-style:normal;font-weight:600}
.mk-live{width:min(100%,340px);padding:14px 18px;border-radius:14px;background:#12305a}
.mk-live p{display:flex;align-items:center;gap:8px;font-size:.8rem;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#ff8a80}
.mk-live p i{width:9px;height:9px;border-radius:50%;background:#d92d20;box-shadow:0 0 0 4px rgba(217,45,32,.3)}
.mk-live div{display:grid;grid-template-columns:1fr auto auto 1fr;align-items:center;gap:12px;margin-top:8px}
.mk-live div span:last-child{text-align:right}
.mk-live div>b{font-size:2.4rem;font-weight:800;line-height:1}
.mk-flip{position:relative;display:inline-block;color:#c8f000}
.mk-flip s+s{position:absolute;left:0;top:0;opacity:0}
.wt-scene.is-on .mk-flip s:first-child{animation:mk-out .3s 2.2s forwards}
.wt-scene.is-on .mk-flip s+s{animation:mk-show .3s 2.2s forwards,wt-pop .6s 2.2s}
.mk-day{display:grid;gap:8px;width:min(100%,380px)}
.mk-day li{display:flex;justify-content:space-between;gap:12px;padding:9px 14px;border-radius:10px;background:#12305a;opacity:.35}
.mk-day b{color:#fff}
.mk-day span{color:#c3d0e0;font-size:.9rem}
.wt-scene.is-on .mk-day li{animation:mk-lit .4s .3s forwards}
.wt-scene.is-on .mk-day li:nth-child(2){animation-delay:1.1s}
.wt-scene.is-on .mk-day li:nth-child(3){animation-delay:1.9s}
.wt-scene.is-on .mk-day li:nth-child(4){animation-delay:2.7s}
@keyframes mk-lit{to{opacity:1;box-shadow:inset 4px 0 #c8f000}}
.mk-race{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:6px 14px;width:min(100%,340px)}
.mk-race b{font-size:2.6rem;font-weight:800;font-style:italic;color:#c8f000;line-height:1}
.mk-race span{color:#c3d0e0}
.mk-relay{display:grid;gap:10px;width:min(100%,380px)}
.mk-relay div,.mk-relay p{display:grid;grid-template-columns:10fr 10fr 11fr;gap:4px}
.mk-relay div{height:22px}
.mk-relay i{border-radius:6px;background:rgba(255,255,255,.12);position:relative;overflow:hidden}
.mk-relay i::after{content:'';position:absolute;inset:0;transform:scaleX(0);transform-origin:left;background:#c8f000}
.wt-scene.is-on .mk-relay i::after{animation:wt-grow 1.1s .5s linear forwards}
.wt-scene.is-on .mk-relay i:nth-child(2)::after{animation-delay:1.7s}
.wt-scene.is-on .mk-relay i:nth-child(3)::after{animation-delay:2.9s}
.mk-relay p{font-size:.78rem;color:#c3d0e0}
.mk-tbl{display:grid;gap:4px;width:min(100%,320px)}
.mk-tbl li{display:grid;grid-template-columns:22px 1fr auto 56px;align-items:center;gap:10px;padding:8px 12px;border-radius:8px;background:#12305a}
.mk-tbl li.q{box-shadow:inset 4px 0 #c8f000}
.mk-tbl em{font-style:normal;color:#c3d0e0}
.mk-tbl i{font-style:normal;font-size:.72rem;font-weight:800;text-transform:uppercase;color:#0b1f3a;background:#c8f000;border-radius:4px;padding:2px 6px;text-align:center}
.mk-fire{display:flex;align-items:center;gap:10px;padding:14px 20px;border-radius:14px;background:#12305a;font-size:1.3rem}
.mk-fire b{color:#fff}
.mk-fire svg{width:30px;height:30px}
.wt-scene.is-on .mk-fire svg{animation:wt-pop .8s 1s 2}
.mk-fire span{color:#c3d0e0;font-size:1rem}
@media (min-width:760px){
  .wt-scene{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);grid-template-rows:1fr}
  .wt-mock{min-height:360px}
  .wt-cap{align-self:center;padding:28px 34px}
}
@media (prefers-reduced-motion:reduce){
  .wt-scene{transition:none}
  .wt-scene.is-on .wt-mock *,.wt-scene.is-on .wt-mock>*,.wt-scene.is-on .wt-mock *::after{animation:none!important}
  .mk-type{width:calc(var(--n) * 1ch + 4px)}
  .mk-row,.mk-day li{opacity:1}
  .mk-star s:first-child,.mk-flip s:first-child{opacity:0}
  .mk-star s+s,.mk-flip s+s{opacity:1}
  .mk-relay i::after{transform:none}
}
@media print{.wt{display:none}}
`;
