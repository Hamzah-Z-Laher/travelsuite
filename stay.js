'use strict';
/* ==========================================================================
   HOUSEKEEPING AND STAFF
   unit     one apartment. Every unit has its own prepaid meter.
   stay     a booking: unit, guest, dates, nightly rate, channel and payment.
   job      one unit on today's cleaning list. Made from the two NightsBridge
            reports, given to a cleaner, and checked by a supervisor when a guest
            is arriving or leaving.
   event    what a cleaner's phone sends: start, do not disturb, finish, clock.
            Without signal, events wait in t.outbox and are sent later in order.
   ========================================================================== */
const LOW_UNITS = 200;
const BUILDINGS = { V: 'Vantage', T: 'Tyrwhitt', M: 'Median', R: 'Monroe', O: 'One Rosebank' };
const UNIT_LIST = 'V004:2 V006:1 V012:1 V013:2 V015:2 V102:2 V103:2 V106:1 V112:1 V113:1 V117:2 V122:2 V203:2 V217:2 V303:2 V307:1 V311:2 V312:1 V313:1 V314:2 V317:2 V318:2 V320:2 V406:1 V407:1 V408:2 V412:1 V418:2 V422:2 V501:1 V502:2 V506:1 V516:2 V603:2 V604:1 V607:1 V703:2 V802:2 T508:1 T602:2 T702:2 T807:1 T1116:2 M106:1 M109:2 M203:1 M210:2 M301:2 M302:1 M402:1 M607:2 M703:1 M803:1 M1402:2 R25:1 O063:1 O302:2 O552:1';
const KIND = { turn: ['Departure and arrival', 'swap'], out: ['Departure', 'flag'], in: ['Arrival', 'key'], stay: ['In-house', 'bed'] };
const JOB = { todo: ['Not started', 'amber'], busy: ['In progress', 'blue'], dnd: ['Do not disturb', 'grey'], done: ['To inspect', 'violet'], redo: ['Re-clean', 'red'], passed: ['Completed', 'green'], skip: ['No service', 'grey'] };
const CHECKS = {
  Kitchen: ['Counters and sink', 'Fridge and microwave', 'Stove and oven', 'Dishes and glasses', 'Dustbin empty'],
  Bathroom: ['Toilet', 'Shower and bath', 'Basin and mirror', 'Clean towels', 'Soap and toilet paper'],
  Bedroom: ['Bed and linen', 'Cupboards empty', 'Floors and dust'],
  'Living area': ['Sofa and table', 'TV and Wi-Fi', 'Windows and balcony', 'Lights and plugs', 'Aircon off'],
};
const CHECK_ITEMS = Object.values(CHECKS).flat();

const unitOf = (t, id) => t.units.find(u => u.id === id);
const uName = u => `${u.b} ${u.no}`;
const unitName = (t, id) => uName(unitOf(t, id));
const staffOf = (t, id) => t.staff.find(s => s.id === id) || (t.manager && t.manager.id === id ? t.manager : { id: '', name: 'Not assigned' });
const cleanersOf = t => t.staff.filter(s => s.role === 'Room attendant');
const supersOf = t => t.staff.filter(s => s.role === 'Supervisor');
const isRole = r => state.session.role === r;
const me = t => staffOf(t, state.session.who);
const jobFor = (t, uid) => t.jobs.find(j => j.unit === uid);
const needsCheck = j => j.kind !== 'stay'; // supervisors check arrivals and departures only
const isDone = j => ['passed', 'done'].includes(j.state);
const order = { turn: 0, out: 1, in: 2, stay: 3 };
const byOrder = (a, b) => (b.state === 'redo') - (a.state === 'redo') || order[a.kind] - order[b.kind] || a.unit.localeCompare(b.unit);
const guestOf = j => (j.inn || j.out || j.stay || {}).name || '';
const tag = (icon, text, cls = '') => `<span class="${cls}">${ic(icon)}${text}</span>`;
const clock = ts => ts ? ts.slice(11, 16) : '';
const minsAgo = ts => Math.max(0, Math.round((new Date(nowTs()) - new Date(ts)) / 6e4));
const ago = ts => { const m = minsAgo(ts); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : ts.slice(0, 10) === TODAY_ISO ? `at ${clock(ts)}` : fmtTs(ts); };
const unitNo = u => `<span class="u-no"><small>${esc(u.b)}</small><b>${u.no}</b></span>`;

/* ---------- electricity ---------- */
const lastRead = u => u.meterLog[u.meterLog.length - 1];
const unitsOf = u => lastRead(u).units;
const isLow = u => unitsOf(u) < LOW_UNITS;
const lowUnits = t => t.units.filter(isLow).sort((a, b) => unitsOf(a) - unitsOf(b));
// Average units used a day, from the readings. Top-ups are not use.
function perDay(u) {
  let used = 0, days = 0; u.meterLog.forEach((x, i) => { const p = u.meterLog[i - 1]; if (p && x.kind === 'read' && x.units <= p.units) { const d = diffDays(p.at, x.at); if (d > 0 && d < 8) { used += p.units - x.units; days += d; } } });
  return days ? used / days : 0;
}
const daysLeft = u => { const p = perDay(u); return p > 0 ? Math.floor(unitsOf(u) / p) : null; };
const power = u => `<span class="units ${isLow(u) ? 'low' : ''}">${ic('bolt')}${num(unitsOf(u))}</span>`;
const loadsOf = t => t.units.flatMap(u => u.meterLog.filter(x => x.kind === 'load').map(x => ({ ...x, unit: u.id })));

/* ---------- today's list ---------- */
/* Rows from the in-house and arrivals reports become one job per unit.
   A = arriving today, D = leaving today, In = staying. */
function makeJobs(t, rows) {
  const jobs = {};
  rows.forEach(x => { const j = jobs[x.unit] = jobs[x.unit] || { id: 'j' + x.unit, unit: x.unit, state: 'todo', att: '', sup: '', checks: {}, redo: [] }, g = { name: x.name, pax: x.pax, ref: x.ref, to: x.to }; if (x.st === 'A') j.inn = g; else if (x.st === 'D') j.out = g; else j.stay = g; });
  return Object.values(jobs).map(j => ({ ...j, kind: j.inn && j.out ? 'turn' : j.out ? 'out' : j.inn ? 'in' : 'stay' })).sort((a, b) => a.unit.localeCompare(b.unit));
}
const rowsFromStays = (t, d) => t.stays.filter(s => s.from <= d && s.to >= d).map(s => ({ unit: s.unit, name: s.name, pax: s.pax, ref: s.ref, to: s.to, nights: diffDays(s.from, s.to), st: s.from === d ? 'A' : s.to === d ? 'D' : 'In' }));
/* A new import during the day keeps the work already planned or done */
function applyImport(t, rows, info) {
  const old = t.jobs, next = makeJobs(t, rows); let kept = 0;
  next.forEach(j => { const o = old.find(x => x.unit === j.unit); if (!o || info.date !== t.day.date) return; if (o.kind === j.kind) { Object.assign(j, { ...o, inn: j.inn, out: j.out, stay: j.stay }); kept++; } else { j.att = o.att; j.sup = needsCheck(j) ? o.sup : ''; } });
  const same = info.date === t.day.date && t.day.sent, fresh = next.filter(j => !j.att).length;
  t.jobs = next; t.outbox = t.outbox.filter(e => !e.job || next.some(j => j.id === e.job)); t.day = { ...info, at: nowTs(), sent: same && !fresh ? t.day.sent : null };
  return { kept, fresh };
}
const presentToday = (t, s) => { const c = (t.clock[TODAY_ISO] || {})[s.id]; return !!(c && c.in); };
const rosterOf = (t, s, d = TODAY_ISO) => (t.roster[d] || {})[s.id] || 'off';
const canWork = (t, s) => rosterOf(t, s) === 'in' && !(t.absent[TODAY_ISO] || []).includes(s.id);
/* Share the rooms so everyone has about the same amount of work, and stays in one building */
const WORK = { turn: 3, out: 3, in: 1.5, stay: 1 };
function shareRooms(t, onlyFree) {
  const who = cleanersOf(t).filter(s => canWork(t, s)), jobs = t.jobs.filter(j => j.state !== 'skip'), load = j => WORK[j.kind] * (unitOf(t, j.unit).beds === 2 ? 1.3 : 1); if (!who.length) return 0;
  const fixed = jobs.filter(j => j.att && (onlyFree || j.state !== 'todo')), open = jobs.filter(j => !fixed.includes(j)), has = {}; who.forEach(s => { has[s.id] = sum(fixed.filter(j => j.att === s.id), load); });
  const target = (sum(open, load) + sum(Object.values(has))) / who.length; let i = 0;
  open.sort((a, b) => a.unit.localeCompare(b.unit)).forEach(j => { while (i < who.length - 1 && has[who[i].id] + load(j) / 2 > target) i++; j.att = who[i].id; has[who[i].id] += load(j); });
  const sups = supersOf(t).filter(s => canWork(t, s)), check = jobs.filter(j => needsCheck(j) && j.state !== 'passed' && !(onlyFree && j.sup)).sort((a, b) => a.unit.localeCompare(b.unit)); check.forEach((j, n) => { if (sups.length) j.sup = sups[Math.floor(n / check.length * sups.length)].id; });
  return who.length;
}

/* ---------- events from the cleaners' phones ---------- */
function applyEvent(t, e) {
  const j = e.job && t.jobs.find(x => x.id === e.job), u = j && unitOf(t, j.unit); t.seen[e.by] = e.at;
  if (e.type === 'clock') { const d = e.at.slice(0, 10), day = t.clock[d] = t.clock[d] || {}; day[e.by] = { ...day[e.by], [e.dir]: clock(e.at) }; if (t.absent[d]) t.absent[d] = t.absent[d].filter(x => x !== e.by); return; }
  if (!j) return; const name = staffOf(t, e.by).name;
  if (e.type === 'start') Object.assign(j, { state: 'busy', startAt: e.at });
  if (e.type === 'dnd') { Object.assign(j, { state: 'dnd', dndAt: e.at }); u.log.push({ at: e.at, text: `Do not disturb, reported by ${name}` }); }
  if (e.type === 'finish') {
    Object.assign(j, { state: needsCheck(j) ? 'done' : 'passed', doneAt: e.at, redo: [], checks: {} }); u.log.push({ at: e.at, text: `Cleaned by ${name}` });
    if (e.units != null) u.meterLog.push({ at: e.at, kind: 'read', units: e.units, by: name });
    (e.broken || []).forEach(what => t.repairs.unshift({ id: uid('x'), at: e.at, unit: u.id, what, note: '', by: name, status: 'open', cost: 0, owner: false }));
    (e.lost || []).forEach((item, i) => t.lost.unshift({ id: uid('l'), at: e.at, unit: u.id, item, note: '', by: name, guest: (j.out || j.stay || {}).name || '', photo: i ? '' : e.photo || '', status: 'kept', where: 'With the supervisor' }));
  }
}
const noSignal = (t, id) => t.offline[id] || '';
// Goes through now, or waits on the phone until there is signal
function sendEvent(t, e) { const ev = { id: uid('e'), at: nowTs(), ...e }; if (noSignal(t, ev.by)) t.outbox.push(ev); else applyEvent(t, ev); commit(); }
function reconnect(t, id) { const wait = t.outbox.filter(e => e.by === id); wait.forEach(e => applyEvent(t, e)); t.outbox = t.outbox.filter(e => e.by !== id); delete t.offline[id]; t.seen[id] = nowTs(); return wait.length; }

