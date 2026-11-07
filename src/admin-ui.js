/* DINKABALEN_ADMIN_UI_START — presentation only; the verified engine remains authoritative. */
function controlView() {
  if (!OPERATOR_ENABLED || demo) return none('Match Control is unavailable in a read-only publication.');
  const blockers = publishBlockers();
  const pub = LOCAL && LOCAL.publication;
  const unsettled = MATCHES.filter(m => m.conflict || m.status === 'review');
  const safeWrite = IS_WRITER && STORE_STATE !== 'blocked' && STORE_STATE !== 'corrupt';
  const live = MATCHES.filter(m => m.status === 'live').length;
  const complete = MATCHES.filter(m => m.status === 'completed').length;
  const card = (title, value, detail) => `<div class="ctrl-stat"><small>${esc(title)}</small><strong>${esc(value)}</strong><span>${esc(detail)}</span></div>`;
  const status = m => m.conflict ? 'Needs review' : m.status === 'completed' ? 'Final' : m.status === 'live' ? 'Live · manually marked' : 'Scheduled';
  const court = n => {
    const rest = MATCHES.filter(m => m.court === n && m.status !== 'completed').sort(byTime);
    const active = rest.find(m => m.status === 'live') || rest.find(m => m.conflict) || rest[0];
    const other = rest.filter(m => m !== active);
    const twoLive = rest.filter(m => m.status === 'live').length > 1;
    const sn = (m, i) => m && (i ? m.b : m.a) ? label(i ? m.b : m.a) : m ? placeholder(m, i) : '—';
    return `<section class="ctrl-court${active && active.status === 'live' ? ' ctrl-court-live' : ''}" aria-label="Court ${n}">
      <div class="ctrl-court-top"><span>Court</span><b>${n}</b><small>${active ? esc(fmtTime(active.start)) : 'All done'}</small></div>
      ${active ? `<div class="ctrl-main"><div class="ctrl-match-id">${esc(active.id)}</div>
        <div class="ctrl-state${active.conflict ? ' ctrl-state-bad' : active.status === 'live' ? ' ctrl-state-live' : ''}">${esc(status(active))}</div>
        <div class="ctrl-side"><span>${esc(sn(active, 0))}</span><b>${active.sa ?? '–'}</b></div>
        <div class="ctrl-versus">VS</div>
        <div class="ctrl-side"><span>${esc(sn(active, 1))}</span><b>${active.sb ?? '–'}</b></div>
        ${active.conflict ? `<p class="ctrl-risk">${esc(active.conflict)}</p>` : ''}
        ${twoLive ? '<p class="ctrl-risk">More than one match marked LIVE on this court. Reconcile statuses.</p>' : ''}
        <button type="button" class="ctrl-score" data-edit="${esc(active.id)}">Edit match / score</button></div>`
        : `<div class="ctrl-empty">All assigned matches are final.</div>`}
      <div class="ctrl-queue"><h3>Coming up <small>Schedule order, not automatic live status</small></h3>
      ${other.slice(0, 3).map(m => `<button type="button" data-edit="${esc(m.id)}" class="ctrl-queue-row"><b>${esc(fmtTime(m.start))}</b><span>${esc(sn(m,0))}<small>${esc(sn(m,1))}</small></span><i>${m.conflict ? 'Review' : m.status === 'live' ? 'Live' : 'Open'}</i></button>`).join('') || '<p class="ctrl-noqueue">No more scheduled fixtures</p>'}</div>
      </section>`;
  };
  return `<div class="ctrl-hero"><div class="ctrl-hero-head"><div><p class="ctrl-kicker">QOURTS · DINKABALEN 2026</p><h1>Match Control<span class="ctrl-dot">.</span></h1><p>Five courts. One authoritative operator. No scores inferred from the clock.</p></div><div class="ctrl-status"><span class="ctrl-led"></span> OFFLINE-FIRST · LOCAL RESULTS</div></div>
   <div class="ctrl-stats">${card('Final matches', `${complete} / ${MATCHES.length}`, 'Official only when confirmed')}${card('Currently live', String(live), 'Manually set by operator')}${card('Results revision', String(LOADED_REV), 'Stored on this device')}${card('Publication export', pub ? '#' + pub.revision : '—', pub ? 'Export prepared · not deployed' : 'Nothing exported yet')}${card('Critical reviews', String(unsettled.length), 'Must clear before publishing')}</div></div>
   ${STORE_RISK[STORE_STATE] ? `<div class="ctrl-alert" role="alert">${esc(STORE_RISK[STORE_STATE])}</div>` : ''}
   ${!IS_WRITER ? '<div class="ctrl-alert" role="alert">This tab is read-only. Open the Matches tab and take over only if no other operator is entering scores.</div>' : ''}
   ${OP_FLASH ? `<div class="op-ok" role="status">${esc(OP_FLASH.msg)}</div>` : ''}
   ${blockers.length ? `<div class="ctrl-alert" role="alert"><b>Publication blocked (${blockers.length} issue${blockers.length === 1 ? '' : 's'}).</b> ${esc(blockers[0])}${blockers.length > 1 ? ` · plus ${blockers.length - 1} more` : ''}. See Matches for details.</div>` : ''}
   <div class="ctrl-tools"><div><p class="ctrl-section-label">CONTROL ROOM</p><h2>Courts & queue</h2></div><div class="ctrl-tool-actions"><button type="button" class="btn" id="ctrl-backup">Export backup</button><a class="btn" href="#/operator">All matches & recovery</a><button type="button" class="btn btn-lime" id="ctrl-publish" ${!safeWrite || blockers.length ? 'disabled' : ''}>Prepare verified player export</button></div></div>
   <div class="ctrl-courts">${[1,2,3,4,5].map(court).join('')}</div>
   <p class="ctrl-bottom">The exported file is a <strong>publication candidate</strong>, not an update to GitHub Pages. It must pass the release sanitizer and be deployed to <code>qourts/dinkabalen</code>. Do not commit the raw operator export to the public repository.</p>
   <dialog class="ctrl-dialog" id="ctrl-dialog" aria-label="Match scoring editor"><div id="ctrl-dialog-content"></div></dialog>`;
}
function bindControl() {
  const app = $('#app'), dialog = $('#ctrl-dialog');
  const open = id => {
    const m = MATCH[id]; if (!m || !dialog) return;
    const canWrite = IS_WRITER && STORE_STATE !== 'blocked' && STORE_STATE !== 'corrupt';
    $('#ctrl-dialog-content').innerHTML = `<div class="ctrl-dialog-h"><div><small>COURT ${m.court} · ${esc(fmtTime(m.start))}</small><h2>${esc(m.id)}</h2></div><button type="button" class="btn" id="ctrl-dialog-close">Close</button></div>${opRow(m, canWrite ? '' : ' disabled', 0)}<p class="ctrl-dialog-note">Changes are saved locally on this device only. A final result requires both scores; changing a final requires a reason.</p>`;
    const form = dialog.querySelector('form.op-row');
    form.addEventListener('input', () => DIRTY.add(m.id));
    form.addEventListener('submit', e => { e.preventDefault(); saveMatch(form); });
    dialog.querySelector('#ctrl-dialog-close').addEventListener('click', () => {
      if (DIRTY.has(m.id) && !confirm('Discard these unsaved edits?')) return;
      DIRTY.delete(m.id); dialog.close();
    });
    dialog.showModal();
  };
  app.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => open(b.dataset.edit)));
  const b = $('#ctrl-backup'); if (b) b.addEventListener('click', () => downloadBackup(storeNow()));
  const p = $('#ctrl-publish'); if (p) p.addEventListener('click', publish);
  if (dialog) dialog.addEventListener('cancel', e => { if (DIRTY.size && !confirm('Discard unsaved edits?')) e.preventDefault(); else DIRTY.clear(); });
}
/* DINKABALEN_ADMIN_UI_END */
