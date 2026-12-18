'use strict';
/* ==========================================================================
   THE CLEANER'S PHONE
   Made for people who do not use apps much, on small and slow phones:
   one question on each screen, big buttons, few words, no menus, no blur and
   no animation. Nothing to install. Without signal it keeps working and sends
   everything later.
   ========================================================================== */
const BROKEN = [['Light', 'bulb'], ['TV', 'tv'], ['Water or drain', 'drop'], ['Aircon', 'snow'], ['Furniture', 'sofa'], ['Kettle or fridge', 'plug'], ['Linen or towels', 'shirt'], ['Something else', 'more']];
const LEFT = [['Clothes', 'shirt'], ['Charger', 'plug'], ['Phone or laptop', 'phone'], ['Jewellery', 'ring'], ['Money or cards', 'wallet'], ['Papers', 'file'], ['Bag', 'bag'], ['Something else', 'more']];
const KIND_SAY = { turn: 'Guest left. New guest today!', out: 'Guest left', in: 'New guest today', stay: 'Guest is staying' };
const C = { job: '', step: '', units: '', broken: [], lost: [], photo: '', sure: false };
const resetC = (x = {}) => Object.assign(C, { job: '', step: '', units: '', broken: [], lost: [], photo: '', sure: false }, x);

// What this phone shows: the shared list, plus anything still waiting to be sent
function myJobs(t, who) {
  const wait = t.outbox.filter(e => e.by === who && e.job);
  return t.jobs.filter(j => j.att === who && j.state !== 'skip').map(j => { const e = wait.filter(x => x.job === j.id).pop(), s = e ? { start: 'busy', dnd: 'dnd', finish: 'done' }[e.type] : j.state; return { j, u: unitOf(t, j.unit), s: s === 'passed' ? 'done' : s }; })
    .sort((a, b) => ({ busy: 0, redo: 1, todo: 2, dnd: 3, done: 4 }[a.s] - { busy: 0, redo: 1, todo: 2, dnd: 3, done: 4 }[b.s]) || byOrder(a.j, b.j));
}
function renderCleaner(t) {
  const who = state.session.who, s = staffOf(t, who), c = (t.clock[TODAY_ISO] || {})[who] || {}, wait = t.outbox.filter(e => e.by === who), inNow = c.in || wait.some(e => e.type === 'clock' && e.dir === 'in'), outNow = c.out || wait.some(e => e.type === 'clock' && e.dir === 'out'), off = noSignal(t, who), list = myJobs(t, who), cur = list.find(x => x.j.id === C.job), done = list.filter(x => x.s === 'done').length;
  const big = (action, icon, label, cls = '', attrs = '') => `<button class="cb ${cls}" data-action="${action}" ${attrs}>${icon ? ic(icon) : ''}<span>${label}</span></button>`, name = u => `<span class="c-unit"><small>${esc(u.b)}</small><b>${u.no}</b></span>`;
  let body;
  if (!inNow) body = `<div class="c-mid"><span class="c-hi">${ic('sun')}</span><h1>Hello ${esc(s.name)}</h1><p>Tap when you start work.</p>${big('c-clock', 'clock', 'Start work', 'go', 'data-v="in"')}</div>`;
  else if (outNow) body = `<div class="c-mid"><span class="c-hi">${ic('check')}</span><h1>Thank you ${esc(s.name)}</h1><p>You finished work${c.out ? ` at ${c.out}` : ''}. Rest well.</p></div>`;
  else if (cur) body = roomScreen(t, cur, big, name);
  else if (!t.day.sent || t.day.date !== TODAY_ISO) body = `<div class="c-mid"><span class="c-hi">${ic('clock')}</span><h1>Please wait</h1><p>Your rooms are not ready yet. They will show here by themselves.</p></div>`;
  else {
    const next = list.find(x => ['busy', 'redo', 'todo'].includes(x.s));
    body = `<div class="c-prog"><b>${done} of ${list.length}</b> rooms done<i><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></i></div>
      ${next ? `<button class="c-next ${next.s}" data-action="c-open" data-id="${next.j.id}"><em>${next.s === 'busy' ? 'You are busy here' : next.s === 'redo' ? 'Please clean again' : 'Your next room'}</em>${name(next.u)}<span class="c-kind">${ic(KIND[next.j.kind][1])}${KIND_SAY[next.j.kind]}</span><strong>${next.s === 'busy' ? 'Carry on' : 'Open'}${ic('chev')}</strong></button>` : list.length ? `<div class="c-all">${ic('check')}<h1>All rooms done!</h1><p>Well done, ${esc(s.name)}.</p></div>` : '<div class="c-all"><h1>No rooms today</h1><p>Please ask your supervisor.</p></div>'}
      <div class="c-list">${list.filter(x => x !== next).map(x => `<button class="c-row ${x.s}" ${x.s === 'done' ? 'disabled' : `data-action="c-open" data-id="${x.j.id}"`}>${name(x.u)}<span>${x.s === 'done' ? `${ic('check')}Done` : x.s === 'dnd' ? `${ic('minus')}Do not disturb` : KIND_SAY[x.j.kind]}</span>${x.s === 'done' ? '' : ic('chev')}</button>`).join('')}</div>
      ${big('c-clock', 'logout', 'Finish work', next ? 'plain' : 'go', 'data-v="out"')}`;
  }
  $('#app').innerHTML = `<div class="cleaner"><header class="c-top">${cur ? `<button class="c-back" data-action="c-back" aria-label="Back">${ic('back')}</button>` : avatar(s.name)}<b>${cur ? uName(cur.u) : esc(s.name)}</b><span class="c-sync ${off ? 'bad' : ''}">${off ? `${ic('signal')}No signal${wait.length ? `, ${wait.length} saved` : ''}` : `${ic('check')}All sent`}</span></header>
    <main>${body}</main>${cur ? '' : `<footer class="c-foot"><button data-action="c-signal">${off ? 'Demo: signal is back' : 'Demo: lose signal'}</button><button data-action="logout">Sign out</button></footer>`}</div>`;
}
function roomScreen(t, { j, u, s }, big, name) {
  const say = `<div class="c-room">${name(u)}<span class="c-kind">${ic(KIND[j.kind][1])}${KIND_SAY[j.kind]}</span></div>`, tiles = (list, on, key) => `<div class="c-tiles">${list.map(([l, i]) => `<button class="${on.includes(l) ? 'on' : ''}" data-action="c-pick" data-k="${key}" data-v="${l}" aria-pressed="${on.includes(l)}">${ic(i)}<span>${l}</span></button>`).join('')}</div>`, left = needsCheck(j) && j.kind !== 'in', n = left ? 3 : 2, dots = i => `<div class="c-dots" aria-label="Question ${i} of ${n}">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : ''}"></i>`).join('')}</div>`;
  if (C.step === 'units') return `${dots(1)}<h1>Electricity</h1><p>What number is on the meter?</p><div class="c-num ${C.units ? '' : 'none'}"><b>${C.units || '0'}</b><span>units</span></div>${C.sure ? `<div class="c-ask"><p>Last time it was <b>${num(unitsOf(u))}</b>. Is <b>${num(Number(C.units))}</b> right?</p><div>${big('c-sure', 'check', 'Yes, it is right', 'go')}${big('c-unsure', 'back', 'No, change it')}</div></div>` : `<div class="c-keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', 'ok'].map(k => k === 'x' ? `<button data-action="c-key" data-v="x" aria-label="Delete">${ic('back')}</button>` : k === 'ok' ? `<button class="ok" data-action="c-units" ${C.units ? '' : 'disabled'}>OK</button>` : `<button data-action="c-key" data-v="${k}">${k}</button>`).join('')}</div>`}`;
  if (C.step === 'broken') return `${dots(2)}<h1>Is anything broken?</h1><p>Tap what is broken.</p>${tiles(BROKEN, C.broken, 'broken')}${big('c-step', C.broken.length ? 'chev' : 'check', C.broken.length ? 'Next' : 'No, all is fine', 'go', `data-v="${left ? 'lost' : 'end'}"`)}`;
  if (C.step === 'lost') return `${dots(3)}<h1>Did the guest leave anything?</h1><p>Tap what you found.</p>${tiles(LEFT, C.lost, 'lost')}${C.lost.length ? `<label class="cb photo ${C.photo ? 'has' : ''}"><input type="file" accept="image/*" capture="environment" id="c-photo">${C.photo ? `<img src="${C.photo}" alt="">` : ic('camera')}<span>${C.photo ? 'Photo added' : 'Take a photo (if you can)'}</span></label>` : ''}${big('c-step', C.lost.length ? 'chev' : 'check', C.lost.length ? 'Next' : 'No, nothing', 'go', 'data-v="end"')}`;
  if (C.step === 'ok') return `<div class="c-mid"><span class="c-hi">${ic('check')}</span><h1>Well done!</h1><p>${uName(u)} is finished.${C.low ? ' Electricity is low. The office has been told.' : ''}</p>${C.lost.length ? `<p class="c-note">${ic('bag')}Please give what you found to ${esc(staffOf(t, j.sup).name === 'Not assigned' ? 'your supervisor' : staffOf(t, j.sup).name)}.</p>` : ''}${big('c-back', 'chev', 'Next room', 'go')}</div>`;
  if (s === 'busy') return `${say}<p class="c-time">${ic('clock')}Started ${clock((t.outbox.find(e => e.job === j.id && e.type === 'start') || {}).at || j.startAt || nowTs())}</p>${big('c-step', 'check', 'I am finished', 'go tall', 'data-v="units"')}${j.kind === 'stay' ? big('c-dnd', 'minus', 'Guest asked me to leave', 'plain') : ''}`;
  if (s === 'done') return `${say}<div class="c-all">${ic('check')}<h1>Done</h1></div>${big('c-back', 'back', 'Back to my rooms')}`;
  return `${say}${s === 'redo' ? `<div class="c-redo"><b>Please clean these again:</b><ul>${j.redo.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${big('c-start', 'sparkle', s === 'dnd' ? 'Try this room now' : 'Start cleaning', 'go tall')}${s === 'dnd' || j.kind === 'out' || j.kind === 'in' ? '' : big('c-dnd', 'minus', 'Do not disturb sign', 'stop')}`;
}
const cSend = e => sendEvent(T(), { by: state.session.who, ...e });
Object.assign(ACTIONS, {
  'c-clock': el => { const t = T(), v = el.dataset.v, open = v === 'out' ? myJobs(t, state.session.who).filter(x => x.s !== 'done' && x.s !== 'dnd').length : 0, run = () => { cSend({ type: 'clock', dir: v }); render(); }; if (!open) return run(); openModal({ title: 'Finish work?', sub: `You still have ${plural(open, 'room')} to clean.`, submit: 'Yes, finish work', onSubmit: run }); },
  'c-open': el => { resetC({ job: el.dataset.id }); render(); window.scrollTo(0, 0); },
  'c-back': () => { if (C.step && C.step !== 'ok') { const b = { units: '', broken: 'units', lost: 'broken' }[C.step]; C.step = b; C.sure = false; } else resetC(); render(); window.scrollTo(0, 0); },
  'c-start': () => { cSend({ type: 'start', job: C.job }); render(); },
  'c-dnd': () => { cSend({ type: 'dnd', job: C.job }); resetC(); toast('Saved. You can try again later.'); render(); window.scrollTo(0, 0); },
  'c-key': el => { const v = el.dataset.v; C.units = v === 'x' ? C.units.slice(0, -1) : (C.units + v).replace(/^0+(?=\d)/, '').slice(0, 4); render(); },
  'c-units': () => { if (!C.units) return; if (unitsCheck(unitOf(T(), jobById(C.job).unit), Number(C.units)).length) C.sure = true; else C.step = 'broken'; render(); window.scrollTo(0, 0); },
  'c-sure': () => { C.sure = false; C.step = 'broken'; render(); window.scrollTo(0, 0); },
  'c-unsure': () => { C.sure = false; C.units = ''; render(); },
  'c-pick': el => { const l = C[el.dataset.k], v = el.dataset.v, i = l.indexOf(v); if (i < 0) l.push(v); else l.splice(i, 1); render(); },
  'c-step': el => { const v = el.dataset.v; if (v !== 'end') C.step = v; else { cSend({ type: 'finish', job: C.job, units: Number(C.units), broken: C.broken.slice(), lost: C.lost.slice(), photo: C.photo }); C.low = Number(C.units) < LOW_UNITS; C.step = 'ok'; } render(); window.scrollTo(0, 0); },
  'c-signal': () => { const t = T(), who = state.session.who; if (noSignal(t, who)) { const n = reconnect(t, who); commit(); toast(n ? `${plural(n, 'update')} sent` : 'Signal is back'); } else { t.offline[who] = nowTs(); commit(); toast('No signal. You can carry on working.'); } render(); },
});
// Photos are made very small, so they do not fill the phone or use much data
document.addEventListener('change', async e => { if (e.target.id !== 'c-photo' || !e.target.files[0]) return; try { C.photo = await compressImage(e.target.files[0], 420); render(); } catch (err) { toast('This photo did not work. You can go on without it.', 'error'); } });
