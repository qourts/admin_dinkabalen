from pathlib import Path
from sys import argv
base=Path(__file__).resolve().parents[1]
p=Path(argv[1]).resolve() if len(argv)>1 else base/'index.original.html'
output=Path(argv[2]).resolve() if len(argv)>2 else base/'index.html'
if output == p or output.name == 'Dinkabalen-Portal.stabilized.html': raise SystemExit('Refusing to overwrite the source or immutable baseline')
s=p.read_text(encoding='utf-8')
def repl(old,new,label):
 global s
 n=s.count(old)
 if n!=1: raise SystemExit(f'{label}: expected 1 anchor; found {n}')
 s=s.replace(old,new,1)
repl('</style>',(base/'src/registration-ui.css').read_text()+'\n</style>','css')
repl('/* ---------- shell ---------- */',(base/'src/registration-ui.js').read_text()+'\n/* ---------- shell ---------- */','js')
# Initial snapshot constant for validated public revisions; this is outside the fixed schedule/roster region.
repl('const PUBLISH_REVISION = null;','const PUBLISHED_ROSTER_OVERRIDES = {};\nconst PUBLISH_REVISION = null;','snapshot metadata')
repl('const roster = demo ? DEMO.roster : ROSTER;', 'let roster = demo ? DEMO.roster : ROSTER;', 'allow dynamic roster')
repl("publication: v.publication && Number.isInteger(v.publication.revision) ? v.publication : null, results: v.results, history: Array.isArray(v.history) ? v.history : [] };",
     "publication: v.publication && Number.isInteger(v.publication.revision) ? v.publication : null, results: v.results, rosterOverrides: v.rosterOverrides && typeof v.rosterOverrides === 'object' && !Array.isArray(v.rosterOverrides) ? v.rosterOverrides : {}, history: Array.isArray(v.history) ? v.history : [] };", 'store normalize')
repl('  if (v.version !== undefined && v.version !== 1 && v.version !== 2) return null;',
     '  if (v.version !== undefined && v.version !== 1 && v.version !== 2) return null;\n  if (v.rosterOverrides !== undefined && (!v.rosterOverrides || typeof v.rosterOverrides !== "object" || Array.isArray(v.rosterOverrides))) return null;', 'reject invalid roster snapshot')
repl('const results = demo ? DEMO.results : LOCAL ? LOCAL.results : RESULTS;',
     "if (!demo) roster = { ...ROSTER, ...(OPERATOR_ENABLED ? ((LOCAL && LOCAL.rosterOverrides) || {}) : PUBLISHED_ROSTER_OVERRIDES) };\nconst results = demo ? DEMO.results : LOCAL ? LOCAL.results : RESULTS;",'effective roster')
repl('publication: null, results: clone(RESULTS), history: [] };', 'publication: null, results: clone(RESULTS), rosterOverrides: {}, history: [] };','default store')
# Validate untrusted imported roster before any overwrite.
anchor='  return errs;\n}\nfunction download(name, text, type)'
validation='''  if (obj.rosterOverrides !== undefined) {
    if (!obj.rosterOverrides || typeof obj.rosterOverrides !== 'object' || Array.isArray(obj.rosterOverrides)) errs.push('Roster overrides must be a team-code map.');
    else for (const [code,r] of Object.entries(obj.rosterOverrides)) {
      if (!TEAM[code]) { errs.push(`Unknown roster slot ${code}.`); continue; }
      if (!r || !Array.isArray(r.players) || r.players.length !== 2 || r.players.some(x=>typeof x!=='string'||x.length>80||/[\\x00-\\x1f\\x7f<>]/.test(x)) || (!!r.players[0] !== !!r.players[1])) errs.push(`${code}: expected two complete player names or two blank fields.`);
    }
  }
  return errs;
}
function download(name, text, type)'''
repl(anchor,validation,'roster validation')
repl('exportedAt: manilaIso(), hash: hashResults(st.results) };', 'exportedAt: manilaIso(), hash: hashResults(st.results), rosterHash: hashResults(st.rosterOverrides || {}) };','backup roster checksum')
repl("  if (obj.hash && obj.hash !== hashResults(inc.results)) return opFail(`\"${file.name}\" looks damaged: its checksum does not match its contents. Nothing was changed.`);",
     "  if (obj.hash && obj.hash !== hashResults(inc.results)) return opFail(`\"${file.name}\" looks damaged: its checksum does not match its contents. Nothing was changed.`);\n  if (obj.rosterHash && obj.rosterHash !== hashResults(inc.rosterOverrides || {})) return opFail('Backup roster checksum mismatch. Nothing was imported.');\n  if (Object.keys(inc.rosterOverrides || {}).length && !obj.rosterHash) return opFail('The backup contains roster changes without a roster checksum; import refused.');",'backup roster verification')