/* ---------- what needs attention ---------- */
function homeAlerts(t) {
  const out = [], to = (cls, icon, head, s, go) => out.push({ cls, icon, t: head, s, go }), low = lowUnits(t), check = t.jobs.filter(j => j.state === 'done'), names = js => js.slice(0, 4).map(j => unitName(t, j.unit)).join(', ') + (js.length > 4 ? ` and ${js.length - 4} more` : ''), free = t.jobs.filter(j => !j.att && j.state !== 'skip');
  if (t.day.date !== TODAY_ISO) to('red', 'upload', 'Import today’s reports', 'The cleaning list is from another day', '#/day/import');
  else if (!t.day.sent) to('red', 'send', 'Cleaning list not sent', free.length ? `${plural(free.length, 'room')} still to allocate` : 'Cleaners cannot see their rooms yet', '#/day/allocate');
  const late = t.staff.filter(s => canWork(t, s) && !presentToday(t, s)); if (late.length) to('red', 'users', `${plural(late.length, 'staff member')} not here yet`, late.map(s => s.name).join(', '), '#/staff');
  Object.keys(t.offline).forEach(id => to('amber', 'signal', `${staffOf(t, id).name} has no signal`, `Since ${clock(t.offline[id])}. Their updates will arrive later.`, '#/day/clean'));
  if (check.length) to('amber', 'check', `${plural(check.length, 'room')} to check`, names(check), '#/day/clean');
  if (low.length) to('red', 'bolt', `${plural(low.length, 'unit')} below ${LOW_UNITS}`, low.slice(0, 4).map(uName).join(', ') + (low.length > 4 ? ` and ${low.length - 4} more` : ''), '#/units/power');
  const fix = t.repairs.filter(x => x.status === 'open'); if (fix.length) to('amber', 'wrench', `${plural(fix.length, 'repair')} open`, fix.slice(0, 3).map(x => `${unitName(t, x.unit)}: ${x.what}`).join(', '), '#/units/repairs');
  if (isRole('manager')) { const owe = unpaidStays(t); if (owe.length) to('red', 'wallet', `${money(sum(owe, stayTotal))} to collect`, owe.map(s => s.name).slice(0, 3).join(', '), '#/money'); }
  return out;
}
// Run something as if another area is open. Vehicle pages only look at their own side.
function inMode(m, fn) { const was = state.session.mode; state.session.mode = m; try { return fn(); } finally { state.session.mode = was; } }
function alertsFor(t) {
  const transport = () => RIDES.filter(m => hasMode(t, m)).flatMap(m => inMode(m, () => vehicleAlerts(t)).map(x => ({ ...x, m })));
  return RIDES.includes(mode()) ? transport() : homeAlerts(t);
}

/* ---------- steps ----------
   The same three tiles guide the day and the month end. The page opens on the
   first step that is not finished, and any step can be opened again. */
const flow = (steps, on, base) => `<div class="flow">${steps.map(([k, label, text, done], i) => `<a href="#/${base}/${k}" class="${k === on ? 'on' : ''} ${done ? 'done' : ''}" ${k === on ? 'aria-current="step"' : ''}><i>${done ? ic('check') : i + 1}</i><span><b>${label}</b><small>${text}</small></span></a>`).join('')}</div>`;

const progress = t => { const js = t.jobs.filter(j => j.state !== 'skip'), n = (...k) => js.filter(j => k.includes(j.state)).length; return { all: js.length, passed: n('passed'), done: n('done'), busy: n('busy'), left: n('todo', 'redo', 'dnd') }; };
const progressBar = p => `<div class="split" role="img" aria-label="${p.passed} completed, ${p.done} to inspect, ${p.busy} in progress, ${p.left} remaining">${[['green', p.passed], ['violet', p.done], ['blue', p.busy]].map(([c, n]) => n ? `<i class="${c}" style="flex:${n}"></i>` : '').join('')}${p.left ? `<i style="flex:${p.left}"></i>` : ''}</div>
  <div class="key">${[['green', 'Completed', p.passed], ['violet', 'To inspect', p.done], ['blue', 'In progress', p.busy], ['', 'Remaining', p.left]].map(([c, l, n]) => `<span><i class="${c}"></i>${l} <b>${n}</b></span>`).join('')}</div>`;

/* ---------- Today: import, allocate, clean and check ---------- */
PAGES.day = (t, id) => {
  const got = t.day.date === TODAY_ISO, sent = got && !!t.day.sent, p = progress(t), now = !got ? 'import' : !sent ? 'allocate' : 'clean', on = ['import', 'allocate', 'clean'].includes(id) && (got || id === 'import') ? id : now, free = t.jobs.filter(j => !j.att && j.state !== 'skip').length;
  const part = { import: importStep, allocate: allocateStep, clean: cleanStep }[on](t);
  return {
    title: greeting(t), bare: true, after: part.after,
    html: `<section class="welcome guide"><div class="w-text"><p>${DAY3[TODAY.getDay()]} ${fmtDate(TODAY_ISO)}</p><h1>${esc(greeting(t))}</h1></div>
      ${flow([['import', 'Import bookings', got ? `Completed at ${clock(t.day.at)}` : 'NightsBridge reports', got], ['allocate', 'Assign rooms', !got ? 'Housekeeping and inspection' : sent ? `Sent at ${clock(t.day.sent)}` : free ? `${plural(free, 'room')} unassigned` : 'Ready to send', sent], ['clean', 'Housekeeping', sent ? `${p.passed + p.done} of ${p.all} rooms cleaned` : 'Track progress', sent && p.all > 0 && p.passed === p.all]], on, 'day')}</section>${part.html}`,
  };
};

/* ==========================================================================
   1. DAILY IMPORT
   The two reports are read in the browser. Nothing is uploaded.
   ========================================================================== */
const toUnit = (t, s) => { const m = /^\s*(vantage|median|one\s*rosebank|tyr\w*|monroe)\D*(\d+)/i.exec(s || ''); if (!m) return null; const k = { v: 'V', o: 'O', t: 'T' }[m[1][0].toLowerCase()] || (/^med/i.test(m[1]) ? 'M' : 'R'); return t.units.find(u => u.id === k + m[2]) || null; };
const usDate = s => { const m = /(\d\d)\/(\d\d)\/(\d{4})/.exec(s || ''); return m ? `${m[3]}-${m[1]}-${m[2]}` : ''; }; // NightsBridge writes month/day/year
const sheetDate = v => typeof v === 'number' ? iso(addDays(Math.floor(v), new Date(1899, 11, 30))) : usDate(v);
const channelOf = s => /booking\.?com/i.test(s) ? 'Booking.com' : /air\s?bnb/i.test(s) ? 'Airbnb' : /expedia|hotels\.com/i.test(s) ? 'Expedia' : 'Direct';
/* Recognises which report it is from its title. Only what housekeeping needs is kept:
   phone numbers, email addresses and payment notes are left out. */
