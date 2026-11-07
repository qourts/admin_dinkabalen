#!/usr/bin/env node
// Build a public, read-only Dinkabalen Player Portal from either the stabilized
// private master (--schedule-only) or an Admin-verified published HTML file.
// No external dependencies. This intentionally fails closed when source anchors change.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function exactly(s, before, after, label) {
  const count = s.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected exactly one anchor, got ${count}`);
  return s.replace(before, after);
}
function section(s, begin, end, replacement, label) {
  const n = s.split(begin).length - 1, m = s.split(end).length - 1;
  if (n !== 1 || m !== 1) throw new Error(`${label}: expected one start/end marker, got ${n}/${m}`);
  const a = s.indexOf(begin), b = s.indexOf(end);
  if (b <= a) throw new Error(`${label}: invalid source marker order`);
  return s.slice(0, a) + replacement + s.slice(b);
}
function constant(s, name) {
  const re = new RegExp(`const ${name} = ([^;\\n]+);`, 'g');
  const m = [...s.matchAll(re)];
  if (m.length !== 1) throw new Error(`${name}: expected one declaration, found ${m.length}`);
  return m[0][1].trim();
}
export function buildReadOnlyPlayer(source, { scheduleOnly = false } = {}) {
  let s = source;
  if (!s.includes('DINKABALEN 2026 PLAYER PORTAL')) throw new Error('Not the expected Dinkabalen master/published portal');
  if (constant(s, 'OPERATOR_ENABLED') !== (scheduleOnly ? 'true' : 'false')) throw new Error('Unexpected operator-enabled state for selected build mode');
  if (constant(s, 'ALLOW_DEMO') !== (scheduleOnly ? 'true' : 'false')) throw new Error('Unexpected demo flag for selected build mode');
  const publishedAt = constant(s, 'PUBLISHED_AT');
  const revision = constant(s, 'PUBLISH_REVISION');
  if (scheduleOnly) {
    if (publishedAt !== 'null' || revision !== 'null' || !/const RESULTS = \{\s*\};/.test(s))
      throw new Error('Refusing schedule-only build: source contains publication metadata or results');
  } else if (publishedAt === 'null' || !/^\d+$/.test(revision) || Number(revision) < 1) {
    throw new Error('Refusing release build: no valid Admin publication revision/timestamp');
  }
  s = section(s, '/* Set to false on the published copy', '/* ---- 2. Categories, groups and teams ---- */',
    '/* Read-only player artifact. No operator functions or sample-data mode. */\n', 'operator flags');
  s = exactly(s, "const demo = ALLOW_DEMO && new URLSearchParams(location.search).has('demo');", 'const demo = false;', 'disable demo');
  s = section(s, '/* Sample data for ?demo only. Never merged with ROSTER or RESULTS. */',
    'for (const k of Object.keys(roster))',
    (s.includes('const PUBLISHED_ROSTER_OVERRIDES = ') ? 'const roster = {...ROSTER, ...PUBLISHED_ROSTER_OVERRIDES};\n' : 'const roster = ROSTER;\n') + 'const results = RESULTS;\nconst publishedAt = PUBLISHED_AT;\n\n', 'remove demo and operator persistence');
  // The six temporary HI names were unverified placeholders in the uploaded master.
  const hi = /^  'HI-[1-6]': \{ players: \['HI Player [1-6]A', 'HI Player [1-6]B'\] \},\s*$/gm;
  const count = [...s.matchAll(hi)].length;
  if (count !== 6) throw new Error(`Expected six HI placeholders, found ${count}; reconcile rosters before publishing`);
  s = s.replace(hi, '');
  s = exactly(s, '  // TEMPORARY placeholders until the organizers send the High Intermediate pairs. Replace before publishing.\n', '', 'roster placeholder note');
  s = section(s, 'function freshness() {', 'const standNote =',
    `function freshness() {\n  if (pubDate && !isNaN(pubDate)) return \`Results updated \${fmtStamp(pubDate)}\${PUBLISH_REVISION ? ' · update #' + PUBLISH_REVISION : ''}\`;\n  return anyResults ? 'Results published; update time unavailable' : 'No results yet · first serve ' + fmtTime(START);\n}\n`, 'read-only publication freshness');
  s = section(s, 'function notices() {', '/* ---------- views ---------- */',
    `function notices() {\n  const issues = CHECKS.filter(c => !c.pass).length + notes.length;\n  return issues ? '<div class="warn" role="status">Results are under review. Please check with the organizers.</div>' : '';\n}\n\n`, 'read-only notices');
  s = section(s, '/* ---------- operator console (#/operator):', '/* ---------- shell ---------- */',
    '/* Administrative console, backup, storage, and publication functions removed from public release. */\n\n', 'strip operator implementation');
  s = exactly(s, 'standings: standingsView, operator: operatorView', 'standings: standingsView', 'remove operator route');
  s = exactly(s, "  if (tab === 'operator' && !demo && OPERATOR_ENABLED) startLock(); else if (lockTimer) stopLock();\n", '', 'remove writer lock');
  s = exactly(s, "  if (tab === 'operator' && !demo && OPERATOR_ENABLED) bindOperator();\n", '', 'remove operator bindings');
  s = section(s, '// Another tab on this computer (e.g. the portal on the venue TV) reloads when the operator console saves a result.',
    'render(false);', '', 'remove score-storage listener');
  s = exactly(s, "$('#ribbon').hidden = !demo;\n", '', 'remove demo banner binding');
  s = exactly(s, '<div class="ribbon" id="ribbon" hidden>Demo data · sample only · not official results</div>\n', '', 'remove demo banner');
  s = exactly(s,
    '   fixtures, statuses or standings. Results come from RESULTS in this file,\n   or from this device\'s operator log (see operatorView) when one exists.',
    '   fixtures, statuses or standings. Results come from a verified, embedded publication snapshot.',
    'remove operator comment');
  const forbidden = ['OPERATOR_ENABLED', 'ALLOW_DEMO', 'operatorView', 'bindOperator', 'startLock', 'stopLock', 'STORE_KEY', 'PREV_KEY', 'localStorage.setItem(STORE_KEY)', 'portalWithResults', 'downloadBackup', 'restore a backup'];
  for (const word of forbidden) if (s.includes(word)) throw new Error(`Unexpected private admin implementation in public artifact: ${word}`);
  if (s.includes('HI Player 1A') || s.includes('Sample Player 1')) throw new Error('Placeholder/sample roster reached public output');
  if (!s.endsWith('\n')) s += '\n';
  return s;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2);
  const scheduleOnly = args.includes('--schedule-only');
  const paths = args.filter(x => x !== '--schedule-only');
  if (paths.length !== 2) { console.error('Usage: node build-readonly-player.mjs [--schedule-only] input.html output.html'); process.exit(2); }
  try { const out = buildReadOnlyPlayer(readFileSync(paths[0], 'utf8'), { scheduleOnly }); writeFileSync(paths[1], out, 'utf8'); console.log(`Built ${paths[1]} (${out.length} chars; ${scheduleOnly ? 'schedule only' : 'published'})`); }
  catch (e) { console.error(e.message); process.exit(1); }
}
