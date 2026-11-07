#!/usr/bin/env node
// Bounded, reproducible transformation of the exact stabilized master.
import {readFileSync, writeFileSync} from 'node:fs';
const [base, ui, css, output] = process.argv.slice(2);
if (![base,ui,css,output].every(Boolean)) throw Error('Usage: node build-admin.mjs baseline.html admin-ui.js admin-ui.css output.html');
let s=readFileSync(base,'utf8');
const J=readFileSync(ui,'utf8').trim();
const C=readFileSync(css,'utf8').trim();
function swap(before,after,label){const n=s.split(before).length-1;if(n!==1)throw Error(`${label}: expected one anchor, found ${n}`);s=s.replace(before,after);}
if (!s.includes('const STORE_VERSION = 2;') || !s.includes('DINKABALEN 2026 PLAYER PORTAL'))throw Error('Unexpected baseline');
swap('</style>','\n'+C+'\n</style>','append CSS');
swap('/* ---------- shell ---------- */',J+'\n\n/* ---------- shell ---------- */','append control room');
swap("const TABS = [['home', 'Home'], ['live', 'Live'], ['teams', 'Teams'], ['matches', 'Matches'], ['standings', 'Standings']];",
  "ICON.control = ICON.live; ICON.operator = ICON.matches;\nconst TABS = [['control', 'Courts'], ['operator', 'Matches'], ['standings', 'Standings'], ['live', 'Venue display']];",'admin tabs');
swap('standings: standingsView, operator: operatorView };', 'standings: standingsView, operator: operatorView, control: controlView };','admin view');
swap("const tab = id === 'team' ? (isMine(decodeURIComponent(arg || '')) ? 'my' : 'teams') : VIEWS[id] ? id : 'home';",
  "const tab = id === 'team' ? (isMine(decodeURIComponent(arg || '')) ? 'my' : 'teams') : VIEWS[id] ? id : 'control';",'admin default');
swap("if (tab === 'operator' && !demo && OPERATOR_ENABLED) startLock(); else if (lockTimer) stopLock();",
  "if ((tab === 'operator' || tab === 'control') && !demo && OPERATOR_ENABLED) startLock(); else if (lockTimer) stopLock();",'lock both admin routes');
swap("if (tab === 'operator' && !demo && OPERATOR_ENABLED) bindOperator();",
  "if (tab === 'operator' && !demo && OPERATOR_ENABLED) bindOperator();\n  if (tab === 'control' && !demo && OPERATOR_ENABLED) bindControl();",'bind control');
swap("$('#evSub').textContent = `Player portal · ${TOURNAMENT.venue}`;",
  "$('#evSub').textContent = `Match Control · ${TOURNAMENT.venue}`;",'header');
swap("document.title = (demo ? '[DEMO] ' : '') + TOURNAMENT.name + ' · Player Portal';",
  "document.body.classList.add('admin');\ndocument.title = TOURNAMENT.name + ' · Match Control Admin';",'admin identity');
swap("<a class=\"brand\" href=\"#/\">","<a class=\"brand\" href=\"#/control\">",'brand route');
swap("<title>Dinkabalen 2026 · Player Portal</title>","<title>Dinkabalen 2026 · Match Control Admin</title>",'title');
swap('Publish update #${rev} of the player portal?', 'Prepare verified player export #${rev}?','export confirmation');
swap('Published update #${rev} (results revision ${LOADED_REV}). Dinkabalen-Portal.html was checked and downloaded. Upload or share that file to update players.',
  'Prepared export #${rev} (results revision ${LOADED_REV}). The file is NOT deployed. Sanitize it with the private release script, then commit the verified read-only output to the Player repository.','export notice');
swap('const label = code => rosterText(code) || code;',
  "const label = code => /^HI-[1-6]$/.test(code) && rosterText(code).startsWith('HI Player ') ? code : (rosterText(code) || code);",'hide unconfirmed HI placeholders in Admin presentation');
swap('Publish player portal</button>', 'Prepare verified export</button>','operator export button');
swap('Last published</dt>', 'Last prepared export</dt>','stats label');
swap('<span>This page does not update by itself. Reload for the latest published results.</span>',
  '<span>Results are local to this device. Back up regularly; player updates require separate GitHub deployment.</span>', 'Admin footer');

writeFileSync(output,s,'utf8');
console.log(`Admin built: ${output} (${Buffer.byteLength(s)} bytes)`);
