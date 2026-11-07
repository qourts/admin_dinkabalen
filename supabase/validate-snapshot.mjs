// Dinkabalen's offline/server publication gate. Zero external dependencies.
// Staging only: does not confer publish authorization or connect a live website.
const obj = x => x !== null && typeof x === "object" && !Array.isArray(x);
const validName = s => typeof s === "string" && s.length <= 80 && s.trim() === s && !/[\x00-\x1f\x7f<>]/.test(s);
const validScore = n => Number.isSafeInteger(n) && n >= 0 && n <= 999;
const samePair = (a,b) => Array.isArray(a) && a.length === 2 && a[0] === b[0] && a[1] === b[1];
const sameMembers = (a,b) => samePair(a,b) || samePair(a,[b[1],b[0]]);
const catOf = code => code.startsWith("HI-") ? "HI" : /^D[12]-(LA|LB|NA)-[1-4]$/.exec(code)?.[1] || null;
const final = r => obj(r) && r.status === "completed" && Array.isArray(r.score) && r.score.length === 2 && r.score.every(validScore) && r.score[0] !== r.score[1];
const winner = r => r.teams[r.score[0] > r.score[1] ? 0 : 1];
const loser = r => r.teams[r.score[0] < r.score[1] ? 0 : 1];

export function validateSnapshot(s, manifest) {
  const errors = [], fail = msg => errors.push(msg);
  if (!obj(s) || !obj(manifest)) return ["Snapshot or manifest is not an object."];
  // This object is publicly readable. Reject unapproved fields (especially local
  // change history, backup contents, emails, identity tokens and operator notes).
  const allowedTop = new Set(["schemaVersion","eventId","scheduleFingerprint","eventDate",
    "timeZone","sourceRevision","sourceInstanceId","criticalReviews","fixtures",
    "roster","results","qualifications"]);
  for (const key of Object.keys(s)) if (!allowedTop.has(key)) fail("Unexpected public field: " + key);
  if (s.qualifications !== undefined && (!obj(s.qualifications) ||
      Object.entries(s.qualifications).some(([cat,entry]) => !["HI","LA","LB","NA"].includes(cat) ||
        !obj(entry) || Object.keys(entry).some(key => !["committeeApproved","decisionReason"].includes(key)))))
    fail("Unapproved qualification metadata.");
  if (s.schemaVersion !== 1) fail("Unsupported snapshot version.");
  if (s.eventId !== manifest.eventId) fail("Event identity mismatch.");
  if (s.scheduleFingerprint !== manifest.fingerprintSha256) fail("Schedule fingerprint mismatch.");
  const date = typeof s.eventDate === "string" ? s.eventDate : "";
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date + "T12:00:00Z")) || new Date(date + "T12:00:00Z").toISOString().slice(0,10) !== date) fail("Invalid event date.");
  if (s.eventDate !== manifest.eventDate) fail("Tournament date does not match approved configuration.");
  if (s.timeZone !== manifest.timezone) fail("Timezone mismatch.");
  if (!Number.isSafeInteger(s.sourceRevision) || s.sourceRevision < 0) fail("Invalid source revision.");
  if (!/^[a-f0-9-]{20,80}$/i.test(String(s.sourceInstanceId || ""))) fail("Missing source instance ID.");
  if (s.criticalReviews !== 0) fail("Critical reviews block publication.");
  if (!Array.isArray(s.fixtures) || s.fixtures.length !== 67 || s.fixtures.some((f,i) => JSON.stringify(f) !== JSON.stringify(manifest.fixtures[i]))) fail("Fixtures differ from the canonical schedule.");
  const codes = new Set(manifest.teamCodes), fixtures = new Map(manifest.fixtures.map(f => [f.id,f]));
  if (!obj(s.roster)) fail("Roster is not an object.");
  else {
    if (Object.keys(s.roster).length !== 30) fail("Roster must contain exactly 30 slots.");
    for (const code of Object.keys(s.roster)) if (!codes.has(code)) fail("Unknown roster slot: " + code);
    for (const code of manifest.teamCodes) {
      const entry = s.roster[code];
      if (!obj(entry) || Object.keys(entry).some(key => key !== "players")) fail("Unapproved roster metadata: " + code);
      const p = entry?.players;
      if (!Array.isArray(p) || p.length !== 2 || !p.every(validName) || (!!p[0]) !== (!!p[1])) fail("Invalid pair: " + code);
      else if (p[0] && p[0].toLowerCase() === p[1].toLowerCase()) fail("Identical partner names: " + code);
      else if (p.some(x=> /^HI Player \d[A-B]$/.test(x))) fail("Placeholder names: " + code);
    }
  }
  if (!obj(s.results)) return [...errors,"Results is not an object."];
  for (const [id,r] of Object.entries(s.results)) {
    const f = fixtures.get(id);
    if (!f) { fail("Unknown match ID: " + id); continue; }
    if (!obj(r)) { fail("Malformed match: " + id); continue; }
    if (Object.keys(r).some(key => !["status","score","teams","needsReview","underReview"].includes(key)))
      fail("Unapproved result metadata: " + id);
    if (r.needsReview || r.underReview) fail("Unresolved review: " + id);
    if (!["scheduled","live","completed"].includes(r.status)) fail("Invalid status: " + id);
    if (r.status === "scheduled" && r.score !== undefined) fail("Scheduled match has a score: " + id);
    if (r.score !== undefined && (!Array.isArray(r.score) || r.score.length !== 2 || !r.score.every(validScore))) fail("Invalid score: " + id);
    if (r.status === "completed" && !final(r)) fail("Missing or tied final: " + id);
    if (f.stage === "preliminary") {
      if (r.teams !== undefined && !samePair(r.teams,f.teams)) fail("Preliminary participants changed: " + id);
    } else if (r.status !== "scheduled" || r.teams !== undefined) {
      if (!Array.isArray(r.teams) || r.teams.length !== 2 || r.teams[0] === r.teams[1] || !r.teams.every(t => codes.has(t) && catOf(t) === f.category)) fail("Invalid playoff participants: " + id);
    }
  }
  for (const cat of ["HI","LA","LB","NA"]) {
    const semis = ["SF1","SF2"].map(x => s.results[cat + "-" + x]).filter(Boolean);
    if (semis.length) {
      if (manifest.fixtures.filter(f => f.category === cat && f.stage === "preliminary").some(f => !final(s.results[f.id]))) fail("Group incomplete before semis: " + cat);
      const approval = s.qualifications?.[cat];
      if (approval?.committeeApproved !== true || !validName(approval?.decisionReason) || !approval.decisionReason.trim()) fail("Committee decision missing: " + cat);
      const semifinalTeams = semis.flatMap(r => Array.isArray(r.teams) ? r.teams : []);
      if (new Set(semifinalTeams).size !== semifinalTeams.length) fail("Duplicate semifinal team: " + cat);
    }
    const a = s.results[cat + "-SF1"], b = s.results[cat + "-SF2"];
    for (const [stage,which] of [["BRONZE","lose"],["CHAMPIONSHIP","win"]]) {
      const r = s.results[cat + "-" + stage];
      if (!r) continue;
      if (!final(a) || !final(b) || !Array.isArray(a.teams) || !Array.isArray(b.teams)) { fail("Semifinals unresolved for " + cat + "-" + stage); continue; }
      const expected = which === "win" ? [winner(a),winner(b)] : [loser(a),loser(b)];
      if (!sameMembers(r.teams,expected)) fail("Stale medal participants: " + cat + "-" + stage);
    }
  }
  return errors;
}