function readReport(t, rows) {
  const title = String((rows[0] || [])[0] || ''), out = { unknown: [], rows: [], date: usDate(title) }, unit = name => { const u = toUnit(t, name); if (!u) out.unknown.push(String(name)); return u; };
  const table = (from, head, fn) => { const h = rows[from].map(x => String(x ?? '').trim()), at = k => h.indexOf(k); for (let i = from + 1; i < rows.length; i++) { const r = rows[i]; if (!r || !r[0] || !head(r)) break; fn(k => r[at(k)]); } };
  if (/in-house/i.test(title)) {
    out.kind = 'house'; const h = rows.findIndex(r => r && r[0] === 'Room Name'); if (h < 0) return null;
    table(h, () => true, g => { const u = unit(g('Room Name')); if (u) out.rows.push({ unit: u.id, name: String(g('Guest Name') || '').split('@')[0].trim(), pax: String(g('No. of Guests') || ''), ref: String(g('Booking ID') || ''), to: sheetDate(g('Departure Date')), st: g('Status') === 'A' ? 'A' : g('Status') === 'D' ? 'D' : 'In' }); });
  } else if (/arrivals\s*&\s*departures/i.test(title)) {
    out.kind = 'moves'; let st = '';
    rows.forEach((r, i) => { const a = String((r || [])[0] || ''); if (/^arrival:/i.test(a)) st = 'A'; if (/^departure:/i.test(a)) st = 'D'; if (a === 'Room Name') { const now = st; table(i, x => x[4], g => { const u = unit(g('Room Name')); if (u) out.rows.push({ unit: u.id, name: String(g('Guest Name') || '').split('@')[0].trim(), pax: String(g('Number of Guests') || ''), ref: String(g('Booking ID') || ''), nights: Number(g('Nights')) || 1, to: now === 'D' ? out.date : iso(addDays(Number(g('Nights')) || 1, parse(out.date))), st: now }); }); } });
  } else if (/bookings report/i.test(title)) {
    out.kind = 'bookings'; const h = rows.findIndex(r => r && r[0] === 'Booking ID'); if (h < 0) return null;
    table(h, r => r[14], g => { const u = unit(g('Room Name')), src = channelOf(String(g('Source') || '')), from = sheetDate(g('Arrival Date')), lastN = sheetDate(g('Last Night')); if (u && from && lastN) out.rows.push({ unit: u.id, ref: String(g('Booking ID')), name: String(g('Guest Name') || ''), pax: String((Number(g('Adults')) || 0) + (Number(g('Children')) || 0)), from, to: iso(addDays(1, parse(lastN))), rate: Math.round(Number(g('Avg Rate')) * 100) / 100, src, pay: src === 'Booking.com' || src === 'Expedia' ? 'Virtual card' : src === 'Airbnb' ? 'Paid to owner' : '', paidOn: g('Status') === 'Paid' ? from : null, payRef: '' }); });
  } else return null;
  return out.rows.length && out.date ? out : null;
}
// The in-house report has every guest. Arrivals and departures fill in anything it left out.
function mergeReports(house, moves) { const rows = house ? house.rows.slice() : []; (moves ? moves.rows : []).forEach(m => { if (!rows.some(x => x.unit === m.unit && x.st === m.st)) rows.push(m); }); return rows; }
const REPORTS = [['house', 'In-house report'], ['moves', 'Arrivals and departures']];
function importStep(t) {
  const f = ui.files = ui.files || {}, got = f.house || f.moves, done = t.day.date === TODAY_ISO, after = () => { const inp = $('#xl'), drop = $('#drop'); if (!inp) return; inp.addEventListener('change', () => takeFiles([...inp.files])); ['dragover', 'dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.toggle('over', ev === 'dragover'); if (ev === 'drop') takeFiles([...e.dataTransfer.files]); })); };
  const counts = jobs => `<div class="counts">${[['in', 'Arrivals', 'key', j => j.inn], ['out', 'Departures', 'flag', j => j.out], ['stay', 'In-house', 'bed', j => j.stay]].map(([, label, icon, fn]) => `<div><span class="fact-ic">${ic(icon)}</span><b>${jobs.filter(fn).length}</b><small>${label}</small></div>`).join('')}</div>`;
  if (done && !got && !ui.again) return { html: `<div class="card narrow"><h2>Today’s bookings are imported</h2>${counts(t.jobs)}<a class="btn primary big" href="#/day/allocate">Continue to room assignments</a><button class="btn big ghost" data-action="again">${ic('refresh')}Re-import</button><p class="note center">Re-import whenever bookings change. Completed work is kept.</p></div>` };
  if (!got) return { after, html: `<div class="narrow"><label class="drop" id="drop"><input type="file" id="xl" accept=".xlsx" multiple><span class="drop-ic">${ic('upload')}</span><b>Import the NightsBridge reports</b><small>Select the In-house and the Arrivals and Departures reports together.</small></label><p class="note center">No reports available? <button class="link" data-action="sample-day">Use sample reports</button> or <button class="link" data-action="sample-files">download them</button></p></div>` };
  const date = got.data.date, jobs = makeJobs(t, mergeReports(f.house && f.house.data, f.moves && f.moves.data)), bad = [...new Set(Object.values(f).flatMap(x => x.data.unknown))], wrong = f.house && f.moves && f.house.data.date !== f.moves.data.date;
  return {
    after, html: `<div class="card narrow"><h2>${date === TODAY_ISO ? 'Review import' : `Bookings for ${fmtDate(date)}`}</h2>${counts(jobs)}<div class="files">${REPORTS.map(([k, label]) => f[k] ? `<span class="ok">${ic('check')}${label}</span>` : `<label>${ic('plus')}Add ${label.toLowerCase()}<input type="file" accept=".xlsx" data-xl></label>`).join('')}</div>
      ${wrong ? `<div class="warn">${ic('alert')}<span>The two files are for different days. Please download both for the same day.</span></div>` : date !== TODAY_ISO ? `<div class="warn amber">${ic('calendar')}<span>These files are for ${fmtDate(date)}, not for today.</span></div>` : ''}${!f.house ? `<div class="warn amber">${ic('alert')}<span>Without the in-house file, rooms with guests staying are missing.</span></div>` : ''}${bad.length ? `<div class="warn amber">${ic('alert')}<span>Not in your unit list, so left out: ${esc(bad.join(', '))}.</span></div>` : ''}
      <button class="btn primary big" data-action="make-list" ${wrong ? 'disabled' : ''}>Create housekeeping list</button><button class="btn big ghost" data-action="files-off">Clear files</button></div>`,
  };
}
document.addEventListener('change', e => { if (e.target.matches('[data-xl]')) takeFiles([...e.target.files]); });
async function takeFiles(files) {
  const t = T(), bad = []; ui.files = ui.files || {};
  for (const file of files) { try { const data = readReport(t, await readXlsx(file)); if (data) ui.files[data.kind] = { name: file.name, data }; else bad.push(file.name); } catch (e) { bad.push(file.name); } }
  if (bad.length) toast(`Not a NightsBridge report: ${bad.join(', ')}`, 'error'); render();
}
function sampleReports(t) { const rows = rowsFromStays(t, TODAY_ISO); return { house: { name: 'inhouse.xlsx', data: { kind: 'house', date: TODAY_ISO, unknown: [], rows } }, moves: { name: 'arr_and_dep.xlsx', data: { kind: 'moves', date: TODAY_ISO, unknown: [], rows: rows.filter(r => r.st !== 'In') } } }; }
function makeList() {
  const t = T(), f = ui.files, rows = mergeReports(f.house && f.house.data, f.moves && f.moves.data), date = (f.house || f.moves).data.date, run = () => {
    if (f.bookings) takeBookings(t, f.bookings.data.rows);
    const r = applyImport(t, rows, { date: TODAY_ISO, report: date, files: Object.values(f).map(x => x.name) }); ui.files = null; ui.again = false; ui.pick = []; shareRooms(t, true); commit(); toast(r.kept ? `List updated. ${plural(r.kept, 'room')} kept as planned.` : `${plural(t.jobs.length, 'room')} shared between the cleaners`); go('#/day/allocate'); };
  if (date === TODAY_ISO) return run();
  openModal({ title: 'Use a report from another day?', sub: `The report is for ${fmtDate(date)}. It will replace today’s cleaning list.`, submit: 'Use this report', onSubmit: run });
}
// Bookings from the report replace what was recorded for the same unit and dates
function takeBookings(t, rows) { rows.forEach(b => { const was = t.stays.find(s => s.ref === b.ref); t.stays = t.stays.filter(s => s.ref !== b.ref && !(s.unit === b.unit && s.from < b.to && s.to > b.from)); t.stays.push({ id: was ? was.id : uid('b'), ...(was && was.cid ? { cid: was.cid } : {}), ...b, ...(was && was.pay && !b.pay ? { pay: was.pay, payRef: was.payRef } : {}) }); }); }

/* ==========================================================================
   2. ALLOCATE
   The app shares the rooms first. The supervisor only moves what must change:
   tap one or more rooms, then choose who gets them.
   ========================================================================== */
const movable = (j, sup) => sup ? j.state !== 'passed' : ['todo', 'redo', 'dnd', 'skip'].includes(j.state);
function roomChips(t, jobs, sup) {
  const groups = {}; jobs.forEach(j => { const b = unitOf(t, j.unit).b; (groups[b] = groups[b] || []).push(j); });
  return Object.entries(groups).map(([b, list]) => `<div class="chips-g"><small>${b}</small><div>${list.map(j => { const on = !!ui.pickSup === !!sup && (ui.pick || []).includes(j.id), fix = !movable(j, sup); return `<button class="rc ${on ? 'on' : ''} ${fix ? j.state === 'busy' ? 'fix busy' : 'fix' : ''}" data-action="pick" data-id="${j.id}" ${sup ? 'data-sup="1"' : ''} aria-pressed="${on}" aria-label="${unitName(t, j.unit)}, ${KIND[j.kind][0]}">${unitOf(t, j.unit).no}${fix ? ic(j.state === 'busy' ? 'sparkle' : 'check') : j.kind === 'stay' ? '' : ic(KIND[j.kind][1])}</button>`; }).join('')}</div></div>`).join('');
}
function allocateStep(t) {
  const jobs = t.jobs.slice().sort((a, b) => a.unit.localeCompare(b.unit)), live = jobs.filter(j => j.state !== 'skip'), free = live.filter(j => !j.att), skip = jobs.filter(j => j.state === 'skip'), checks = live.filter(needsCheck), noSup = checks.filter(j => !j.sup), pick = (ui.pick = (ui.pick || []).filter(id => t.jobs.some(j => j.id === id)));
  const card = (s, list, sup) => { const away = !canWork(t, s); return `<div class="card give ${away && list.length ? 'off' : ''}"><div class="give-h">${avatar(s.name)}<b>${esc(s.name)}</b><small>${away ? 'Off duty' : plural(list.length, 'room')}</small></div>${list.length ? roomChips(t, list, sup) : '<p class="muted">No rooms assigned</p>'}</div>`; };
  const people = cleanersOf(t).filter(s => canWork(t, s) || live.some(j => j.att === s.id));
  return {
    html: `<div class="sec-h gap-t"><h2>Room assignments</h2><button class="link" data-action="share">Rebalance workload</button></div>
      <p class="lead">Rooms are distributed automatically by workload. Select rooms to reassign them.</p>
      ${free.length ? `<div class="card give off"><div class="give-h"><span class="ricon amber">${ic('alert')}</span><b>Unassigned</b><small>${plural(free.length, 'room')}</small></div>${roomChips(t, free)}</div>` : ''}
      <div class="gives">${people.map(s => card(s, live.filter(j => j.att === s.id))).join('')}</div>
      <p class="key legend"><span>${ic('flag')}Departure</span><span>${ic('key')}Arrival</span><span>${ic('swap')}Departure and arrival</span></p>
      ${checks.length ? `<div class="sec-h gap-t"><h2>Inspection assignments</h2><span class="muted">Arrivals and departures</span></div><div class="gives two">${supersOf(t).filter(s => canWork(t, s) || checks.some(j => j.sup === s.id)).map(s => card(s, checks.filter(j => j.sup === s.id), true)).join('')}${noSup.length ? `<div class="card give off"><div class="give-h"><span class="ricon amber">${ic('alert')}</span><b>Unassigned</b><small>${plural(noSup.length, 'room')}</small></div>${roomChips(t, noSup, true)}</div>` : ''}</div>` : ''}
      ${skip.length ? `<div class="sec-h gap-t"><h2>No service</h2></div><div class="card give">${roomChips(t, skip)}</div>` : ''}
      <div class="stick">${pick.length ? `<span>${plural(pick.length, 'room')} selected</span><span class="flex nowrap"><button class="btn ghost" data-action="pick-off">Cancel</button><button class="btn primary" data-action="give">Reassign</button></span>` : `<span>${t.day.sent ? `${ic('check')}Sent at ${clock(t.day.sent)}` : free.length ? `${plural(free.length, 'room')} unassigned` : 'All rooms assigned'}</span><button class="btn primary" data-action="send-list">${ic('send')}${t.day.sent ? 'Send updates' : 'Send to team'}</button>`}</div>`,
  };
}
function giveModal() {
  const t = T(), sup = !!ui.pickSup, list = (sup ? supersOf(t) : cleanersOf(t)).filter(s => canWork(t, s)), n = s => t.jobs.filter(j => j[sup ? 'sup' : 'att'] === s.id && j.state !== 'skip').length;
  openModal({ title: `Reassign ${plural(ui.pick.length, 'room')}`, body: `<div class="list">${list.map(s => `<button type="button" class="row" data-action="give-to" data-v="${s.id}">${avatar(s.name)}<span class="grow"><b>${esc(s.name)}</b><small>${plural(n(s), 'room')} assigned</small></span>${ic('chev', 'go')}</button>`).join('')}${sup ? '' : `<button type="button" class="row" data-action="give-to" data-v="skip"><span class="avatar no">${ic('minus')}</span><span class="grow"><b>No service</b><small>For example, the guest declined service</small></span>${ic('chev', 'go')}</button>`}</div>` });
}
function sendList() {
  const t = T(), free = t.jobs.filter(j => !j.att && j.state !== 'skip').length, noSup = t.jobs.filter(j => needsCheck(j) && !j.sup && j.state !== 'skip').length, gone = [...new Set(t.jobs.filter(j => j.att && !isDone(j) && j.state !== 'skip' && !canWork(t, staffOf(t, j.att))).map(j => staffOf(t, j.att).name))];
  const notes = [...(free ? [`${plural(free, 'room')} without a cleaner`] : []), ...(noSup ? [`${plural(noSup, 'arrival or departure')} without a supervisor`.replace('departures', 'departures')] : []), ...(gone.length ? [`Rooms given to someone who is not working today: ${gone.join(', ')}`] : [])];
  const run = () => { t.day.sent = nowTs(); commit(); toast('Cleaning list sent to all phones'); ui.pick = []; go('#/day/clean'); };
  if (!notes.length) return run();
  openModal({ title: 'Send the list anyway?', body: `<ul class="plain">${notes.map(x => `<li>${ic('alert')}${esc(x)}</li>`).join('')}</ul>`, submit: 'Send to cleaners', onSubmit: run });
}

/* ==========================================================================
   3. LIVE CLEANING AND CHECKING
   ========================================================================== */
const jobRow = (t, j, btn = '') => { const u = unitOf(t, j.unit), [label, cls] = JOB[j.state]; return `<div class="job" data-find="${esc(flat(uName(u)))}"><a class="u-link" href="#/unit/${u.id}">${unitNo(u)}</a><div class="grow"><b>${KIND[j.kind][0]}</b><small>${j.att ? esc(staffOf(t, j.att).name) : 'No cleaner'}${j.startAt && j.state === 'busy' ? ` · started ${ago(j.startAt)}` : j.doneAt && isDone(j) ? ` · finished ${ago(j.doneAt)}` : j.state === 'dnd' ? ` · seen ${ago(j.dndAt)}` : ''}</small>${j.state === 'redo' ? `<small class="neg">${esc(j.redo.join(', '))}</small>` : ''}</div>${btn || `<button class="st ${cls}" data-action="job" data-id="${j.id}"><i></i>${label}</button>`}</div>`; };
const roomsOf = (t, s) => t.jobs.filter(j => j.att === s.id && j.state !== 'skip');
function cleanStep(t) {
  const p = progress(t), mine = j => j.sup === state.session.who, check = t.jobs.filter(j => j.state === 'done').sort((a, b) => mine(b) - mine(a) || order[a.kind] - order[b.kind] || (a.doneAt || '').localeCompare(b.doneAt || '')), show = ui.allChecks ? check : check.slice(0, 4);
  if (!t.day.sent) return { html: `<div class="card narrow">${empty('send', 'The rooms have not been sent to the cleaners yet.', '<a class="btn primary" href="#/day/allocate">Continue to room assignments</a>')}</div>` };
  const person = s => {
    const js = roomsOf(t, s), ok = js.filter(isDone).length, busy = js.find(j => j.state === 'busy'), off = noSignal(t, s.id), here = presentToday(t, s), end = js.filter(j => j.doneAt).sort((a, b) => b.doneAt.localeCompare(a.doneAt))[0];
    return `<button class="row person ${off ? 'off' : ''}" data-action="person-rooms" data-id="${s.id}">${avatar(s.name, 'lg')}<span class="grow"><b>${esc(s.name)}</b><small>${!here ? 'Not clocked in' : busy ? `In ${esc(unitName(t, busy.unit))}, started ${ago(busy.startAt)}` : end ? `Finished ${esc(unitName(t, end.unit))} ${ago(end.doneAt)}` : 'No room started yet'}</small>${off ? `<small class="bad">${ic('signal')}No signal since ${clock(off)}, updates will follow</small>` : ''}</span><span class="mini"><i><i style="width:${js.length ? ok / js.length * 100 : 0}%"></i></i><b>${ok} of ${js.length}</b></span>${ic('chev', 'go')}</button>`;
  };
  return {
    html: `<div class="cols clean"><section><div class="sec-h gap-t"><h2>Awaiting inspection</h2>${check.length ? `<span class="muted">${check.length} waiting</span>` : ''}</div><div class="jobs list">${show.map(j => jobRow(t, j, `<span class="end-col">${mine(j) ? '<small class="you">Yours</small>' : j.sup && !isRole('manager') ? `<small>${esc(staffOf(t, j.sup).name)}</small>` : ''}<a class="btn primary" href="#/check/${j.id}">Check</a></span>`)).join('') || `<div class="card">${empty('check', 'No rooms are awaiting inspection.')}</div>`}${check.length > show.length ? `<button class="btn big" data-action="all-checks">Show all ${check.length}</button>` : ''}</div></section>
      <section><div class="sec-h gap-t"><h2>Housekeeping team</h2></div><div class="card"><div class="pad-b">${progressBar(p)}</div><div class="list">${cleanersOf(t).filter(s => canWork(t, s)).map(person).join('')}</div></div></section></div>`,
  };
}
// One cleaner's rooms. Any room can be updated here for someone whose phone does not work.
function personModal(id) {
  const t = T(), s = staffOf(t, id), js = roomsOf(t, s).sort((a, b) => isDone(a) - isDone(b) || byOrder(a, b));
  openModal({ title: `${esc(s.name)}: assigned rooms`, sub: noSignal(t, id) ? `No signal since ${clock(noSignal(t, id))}. This is the last known status.` : t.seen[id] ? `Last update ${ago(t.seen[id])}` : '', tall: true, body: `<div class="list">${js.map(j => { const [label, cls] = JOB[j.state]; return `<button type="button" class="row" data-action="job" data-id="${j.id}">${unitNo(unitOf(t, j.unit))}<span class="grow"><b>${KIND[j.kind][0]}</b><small>${j.doneAt && isDone(j) ? `Finished ${ago(j.doneAt)}` : j.state === 'busy' ? `Started ${ago(j.startAt)}` : ''}</small></span><span class="st ${cls}"><i></i>${label}</span></button>`; }).join('') || empty('bed', 'No rooms today.')}</div>` });
}
// Supervisor opens one room: change the cleaner, or update it for someone without a phone
function jobModal(id) {
  const t = T(), j = t.jobs.find(x => x.id === id), u = unitOf(t, j.unit), who = cleanersOf(t).filter(s => canWork(t, s) || s.id === j.att);
  openModal({
    title: uName(u), sub: `${KIND[j.kind][0]} · ${JOB[j.state][0]}`, submit: 'Save',
    body: `<label class="field"><span class="label">Cleaner</span><select class="input" name="att"><option value="">Not assigned</option>${who.map(s => `<option value="${s.id}" ${s.id === j.att ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>${needsCheck(j) ? `<label class="field"><span class="label">Supervisor</span><select class="input" name="sup"><option value="">Not assigned</option>${supersOf(t).map(s => `<option value="${s.id}" ${s.id === j.sup ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      ${field('Status', choice('state', [['', 'No change'], ['dnd', 'Do not disturb'], ['skip', 'No service'], ['clean', 'Cleaned'], ['todo', 'Not started']], ''), 'wrap')}<div class="reveal" id="jm" hidden>${unitsInput(u)}</div>`,
    onOpen(form) { $$('[name=state]', form).forEach(x => x.addEventListener('change', () => { $('#jm').hidden = form.elements.state.value !== 'clean'; })); },
    onSubmit(d, form) {
      if (d.state === 'clean' && !passOrAsk(form, 'units', [], '', unitsCheck(u, Number(d.units)))) return false;
      if (d.state === 'clean' && !d.att) return failField(form, 'att', 'Please choose who cleaned the room.');
      j.att = d.att; if (d.sup != null) j.sup = d.sup; if (d.state === 'clean') applyEvent(t, { type: 'finish', job: j.id, by: j.att, at: nowTs(), units: Number(d.units) }); else if (d.state === 'dnd') applyEvent(t, { type: 'dnd', job: j.id, by: j.att, at: nowTs() }); else if (d.state) Object.assign(j, { state: d.state, startAt: null, doneAt: null });
      commit(); toast(`${uName(u)} updated`); render();
    },
  });
}
PAGES.check = (t, id) => {
  const j = t.jobs.find(x => x.id === id); if (!j) return notFound('Room not found'); const u = unitOf(t, j.unit), ok = CHECK_ITEMS.filter(x => j.checks[x] === 'ok').length, bad = CHECK_ITEMS.filter(x => j.checks[x] === 'bad'), left = CHECK_ITEMS.length - ok - bad.length, fix = t.repairs.filter(x => x.unit === u.id && x.status === 'open'), found = t.lost.filter(x => x.unit === u.id && x.at.slice(0, 10) === TODAY_ISO), who = esc(staffOf(t, j.att).name);
  if (j.state !== 'done') return { title: uName(u), back: '#/day/clean', html: `<div class="card">${empty('check', `This room is ${JOB[j.state][0].toLowerCase()}.`, '<a class="btn primary" href="#/day/clean">Back to rooms to check</a>')}</div>` };
  return {
    title: uName(u), sub: `${KIND[j.kind][0]} · cleaned by ${staffOf(t, j.att).name} at ${clock(j.doneAt)}`, back: '#/day/clean', action: `<button class="btn" data-action="tick-all" data-id="${j.id}">${ic('check')}Everything is fine</button>`,
    html: `<div class="tags room-tags">${power(u)}${j.inn ? tag('key', 'Guest arriving today', 'hot-tag') : ''}${found.map(x => tag('bag', `Found: ${esc(x.item)}`)).join('')}${fix.map(x => tag('wrench', esc(x.what))).join('')}</div>
      ${isLow(u) ? `<div class="warn amber">${ic('bolt')}<span class="grow">Only ${num(unitsOf(u))} units of electricity left.</span><button class="link" data-action="top-up" data-no="${u.id}">Record top-up</button></div>` : ''}
      <div class="checks">${Object.entries(CHECKS).map(([area, items]) => `<section class="card"><div class="card-h"><h2>${area}</h2><button class="link" data-action="tick-area" data-id="${j.id}" data-v="${area}">All fine</button></div>${items.map(x => `<div class="chk ${j.checks[x] || ''}"><span>${x}</span><button class="yes" data-action="tick" data-id="${j.id}" data-v="${x}" data-k="ok" aria-label="${x}: fine" aria-pressed="${j.checks[x] === 'ok'}">${ic('check')}</button><button class="no" data-action="tick" data-id="${j.id}" data-v="${x}" data-k="bad" aria-label="${x}: not right" aria-pressed="${j.checks[x] === 'bad'}">${ic('x')}</button></div>`).join('')}</section>`).join('')}</div>
      <div class="stick"><span>${bad.length ? `${plural(bad.length, 'item')} not right` : left ? `${left} of ${CHECK_ITEMS.length} still to tick` : 'Everything is ticked'}</span>${bad.length ? `<button class="btn red" data-action="check-back" data-id="${j.id}">Send back to ${who}</button>` : `<button class="btn primary" data-action="check-ok" data-id="${j.id}" ${left ? 'disabled' : ''}>Approve room</button>`}</div>`,
  };
};

/* ==========================================================================
   UNITS AND ELECTRICITY
   ========================================================================== */
const unitState = (t, u) => { const j = jobFor(t, u.id); if (u.block) return ['Out of order', 'red']; if (!j) return ['Vacant', 'grey']; return j.state === 'passed' ? [j.kind === 'stay' ? 'Done' : 'Ready', 'green'] : JOB[j.state]; };
const taken = (t, u) => { const j = jobFor(t, u.id); return j && (j.stay || j.inn) || null; };
/* Who is in which unit, for the whole property on one screen. Cleaning is on Today. */
const OCC = { stay: ['In-house', 'o-in'], in: ['Arriving', 'o-arr'], out: ['Departing', 'o-out'], turn: ['Departing and arriving', 'o-turn'], free: ['Vacant', 'o-free'], block: ['Out of order', 'o-block'] };
const OCC_F = [['all', 'All'], ['stay', 'In-house', k => k === 'stay'], ['in', 'Arrivals', k => k === 'in' || k === 'turn'], ['out', 'Departures', k => k === 'out' || k === 'turn'], ['free', 'Vacant', k => k === 'free' || k === 'block'], ['care', 'Needs attention']];
const occOf = (t, u) => u.block ? 'block' : (jobFor(t, u.id) || {}).kind || 'free';
const needsCare = (t, u) => isLow(u) || t.repairs.some(x => x.unit === u.id && x.status === 'open');
const unitHit = (t, u) => { const f = OCC_F.find(x => x[0] === (ui.unitF || 'all')), k = occOf(t, u), j = jobFor(t, u.id) || {}, q = flat(ui.unitQ || ''); return (f[0] === 'all' || (f[0] === 'care' ? needsCare(t, u) : f[2](k))) && (!q || flat([uName(u), j.stay, j.inn, j.out].map(x => x && x.name || x || '').join(' ')).includes(q)); };
function unitBoard(t) {
  return `<div class="card board">${Object.values(BUILDINGS).map(b => `<div class="b-row"><h3>${b}</h3><div class="sqs">${t.units.filter(u => u.b === b).map(u => { const k = occOf(t, u), g = taken(t, u) || (jobFor(t, u.id) || {}).out, [label, cls] = OCC[k], care = needsCare(t, u); return `<button type="button" class="sq ${cls} ${unitHit(t, u) ? '' : 'dim'}" data-action="peek" data-id="${u.id}" title="${uName(u)}: ${label}${g ? `, ${esc(g.name)}` : ''}${isLow(u) ? `, ${num(unitsOf(u))} units left` : ''}"><b>${u.no}</b><small>${g ? esc(g.name.split(' ').pop()) : label}</small>${care ? '<i class="sq-dot" aria-label="Needs attention"></i>' : ''}</button>`; }).join('')}</div></div>`).join('')}</div>`;
}
// A unit at a glance, without leaving the board
function unitPeek(id) {
  const t = T(), u = unitOf(t, id), j = jobFor(t, id), [occ] = OCC[occOf(t, u)], [st, stc] = unitState(t, u), boss = isRole('manager'), now = stayOn(t, id, TODAY_ISO), out = !now && j && j.out && staysOfUnit(t, id).find(s => s.ref === j.out.ref), s = now || out, next = staysOfUnit(t, id).find(x => x.from > TODAY_ISO), fix = t.repairs.filter(x => x.unit === id && x.status === 'open'), lost = t.lost.filter(x => x.unit === id && x.status === 'kept'), n = unitsOf(u);
  openModal({
    title: uName(u), sub: `${u.b} · ${plural(u.beds, 'bedroom')}`,
    body: `<div class="flex">${chip(occ, 'blue')}${chip(st, stc)}${u.block ? chip('Out of order', 'red') : ''}</div>
      ${s ? `<div class="peek-g">${avatar(s.name, 'lg')}<span class="grow"><b>${esc(s.name)}</b><small>${fmtDate(s.from)} to ${fmtDate(s.to)} · ${plural(diffDays(s.from, s.to), 'night')}</small>${boss ? `<small>${esc(s.src)} · ${s.paidOn ? esc(payName(s)) : '<span class="neg">Not paid</span>'}</small>` : ''}</span></div>` : '<p class="muted">No guest today.</p>'}
      ${facts([['bolt', 'Electricity', `${num(n)} units`, n < LOW_UNITS ? 'bad-fact' : ''], ['users', 'Housekeeper', j && j.att ? esc(staffOf(t, j.att).name) : 'Not assigned'], ['calendar', 'Next booking', next ? `${fmtDate(next.from)}, ${esc(next.name)}` : 'None', 'wide']])}
      ${fix.length || lost.length ? `<div class="list">${fix.map(x => `<div class="row"><span class="ricon amber">${ic('wrench')}</span><span class="grow"><b>${esc(x.what)}</b><small>Maintenance, reported ${fmtDate(x.at)}</small></span></div>`).join('')}${lost.map(x => `<div class="row"><span class="ricon">${ic('bag')}</span><span class="grow"><b>${esc(x.item)}</b><small>Lost and found, ${esc(x.where)}</small></span></div>`).join('')}</div>` : ''}
      <div class="peek-acts"><a class="btn primary" href="#/unit/${id}">Open unit</a>${boss && s ? `<a class="btn" href="#/bill/${s.id}">${ic('wallet')}Guest bill</a>` : ''}</div>`,
  });
}
PAGES.units = (t, id) => {
  const on = ['power', 'repairs', 'lost'].includes(id) ? id : 'all', n = { power: lowUnits(t).length, repairs: t.repairs.filter(x => x.status === 'open').length, lost: t.lost.filter(x => x.status === 'kept').length }, part = { power: powerTab, repairs: repairsTab, lost: lostTab }[on], f = ui.unitF || 'all';
  const count = ([k, label, fn]) => k === 'all' ? t.units.length : k === 'care' ? t.units.filter(u => needsCare(t, u)).length : t.units.filter(u => fn(occOf(t, u))).length;
  return {
    title: 'Units', action: { power: n.power ? `<button class="btn wa" data-action="send-low">${ic('chat')}Share purchase list</button>` : '', repairs: `<button class="btn primary" data-action="new-repair">${ic('plus')}Report a repair</button>`, lost: `<button class="btn primary" data-action="new-lost">${ic('plus')}Add an item</button>` }[on],
    html: `${pills('units', [['all', 'All units', 0], ['power', 'Electricity', n.power], ['repairs', 'Maintenance', n.repairs], ['lost', 'Lost and found', n.lost]].map(([k, label, c]) => ({ k, label, n: c, href: k === 'all' ? '#/units' : `#/units/${k}` })), on, 'tabs four wide-tabs')}${part ? part(t) : `<div class="units-top"><span class="muted">${ui.unitView === 'cal' ? 'Booking calendar' : 'Occupancy today'}</span><div class="uview">${pills('uview', [{ k: 'board', label: 'Occupancy', icon: 'bed', action: 'uview' }, { k: 'cal', label: 'Calendar', icon: 'calendar', action: 'uview' }], ui.unitView === 'cal' ? 'cal' : 'board', 'side')}</div></div>${ui.unitView === 'cal' ? calendar(t) : `
      <div class="occ-bar"><div class="occ-f">${OCC_F.map(x => `<button class="of ${x[0]} ${f === x[0] ? 'on' : ''}" data-action="occ-f" data-v="${x[0]}" aria-pressed="${f === x[0]}"><i></i>${x[1]}<b>${count(x)}</b></button>`).join('')}</div><div class="search">${ic('search')}<input class="input" type="search" id="unit-q" aria-label="Search units" placeholder="Unit or guest" value="${esc(ui.unitQ || '')}" autocomplete="off"></div></div><div id="unit-out">${unitBoard(t)}</div>`}`}`,
    after() { const q = $('#unit-q'), b = $('.cal-b'); if (q) q.addEventListener('input', e => { ui.unitQ = e.target.value; $('#unit-out').innerHTML = unitBoard(t); }); if (b) b.addEventListener('change', () => { ui.calB = b.value; render(); }); },
  };
};
function powerTab(t) {
  const low = lowUnits(t), loads = loadsOf(t).filter(x => monthKey(x.at) === CUR_MONTH).sort((a, b) => b.at.localeCompare(a.at));
  return `<p class="lead">Units below ${LOW_UNITS} need a top-up. Record each purchase here.</p><div class="card"><div class="list two-col">${low.map(u => { const d = daysLeft(u); return `<div class="row power"><a class="u-link" href="#/unit/${u.id}">${unitNo(u)}</a><div class="grow"><b class="neg">${num(unitsOf(u))} units</b>${d == null ? '' : `<small>About ${plural(d, 'day')} left</small>`}</div><button class="btn sm primary" data-action="top-up" data-no="${u.id}">Record top-up</button></div>`; }).join('') || empty('bolt', `All units have more than ${LOW_UNITS}.`)}</div></div>
    ${loads.length ? `<details class="fold"><summary>${ic('chev')}Bought this month: ${money(sum(loads, x => x.amount))}</summary><div class="card"><div class="list two-col">${loads.map(x => `<div class="row"><a class="u-link" href="#/unit/${x.unit}">${unitNo(unitOf(t, x.unit))}</a><div class="grow"><b>${num(x.added)} units</b><small>${fmtTs(x.at)}</small></div><b>${money(x.amount)}</b></div>`).join('')}</div></div></details>` : ''}`;
}
const unitsInput = u => input('units', `Electricity units left <small>last logged ${num(unitsOf(u))}</small>`, 'type="number" inputmode="numeric" min="0" max="5000" data-max-msg="Please check the meter. This reading is too high." required');
const unitsCheck = (u, v) => { const was = unitsOf(u), days = Math.max(1, diffDays(lastRead(u).at, TODAY_ISO)), usual = perDay(u); return v > was ? [`The reading is higher than the last one (${num(was)}). Was a top-up not recorded?`] : usual && was - v > Math.max(60, usual * days * 3) ? [`${num(was - v)} units were used in ${plural(days, 'day')}, which is much more than usual.`] : []; };
function logUnitsModal(id) {
  const t = T(), u = unitOf(t, id);
  openModal({ title: 'Log electricity', sub: `${uName(u)} · Meter ${u.meter}`, submit: 'Save reading', body: unitsInput(u), onOpen(form) { form.elements.units.focus(); }, onSubmit(d, form) { const v = Number(d.units); if (!passOrAsk(form, 'units', [], '', unitsCheck(u, v))) return false; u.meterLog.push({ at: nowTs(), kind: 'read', units: v, by: me(t).name }); commit(); toast('Reading saved'); render(); } });
}
RULES.token = v => /^\d{20}$/.test(v.replace(/[\s-]/g, '')) ? '' : 'A prepaid token has 20 digits.';
function topUpModal(id) {
  const t = T(), u = unitOf(t, id), was = unitsOf(u);
  openModal({
    title: 'Record top-up', sub: `${uName(u)} · ${num(was)} units left`, submit: 'Save top-up',
    body: `<div class="chosen"><span class="fact-ic">${ic('bolt')}</span><span class="grow"><small>Meter number</small><b>${u.meter}</b></span><button type="button" class="link" data-action="copy" data-v="${u.meter}">Copy</button></div><div class="two">${input('added', 'Units bought', 'type="number" inputmode="numeric" min="1" max="5000" data-min-msg="Please enter the units on the slip." required')}${input('amount', 'Amount paid (R)', `${cash(50000)} required`)}</div>${input('token', 'Token number (20 digits)', 'data-rule="token" inputmode="numeric" maxlength="30"')}<div id="tu-out"></div><p class="note">This cost is added to the owner statement automatically.</p>`,
    onOpen(form) { const show = () => { const n = was + (Number(form.elements.added.value) || 0); $('#tu-out').innerHTML = n > was ? `<div class="total"><span>New balance${n < LOW_UNITS ? `<br>Still below ${LOW_UNITS} units` : ''}</span><b>${num(n)} units</b></div>` : ''; }; form.elements.added.addEventListener('input', show); show(); },
    onSubmit(d, form) {
      const added = Number(d.added), token = d.token.replace(/\D/g, ''), dup = token && t.units.find(x => x.meterLog.some(y => y.token === token)); if (dup) return failField(form, 'token', `This token was already used for ${uName(dup)}.`);
      if (!passOrAsk(form, 'topup', token ? [] : ['Token number'], 'You can still save the top-up without it.', was + added < LOW_UNITS ? [`The unit will still be below ${LOW_UNITS}.`] : [])) return false;
      u.meterLog.push({ at: nowTs(), kind: 'load', added, amount: Number(d.amount), token, units: was + added, by: me(t).name }); commit(); toast(`${uName(u)} now has ${num(was + added)} units`); render();
    },
  });
}

/* ==========================================================================
   LOST AND FOUND, MAINTENANCE
   ========================================================================== */
const unitSelect = (t, on) => `<label class="field"><span class="label">Unit</span><select class="input" name="unit" required><option value="">Select a unit</option>${t.units.map(u => `<option value="${u.id}" ${u.id === on ? 'selected' : ''}>${uName(u)}</option>`).join('')}</select></label>`;
function lostCard(t, x) { const closed = x.status !== 'kept'; return `<div class="problem"><div class="problem-h">${x.photo ? `<img class="lost-pic" src="${x.photo}" alt="">` : `<span class="ricon">${ic('bag')}</span>`}<span class="grow"><b>${esc(x.item)}</b><small>${esc(unitName(t, x.unit))} · ${fmtDate(x.at)}</small></span></div><p>${x.guest ? `Guest: ${esc(x.guest)}<br>` : ''}${closed ? `${x.status === 'gone' ? 'Disposed of' : `Returned to ${esc(x.to)}`} on ${fmtDate(x.closed)}` : `Kept: ${esc(x.where)}`}</p>${closed ? '' : `<button class="btn sm" data-action="lost-close" data-id="${x.id}">${ic('check')}Returned or moved</button>`}</div>`; }
function lostTab(t) {
  const kept = t.lost.filter(x => x.status === 'kept'), closed = t.lost.filter(x => x.status !== 'kept');
  return `${t.lost.length > 4 ? searchBox('lost-list', 'Search by item, unit or guest') : ''}${kept.length ? `<div class="problem-grid" id="lost-list">${kept.map(x => lostCard(t, x)).join('')}</div>` : `<div class="card">${empty('bag', 'Nothing in storage.')}</div>`}${closed.length ? `<details class="fold"><summary>${ic('chev')}Returned (${closed.length})</summary><div class="problem-grid">${closed.map(x => lostCard(t, x)).join('')}</div></details>` : ''}`;
}
function lostModal(on) {
  const t = T(); let photos;
  openModal({ title: 'Add a lost item', submit: 'Save item', body: `${unitSelect(t, on)}${input('item', 'Item', 'data-rule="text" maxlength="60" placeholder="For example, black phone charger" required')}${input('where', 'Where is it kept?', 'data-rule="text" maxlength="60" value="Office safe" required')}${field('Photo (optional)', `<div class="photo-grid one-up">${photoSlot('Upload photo', 'x')}</div>`)}`, onOpen(form) { photos = bindPhotos(form); }, onSubmit(d) { const j = jobFor(t, d.unit) || {}, g = j.out || j.stay; t.lost.unshift({ id: uid('l'), at: nowTs(), unit: d.unit, item: d.item.trim(), note: '', by: me(t).name, guest: g ? g.name : '', photo: photos.x || '', status: 'kept', where: d.where.trim() }); commit(); toast('Item saved'); go('#/units/lost'); } });
}
function lostClose(id) {
  const t = T(), x = t.lost.find(y => y.id === id);
  openModal({ title: x.item, sub: `${unitName(t, x.unit)} · found ${fmtTs(x.at)}`, submit: 'Save', body: `${field('What happened?', choice('what', [['back', 'Returned'], ['move', 'Moved'], ['gone', 'Disposed of']], 'back'))}<div id="lc">${input('to', 'Who received it?', `data-rule="text" maxlength="60" value="${esc(x.guest)}" required`)}</div>`,
    onOpen(form) { $$('[name=what]', form).forEach(r => r.addEventListener('change', () => { const v = form.elements.what.value, el = form.elements.to; $('#lc').hidden = v === 'gone'; $('#lc .label').textContent = v === 'move' ? 'Where is it kept now?' : 'Who received it?'; el.value = v === 'move' ? x.where : x.guest; })); },
    onSubmit(d) { if (d.what === 'move') x.where = d.to.trim(); else Object.assign(x, { status: d.what, to: d.to.trim(), closed: TODAY_ISO }); commit(); toast('Item updated'); render(); } });
}
function repairCard(t, x) { const closed = x.status !== 'open'; return `<div class="problem"><div class="problem-h"><span class="ricon ${closed ? 'green' : 'amber'}">${ic('wrench')}</span><span class="grow"><b>${esc(x.what)}</b><small>${esc(unitName(t, x.unit))} · ${fmtDate(x.at)}</small></span>${x.cost ? `<b>${money(x.cost)}</b>` : ''}</div><p>${x.note ? `${esc(x.note)}<br>` : ''}${closed ? `Fixed on ${fmtDate(x.done)}${x.owner ? ', charged to the owner' : ''}` : `Reported by ${esc(x.by)}`}</p>${closed ? '' : `<button class="btn sm" data-action="fix" data-id="${x.id}">${ic('check')}Mark as fixed</button>`}</div>`; }
function repairsTab(t) {
  const open = t.repairs.filter(x => x.status === 'open'), closed = t.repairs.filter(x => x.status !== 'open');
  return `${open.length > 4 ? searchBox('rep-list', 'Search by unit or problem') : ''}${open.length ? `<div class="problem-grid" id="rep-list">${open.map(x => repairCard(t, x)).join('')}</div>` : `<div class="card">${empty('wrench', 'No open repairs.')}</div>`}${closed.length ? `<details class="fold"><summary>${ic('chev')}Fixed (${closed.length})</summary><div class="problem-grid">${closed.map(x => repairCard(t, x)).join('')}</div></details>` : ''}`;
}
function repairModal(on) { const t = T(); openModal({ title: 'Report a repair', submit: 'Save', body: `${unitSelect(t, on)}${input('what', 'What is broken?', 'data-rule="text" maxlength="60" required')}${input('note', 'More details (optional)', 'maxlength="120"')}`, onSubmit(d) { t.repairs.unshift({ id: uid('x'), at: nowTs(), unit: d.unit, what: d.what.trim(), note: d.note.trim(), by: me(t).name, status: 'open', cost: 0, owner: false }); commit(); toast('Repair reported'); render(); } }); }
function fixModal(id) {
  const t = T(), x = t.repairs.find(y => y.id === id);
  openModal({ title: 'Mark as fixed', sub: `${esc(unitName(t, x.unit))} · ${esc(x.what)}`, submit: 'Save', body: `${input('cost', 'Cost (R, leave empty if free)', cash(200000))}<div id="fx" hidden>${field('Who pays?', choice('owner', [['yes', 'Unit owner'], ['', 'Us']], 'yes'))}<p class="note">If the owner pays, it is added to their statement.</p></div>`, onOpen(form) { form.elements.cost.addEventListener('input', () => { $('#fx').hidden = !form.elements.cost.value; }); }, onSubmit(d) { Object.assign(x, { status: 'fixed', done: TODAY_ISO, cost: Number(d.cost) || 0, owner: !!Number(d.cost) && d.owner === 'yes' }); commit(); toast('Repair finished'); render(); } });
}

/* ==========================================================================
   STAFF: attendance, roster, hours and pay. The pay month runs from the 25th to the 24th.
   ========================================================================== */
const ROSTER = { in: ['On', 'green'], off: ['Off', 'grey'], leave: ['Leave', 'amber'], sick: ['Sick', 'red'] };
const ROSTER_F = [['all', 'Everyone', () => true], ['att', 'Room attendants', s => s.role === 'Room attendant'], ['sup', 'Supervisors', s => s.role === 'Supervisor'], ['other', 'Other staff', s => !['Room attendant', 'Supervisor'].includes(s.role)]];
const payMonth = (d = TODAY_ISO) => { const x = parse(d); return iso(new Date(x.getFullYear(), x.getMonth() + (x.getDate() > 24 ? 1 : 0), 1)).slice(0, 7); };
const payDays = key => { const [y, m] = key.split('-').map(Number), a = new Date(y, m - 2, 25), n = diffDays(iso(a), iso(new Date(y, m - 1, 25))); return Array.from({ length: n }, (_, i) => iso(addDays(i, a))); };
const hoursOf = c => { if (!c || !c.in || !c.out) return 0; const m = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3)); return Math.max(0, m(c.out) - m(c.in)) / 60; };
const hrs = n => `${Math.floor(n)}h ${pad(Math.round((n % 1) * 60) % 60)}`;
function timesheet(t, s, key) {
  const days = payDays(key).filter(d => d <= TODAY_ISO), on = d => (t.clock[d] || {})[s.id], worked = days.filter(d => on(d) && on(d).in), planned = days.filter(d => rosterOf(t, s, d) === 'in'), hours = sum(worked, d => hoursOf(on(d)));
  return { worked: worked.length, planned: planned.length, absent: planned.filter(d => !(on(d) && on(d).in) && (d < TODAY_ISO || (t.absent[d] || []).includes(s.id))).length, leave: days.filter(d => rosterOf(t, s, d) === 'leave').length, sick: days.filter(d => rosterOf(t, s, d) === 'sick').length, hours, missing: worked.filter(d => d < TODAY_ISO && !on(d).out).length, pay: s.pay === 'daily' ? worked.length * s.rate : s.rate };
}
PAGES.staff = (t, id) => {
  const on = ['roster', 'hours'].includes(id) ? id : 'today', tabs = pills('staff', [{ k: 'today', label: 'Attendance', href: '#/staff' }, { k: 'roster', label: 'Roster', href: '#/staff/roster' }, { k: 'hours', label: 'Timesheets', href: '#/staff/hours' }], on, 'tabs'), key = ui.payM || payMonth(), days = payDays(key), bar = `<div class="month"><button class="btn icon" data-action="pay-m" data-d="-1" aria-label="Previous month" ${key <= payMonth(iso(addDays(-31))) ? 'disabled' : ''}>${ic('back')}</button><b>${fmtDate(days[0])} to ${fmtDate(days[days.length - 1])}</b><button class="btn icon flip" data-action="pay-m" data-d="1" aria-label="Next month" ${key >= payMonth() ? 'disabled' : ''}>${ic('back')}</button></div>`;
  if (on === 'today') {
    const row = s => { const r = rosterOf(t, s), c = (t.clock[TODAY_ISO] || {})[s.id], gone = (t.absent[TODAY_ISO] || []).includes(s.id), n = t.jobs.filter(j => j.att === s.id && j.state !== 'skip').length; return `<div class="row">${avatar(s.name, 'lg')}<span class="grow"><b>${esc(s.name)}</b><small>${s.role}${n ? ` · ${plural(n, 'room')}` : ''}</small></span>${c && c.in ? `<span class="end"><b class="pos">In ${c.in}</b><small>${c.out ? `Out ${c.out}` : `<button class="link" data-action="clock-edit" data-id="${s.id}" data-d="${TODAY_ISO}">Change</button>`}</small></span>` : r !== 'in' ? chip(ROSTER[r][0], ROSTER[r][1]) : gone ? `<span class="end">${chip('Absent', 'red')}<button class="link" data-action="mark-in" data-id="${s.id}">Arrived</button></span>` : `<span class="flex nowrap"><button class="btn sm primary" data-action="mark-in" data-id="${s.id}">Mark present</button><button class="btn sm" data-action="mark-out" data-id="${s.id}">Mark absent</button></span>`}</div>`; };
    const working = t.staff.filter(s => rosterOf(t, s) === 'in' || presentToday(t, s)), off = t.staff.filter(s => !working.includes(s)), here = working.filter(s => presentToday(t, s)).length;
    return { title: 'Staff', sub: `${here} of ${working.length} present today`, html: `${tabs}<div class="cols even"><div class="card"><h2>On duty today</h2><div class="list">${working.map(row).join('')}</div><p class="note">Cleaners clock in on their own phone. Use these buttons for anyone who cannot.</p></div><div class="card"><h2>Off duty today</h2><div class="list">${off.map(row).join('') || empty('users', 'Everyone is working today.')}</div></div></div>` };
  }
  if (on === 'roster') {
    const keys = Object.keys(t.roster).sort(), base = ui.rWeek || TODAY_ISO, mon = iso(addDays(-((parse(base).getDay() + 6) % 7), parse(base))), days = Array.from({ length: 7 }, (_, i) => iso(addDays(i, parse(mon)))), f = ROSTER_F.find(x => x[0] === (ui.rRole || 'all')), people = t.staff.filter(s => f[2](s));
    return {
      title: 'Staff', sub: 'Select a day to change it', html: `${tabs}
      <div class="r-bar"><div class="flex nowrap"><button class="btn icon" data-action="r-week" data-d="-7" aria-label="Previous week" ${mon <= keys[0] ? 'disabled' : ''}>${ic('back')}</button><button class="btn sm" data-action="r-week" data-d="0">This week</button><button class="btn icon flip" data-action="r-week" data-d="7" aria-label="Next week" ${days[6] >= keys[keys.length - 1] ? 'disabled' : ''}>${ic('back')}</button><b>${fmtDate(days[0])} to ${fmtDate(days[6])}</b></div>
        <div class="r-f">${ROSTER_F.map(([k, label]) => `<button class="of ${f[0] === k ? 'on' : ''}" data-action="r-role" data-v="${k}" aria-pressed="${f[0] === k}">${label}</button>`).join('')}</div></div>
      <div class="card week"><div class="wk-row wk-head"><span>Team member</span>${days.map(d => `<span class="${d === TODAY_ISO ? 'now' : ''} ${parse(d).getDay() % 6 ? '' : 'we'}"><small>${DAY3[parse(d).getDay()]}</small><b>${d.slice(8)}</b></span>`).join('')}</div>
        ${people.map(s => `<div class="wk-row"><span class="wk-n"><b>${esc(s.name)}</b><small>${s.role}</small></span>${days.map(d => { const r = rosterOf(t, s, d); return `<button class="wk-c ${r} ${d === TODAY_ISO ? 'now' : ''}" data-action="roster" data-id="${s.id}" data-d="${d}" aria-label="${esc(s.name)}, ${fmtDate(d)}: ${ROSTER[r][0]}">${ROSTER[r][0]}</button>`; }).join('')}</div>`).join('')}
        <div class="wk-row wk-foot"><span>On duty</span>${days.map(d => `<span>${people.filter(s => rosterOf(t, s, d) === 'in').length}</span>`).join('')}</div></div>
      <p class="key legend">${Object.entries(ROSTER).map(([k, [label]]) => `<span><i class="wk-dot ${k}"></i>${label}</span>`).join('')}</p>`,
    };
  }
  const list = t.staff.map(s => [s, timesheet(t, s, key)]), boss = isRole('manager'), total = sum(list, x => x[1].pay), group = (name, pay) => { const l = list.filter(([s]) => s.pay === pay); return `<div class="card"><div class="card-h"><h2>${name}</h2>${boss ? `<b>${money(sum(l, x => x[1].pay))}</b>` : ''}</div><div class="sheet"><div class="sh-head"><span>Name</span><span>Days</span><span>Absent</span><span>Hours</span><span>${boss ? 'Pay' : ''}</span></div>${l.map(([s, x]) => `<a class="sh-row" href="#/person/${s.id}"><span><b>${esc(s.name)}</b><small>${s.role}${pay === 'daily' && boss ? ` · ${money(s.rate)} a day` : ''}</small></span><span data-l="Days">${x.worked}</span><span data-l="Absent" class="${x.absent ? 'neg' : ''}">${x.absent}</span><span data-l="Hours">${hrs(x.hours)}</span>${boss ? `<span data-l="Pay"><b>${money(x.pay)}</b></span>` : '<span></span>'}</a>`).join('')}</div></div>`; };
  return { title: 'Staff', sub: boss ? `${money(total)} for this pay month${key === payMonth() ? ' so far' : ''}` : 'The pay month runs from the 25th to the 24th', action: boss ? `<button class="btn" data-action="xl-hours">${ic('download')}Download Excel</button>` : '', html: `${tabs}${bar}<div class="stack">${group('Paid by the day', 'daily')}${group('Monthly salary', 'salary')}</div>` };
};
PAGES.person = (t, id) => {
  const s = t.staff.find(x => x.id === id); if (!s) return notFound('Staff member not found'); const key = ui.payM || payMonth(), x = timesheet(t, s, key), days = payDays(key).filter(d => d <= TODAY_ISO).reverse();
  return { title: s.name, sub: isRole('manager') ? `${s.role} · ${s.pay === 'daily' ? `${money(s.rate)} a day` : 'Monthly salary'}` : s.role, back: '#/staff/hours', html: `<div class="stats tall"><div class="stat"><span>Days worked</span><b>${x.worked}</b></div><div class="stat"><span>Hours</span><b>${hrs(x.hours)}</b></div><div class="stat"><span>Absent</span><b class="${x.absent ? 'neg' : ''}">${x.absent}</b></div>${isRole('manager') ? `<div class="stat main"><span>Pay</span><b>${money(x.pay)}</b></div>` : `<div class="stat"><span>Days planned</span><b>${x.planned}</b></div>`}</div>
    <div class="card"><h2>Days</h2><div class="list two-col">${days.map(d => { const c = (t.clock[d] || {})[id], r = rosterOf(t, s, d); return `<div class="row"><span class="grow"><b>${fmtDay(d)}</b><small>${c && c.in ? `${c.in} to ${c.out || (d === TODAY_ISO ? 'now' : 'not recorded')}${c.out ? ` · ${hrs(hoursOf(c))}` : ''}` : r === 'in' ? d === TODAY_ISO ? 'Not here yet' : 'Absent' : ROSTER[r][0]}</small></span>${c && c.in ? '' : r === 'in' && d < TODAY_ISO ? chip('Absent', 'red') : r === 'in' ? '' : chip(...ROSTER[r])}<button class="btn sm" data-action="clock-edit" data-id="${id}" data-d="${d}">Edit</button></div>`; }).join('')}</div></div>` };
};
function clockModal(id, d) {
  const t = T(), s = staffOf(t, id), c = (t.clock[d] || {})[id] || {};
  openModal({ title: 'Working hours', sub: `${esc(s.name)} · ${fmtDate(d)}`, submit: 'Save', body: `<div class="two">${input('in', 'Started', `type="time" value="${c.in || ''}"`)}${input('out', 'Finished', `type="time" value="${c.out || ''}"`)}</div><p class="note">Leave both empty if they did not work.</p>`, onSubmit(x, form) { if (x.out && !x.in) return failField(form, 'in', 'Please enter the start time.'); if (x.out && x.out <= x.in) return failField(form, 'out', 'The finish time must be after the start time.'); const day = t.clock[d] = t.clock[d] || {}; if (x.in) day[id] = { in: x.in, ...(x.out ? { out: x.out } : {}) }; else delete day[id]; if (x.in && t.absent[d]) t.absent[d] = t.absent[d].filter(y => y !== id); commit(); toast('Hours saved'); render(); } });
}

/* ==========================================================================
   SAMPLE DATA. All guests, staff and owners are made up.
   ========================================================================== */
function buildStay(t, seed) {
  const r = rng(seed), between = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[Math.floor(r() * a.length)], day = (n, h, m) => minS(`${iso(addDays(n))}T${pad(h)}:${pad(m)}:00`, nowTs());
  const min = n => { const d = new Date(Date.now() - n * 6e4), s = `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`; return s < TODAY_ISO ? `${TODAY_ISO}T00:01:00` : s; };
  const FIRST = ['Lindiwe', 'Bongani', 'Nokuthula', 'Themba', 'Zinhle', 'Mandla', 'Aisha', 'Imran', 'Riaan', 'Elize', 'Karen', 'Pieter', 'Thandeka', 'Siyabonga', 'Naledi', 'Kabelo', 'Anita', 'Vikash', 'Megan', 'Daniel', 'Palesa', 'Tebogo', 'Fathima', 'Craig'], LAST = ['Mthembu', 'Cele', 'Hadebe', 'Govender', 'Reddy', 'Smith', 'Jacobs', 'Venter', 'Mabaso', 'Shabalala', 'Botha', 'Singh', 'Maharaj', 'Khan', 'Fourie', 'Ntuli', 'Dube', 'Pillay', 'Adams', 'Mokoena', 'Steyn', 'Buthelezi', 'Nel'], FIRMS = ['Karoo Consulting', 'Blue Crane Films', 'Highline Engineering', 'Acacia Training'];
  const OWNERS = ['Mr and Mrs Daniels', 'R. Moodley', 'Karee Property Trust', 'S. van Wyk', 'Ms N. Radebe', 'J. Ferreira', 'Umoya Investments', 'Dr L. Chetty', 'P. Marais'];
  t.staff = [['Nomsa', 'Room attendant', 'daily', 320], ['Precious', 'Room attendant', 'daily', 320], ['Lungile', 'Room attendant', 'daily', 320], ['Grace', 'Room attendant', 'daily', 320], ['Zodwa', 'Room attendant', 'daily', 320], ['Lerato', 'Room attendant', 'daily', 320], ['Mpho', 'Room attendant', 'daily', 320], ['Ayanda', 'Room attendant', 'daily', 320], ['Sarah', 'Supervisor', 'salary', 11500], ['Patience', 'Supervisor', 'salary', 11500], ['Joseph', 'Maintenance', 'daily', 380], ['Karabo', 'Reception', 'salary', 9800], ['Mohammed', 'Manager', 'salary', 0]].map(([name, role, pay, rate], i) => ({ id: `s${i + 1}`, name, role, pay, rate }));
  t.staff = t.staff.filter(s => s.role !== 'Manager'); t.manager = { id: 'boss', name: t.owner };
  t.units = UNIT_LIST.split(' ').map(x => { const [id, beds] = x.split(':'); return { id, b: BUILDINGS[id[0]], no: id.slice(1), beds: Number(beds), meter: `0142${between(1000000, 9999999)}`, owner: pick(OWNERS), fee: r() < .3 ? 30 : 25, block: '', meterLog: [], log: [] }; });
  // bookings from the start of last month
  const start = diffDays(TODAY_ISO, `${lastMonths(2)[0]}-01`), first = diffDays(TODAY_ISO, `${lastMonths(6)[0]}-01`); t.stays = []; let n = 0; // six months of bookings for the reports
  t.units.forEach(u => {
    let d = first - between(0, 5);
    while (d < 15) {
      const len = r() < .12 ? between(9, 18) : between(1, 7), x = r(), src = x < .5 ? 'Direct' : x < .86 ? 'Booking.com' : x < .94 ? 'Airbnb' : 'Expedia', pay = { 'Booking.com': 'Virtual card', Expedia: 'Virtual card', Airbnb: 'Paid to owner' }[src] || pick(['Card', 'Card', 'EFT', 'EFT', 'Cash', 'Paybridge']), from = iso(addDays(d)), firm = src === 'Direct' && pay === 'EFT' && r() < .4, owes = src === 'Direct' && d <= 0 && d > -9 && r() < .22; n++;
      t.stays.push({ id: `b${n}`, ref: String(46000 + n), unit: u.id, name: firm ? pick(FIRMS) : `${pick(FIRST)} ${pick(LAST)}`, pax: between(1, u.beds * 2), from, to: iso(addDays(d + len)), rate: u.beds === 2 ? between(26, 38) * 50 : between(21, 30) * 50, src, pay, paidOn: d > 0 || owes ? null : from, payRef: pay === 'EFT' && r() < .9 ? `INV ${2500 + n}` : '' });
      d += len + (r() < .3 ? 0 : between(1, 4));
    }
  });
  t.stays.filter(s => s.src === 'Direct' && s.paidOn && monthKey(s.from) === lastMonths(2)[0]).slice(8, 41).forEach((s, i) => { if (i % 11 === 0) Object.assign(s, { pay: '', payRef: '' }); }); t.fixed = { listing: 55, fibre: 775, netflix: 150, bottle: 8 };
  t.ownerInfo = Object.fromEntries(OWNERS.map((o, i) => [o, { email: `${o.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@example.com`, phone: `08${2 + i % 3} 555 01${pad(i * 7)}`, bank: `Bank account ending ${4100 + i * 37}` }]));
  const renter = t.rentals.find(x => x.status === 'active') || t.rentals.find(x => x.status === 'upcoming'), host = t.stays.find(s => s.from < TODAY_ISO && s.to > iso(addDays(1)) && s.src === 'Direct' && s.paidOn); if (renter && host) Object.assign(host, { name: t.customers.find(c => c.id === renter.customerId).name, cid: renter.customerId });
  // a week of readings, worked back from the last one, and electricity bought since last month
  t.units.forEach((u, i) => {
    const use = between(9, 20), bought = i % 5 === 2, left = {}, who = t.staff[i % 8].name, buy = (d, units) => ({ at: day(d, 13, between(0, 59)), kind: 'load', added: 294, amount: 1000, token: Array.from({ length: 20 }, () => between(0, 9)).join(''), units, by: pick(['Sarah', 'Patience']) });
    if (i % 3 !== 1) u.meterLog.push(buy(start + between(3, 26), between(350, 480)));
    if (bought) { left[-4] = between(90, 185); left[-5] = left[-4] + use; left[-6] = left[-5] + use; } else { left[-1] = i % 8 === 3 ? between(62, 180) : between(225, 540); for (let d = -2; d >= -6; d--) left[d] = left[d + 1] + use + between(-3, 3); }
    for (let d = -6; d <= -1; d++) { if (left[d] == null) left[d] = left[d - 1] - use - between(-3, 3); u.meterLog.push({ at: day(d, between(9, 12), between(0, 59)), kind: 'read', units: left[d], by: who }); if (bought && d === -4) { left[d] += 294; u.meterLog.push(buy(d, left[d])); } }
    u.log.push({ at: day(-1, between(9, 13), between(0, 59)), text: `Cleaned by ${who}` });
  });
  // roster and clock times for this pay month and the last one
  t.roster = {}; t.clock = {}; t.absent = {}; const ids = t.staff.map(s => s.id);
  [payMonth(iso(addDays(-31))), payMonth()].flatMap(payDays).forEach(d => { const wd = parse(d).getDay(), wk = Math.floor(diffDays('2024-01-01', d) / 7) % 2, row = t.roster[d] = {}, ck = {}; ids.forEach((s, i) => { row[s] = wd === i % 7 || (wk && wd === (i + 3) % 7) ? 'off' : 'in'; if (d < TODAY_ISO && row[s] === 'in' && r() > .03) ck[s] = { in: `0${r() < .4 ? `6:${between(48, 59)}` : `7:${pad(between(0, 18))}`}`, out: `${between(15, 16)}:${between(10, 55)}` }; }); if (d < TODAY_ISO) t.clock[d] = ck; });
  const today = t.roster[TODAY_ISO], late = nowTs().slice(11, 16) < '07:20'; ids.forEach((s, i) => { today[s] = i === 6 ? 'off' : i === 7 ? 'sick' : 'in'; }); t.clock[TODAY_ISO] = {}; ids.forEach((s, i) => { if (today[s] === 'in' && i !== 10) t.clock[TODAY_ISO][s] = { in: late ? clock(min(90)) : `0${i % 2 ? `6:5${i % 10}` : `7:0${i % 10}`}` }; });
  // today: imported, allocated and half done
  Object.assign(t, { outbox: [], offline: {}, seen: {}, lost: [], repairs: [], books: {}, cashup: {} }); t.jobs = makeJobs(t, rowsFromStays(t, TODAY_ISO)); t.day = { date: TODAY_ISO, report: TODAY_ISO, files: ['inhouse.xlsx', 'arr_and_dep.xlsx'], at: min(200), sent: min(180) };
  const quiet = t.jobs.filter(j => j.kind === 'stay')[4]; if (quiet) quiet.state = 'skip'; shareRooms(t);
  cleanersOf(t).filter(s => canWork(t, s)).forEach((s, k) => {
    const js = t.jobs.filter(j => j.att === s.id && j.state !== 'skip').sort(byOrder), c = Math.min(js.length - 2, between(2, 4));
    js.slice(0, c).forEach((j, i) => { const a = (c - i) * 34 + between(8, 14), u = unitOf(t, j.unit); applyEvent(t, { type: 'start', job: j.id, by: s.id, at: min(a) }); applyEvent(t, { type: 'finish', job: j.id, by: s.id, at: min(a - between(18, 28)), units: Math.max(20, unitsOf(u) - between(8, 18)) }); if (j.state === 'done' && i < c - 1) { j.state = 'passed'; CHECK_ITEMS.forEach(x => { j.checks[x] = 'ok'; }); u.log.push({ at: min(Math.max(3, a - 30)), text: `Approved by ${staffOf(t, j.sup).name}` }); } });
    const nx = js[c], dn = js.slice(c + 1).find(j => j.kind === 'stay'); if (k && nx) applyEvent(t, { type: 'start', job: nx.id, by: s.id, at: min(between(6, 19)) }); if (dn && k % 2) applyEvent(t, { type: 'dnd', job: dn.id, by: s.id, at: min(between(40, 70)) }); t.seen[s.id] = min(between(1, 9));
    if (k === 1 && nx) { t.offline[s.id] = min(27); t.seen[s.id] = min(27); t.outbox.push({ id: 'e1', type: 'finish', job: nx.id, by: s.id, at: min(5), units: Math.max(20, unitsOf(unitOf(t, nx.unit)) - 12), broken: [], lost: [] }); }
  });
  const item = (id, n, h, uid, what, guest, extra) => ({ id, at: day(n, h, 24), unit: uid, item: what, note: '', by: pick(['Nomsa', 'Grace', 'Lerato']), guest, photo: '', status: 'kept', where: 'Office safe', ...extra });
  t.lost = [item('l1', 0, 8, 'V303', 'Phone charger', 'Megan Adams', { where: 'With the supervisor' }), item('l2', -3, 10, 'M210', 'Gold earring', 'Anita Pillay'), item('l3', -6, 11, 'V117', 'Blue jacket', 'Craig Steyn', { where: 'Store room, shelf 2' }), item('l4', -12, 9, 'O302', 'Passport', 'Daniel Ferreira', { status: 'back', to: 'Daniel Ferreira', closed: iso(addDays(-11)) })];
  const fix = (id, n, uid, what, note, extra) => ({ id, at: day(n, 10, 12), unit: uid, what, note, by: pick(['Nomsa', 'Grace', 'Sarah']), status: 'open', cost: 0, owner: false, ...extra }), past = lastMonths(2)[0];
  t.repairs = [fix('x1', 0, 'V418', 'Light', 'Bathroom light does not switch on'), fix('x2', -1, 'M607', 'Aircon', 'Leaks water at night'), fix('x3', -4, 'V203', 'Kettle', ''), fix('x4', -20, 'V103', 'Light bulbs', '', { status: 'fixed', done: `${past}-18`, cost: 360, owner: true }), fix('x5', -20, 'V004', 'Geyser valve', '', { status: 'fixed', done: `${past}-22`, cost: 2450, owner: true }), fix('x6', -9, 'V506', 'Door handle', '', { status: 'fixed', done: iso(addDays(-1)), cost: 420, owner: true })];
}

/* ==========================================================================
   BOOKING CALENDAR: units down the side, days across. A booking starts and ends at
   the middle of a day, so a guest leaving and one arriving share that day.
   ========================================================================== */
function calendar(t) {
  const wide = innerWidth >= 760, n = wide ? 14 : 7, min = `${lastMonths(6)[0]}-01`, max = iso(addDays(14)), from = ui.calFrom && ui.calFrom >= min && ui.calFrom <= max ? ui.calFrom : ui.calFrom = iso(addDays(-1)), days = Array.from({ length: n }, (_, i) => iso(addDays(i, parse(from)))), end = iso(addDays(n, parse(from))), b = ui.calB || 'all', boss = isRole('manager'), now = days.indexOf(TODAY_ISO);
  const row = u => `<div class="cal-row"><a class="cal-u" href="#/unit/${u.id}" aria-label="${uName(u)}"><b>${u.no}</b></a><div class="cal-track">${staysOfUnit(t, u.id).filter(s => s.from < end && s.to > from).map(s => { const a = s.from < from ? 0 : diffDays(from, s.from) * 2 + 1, z = s.to > end ? n * 2 : diffDays(from, s.to) * 2 + 1, [, cls] = chOf(s), owe = !s.paidOn && s.from <= TODAY_ISO; return `<a class="bk ${cls} ${s.from < from ? 'cut-l' : ''} ${s.to > end ? 'cut-r' : ''}" style="grid-column:${a + 1} / ${z + 1}" href="${boss ? `#/bill/${s.id}` : `#/unit/${u.id}`}" title="${esc(s.name)}, ${fmtDate(s.from)} to ${fmtDate(s.to)}, ${esc(s.src)}${owe ? ', not paid' : ''}">${owe ? '<i class="owe" aria-label="Not paid"></i>' : ''}<span>${esc(s.name)}</span></a>`; }).join('')}</div></div>`;
  return `<div class="cal-bar"><div class="flex nowrap"><button class="btn icon" data-action="cal-go" data-d="-7" aria-label="Earlier" ${from <= min ? 'disabled' : ''}>${ic('back')}</button><button class="btn sm" data-action="cal-go" data-d="0">Today</button><button class="btn icon flip" data-action="cal-go" data-d="7" aria-label="Later" ${from >= max ? 'disabled' : ''}>${ic('back')}</button><b>${fmtDate(from)} to ${fmtDate(days[n - 1])}</b></div>
      <select class="input cal-b" aria-label="Building" data-action-change="cal-b"><option value="all">All buildings</option>${Object.values(BUILDINGS).map(x => `<option ${x === b ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="cal-key">${CHANNELS.map(([name, cls]) => `<span><i class="${cls}"></i>${name}</span>`).join('')}<span><i class="owe"></i>Not paid yet</span></div>
    <div class="card cal" style="--n:${n}">${now >= 0 ? `<div class="cal-now" style="--i:${now}"></div>` : ''}<div class="cal-head"><span></span><div>${days.map(d => `<span class="${parse(d).getDay() % 6 ? '' : 'we'} ${d === TODAY_ISO ? 'now' : ''}"><small>${DAY3[parse(d).getDay()]}</small><b>${d.slice(8)}</b></span>`).join('')}</div></div>
      ${Object.values(BUILDINGS).filter(x => b === 'all' || x === b).map(x => `<div class="cal-b-h">${x}</div>${t.units.filter(u => u.b === x).map(row).join('')}`).join('')}</div>`;
}

/* ---------- actions ---------- */
const jobById = id => T().jobs.find(j => j.id === id);
Object.assign(ACTIONS, {
  'file-off': el => { delete ui.files[el.dataset.k]; render(); },
  'sample-day': () => { ui.files = sampleReports(T()); render(); },
  'sample-files': () => sampleFiles(T()),
  'make-list': () => makeList(),
  'again': () => { ui.again = true; render(); },
  'files-off': () => { ui.files = null; render(); },
  'pick': el => { const j = jobById(el.dataset.id), sup = !!el.dataset.sup; if (!movable(j, sup)) { toast(j.state === 'busy' ? 'This room is being cleaned now.' : 'This room is already done.', 'error'); return; } if (!!ui.pickSup !== sup) { ui.pick = []; ui.pickSup = sup; } const i = ui.pick.indexOf(j.id); if (i < 0) ui.pick.push(j.id); else ui.pick.splice(i, 1); render(); },
  'pick-off': () => { ui.pick = []; render(); },
  'give': () => giveModal(),
  'give-to': el => { const t = T(), v = el.dataset.v, n = ui.pick.length; ui.pick.forEach(id => { const j = jobById(id); if (v === 'skip') Object.assign(j, { state: 'skip', att: '' }); else { j[ui.pickSup ? 'sup' : 'att'] = v; if (j.state === 'skip') j.state = 'todo'; } }); ui.pick = []; closeModal(); commit(); toast(v === 'skip' ? `No service for ${plural(n, 'room')}` : `${plural(n, 'room')} given to ${staffOf(t, v).name}`); render(); },
  'all-checks': () => { ui.allChecks = true; render(); },
  'person-rooms': el => personModal(el.dataset.id),
  'share': () => { const n = shareRooms(T()); if (!n) { toast('No cleaners are working today. Please check the roster.', 'error'); return; } commit(); toast(`Rooms shared between ${plural(n, 'cleaner')}`); render(); },
  'send-list': () => sendList(),
  'job': el => jobModal(el.dataset.id),
  'tick': el => { const j = jobById(el.dataset.id), x = el.dataset.v, k = el.dataset.k; if (j.checks[x] === k) delete j.checks[x]; else j.checks[x] = k; commit(); render(); },
  'tick-area': el => { const j = jobById(el.dataset.id); CHECKS[el.dataset.v].forEach(x => { j.checks[x] = 'ok'; }); commit(); render(); },
  'tick-all': el => { const j = jobById(el.dataset.id); CHECK_ITEMS.forEach(x => { if (!j.checks[x]) j.checks[x] = 'ok'; }); commit(); render(); },
  'check-ok': el => { const t = T(), j = jobById(el.dataset.id), u = unitOf(t, j.unit); j.state = 'passed'; u.log.push({ at: nowTs(), text: `Approved by ${me(t).name}` }); commit(); toast(`${uName(u)} is ready`); go('#/day/clean'); },
  'check-back': el => { const t = T(), j = jobById(el.dataset.id), u = unitOf(t, j.unit); j.redo = CHECK_ITEMS.filter(x => j.checks[x] === 'bad'); j.state = 'redo'; u.log.push({ at: nowTs(), text: `Sent back by ${me(t).name}: ${j.redo.join(', ')}` }); commit(); toast(`Sent back to ${staffOf(t, j.att).name}`); go('#/day/clean'); },
  'uview': el => { ui.unitView = el.dataset.v; render(); },
  'cal-go': el => { const d = Number(el.dataset.d); ui.calFrom = d ? iso(addDays(d, parse(ui.calFrom || iso(addDays(-1))))) : iso(addDays(-1)); render(); },
  'occ-f': el => { ui.unitF = el.dataset.v; $$('.of').forEach(x => { x.classList.toggle('on', x === el); x.setAttribute('aria-pressed', x === el); }); $('#unit-out').innerHTML = unitBoard(T()); },
  'log-units': el => logUnitsModal(el.dataset.no),
  'top-up': el => topUpModal(el.dataset.no),
  'send-low': () => { const t = T(); window.open(`https://wa.me/?text=${encodeURIComponent(`Please buy electricity for:\n\n${lowUnits(t).map(u => `${uName(u)}: ${num(unitsOf(u))} units left, meter ${u.meter}`).join('\n')}`)}`, '_blank', 'noopener'); },
  'copy': async el => { try { await navigator.clipboard.writeText(el.dataset.v); toast('Copied'); } catch (e) { toast('Copying is not available in this browser.', 'error'); } },
  'new-lost': el => lostModal(el.dataset.no), 'lost-close': el => lostClose(el.dataset.id),
  'new-repair': el => repairModal(el.dataset.no), 'fix': el => fixModal(el.dataset.id),
  'mark-in': el => { const t = T(); applyEvent(t, { type: 'clock', dir: 'in', by: el.dataset.id, at: nowTs() }); delete t.seen[el.dataset.id]; commit(); toast(`${staffOf(t, el.dataset.id).name} is present`); render(); },
  'mark-out': el => { const t = T(), s = staffOf(t, el.dataset.id), n = t.jobs.filter(j => j.att === s.id && !isDone(j) && j.state !== 'skip'); (t.absent[TODAY_ISO] = t.absent[TODAY_ISO] || []).push(s.id); n.forEach(j => { j.att = ''; }); if (n.length) { shareRooms(t, true); t.day.sent = null; } commit(); toast(n.length ? `${s.name} is absent. ${plural(n.length, 'room')} given to the others. Please send the changes.` : `${s.name} is absent`); n.length ? go('#/day/allocate') : render(); },
  'roster': el => { const t = T(), { id, d } = el.dataset, keys = Object.keys(ROSTER), day = t.roster[d] = t.roster[d] || {}; day[id] = keys[(keys.indexOf(day[id] || 'off') + 1) % keys.length]; commit(); render(); },
  'r-week': el => { const d = Number(el.dataset.d); ui.rWeek = d ? iso(addDays(d, parse(ui.rWeek || TODAY_ISO))) : TODAY_ISO; render(); },
  'r-role': el => { ui.rRole = el.dataset.v; render(); },
  'peek': el => unitPeek(el.dataset.id),
  'pay-m': el => { const [y, m] = (ui.payM || payMonth()).split('-').map(Number); ui.payM = iso(new Date(y, m - 1 + Number(el.dataset.d), 1)).slice(0, 7); ui.rosterAt = 0; render(); },
  'clock-edit': el => clockModal(el.dataset.id, el.dataset.d),
  'xl-hours': () => hoursXlsx(T()),
});
