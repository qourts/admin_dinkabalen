import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {validateSnapshot} from "./validate-snapshot.mjs";
const m=JSON.parse(readFileSync(new URL("./manifest.json",import.meta.url),"utf8"));
function blank() {
 return {schemaVersion:1,eventId:m.eventId,scheduleFingerprint:m.fingerprintSha256,
  eventDate:"2026-12-05",timeZone:"Asia/Manila",sourceRevision:0,
  sourceInstanceId:"12345678-1234-1234-1234-123456789012",criticalReviews:0,
  fixtures:structuredClone(m.fixtures),
  roster:Object.fromEntries(m.teamCodes.map(code=>[code,{players:["",""]}])),
  results:{},qualifications:{}};
}
const rejected=(s,msg)=>assert.ok(validateSnapshot(s,m).some(x=>x.includes(msg)),validateSnapshot(s,m).join("; "));
test("canonical source has 30 slots, 51 round robin, 16 playoffs and immutable checksum",()=>{
 assert.equal(m.fixtures.length,67);assert.equal(m.teamCodes.length,30);
 assert.equal(m.fixtures.filter(x=>x.stage==="preliminary").length,51);
 assert.equal(new Set(m.fixtures.map(x=>x.id)).size,67);
 const parts={schemaVersion:m.schemaVersion,eventId:m.eventId,timezone:m.timezone,courts:m.courts,slotMinutes:m.slotMinutes,teamCodes:m.teamCodes,fixtures:m.fixtures};
 assert.equal(createHash("sha256").update(JSON.stringify(parts)).digest("hex"),m.fingerprintSha256);
});
test("December 5 is accepted and superseded tournament dates fail closed",()=>{
 const s=blank();assert.equal(m.eventDate,"2026-12-05");
 assert.equal(m.startLocalTime,"18:00");
 assert.deepEqual(validateSnapshot(s,m),[]);
 s.eventDate="2026-11-07";rejected(s,"Tournament date does not match");
 s.eventDate="2026-12-19";rejected(s,"Tournament date does not match");
});
test("bad date rejected",()=>{const s=blank();s.eventDate="2026-02-30";rejected(s,"Invalid event date");});
test("wrong fixture, team and event rejected",()=>{
 const s=blank();s.fixtures[0].court=5;rejected(s,"Fixtures differ");
 s.fixtures=structuredClone(m.fixtures);s.eventId="other";rejected(s,"Event identity");
 s.eventId=m.eventId;s.scheduleFingerprint="fake";rejected(s,"Schedule fingerprint");
});
test("unknown match is rejected",()=>{const s=blank();s.results.FAKE={status:"completed",score:[11,0]};rejected(s,"Unknown match ID");});
test("blank, tied or scheduled scores are rejected",()=>{
 const s=blank(),id="HI-1 v HI-2";
 s.results[id]={status:"completed",score:[11,""]};rejected(s,"Invalid score");
 s.results[id]={status:"completed",score:[11,11]};rejected(s,"Missing or tied final");
 s.results[id]={status:"scheduled",score:[11,0]};rejected(s,"Scheduled match has a score");
});
test("explicit 11-0 final is valid",()=>{
 const s=blank();s.results["HI-1 v HI-2"]={status:"completed",score:[11,0]};
 assert.deepEqual(validateSnapshot(s,m),[]);
});
test("malformed roster and placeholders are rejected",()=>{
 const s=blank();s.roster["HI-1"]={players:["Patty",""]};rejected(s,"Invalid pair");
 s.roster["HI-1"]={players:["HI Player 1A","HI Player 1B"]};rejected(s,"Placeholder names");
 s.roster["HI-1"]={players:["",""]};s.roster["HI-7"]={players:["A","B"]};rejected(s,"Unknown roster slot");
});
test("semifinals require completed prelims and committee approval",()=>{
 const s=blank();s.results["HI-SF1"]={status:"live",teams:["HI-1","HI-4"],score:[0,0]};
 rejected(s,"Group incomplete");rejected(s,"Committee decision missing");
});
test("wrong medal winner is rejected",()=>{
 const s=blank();
 for(const f of m.fixtures.filter(f=>f.category==="HI"&&f.stage==="preliminary"))
  s.results[f.id]={status:"completed",score:[11,5]};
 s.qualifications.HI={committeeApproved:true,decisionReason:"Committee signed after preliminaries"};
 s.results["HI-SF1"]={status:"completed",teams:["HI-1","HI-4"],score:[11,8]};
 s.results["HI-SF2"]={status:"completed",teams:["HI-2","HI-3"],score:[11,6]};
 s.results["HI-CHAMPIONSHIP"]={status:"completed",teams:["HI-4","HI-2"],score:[11,4]};
 rejected(s,"Stale medal participants");
 s.results["HI-CHAMPIONSHIP"].teams=["HI-1","HI-2"];
 assert.deepEqual(validateSnapshot(s,m),[]);
});
test("critical reviews block publication",()=>{const s=blank();s.criticalReviews=1;rejected(s,"Critical reviews");});
