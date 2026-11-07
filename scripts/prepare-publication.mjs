#!/usr/bin/env node
/**
 * Stage a player release without mutating either repository or the browser log.
 * Usage: node scripts/prepare-publication.mjs VERIFIED-CANDIDATE.html NEW-PLAYER-INDEX.html
 * Requires Node 18+ and internet access to read the current PUBLIC index.html.
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const candidates = process.argv.slice(2);
if (candidates.length !== 2) {
  console.error('Usage: node scripts/prepare-publication.mjs VERIFIED-CANDIDATE.html NEW-PLAYER-INDEX.html');
  process.exit(2);
}
const [candidatePath, outputPath] = candidates.map(p => resolve(p));
const scriptDir = dirname(fileURLToPath(import.meta.url));
const baselinePath = resolve(scriptDir, '../baseline/Dinkabalen-Portal.stabilized.html');
const sanitizerPath = resolve(scriptDir, 'sanitize-publication.mjs');
const sha256 = v => createHash('sha256').update(v).digest('hex');
const testOnly = process.env.DINKABALEN_TEST_ONLY === '1';
const testPublicFile = process.env.DINKABALEN_TEST_PUBLIC_FILE;
let temp;
try {
  for (const [label, path] of [['candidate', candidatePath], ['baseline', baselinePath], ['sanitizer', sanitizerPath]]) {
    if (!existsSync(path)) throw new Error(`Missing ${label}: ${path}`);
  }
  if (outputPath === candidatePath || outputPath === baselinePath) throw new Error('Output may not overwrite an input');
  if (existsSync(outputPath) || existsSync(outputPath + '.manifest.json')) throw new Error('Output or manifest already exists. Use a fresh staging filename; never overwrite an older release.');
  if (!/\.html?$/i.test(outputPath)) throw new Error('Output must be an .html file');
  temp = mkdtempSync(join(tmpdir(), 'dinkabalen-publish-'));
  const currentPath = join(temp, 'current-public.html');
  let current;
  if (testOnly) {
    if (!testPublicFile || !existsSync(testPublicFile)) throw new Error('TEST ONLY needs DINKABALEN_TEST_PUBLIC_FILE');
    current = readFileSync(testPublicFile);
    console.warn('TEST ONLY: using local public snapshot; DO NOT DEPLOY this output.');
  } else {
    if (testPublicFile) throw new Error('Local public snapshot overrides are forbidden outside test mode');
    const url = 'https://raw.githubusercontent.com/qourts/dinkabalen/main/index.html?t=' + Date.now();
    console.log('Retrieving current public index.html from GitHub (no private data uploaded)...');
    const res = await fetch(url, {
      redirect:'error',
      headers: {'Cache-Control':'no-cache', 'Pragma':'no-cache', 'User-Agent':'Dinkabalen-offline-publication-helper'},
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Cannot obtain current public index.html: GitHub returned ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!/text\/plain|text\/html|application\/octet-stream/.test(contentType)) throw new Error(`Unexpected GitHub content-type: ${contentType}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 300_000 || bytes.length > 2_000_000) throw new Error('Unexpected public index size; release refused');
    current = bytes;
  }
  writeFileSync(currentPath, current);
  const candidate = readFileSync(candidatePath);
  const nextPath = join(temp, 'next-public.html');
  const result = spawnSync(process.execPath, [sanitizerPath, baselinePath, candidatePath, currentPath, nextPath], {encoding:'utf8', timeout:15000});
  if (result.status !== 0) throw new Error(`Sanitizer refused release: ${result.stderr?.trim() || result.stdout?.trim() || result.error?.message || 'unknown error'}`);
  if (!existsSync(nextPath)) throw new Error('Sanitizer did not produce output');
  const next = readFileSync(nextPath);
  const text = next.toString('utf8');
  if (!text.includes('Dinkabalen 2026 · Player Portal') || text.includes('DINKABALEN_ADMIN_UI_START') || text.includes('Match Control is unavailable in a read-only publication.')) throw new Error('Player presentation gate failed');
  if (text.includes('function operatorView') || text.includes('localStorage.setItem(STORE_KEY)')) throw new Error('Operator implementation leaked');
  const rev = text.match(/^const PUBLISH_REVISION = (\d+);/m)?.[1];
  if (!rev) throw new Error('Missing published revision in generated Player Portal');
  const manifest = {
    release: 'Dinkabalen 2026', publicationRevision: Number(rev),
    preparedAt: new Date().toISOString(),
    testOnly,
    candidateSHA256: sha256(candidate),
    currentPublicSHA256: sha256(current),
    verifiedOutputSHA256: sha256(next),
    note: testOnly ? 'TEST ONLY — do not deploy' : 'Prepared only; deployment to qourts/dinkabalen still requires final review/approval and fresh revision check.',
  };
  // No output is written unless every check passed.
  writeFileSync(outputPath, next, {flag:'wx'});
  writeFileSync(outputPath + '.manifest.json', JSON.stringify(manifest, null, 2) + '\n', {flag:'wx'});
  console.log(result.stdout.trim());
  console.log(`Ready for LOCAL REVIEW: ${outputPath} (${statSync(outputPath).size} bytes); update #${rev}.`);
  console.log('NOT DEPLOYED. Review all pages, recheck GitHub revision immediately before a manual approved update.');
} catch(err) {
  console.error('RELEASE NOT PREPARED:', err.message);
  process.exitCode = 1;
} finally {
  if (temp) rmSync(temp,{recursive:true,force:true});
}