repl("const importKind = ({ inc, cur }) => (hashResults(inc.results) === hashResults(cur.results) ? 'same' : inc.revision > cur.revision ? 'newer' : inc.revision === cur.revision ? 'conflict' : 'older');",
     "const importKind = ({ inc, cur }) => (inc.revision > cur.revision ? 'newer' : inc.revision < cur.revision ? 'older' : (sameData(inc.results,cur.results) && sameData(inc.rosterOverrides || {},cur.rosterOverrides || {}) && sameData(inc.history,cur.history) && sameData(inc.publication,cur.publication) ? 'same' : 'conflict'));",'import includes roster, revisions and audit history')
repl("  const head = { same: 'This backup contains exactly the results already on this device. Nothing to import.',",
     "  const rosterChanges = [...new Set([...Object.keys(cur.rosterOverrides || {}),...Object.keys(inc.rosterOverrides || {})])].filter(code=>!sameData((cur.rosterOverrides || {})[code],(inc.rosterOverrides || {})[code]));\n  const head = { same: 'This backup contains exactly the data already on this device. Nothing to import.',",'roster diff metadata')
repl('    ${ids.length ? `<p><b>${ids.length}', '    ${rosterChanges.length ? `<p><b>${rosterChanges.length} roster slot(s) differ</b>: ${rosterChanges.map(esc).join(", ")}. These player registrations will be replaced if you proceed.</p>` : ""}\n    ${ids.length ? `<p><b>${ids.length}', 'roster import review')
# snapshot candidate export + iframe verification includes the roster.
anchor=next(x for x in s.splitlines(keepends=True) if "swap(new RegExp(C('PUBLISHED_AT')" in x)
repl(anchor, "  swap(new RegExp(C('PUBLISHED_ROSTER_OVERRIDES') + '[^;\\n]*;', 'g'), C('PUBLISHED_ROSTER_OVERRIDES') + JSON.stringify(st.rosterOverrides || {}) + ';', 'PUBLISHED_ROSTER_OVERRIDES');\n"+anchor,'candidate roster')
repl("const publishBlockers = () => [...CHECKS.filter(c => !c.pass).map(c => `Schedule check failed: ${c.name}`), ...notes];",
     "const publishBlockers = () => [...CHECKS.filter(c => !c.pass).map(c => `Schedule check failed: ${c.name}`), ...notes, ...validateStore(storeNow())];", 'publication validation')
repl('at: PUBLISHED_AT, results: RESULTS, notes: notes,', 'at: PUBLISHED_AT, results: RESULTS, roster: roster, rosterOverrides: PUBLISHED_ROSTER_OVERRIDES, notes: notes,','verify parse roster')
repl("  if (!sameData(got.results, st.results)) errs.push('the results inside the generated file differ from this console');",
     "  if (!sameData(got.results, st.results)) errs.push('the results inside the generated file differ from this console');\n  if (!sameData(got.rosterOverrides, st.rosterOverrides || {})) errs.push('the published roster overrides differ from this console');\n  if (!sameData(got.roster, roster)) errs.push('the player names differ between the generated file and this console');",'verify roster parity')
repl("const TABS = [['control', 'Courts'], ['operator', 'Matches'], ['standings', 'Standings'], ['live', 'Venue display']];",
     "ICON.registration=ICON.teams;\nconst TABS = [['control', 'Courts'], ['registration', 'Players'], ['operator', 'Matches'], ['standings', 'Standings'], ['live', 'Venue display']];",'nav tab')
repl('operator: operatorView, control: controlView };', 'operator: operatorView, control: controlView, registration: registrationView };','register view')
repl("(tab === 'operator' || tab === 'control')", "(tab === 'operator' || tab === 'control' || tab === 'registration')",'writer lock')
repl("  if (tab === 'control' && !demo && OPERATOR_ENABLED) bindControl();", "  if (tab === 'control' && !demo && OPERATOR_ENABLED) bindControl();\n  if (tab === 'registration' && !demo && OPERATOR_ENABLED) bindRegistration();",'register binding')
output.write_text(s,encoding='utf-8')
print('Patched admin:',len(s),'characters, 5 tabs')
