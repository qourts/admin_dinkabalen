/* DINKABALEN_REGISTRATION_UI_START — fixed-slot roster administration. */
function registrationIsPlaceholder(code, pair) {
  return /^HI-[1-6]$/.test(code) &&
    Array.isArray(pair) && pair.length === 2 &&
    pair[0] === `HI Player ${code.split('-')[1]}A` && pair[1] === `HI Player ${code.split('-')[1]}B`;
}
function registrationPair(code) {
  const v = roster[code];
  const p = v && Array.isArray(v.players) ? v.players : [];
  return registrationIsPlaceholder(code, p) ? ['', ''] : [String(p[0] || ''), String(p[1] || '')];
}
function registrationCategory(code) {
  const t = TEAM[code];
  return t ? CAT[t.cat].name + (t.group === 'HI' ? '' : ' · ' + t.group.slice(0,2).toUpperCase().replace('D', 'Division ')) : '';
}
function registrationPlayed(code) {
  return MATCHES.some(m => (m.a === code || m.b === code) &&
     ((results[m.id] && (results[m.id].status === 'live' || results[m.id].status === 'completed' || results[m.id].score)) ||
      (LOCAL && LOCAL.history.some(h => h.id === m.id && ((h.to && (h.to.status === 'live' || h.to.status === 'completed' || h.to.score)) || (h.from && (h.from.status === 'live' || h.from.status === 'completed' || h.from.score)))))));
}
function registrationView() {
  const filled = TEAMS.filter(t => registrationPair(t.code).every(Boolean)).length;
  const missing = TEAMS.filter(t => !registrationPair(t.code).every(Boolean)).length;
  const readonly = !IS_WRITER || STORE_STATE === 'blocked' || STORE_STATE === 'corrupt' || demo;
  return `<section class="reg-wrap">
    <div class="reg-intro"><div><span class="reg-eyebrow">PLAYER OPERATIONS · FIXED TOURNAMENT SLOTS</span><h1>Players & Registration<span>.</span></h1><p>Manage pairs without changing official match IDs, courts or times. Changes stay on this laptop until a verified player publication.</p></div>
    <div class="reg-stats"><div><strong>${filled}</strong><span>Named pairs</span></div><div><strong>${missing}</strong><span>Unconfirmed slots</span></div><div><strong>${TEAMS.length}</strong><span>Fixed slots</span></div></div></div>
    <div class="reg-advisory" role="status">Division/category changes require a reviewed transfer or swap between existing slots. Match fixtures never move. Transfers are blocked if either slot has started playing.</div>
    ${readonly ? `<div class="reg-advisory reg-error" role="alert">This page is read-only. Only the active operator tab can save roster changes. Visit Matches to take over safely.</div>` : ''}
    <div class="reg-controls"><label for="reg-search">Find a pair or player</label><input id="reg-search" type="search" placeholder="Search player name or slot code" autocomplete="off"><label for="reg-filter">Category</label><select id="reg-filter"><option value="all">All categories</option>${CATEGORIES.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><span class="reg-count" id="reg-count">${TEAMS.length} slots</span></div>
    <div id="reg-grid" class="reg-grid">${registrationList('','all')}</div>
    <dialog id="reg-dialog" class="reg-dialog" aria-label="Player registration"><div id="reg-dialog-body"></div></dialog>
    <div class="reg-foot">Pair names are stored in the same local results log and exported JSON backups. Unconfirmed HI teams remain visible by code; no fictitious names are published.</div>
  </section>`;
}
function registrationList(q,cat) {
  const term = norm(q.trim());
  const found = TEAMS.filter(t => (cat === 'all' || cat === t.cat) && (!term || norm(t.code + ' ' + registrationPair(t.code).join(' ') + ' ' + registrationCategory(t.code)).includes(term)));
  return found.length ? found.map(t=>{
    const pair=registrationPair(t.code);const filled=pair.every(Boolean);
    return `<article class="reg-slot"><div class="reg-slot-head"><span class="reg-code">${esc(t.code)}</span><span class="reg-chip ${filled?'reg-confirmed':'reg-unconfirmed'}">${filled?'Named pair':'Names needed'}</span></div>
      <small>${esc(registrationCategory(t.code))}</small><div class="reg-player">${esc(pair[0] || 'Player 1 — not entered')}</div><div class="reg-player">${esc(pair[1] || 'Player 2 — not entered')}</div>
      <button type="button" class="reg-edit" data-reg-code="${t.code}">Manage pair</button></article>`;
  }).join('') : '<p class="reg-empty">No matching team slots.</p>';
}
function registrationMarkup(code) {
  const pair=registrationPair(code),played=registrationPlayed(code);
  const choices=TEAMS.filter(t => t.code!==code).map(t=>`<option value="${t.code}">${esc(t.code)} — ${esc(registrationPair(t.code).filter(Boolean).join(' & ') || 'Names needed')}</option>`).join('');
  const dis=(!IS_WRITER||['blocked','corrupt'].includes(STORE_STATE))?' disabled':'';
  return `<div class="reg-dialog-head"><div><small>ROSTER · ${esc(registrationCategory(code))}</small><h2>${esc(code)}</h2></div><button type="button" class="reg-close" id="reg-close">Close</button></div>
    <form id="reg-form" data-code="${code}"><h3>Register or correct players</h3><div class="reg-fields"><label>Player 1<input name="p1" maxlength="80" value="${esc(pair[0])}" autocomplete="off" placeholder="Full player name"></label><label>Player 2<input name="p2" maxlength="80" value="${esc(pair[1])}" autocomplete="off" placeholder="Full player name"></label></div>
      <label>Change reason<input name="reason" maxlength="200" placeholder="e.g. Confirm HI team, correct spelling, authorized substitute" autocomplete="off"></label>
      ${played ? '<p class="reg-warning">This pair has match activity. Player identity changes are locked for tournament integrity; only spelling corrections may be made with a recorded reason.</p>' : ''}
      <button class="reg-primary" type="submit"${dis}>Save player names</button></form>
    <section class="reg-transfer"><h3>Change category or division</h3><p>Move this pair to a different fixed slot. If the destination has registered players, the pairs are swapped. Court/time assignments and match IDs never change.</p>
      <label>Destination slot<select id="reg-destination"><option value="">Select destination</option>${choices}</select></label>
      <label>Committee authorization / reason<input id="reg-transfer-reason" maxlength="200" placeholder="Required before transferring"></label>
      <button type="button" id="reg-transfer"${dis}>Review transfer / swap</button>
      <p class="reg-warning">Transfers are refused if either pair has live or completed match history.</p></section>`;
}
function registrationSave(form) {
  const code=form.dataset.code;
  if(!TEAM[code] || !IS_WRITER || STORE_STATE==='blocked' || STORE_STATE==='corrupt') return opFail('This roster is read-only or the team code is invalid.');
  const p=[form.elements.p1.value.trim(),form.elements.p2.value.trim()];
  if(p.some(v=>v && (!/^[^\x00-\x1f\x7f<>]{1,80}$/.test(v)))) return opFail('Enter valid player names (1–80 characters, no markup or control characters).');
  if(!!p[0] !== !!p[1]) return opFail('Enter both player names, or leave both blank for an unconfirmed pair.');
  if(p[0] && norm(p[0])===norm(p[1])) return opFail('Both partner names are identical. Check the roster before saving.');
  const duplicates=TEAMS.filter(t=>t.code!==code&&p.every(Boolean)&&sameData(registrationPair(t.code).map(norm),p.map(norm)));
  if(duplicates.length) return opFail(`This pair is already assigned to ${duplicates.map(t=>t.code).join(', ')}.`);
  const prev=registrationPair(code);
  if(sameData(prev,p)) return opFail('No player names changed.');
  const reason=form.elements.reason.value.trim();
  if(!reason) return opFail('Please enter a reason for the registration change.');
  if(registrationPlayed(code) && !confirm(`This slot has match history. Confirm that this is ONLY a spelling correction for the same two people, NOT a substitution.\n\n${code}: ${prev.join(' & ')} → ${p.join(' & ')}\nReason: ${reason}`)) return;
  if(!confirm(`${code}: change players\n${prev.join(' & ') || '(unconfirmed)'}\n→ ${p.join(' & ') || '(unconfirmed)'}\n\nReason: ${reason}\n\nSave locally and record audit history?`)) return;
  const st=storeNow(); st.rosterOverrides ||= {};
  st.rosterOverrides[code]={players:p};
  st.history.push({at:manilaIso(),rev:null,kind:'roster',id:code,from:{players:prev},to:{players:p},reason});
  if(saveStore(st)){flash(`Saved ${code} roster · revision ${st.revision}`);location.reload();}
}
function registrationTransfer(code,target,reason){
  if(!TEAM[code]||!TEAM[target]||code===target||!IS_WRITER) return opFail('Select two different valid team slots from the active operator tab.');
  if(registrationPlayed(code)||registrationPlayed(target)) return opFail('Transfer blocked: one or both pairs have live, final, or historical match activity. Contact the tournament committee for a separate audited correction.');
  const src=registrationPair(code),dst=registrationPair(target);
  if(!src.every(Boolean)) return opFail('Register both players in the source slot before transferring.');
  if(!reason) return opFail('Enter the committee authorization or transfer reason.');
  const fixtures=t=>MATCHES.filter(m=>m.stage==='preliminary'&&(m.a===t||m.b===t));
  const notice=`TRANSFER / SWAP REVIEW\n\n${code} (${registrationCategory(code)})\n  ${src.join(' & ')}\n\n${target} (${registrationCategory(target)})\n  ${dst.every(Boolean)?dst.join(' & '):'(unconfirmed slot)'}\n\n${fixtures(code).length} fixtures belong to ${code}; ${fixtures(target).length} to ${target}. Fixtures stay assigned to their codes.\n\nReason: ${reason}\n\nApprove this ${dst.every(Boolean)?'SWAP':'TRANSFER'} of registered players?`;
  if(!confirm(notice)) return;
  const st=storeNow(); st.rosterOverrides ||= {};
  st.rosterOverrides[code]={players:dst}; st.rosterOverrides[target]={players:src};
  st.history.push({at:manilaIso(),rev:null,kind:'roster-transfer',id:code,from:{code,players:src,target,playersTarget:dst},to:{code,players:dst,target,playersTarget:src},reason});
  if(saveStore(st)){flash(`Transferred ${code} ↔ ${target} · revision ${st.revision}`);location.reload();}
}
function bindRegistration(){
  const app=$('#app'),q=app.querySelector('#reg-search'),cat=app.querySelector('#reg-filter'),grid=app.querySelector('#reg-grid'),dialog=app.querySelector('#reg-dialog');
  if(!dialog) return;
  const list=()=>{grid.innerHTML=registrationList(q.value,cat.value);app.querySelector('#reg-count').textContent=grid.querySelectorAll('.reg-slot').length+' slots';};
  q.addEventListener('input',list);cat.addEventListener('change',list);
  grid.addEventListener('click',e=>{
    const button=e.target.closest('[data-reg-code]');if(!button)return;
    const code=button.dataset.regCode;
    dialog.querySelector('#reg-dialog-body').innerHTML=registrationMarkup(code);
    dialog.querySelector('#reg-close').addEventListener('click',()=>dialog.close());
    dialog.querySelector('#reg-form').addEventListener('submit',e=>{e.preventDefault();registrationSave(e.currentTarget)});
    dialog.querySelector('#reg-transfer').addEventListener('click',()=>registrationTransfer(code,dialog.querySelector('#reg-destination').value,dialog.querySelector('#reg-transfer-reason').value.trim()));
    dialog.showModal();
  });
}
/* DINKABALEN_REGISTRATION_UI_END */
