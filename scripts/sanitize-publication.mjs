#!/usr/bin/env node
// Offline verified-export sanitizer: NEVER place the exported Admin HTML in the public repository.
// Usage: node sanitize-publication.mjs baseline.html exported-candidate.html previous-public-index.html new-public-index.html
// Previous public index may be a schedule-only release. Fails closed for stale or conflicting revisions.
import {readFileSync, writeFileSync} from 'node:fs';
import {buildReadOnlyPlayer} from './build-readonly-player.mjs';
const [basePath,candidatePath,previousPath,outputPath]=process.argv.slice(2);
if (![basePath,candidatePath,previousPath,outputPath].every(Boolean)) throw Error('Usage: node sanitize-publication.mjs baseline.html verified-export.html current-public-index.html output.html');
const base=readFileSync(basePath,'utf8'), candidate=readFileSync(candidatePath,'utf8'), previous=readFileSync(previousPath,'utf8');
function one(src,re,label){const arr=[...src.matchAll(re)];if(arr.length!==1) throw Error(`${label}: ${arr.length} declarations found (wanted 1)`);return arr[0][1];}
function core(src){const a='/* ---- 1. Tournament configuration ---- */', b='/* ---- 4. Published results (organizers only) ----';let x=src.indexOf(a),y=src.indexOf(b);if(x<0||y<x)throw Error('Missing canonical schedule/roster markers');return src.slice(x,y);}
const canonical = src => core(src).replace('const OPERATOR_ENABLED = false;', 'const OPERATOR_ENABLED = true;').replace('const ALLOW_DEMO = false;', 'const ALLOW_DEMO = true;');
if(canonical(candidate)!==canonical(base)) throw Error('Candidate changes the tournament schedule, teams, rankings, or roster; refusing release');
const value=(src,n)=>one(src,new RegExp('^const '+n+' = ([^;\\n]+);','gm'),n).trim();
const expected=(n,v)=>{if(value(candidate,n)!==v)throw Error(`Candidate ${n} is not ${v}`)};
expected('OPERATOR_ENABLED','false');expected('ALLOW_DEMO','false');
const revString=value(candidate,'PUBLISH_REVISION'), atString=value(candidate,'PUBLISHED_AT');
if(!/^\d+$/.test(revString) || +revString<1) throw Error('Candidate lacks an official export revision');
let at;try{at=JSON.parse(atString)}catch{throw Error('Malformed published-at timestamp')}
if(typeof at!=='string'||!/^2026-11-(07|08)T\d\d:\d\d:\d\d\+08:00$/.test(at)||isNaN(new Date(at)))throw Error('Candidate contains a malformed event-day timestamp');
const rev=Number(revString);
const prevRev=value(previous,'PUBLISH_REVISION');
if(prevRev!=='null' && (!/^\d+$/.test(prevRev)||rev<=Number(prevRev))) throw Error(`Stale/reused update #${rev}; public portal is already at #${prevRev}`);
const resultsJSON=one(candidate,/^const RESULTS = (\{\}|\{\n[\s\S]*?^\});/gm,'RESULTS');
let results;try{results=JSON.parse(resultsJSON)}catch{throw Error('Candidate RESULTS is not valid JSON')}
if(!results||typeof results!=='object'||Array.isArray(results))throw Error('Invalid results object');
const rosterJSON=one(candidate,/^const PUBLISHED_ROSTER_OVERRIDES = (.*);$/gm,'PUBLISHED_ROSTER_OVERRIDES');
let rosterOverrides;try{rosterOverrides=JSON.parse(rosterJSON)}catch{throw Error('Candidate roster overrides are invalid JSON')}
if(!rosterOverrides||typeof rosterOverrides!=='object'||Array.isArray(rosterOverrides)) throw Error('Invalid roster map');
const teamCodes=new Set(['HI-1','HI-2','HI-3','HI-4','HI-5','HI-6']);
for(const g of ['D1-LA','D2-LA','D1-LB','D2-LB','D1-NA','D2-NA'])for(let n=1;n<=4;n++)teamCodes.add(g+'-'+n);
for(const [code,r] of Object.entries(rosterOverrides)){
 if(!teamCodes.has(code)) throw Error('Unknown roster slot '+code);
 if(!r||!Array.isArray(r.players)||r.players.length!==2||r.players.some(v=>typeof v!=='string'||v.length>80||/[\x00-\x1f\x7f<>]/.test(v))||(!r.players[0]!==!r.players[1]))throw Error('Malformed roster slot '+code);
}

const schedule=one(base,/^const SCHEDULE = (\[[\s\S]*?^\]);/gm,'SCHEDULE');
const allowed=new Set([...schedule.matchAll(/'([^'\n]+)'/g)].map(m=>m[1]).filter(id=>id.includes(' v ')||/^[A-Z]+-(SF1|SF2|BRONZE|CHAMPIONSHIP)$/.test(id)));
for(const [matchId,r] of Object.entries(results)){
 if(!allowed.has(matchId))throw Error(`Unknown match ID ${matchId}`);
 if(!r||typeof r!=='object'||!['scheduled','live','completed'].includes(r.status))throw Error(`Invalid status in ${matchId}`);
 if(r.status==='completed' && (!(Array.isArray(r.score)&&r.score.length===2&&r.score.every(x=>Number.isSafeInteger(x)&&x>=0))||r.score[0]===r.score[1]))throw Error(`Invalid final in ${matchId}`);
 if(r.status==='live' && r.score!==undefined && (!(Array.isArray(r.score)&&r.score.length===2&&r.score.every(x=>Number.isSafeInteger(x)&&x>=0))))throw Error(`Invalid live score in ${matchId}`);
}
let source=base;
function swap(needle,replace,label){const n=source.split(needle).length-1;if(n!==1)throw Error(`${label}: expected 1 anchor found ${n}`);source=source.replace(needle,replace)}
swap('const RESULTS = {\n};','const RESULTS = '+JSON.stringify(results,null,2)+';','RESULTS');
swap('const PUBLISHED_AT = null;','const PUBLISHED_AT = '+JSON.stringify(at)+';','PUBLISHED_AT');
swap('const PUBLISH_REVISION = null;','const PUBLISH_REVISION = '+rev+';','PUBLISH_REVISION');
swap('const PUBLISHED_AT = '+JSON.stringify(at)+';', 'const PUBLISHED_ROSTER_OVERRIDES = '+JSON.stringify(rosterOverrides)+';\nconst PUBLISHED_AT = '+JSON.stringify(at)+';', 'PUBLISHED_ROSTER_OVERRIDES');
swap('const OPERATOR_ENABLED = true;','const OPERATOR_ENABLED = false;','OPERATOR_ENABLED');
swap('const ALLOW_DEMO = true;','const ALLOW_DEMO = false;','ALLOW_DEMO');
const output=buildReadOnlyPlayer(source);
if(!output.includes('const results = RESULTS;')||output.includes('function operatorView')||output.includes('DINKABALEN_ADMIN_UI_START'))throw Error('Public artifact contains admin code');
writeFileSync(outputPath,output,'utf8');
console.log(`Sanitized Player Portal: export #${rev}, ${Object.keys(results).length} result records, ${Buffer.byteLength(output)} bytes`);
