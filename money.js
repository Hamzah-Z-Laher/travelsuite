'use strict';
/* ==========================================================================
   DAILY REPORT AND MONTH END
   Everything here is worked out from the bookings, top-ups and repairs that are
   already recorded, so nothing has to be typed from one spreadsheet into another.

   Owner statement, the same way as the Excel sheet:
     nightly charges - Booking.com commission (15%) - card fee (2.4%) = net receipts
     net receipts - management fee - running costs - purchases = return to the owner
     less what Airbnb already paid to the owner directly
   ========================================================================== */
const COMMISSION = { 'Booking.com': .15 }, CARD_FEE = .024, CARD = ['Card', 'Virtual card'];
const PURCHASES = ['Linen', 'Towels', 'Pillows', 'Light bulbs', 'Kettle', 'Crockery', 'Levies', 'Pest control', 'Painting', 'Other'];
const cents = n => Math.round(n * 100) / 100;
const rand = n => { const [a, b] = Math.abs(n).toFixed(2).split('.'); return `${n < 0 ? '−' : ''}R ${a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${b}`; };
const pct = n => `${Math.round(n * 100)}%`;
const stayTotal = s => s.rate * diffDays(s.from, s.to);
// Bookings by unit, rebuilt only after a change, so a month of 58 units is quick to add up
let stayIdx = { rev: -1, t: null, by: {} };
const staysOfUnit = (t, uid) => { if (stayIdx.rev !== dataRev || stayIdx.t !== t) { const by = {}; t.stays.forEach(s => (by[s.unit] = by[s.unit] || []).push(s)); Object.values(by).forEach(l => l.sort((a, b) => a.from.localeCompare(b.from))); stayIdx = { rev: dataRev, t, by }; } return stayIdx.by[uid] || []; };
const stayOn = (t, uid, d) => staysOfUnit(t, uid).find(s => s.from <= d && s.to > d);
const unpaidStays = t => t.stays.filter(s => !s.paidOn && s.from <= TODAY_ISO);
const monthDays = key => Array.from({ length: daysInMonth(key) }, (_, i) => `${key}-${pad(i + 1)}`);
const paidText = s => s.paidOn ? `${payName(s)} ${s.paidOn.slice(8, 10)}/${s.paidOn.slice(5, 7)}${s.payRef ? `, ${s.payRef}` : ''}` : 'To pay';

/* ---------- daily ---------- */
function dayReport(t, d) {
  const rows = t.units.map(u => { const s = stayOn(t, u.id, d); return { u, s, got: s && s.paidOn === d && s.pay !== 'Paid to owner' ? stayTotal(s) : 0 }; }), full = rows.filter(x => x.s), rate = sum(full, x => x.s.rate), by = {};
  // paid in advance, on a day the guest was not here yet
  t.stays.filter(s => s.paidOn === d && s.from !== d).forEach(s => { const x = rows.find(y => y.s === s); if (!x) { by[payName(s)] = (by[payName(s)] || 0) + stayTotal(s); } });
  rows.forEach(x => { if (x.got) by[payName(x.s)] = (by[payName(x.s)] || 0) + x.got; });
  return { rows, occupied: full.length, rate, avg: full.length ? rate / full.length : 0, occ: full.length / t.units.length, got: sum(Object.values(by)), by };
}
const payName = s => s.pay || 'Not known';
const DAY0 = () => `${lastMonths(2)[0]}-01`;
PAGES.money = (t, id, tab) => {
  const on = ['month', 'owners', 'reports'].includes(id) ? id : 'day', part = { day: dayPart, month: monthPart, owners: ownersPart, reports: reportsPart }[on](t, tab);
  return { title: 'Finance', action: part.action, html: `${pills('money', [{ k: 'day', label: 'Daily', href: '#/money' }, { k: 'month', label: 'Month end', href: '#/money/month' }, { k: 'owners', label: 'Owners', href: '#/money/owners' }, { k: 'reports', label: 'Reports', href: '#/money/reports' }], on, 'tabs four wide-tabs')}${part.html}`, after: part.after };
};
function dayPart(t, tab) {
  const d = /^\d{4}-\d\d-\d\d$/.test(tab) && tab <= TODAY_ISO && tab >= DAY0() ? tab : TODAY_ISO, x = dayReport(t, d), step = n => iso(addDays(n, parse(d))), owe = unpaidStays(t).filter(s => s.from <= d), c = t.cashup[d];
  return {
    html: `<div class="month"><a class="btn icon" href="#/money/day/${step(-1)}" aria-label="Previous day" ${step(-1) < DAY0() ? 'hidden' : ''}>${ic('back')}</a><b>${d === TODAY_ISO ? `Today, ${fmtDate(d)}` : fmtDay(d)}</b><a class="btn icon flip" href="#/money/day/${step(1)}" aria-label="Next day" ${d === TODAY_ISO ? 'hidden' : ''}>${ic('back')}</a></div>
      <div class="stats three"><div class="stat"><span>Occupied</span><b>${x.occupied} of ${t.units.length}</b></div><div class="stat"><span>Income for the night</span><b>${money(x.rate)}</b></div><div class="stat main"><span>Payments received</span><b>${money(x.got)}</b></div></div>
      <div class="cols even"><div class="card"><h2>Outstanding payments</h2><div class="list">${owe.map(s => `<div class="row"><span class="grow"><b>${esc(s.name)}</b><small>${unitName(t, s.unit)} · since ${fmtDate(s.from)}</small></span><span class="end"><b>${money(stayTotal(s))}</b><button class="btn sm" data-action="stay-pay" data-id="${s.id}">Record payment</button></span></div>`).join('') || empty('check', 'No outstanding payments.')}</div></div>
        <div class="card"><h2>Payments received</h2>${Object.keys(x.by).length ? `<ul class="bill">${Object.entries(x.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><span>${k}</span><b>${money(v)}</b></li>`).join('')}</ul>` : '<p class="muted">No payments on this day.</p>'}<div class="card-h sub-h"><h3>Cash on hand</h3><button class="btn sm" data-action="cash-up" data-d="${d}">${c ? 'Edit' : 'Record cash-up'}</button></div>${c ? `<div class="due"><span>Cash at hand</span><b>${money(c.open + (x.by.Cash || 0) - c.spent - c.banked)}</b></div>` : '<p class="muted">No cash-up recorded.</p>'}</div></div>
      <details class="fold" id="day-all" ${ui.dayOpen ? 'open' : ''}><summary>${ic('chev')}All units</summary>${searchBox('day-list', 'Search by unit or guest')}<div class="card"><div class="sheet day"><div class="sh-head"><span>Unit</span><span>Guest</span><span>Payment</span><span>Rate</span><span>Received</span></div><div id="day-list">${x.rows.map(({ u, s, got }) => s ? `<div class="sh-row" data-find="${flat(uName(u))}"><span><b>${uName(u)}</b></span><span class="g"><b>${esc(s.name)}</b><small>${esc(s.src)} · ${fmtShort(s.from)} to ${fmtShort(s.to)}</small></span><span class="p"><small>${esc(paidText(s))}</small></span><span data-l="Rate">${money(s.rate)}</span><span data-l="Received"><b>${got ? money(got) : '—'}</b></span></div>` : `<div class="sh-row free" data-find="${flat(uName(u))}"><span><b>${uName(u)}</b></span><span class="g"><small>Vacant</small></span><span class="p"></span><span></span><span></span></div>`).join('')}</div></div></div></details>`,
    after() { $('#day-all').addEventListener('toggle', e => { ui.dayOpen = e.target.open; }); },
  };
}
function stayPayModal(id) {
  const t = T(), s = t.stays.find(x => x.id === id);
  openModal({ title: 'Record payment', sub: `${esc(s.name)} · ${unitName(t, s.unit)} · ${money(stayTotal(s))}`, submit: 'Record payment', body: `${field('Payment method', choice('pay', [['Card', 'Card'], ['EFT', 'EFT'], ['Cash', 'Cash'], ['Paybridge', 'Paybridge']], 'Card'))}${input('date', 'Date received', `type="date" value="${TODAY_ISO}" min="${iso(addDays(-60, parse(s.from)))}" max="${TODAY_ISO}" data-max-msg="The payment date cannot be in the future." required`)}<div id="ref">${input('ref', 'Payment reference (optional)', 'maxlength="40"')}</div>`,
    onOpen(form) { const show = () => { $('#ref').hidden = form.elements.pay.value !== 'EFT'; }; $$('[name=pay]', form).forEach(x => x.addEventListener('change', show)); show(); },
    onSubmit(d) { Object.assign(s, { pay: d.pay, paidOn: d.date, payRef: d.pay === 'EFT' ? d.ref.trim() : '' }); commit(); toast('Payment recorded'); render(); } });
}
function cashModal(d) {
  const t = T(), was = t.cashup[d], prev = Object.keys(t.cashup).filter(k => k < d).sort().pop(), p = prev && t.cashup[prev], open = was ? was.open : p ? p.open + (dayReport(t, prev).by.Cash || 0) - p.spent - p.banked : 8800, got = dayReport(t, d).by.Cash || 0, amount = 'type="number" inputmode="numeric" min="0" max="500000" required';
  openModal({ title: 'Cash-up', sub: fmtDate(d), submit: 'Save', body: `${input('open', 'Opening balance (R)', `${amount} value="${open}"`)}<div class="two">${input('spent', 'Cash spent (R)', `${amount} value="${was ? was.spent : 0}"`)}${input('banked', 'Banked (R)', `${amount} value="${was ? was.banked : 0}"`)}</div><div class="total"><span>Cash at hand<br><small>includes ${money(got)} from guests</small></span><b id="cu"></b></div>`,
    onOpen(form) { const v = k => Number(form.elements[k].value) || 0, show = () => { $('#cu').textContent = money(v('open') + got - v('spent') - v('banked')); }; form.addEventListener('input', show); show(); },
    onSubmit(x, form) { if (Number(x.open) + got < Number(x.spent) + Number(x.banked)) return failField(form, 'banked', 'This is more cash than there is.'); t.cashup[d] = { open: Number(x.open), spent: Number(x.spent), banked: Number(x.banked) }; commit(); toast('Cash-up saved'); render(); } });
}

/* ---------- month ---------- */
function unitMonth(t, u, key) {
  const days = monthDays(key).filter(d => d <= TODAY_ISO), rows = days.map(d => { const s = stayOn(t, u.id, d); if (!s) return { d }; const com = s.rate * (COMMISSION[s.src] || 0), fee = CARD.includes(s.pay) ? s.rate * CARD_FEE : 0; return { d, s, charge: s.rate, com: cents(com), fee: cents(fee) }; }), full = rows.filter(x => x.s);
  return { rows, nights: full.length, days: days.length, occ: days.length ? full.length / days.length : 0, revenue: cents(sum(full, x => x.charge)) };
}
function monthReport(t, key) {
  const units = t.units.map(u => ({ u, ...unitMonth(t, u, key) })), tot = list => { const n = sum(list, x => x.nights), rev = sum(list, x => x.revenue), d = sum(list, x => x.days); return { occ: d ? n / d : 0, arr: n ? rev / n : 0, revenue: cents(rev), nights: n }; };
  return { units, ...tot(units), one: tot(units.filter(x => x.u.beds === 1)), two: tot(units.filter(x => x.u.beds === 2)) };
}
const bookOf = (t, key, id) => (t.books[key] || {})[id] || {};
const setBook = (t, key, id, x) => { const m = t.books[key] = t.books[key] || {}; m[id] = { ...m[id], ...x }; };
function statement(t, u, key) {
  const m = unitMonth(t, u, key), b = bookOf(t, key, u.id), com = cents(sum(m.rows, x => x.com || 0)), fee = cents(sum(m.rows, x => x.fee || 0)), net = cents(m.revenue - com - fee), bottles = b.bottles ?? m.nights, loads = loadsOf(t).filter(x => x.unit === u.id && monthKey(x.at) === key);
  const run = [[`Management fee`, cents(net * u.fee / 100), `${u.fee}% of net receipts`], ['Electricity', sum(loads, x => x.amount), loads.length ? `Bought ${loads.map(x => fmtShort(x.at)).join(', ')}` : 'None bought'], ['NightsBridge listing', t.fixed.listing, ''], ['Bottled water', bottles * t.fixed.bottle, `${bottles} bottles at ${money(t.fixed.bottle)}`], ['Fibre', b.fibre ?? (u.fixed || t.fixed).fibre, ''], ['Netflix', b.netflix ?? (u.fixed || t.fixed).netflix, '']];
  const buys = [...t.repairs.filter(x => x.unit === u.id && x.owner && x.done && monthKey(x.done) === key).map(x => [x.what, x.cost, 'From maintenance']), ...(b.extra || []).map((x, i) => [x.what, x.amount, 'Added by hand', i])], running = cents(sum(run, x => x[1])), bought = cents(sum(buys, x => x[1])), direct = cents(sum(m.rows.filter(x => x.s && x.s.pay === 'Paid to owner'), x => x.charge));
  return { ...m, com, fee, net, run, running, buys, bought, back: cents(net - running - bought), direct, due: cents(net - running - bought - direct), ok: b.ok, bottles, book: b };
}
/* What would make the statements wrong: someone has not paid, or we do not know how
   they paid. NightsBridge only says "paid", and the card fee depends on the method. */
function monthChecks(t, key) {
  const inM = s => s.from <= `${key}-31` && s.to > `${key}-01` && s.from <= TODAY_ISO, sub = s => `${unitName(t, s.unit)} · ${money(stayTotal(s))} · from ${fmtDate(s.from)}`;
  return [...t.stays.filter(s => inM(s) && !s.paidOn).map(s => ({ unit: s.unit, id: s.id, how: false, t: `Outstanding: ${s.name}`, s: sub(s) })), ...t.stays.filter(s => inM(s) && s.paidOn && !s.pay).map(s => ({ unit: s.unit, id: s.id, how: true, t: `Payment method required: ${s.name}`, s: sub(s) }))].sort((a, b) => a.how - b.how || a.unit.localeCompare(b.unit));
}
const howButtons = id => `<span class="how3">${['Card', 'EFT', 'Cash'].map(k => `<button class="btn sm" data-action="pay-how" data-id="${id}" data-v="${k}">${k}</button>`).join('')}</span>`;
const checkRow = x => `<div class="row fixrow"><span class="grow"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.how ? howButtons(x.id) : `<button class="btn sm primary" data-action="stay-pay" data-id="${x.id}">Record payment</button>`}</div>`;
const monthNow = () => ui.mon && lastMonths(2).includes(ui.mon) ? ui.mon : ui.mon = lastMonths(2)[0];
function monthPart(t, tab) {
  const key = monthNow(), ms = lastMonths(2), running = key === CUR_MONTH, checks = monthChecks(t, key), sts = t.units.map(u => [u, statement(t, u, key)]), okN = sts.filter(x => x[1].ok).length, added = !!bookOf(t, key, '_').added || okN > 0, all = okN === t.units.length, now = checks.length && !okN ? 'fix' : !added ? 'add' : 'approve', on = running ? 'approve' : ['fix', 'add', 'approve'].includes(tab) ? tab : now, rep = monthReport(t, key), flagged = new Set(checks.map(x => x.unit)), buys = sts.flatMap(([u, x]) => x.buys.map(b => ({ u, b })));
  const head = `<div class="month"><button class="btn icon" data-action="mon" data-k="${ms[0]}" aria-label="Previous month" ${key === ms[0] ? 'disabled' : ''}>${ic('back')}</button><b>${monthLabel(key, true)}${running ? ' so far' : ''}</b><button class="btn icon flip" data-action="mon" data-k="${ms[1]}" aria-label="Next month" ${running ? 'disabled' : ''}>${ic('back')}</button></div>`;
  const steps = running ? '' : flow([['fix', 'Review', checks.length ? plural(checks.length, 'open item') : 'All clear', !checks.length], ['add', 'Costs', buys.length ? plural(buys.length, 'additional cost') : 'Additional costs', added], ['approve', 'Approve', `${okN} of ${t.units.length}`, all]], on, 'money/month');
  const body = on === 'fix' ? `<div class="card narrow"><h2>${checks.length ? 'Items to resolve' : 'All clear'}</h2>${checks.length ? `<p class="lead">All other figures are calculated from the bookings.</p><div class="list">${checks.map(checkRow).join('')}</div>` : `<p class="lead">All payments are accounted for.</p>`}<a class="btn ${checks.length ? '' : 'primary'} big" href="#/money/month/add">${checks.length ? 'Skip for now' : 'Continue'}</a></div>
      <p class="note center">Bookings missing? <label class="link">Add the NightsBridge bookings report<input type="file" accept=".xlsx" id="bk" hidden></label></p>`
    : on === 'add' ? `<div class="cols even"><div class="card"><div class="card-h"><h2>Additional costs</h2><button class="btn sm primary" data-action="add-cost">${ic('plus')}Add</button></div><p class="lead">Purchases for specific units. Electricity and repairs are included automatically.</p><div class="list">${buys.map(({ u, b: [what, amount, from, i] }) => `<div class="row"><span class="grow"><b>${esc(what)}</b><small>${uName(u)}${i == null ? ` · ${from.toLowerCase()}` : ''}</small></span><b>${money(amount)}</b>${i == null ? '' : `<button class="btn icon ghost" data-action="cost-off" data-id="${u.id}" data-i="${i}" aria-label="Remove ${esc(what)}">${ic('x')}</button>`}</div>`).join('') || empty('wallet', 'No additional costs recorded.')}</div><button class="btn primary big" data-action="added" data-k="${key}">Confirm costs</button></div>
        <div class="card"><div class="card-h"><h2>Recurring costs</h2><button class="btn sm" data-action="fixed">${ic('pen')}Change</button></div><p class="lead">Applied to every unit each month.</p><ul class="bill">${[['NightsBridge listing', t.fixed.listing], ['Fibre', t.fixed.fibre], ['Netflix', t.fixed.netflix], ['Bottled water, each', t.fixed.bottle]].map(([a, b]) => `<li><span>${a}</span><b>${money(b)}</b></li>`).join('')}</ul></div></div>`
    : `<div class="stats three"><div class="stat"><span>Income</span><b>${money(rep.revenue)}</b></div><div class="stat"><span>Management fees</span><b>${money(sum(sts, x => x[1].run[0][1]))}</b></div><div class="stat main"><span>Due to owners</span><b>${money(sum(sts, x => x[1].due))}</b></div></div>
      ${searchBox('own-list', 'Search by unit or owner')}<div class="card"><div class="sheet own"><div class="sh-head"><span>Unit</span><span>Occupancy</span><span>Income</span><span>Due to owner</span><span></span></div><div id="own-list">${sts.map(([u, x]) => `<a class="sh-row" href="#/owner/${u.id}" data-find="${flat(uName(u))}"><span><b>${uName(u)}</b><small>${esc(u.owner)}</small></span><span data-l="Occupancy">${pct(x.occ)}</span><span data-l="Income">${money(x.revenue)}</span><span data-l="Due to owner"><b class="${x.due < 0 ? 'neg' : ''}">${money(x.due)}</b></span><span class="s">${x.ok ? chip('Approved', 'green') : flagged.has(u.id) ? chip('Needs review', 'amber') : chip(running ? 'So far' : 'Ready', 'grey')}</span></a>`).join('')}</div></div></div>
      <details class="fold"><summary>${ic('chev')}Occupancy and average rate</summary><div class="stats three">${[['All units', rep], ['1 bedroom', rep.one], ['2 bedrooms', rep.two]].map(([l, r]) => `<div class="stat"><span>${l}</span><b>${money(r.arr)}</b><small>a night, ${pct(r.occ)} full</small></div>`).join('')}</div></details>
      <div class="actions"><button class="btn" data-action="xl-owners" data-k="${key}">${ic('download')}Owner statements</button><button class="btn" data-action="xl-month" data-k="${key}">${ic('download')}Revenue report</button></div>
      ${!running && !all ? `<div class="stick"><span>${flagged.size ? `${plural([...flagged].filter(id => !bookOf(t, key, id).ok).length, 'unit')} need review` : 'Ready to approve'}</span><button class="btn primary" data-action="ok-all" data-k="${key}">Approve ${t.units.filter(u => !flagged.has(u.id) && !bookOf(t, key, u.id).ok).length} units</button></div>` : ''}`;
  return { html: head + steps + body, after() { const f = $('#bk'); if (f) f.addEventListener('change', () => addBookings(f.files[0])); } };
}
// The bookings report can cover a whole month
async function addBookings(file) {
  const t = T(); let data = null; try { data = readReport(t, await readXlsx(file)); } catch (e) { /* handled below */ }
  if (!data || data.kind !== 'bookings') { toast('This is not the NightsBridge bookings report.', 'error'); return; }
  takeBookings(t, data.rows); commit(); toast(`${plural(data.rows.length, 'booking')} added`); render();
}
PAGES.owner = (t, id) => {
  const u = unitOf(t, id), key = monthNow(); if (!u) return notFound('Unit not found'); const x = statement(t, u, key), i = t.units.indexOf(u), nextU = t.units[i + 1], prevU = t.units[i - 1], checks = monthChecks(t, key).filter(c => c.unit === id), li = (a, b, sub = '', extra = '') => `<li><span>${a}${sub ? `<small>${sub}</small>` : ''}</span><b>${rand(b)}${extra}</b></li>`, groups = [];
  x.rows.forEach(r => { const g = groups[groups.length - 1]; if (g && (g.s || 0) === (r.s || 0)) { g.n++; g.to = r.d; g.com += r.com || 0; g.fee += r.fee || 0; } else groups.push({ s: r.s, from: r.d, to: r.d, n: 1, com: r.com || 0, fee: r.fee || 0 }); });
  return {
    title: uName(u), sub: `Owner statement for ${monthLabel(key, true)} · ${u.owner}`, back: '#/money/month/approve', action: `${x.ok ? chip('Approved', 'green') : ''}<button class="btn" data-action="pdf-owner" data-id="${id}">${ic('download')}PDF</button><button class="btn" data-action="xl-owner" data-id="${id}">${ic('download')}Excel</button>`,
    html: `${checks.map(c => `<div class="warn amber">${ic('alert')}<span class="grow">${esc(c.t)}</span>${c.how ? howButtons(c.id) : `<button class="link" data-action="stay-pay" data-id="${c.id}">Record payment</button>`}</div>`).join('')}
      <div class="cols"><div class="card"><h2>Guests</h2><div class="sheet gst"><div class="sh-head"><span>Nights</span><span>Guest</span><span>Income</span><span>Commission</span><span>Card fee</span></div>${groups.map(g => g.s ? `<div class="sh-row"><span><b>${fmtShort(g.from)}${g.n > 1 ? ` to ${fmtShort(g.to)}` : ''}</b><small>${plural(g.n, 'night')}</small></span><span class="g"><b>${esc(g.s.name)}</b><small>${esc(g.s.src)} · ${esc(g.s.paidOn ? payName(g.s) : 'To pay')} · ${money(g.s.rate)} a night</small></span><span data-l="Income"><b>${rand(g.n * g.s.rate)}</b></span><span data-l="Commission">${g.com ? rand(g.com) : '—'}</span><span data-l="Card fee">${g.fee ? rand(g.fee) : '—'}</span></div>` : `<div class="sh-row free"><span><b>${fmtShort(g.from)}${g.n > 1 ? ` to ${fmtShort(g.to)}` : ''}</b></span><span class="g"><small>Vacant, ${plural(g.n, 'night')}</small></span><span></span><span></span><span></span></div>`).join('')}</div></div>
      <div class="stack"><div class="card"><h2>Statement</h2><ul class="bill">${li('Guest income', x.revenue, `${x.nights} nights, ${pct(x.occ)} full`)}${li('Booking.com commission', -x.com, '15%')}${li('Card fees', -x.fee, '2.4% of card payments')}${li('<strong>Net receipts</strong>', x.net)}</ul>
          <div class="card-h sub-h"><h3>Running costs</h3><button class="btn sm" data-action="costs" data-id="${id}">${ic('pen')}Change</button></div><ul class="bill">${x.run.map(([a, b, c]) => li(a, -b, c)).join('')}</ul>
          <div class="card-h sub-h"><h3>Purchases and repairs</h3><button class="btn sm" data-action="add-cost" data-id="${id}">${ic('plus')}Add</button></div>${x.buys.length ? `<ul class="bill">${x.buys.map(([a, b, c, n]) => li(esc(a), -b, c, n != null ? ` <button class="link" data-action="cost-off" data-id="${id}" data-i="${n}" aria-label="Remove ${esc(a)}">Remove</button>` : '')).join('')}</ul>` : '<p class="muted">None this month.</p>'}
          ${x.direct ? `<ul class="bill gap">${li('Airbnb paid to the owner', -x.direct, 'Already received directly')}</ul>` : ''}<div class="due"><span>${x.due < 0 ? 'Owner owes' : 'Due to owner'}</span><b class="${x.due < 0 ? 'neg' : ''}">${rand(Math.abs(x.due))}</b></div>
          ${key === CUR_MONTH ? '<p class="note">This month is not finished yet.</p>' : x.ok ? `<button class="btn big" data-action="ok-owner" data-id="${id}">Open again for changes</button>` : `<button class="btn primary big" data-action="ok-owner" data-id="${id}">${ic('check')}Approve${nextU ? ' and open next' : ''}</button>`}</div>
        <div class="pay-acts">${prevU ? `<a class="btn" href="#/owner/${prevU.id}">${ic('back')}${uName(prevU)}</a>` : ''}${nextU ? `<a class="btn" href="#/owner/${nextU.id}">${uName(nextU)}${ic('chev')}</a>` : ''}</div></div></div>`,
  };
};
function costsModal(id) { const t = T(), key = monthNow(), u = unitOf(t, id), x = statement(t, u, key), n = 'type="number" inputmode="numeric" min="0" max="100000" required'; openModal({ title: 'Running costs', sub: uName(u), submit: 'Save', body: `${input('bottles', `Bottles of water in ${MONTHS_LONG[Number(key.slice(5)) - 1]}`, `${n} value="${x.bottles}"`)}<div class="two">${input('fibre', 'Fibre (R)', `${n} value="${x.run[4][1]}"`)}${input('netflix', 'Netflix (R)', `${n} value="${x.run[5][1]}"`)}</div>${field('Use this fibre and Netflix cost for', choice('when', [['once', 'This month only'], ['always', 'Every month']], 'once'))}`, onSubmit(d) { const c = { fibre: Number(d.fibre), netflix: Number(d.netflix) }; setBook(t, key, id, { bottles: Number(d.bottles), ...(d.when === 'once' ? c : { fibre: null, netflix: null }) }); if (d.when === 'always') u.fixed = c; commit(); toast('Costs saved'); render(); } }); }
function fixedModal() { const t = T(), f = t.fixed, n = 'type="number" inputmode="numeric" min="0" max="100000" required'; openModal({ title: 'Recurring costs', sub: 'For all units. One unit can be changed on its own statement.', submit: 'Save', body: `<div class="two">${input('listing', 'NightsBridge listing (R)', `${n} value="${f.listing}"`)}${input('fibre', 'Fibre (R)', `${n} value="${f.fibre}"`)}${input('netflix', 'Netflix (R)', `${n} value="${f.netflix}"`)}${input('bottle', 'One bottle of water (R)', `${n} value="${f.bottle}"`)}</div>`, onSubmit(d) { Object.keys(f).forEach(k => { f[k] = Number(d[k]); }); commit(); toast('Costs saved'); render(); } }); }
function addCostModal(id) { const t = T(), key = monthNow(); openModal({ title: 'Add a cost', sub: monthLabel(key, true), submit: 'Add', body: `${id ? `<input type="hidden" name="unit" value="${id}">` : unitSelect(t)}<label class="field"><span class="label">What was bought?</span><select class="input" name="what">${PURCHASES.map(x => `<option>${x}</option>`).join('')}</select></label><div id="oth" hidden>${input('other', 'Description', 'data-rule="text" maxlength="50" required')}</div>${input('amount', 'Amount (R)', `${cash(200000)} required`)}`, onOpen(form) { form.elements.what.addEventListener('change', () => { $('#oth').hidden = form.elements.what.value !== 'Other'; }); }, onSubmit(d) { setBook(t, key, d.unit, { extra: [...(bookOf(t, key, d.unit).extra || []), { what: d.what === 'Other' ? d.other.trim() : d.what, amount: Number(d.amount) }] }); commit(); toast('Cost added'); render(); } }); }

/* ---------- one bill for a guest: apartment, car and shuttle ---------- */
function billOf(t, s) {
  const lines = [{ k: 'stay', icon: 'bed', t: unitName(t, s.unit), s: `${plural(diffDays(s.from, s.to), 'night')} at ${money(s.rate)}`, amount: stayTotal(s), due: s.paidOn ? 0 : stayTotal(s) }];
  if (s.cid) t.rentals.filter(r => r.customerId === s.cid && r.status !== 'cancelled' && r.start <= s.to && r.end >= s.from).forEach(r => lines.push({ k: 'car', r, icon: 'car', t: vName(veh(t, r.vehicleId)), s: `Car rental, ${fmtShort(r.start)} to ${fmtShort(r.end)}`, amount: billed(r), due: rentalOwed(r), go: `#/booking/${r.id}` }));
  t.trips.filter(x => x.bid === s.id).forEach(x => lines.push({ k: 'trip', x, icon: 'bus', t: `${x.from} to ${x.to}`, s: `Shuttle, ${fmtDate(x.date)}`, amount: x.amount, due: x.paid ? 0 : x.amount }));
  return { lines, total: sum(lines, l => l.amount), due: sum(lines, l => l.due) };
}
PAGES.bill = (t, id) => {
  const s = t.stays.find(x => x.id === id); if (!s) return notFound('Guest not found'); const b = billOf(t, s);
  return {
    title: s.name, sub: `${unitName(t, s.unit)} · ${fmtDate(s.from)} to ${fmtDate(s.to)}`, back: `#/unit/${s.unit}`, action: `<button class="btn" data-action="pdf-bill" data-id="${id}">${ic('download')}PDF</button>`,
    html: `<div class="cols"><div class="card"><h2>Guest bill</h2><div class="list">${b.lines.map(l => `<${l.go ? `a href="${l.go}"` : 'div'} class="row"><span class="ricon">${ic(l.icon)}</span><span class="grow"><b>${esc(l.t)}</b><small>${l.s}</small></span><span class="end"><b>${money(l.amount)}</b><small class="${l.due ? 'neg' : 'pos'}">${l.due ? l.due < l.amount ? `${money(l.due)} to pay` : 'To pay' : 'Paid'}</small></span></${l.go ? 'a' : 'div'}>`).join('')}</div><div class="due"><span>${b.due ? 'Balance due' : 'Settled in full'}</span><b>${money(b.due)}</b></div>${b.due ? `<button class="btn primary big bill-pay" data-action="pay-bill" data-id="${id}">Take one payment for everything</button>` : ''}</div>
      <div class="card"><h2>Add to this bill</h2><div class="list"><button class="row" data-action="guest-car" data-id="${id}"><span class="ricon">${ic('car')}</span><span class="grow"><b>Rent a car</b><small>For the dates of the stay</small></span>${ic('chev', 'go')}</button><button class="row" data-action="guest-trip" data-id="${id}"><span class="ricon">${ic('bus')}</span><span class="grow"><b>Shuttle trip</b><small>For example, from the airport</small></span>${ic('chev', 'go')}</button></div></div></div>`,
  };
};
function payBillModal(id) {
  const t = T(), s = t.stays.find(x => x.id === id), b = billOf(t, s);
  openModal({ title: 'Take payment', sub: `${esc(s.name)} · ${money(b.due)}`, submit: `Record ${money(b.due)}`, body: `<ul class="bill">${b.lines.filter(l => l.due).map(l => `<li><span>${esc(l.t)}</span><b>${money(l.due)}</b></li>`).join('')}</ul>${field('Payment method', choice('method', METHODS, 'Card'))}`, onSubmit(d) { b.lines.filter(l => l.due).forEach(l => { if (l.k === 'stay') Object.assign(s, { pay: d.method, paidOn: TODAY_ISO, payRef: '' }); else if (l.k === 'car') addPayment(l.r, l.due, d.method); else Object.assign(l.x, { paid: true, method: d.method }); }); commit(); toast('Payment recorded'); render(); } });
}
function billPdf(t, s) {
  const b = billOf(t, s), c = s.cid ? cust(t, s.cid) : {}, d = makePdf(t, { title: 'Guest Bill', number: s.ref, to: { name: s.name, phone: c.phone || '' } });
  d.section('Charges'); d.table([['Description', 2.6], ['Details', 2.6], ['Amount', 1.2, 'right'], ['To pay', 1.2, 'right']], b.lines.map(l => [l.t, l.s, money(l.amount), l.due ? money(l.due) : 'Paid']), { total: [['Total', money(b.total)], ['Balance due', money(b.due), true]] }); d.save(`Bill ${s.name}.pdf`);
}

function ownerPdf(t, u, key) {
  const x = statement(t, u, key), d = makePdf(t, { title: 'Owner Statement', number: `${uName(u)} · ${monthLabel(key, true)}`, to: { name: u.owner } });
  d.section('Summary'); d.pairs([['Nights booked', `${x.nights} of ${x.days}`], ['Occupancy', pct(x.occ)], ['Guest income', rand(x.revenue)], ['Net receipts', rand(x.net)]]);
  d.section('Guest income'); d.table([['Date', 1.1], ['Guest', 2.3], ['Channel', 1.4], ['Payment', 1.4], ['Charge', 1.2, 'right'], ['Commission', 1.2, 'right'], ['Card fee', 1.05, 'right']], x.rows.map(r => r.s ? [fmtDate(r.d), r.s.name, r.s.src, payName(r.s), rand(r.charge), r.com ? rand(r.com) : '-', r.fee ? rand(r.fee) : '-'] : [fmtDate(r.d), 'Vacant', '', '', '', '', '']), { total: [['Net receipts', rand(x.net), true]] });
  d.section('Running costs'); d.table([['Cost', 2.4], ['Details', 3], ['Amount', 1.3, 'right']], x.run.map(([a, b, c]) => [a, c, rand(b)]), { total: [['Total', rand(x.running)]] });
  if (x.buys.length) { d.section('Purchases and repairs'); d.table([['Item', 3], ['Details', 2.4], ['Amount', 1.3, 'right']], x.buys.map(([a, b, c]) => [a, c, rand(b)]), { total: [['Total', rand(x.bought)]] }); }
  d.section('Amount due'); d.pairs([['Return after costs', rand(x.back)], ['Airbnb paid to you directly', rand(x.direct)], [x.due < 0 ? 'Due by you' : 'Due to you', rand(Math.abs(x.due))]], 1); d.save(`${uName(u)} ${monthLabel(key, true)}.pdf`);
}

/* ==========================================================================
   EXCEL FILES, read and written here without any library
   An .xlsx file is a zip of small XML files.
   ========================================================================== */
async function unzip(buf) {
  const v = new DataView(buf), files = {}; let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('Not a zip file');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), len = v.getUint16(p + 28, true), name = dec.decode(new Uint8Array(buf, p + 46, len)), at = v.getUint32(p + 42, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = buf.slice(from, from + size);
    if (/\.(xml|rels)$/.test(name)) files[name] = dec.decode(how ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : data);
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return files;
}
const colNo = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1, colName = n => (n >= 26 ? colName(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
// The first sheet as rows of plain values
async function readXlsx(file) {
  if (file.size > 10e6) throw new Error('Too large'); const z = await unzip(await file.arrayBuffer()), xml = s => new DOMParser().parseFromString(s, 'text/xml'), all = (el, n) => [...el.getElementsByTagName(n)], words = z['xl/sharedStrings.xml'] ? all(xml(z['xl/sharedStrings.xml']), 'si').map(x => all(x, 't').map(y => y.textContent).join('')) : [];
  const name = Object.keys(z).filter(k => /^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort()[0], out = [];
  all(xml(z[name]), 'row').forEach(r => { const row = out[Number(r.getAttribute('r')) - 1] = []; all(r, 'c').forEach(c => { const k = c.getAttribute('t'), v = all(c, 'v')[0], x = k === 'inlineStr' ? all(c, 't').map(y => y.textContent).join('') : !v ? '' : k === 's' ? words[Number(v.textContent)] : k === 'str' ? v.textContent : Number(v.textContent); row[colNo(/[A-Z]+/.exec(c.getAttribute('r'))[0])] = x; }); });
  return out;
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  Object.entries(files).forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text); let c = 0xFFFFFFFF; for (const b of d) c = CRC[(c ^ b) & 255] ^ c >>> 8; c = (c ^ 0xFFFFFFFF) >>> 0;
    const head = (sig, extra) => { const h = new DataView(new ArrayBuffer(extra ? 46 : 30)), o = extra ? 2 : 0; h.setUint32(0, sig, true); if (extra) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x0800, true); h.setUint16(12 + o, 0x5A21, true); h.setUint32(14 + o, c, true); h.setUint32(18 + o, d.length, true); h.setUint32(22 + o, d.length, true); h.setUint16(26 + o, n.length, true); if (extra) h.setUint32(42, at, true); return new Uint8Array(h.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50); parts.push(h, n, d); at += h.length + n.length + d.length;
  });
  const size = sum(dir, x => x.length), end = new DataView(new ArrayBuffer(22)), k = Object.keys(files).length; end.setUint32(0, 0x06054b50, true); end.setUint16(8, k, true); end.setUint16(10, k, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
/* sheets: [{ name, cols: [widths], rows: [[cell]] }]. A cell is text, a number, or
   { v, f, s }: value, formula and style (title, head, bold, money, total, pct, date). */
const XL_STYLE = ['', 'title', 'head', 'bold', 'money', 'total', 'pct', 'date'];
function writeXlsx(name, sheets) {
  const x = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006';
  const cell = (c, r, i) => { if (c == null || c === '') return ''; const o = typeof c === 'object' ? c : { v: c }, ref = `r="${colName(i)}${r + 1}" s="${Math.max(0, XL_STYLE.indexOf(o.s || ''))}"`; return o.f ? `<c ${ref}><f>${x(o.f)}</f><v>${o.v}</v></c>` : typeof o.v === 'number' ? `<c ${ref}><v>${o.v}</v></c>` : o.v == null || o.v === '' ? `<c ${ref}/>` : `<c ${ref} t="inlineStr"><is><t xml:space="preserve">${x(o.v)}</t></is></c>`; };
  const files = { '[Content_Types].xml': `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${H}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${H}<styleSheet xmlns="${M}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;R&quot;\\ #,##0.00;\\-&quot;R&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><color rgb="FF0F766E"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F2F0"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/><xf fontId="3" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="164" fontId="3" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf numFmtId="9" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs></styleSheet>` };
  sheets.forEach((s, n) => { files[`xl/worksheets/sheet${n + 1}.xml`] = `${H}<worksheet xmlns="${M}">${s.cols ? `<cols>${s.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${s.rows.map((r, i) => r && r.length ? `<row r="${i + 1}">${r.map((c, k) => cell(c, i, k)).join('')}</row>` : '').join('')}</sheetData></worksheet>`; });
  download(zip(files), name); toast('Excel file downloaded');
}
const xd = d => ({ v: diffDays('1899-12-30', d), s: 'date' }), xm = (v, f) => ({ v: cents(v), f, s: 'money' }), xh = a => a.map(v => ({ v, s: 'head' })), ORD = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
// The statement in the same layout as the manager's own sheet, with working formulas
function ownerSheet(t, u, key) {
  const x = statement(t, u, key), rows = [[{ v: `${uName(u)}, ${plural(u.beds, 'bedroom')}`, s: 'title' }], [{ v: monthLabel(key, true), s: 'bold' }], [`Owner: ${u.owner}`], [], xh(['Date', 'Guest name', 'Guest charge', 'Commission', 'Card machine charges (2.4%)', 'Method of payment', 'Source'])];
  x.rows.forEach(r => { const n = rows.length + 1; rows.push(r.s ? [xd(r.d), r.s.name, xm(r.charge), r.com ? xm(r.com, `C${n}*15/100`) : 'N/A', r.fee ? xm(r.fee, `C${n}*2.4/100`) : 'N/A', payName(r.s), r.s.src] : [xd(r.d), 'Vacant']); });
  const a = 6, z = rows.length, put = (label, v, f, note) => { rows.push([{ v: label, s: 'bold' }, '', { v: cents(v), f, s: 'money' }, note || '']); return rows.length; };
  rows.push([{ v: 'Totals', s: 'bold' }, '', { v: x.revenue, f: `SUM(C${a}:C${z})`, s: 'total' }, { v: x.com, f: `SUM(D${a}:D${z})`, s: 'total' }, { v: x.fee, f: `SUM(E${a}:E${z})`, s: 'total' }]); const tot = rows.length; rows.push([]);
  const net = put('Receipts net of commission', x.net, `C${tot}-D${tot}-E${tot}`); rows.push([], [{ v: 'Running costs', s: 'head' }]); const r0 = rows.length + 1; x.run.forEach(([l, v, c], i) => put(l, v, i ? null : `C${net}*${u.fee}/100`, c)); const r1 = rows.length; rows.push([], [{ v: 'Purchases and repairs', s: 'head' }]); const b0 = rows.length + 1; if (x.buys.length) x.buys.forEach(([l, v, c]) => put(l, v, null, c)); else put('None', 0); const b1 = rows.length; rows.push([]);
  const back = put('Net return after purchases', x.back, `C${net}-SUM(C${r0}:C${r1})-SUM(C${b0}:C${b1})`), dir = put('Airbnb direct receipts', x.direct); rows.push([{ v: 'Due to you', s: 'bold' }, '', { v: x.due, f: `C${back}-C${dir}`, s: 'total' }]);
  return { name: uName(u), cols: [30, 30, 16, 26, 28, 20, 16], rows };
}
// The revenue workbook: a summary and one sheet for every day
function monthXlsx(t, key) {
  const m = monthReport(t, key), money0 = v => xm(v), rows = [[{ v: `Revenue report, ${monthLabel(key, true)}`, s: 'title' }], [], xh(['Unit', 'Bedrooms', 'Occupancy rate', 'Average room rate', 'Revenue'])]; m.units.forEach(x => rows.push([uName(x.u), x.u.beds, { v: x.occ, s: 'pct' }, money0(x.nights ? x.revenue / x.nights : 0), money0(x.revenue)])); const z = rows.length; rows.push([], [{ v: 'Overall', s: 'bold' }, '', { v: m.occ, s: 'pct' }, money0(m.arr), { v: m.revenue, f: `SUM(E4:E${z})`, s: 'total' }], ['2 bedrooms', '', { v: m.two.occ, s: 'pct' }, money0(m.two.arr), money0(m.two.revenue)], ['1 bedroom', '', { v: m.one.occ, s: 'pct' }, money0(m.one.arr), money0(m.one.revenue)]);
  const days = monthDays(key).filter(d => d <= TODAY_ISO).map((d, i) => { const x = dayReport(t, d), r = [[{ v: 'Daily revenue and occupancy report', s: 'title' }], [{ v: fmtDate(d), s: 'bold' }], [], xh(['Unit', 'Guest name', 'Channel', 'Paid from and date', 'Check-in', 'Check-out', 'Days stay', 'Total received', 'Daily rate'])]; x.rows.forEach(({ u, s, got }) => r.push(s ? [uName(u), s.name, s.src, paidText(s), xd(s.from), xd(s.to), diffDays(s.from, s.to), got ? xm(got) : '', xm(s.rate)] : [uName(u), 'Vacant'])); const e = r.length; r.push([{ v: 'Total', s: 'bold' }, '', '', '', '', '', '', { v: sum(x.rows, y => y.got), f: `SUM(H5:H${e})`, s: 'total' }, { v: x.rate, f: `SUM(I5:I${e})`, s: 'total' }], [], ['Occupancy', { v: x.occ, s: 'pct' }], ['Average room rate', xm(x.avg)], ...Object.entries(x.by).map(([k, v]) => [k, xm(v)])); return { name: ORD(i + 1), cols: [20, 28, 14, 30, 13, 13, 11, 16, 14], rows: r }; });
  writeXlsx(`Revenue Report ${monthLabel(key, true)}.xlsx`, [{ name: 'Summary', cols: [22, 12, 16, 20, 18], rows }, ...days]);
}
function hoursXlsx(t) {
  const key = ui.payM || payMonth(), days = payDays(key).filter(d => d <= TODAY_ISO), rows = [[{ v: `Hours and pay, ${fmtDate(payDays(key)[0])} to ${fmtDate(payDays(key).pop())}`, s: 'title' }], [], xh(['Name', 'Role', 'Paid', 'Days worked', 'Absent', 'Leave', 'Sick', 'Hours', 'Rate', 'Pay'])]; t.staff.forEach(s => { const x = timesheet(t, s, key), n = rows.length + 1; rows.push([s.name, s.role, s.pay === 'daily' ? 'By the day' : 'Salary', x.worked, x.absent, x.leave, x.sick, cents(x.hours), xm(s.rate), s.pay === 'daily' ? xm(x.pay, `D${n}*I${n}`) : xm(x.pay)]); }); rows.push([{ v: 'Total', s: 'bold' }, '', '', '', '', '', '', '', '', { v: sum(t.staff, s => timesheet(t, s, key).pay), f: `SUM(J4:J${rows.length})`, s: 'total' }]);
  writeXlsx(`Hours and pay ${monthLabel(key, true)}.xlsx`, [{ name: 'Hours and pay', cols: [16, 18, 12, 12, 9, 9, 9, 10, 14, 14], rows }, { name: 'Clock times', cols: [13, ...t.staff.map(() => 15)], rows: [xh(['Date', ...t.staff.map(s => s.name)]), ...days.map(d => [xd(d), ...t.staff.map(s => { const c = (t.clock[d] || {})[s.id]; return c && c.in ? `${c.in} - ${c.out || ''}` : ROSTER[rosterOf(t, s, d)][0] === 'In' ? 'Absent' : ROSTER[rosterOf(t, s, d)][0]; })])] }]);
}
// The two reports as NightsBridge lays them out, so the import can be shown with files
function sampleFiles(t) {
  const us = d => `${d.slice(5, 7)}/${d.slice(8)}/${d.slice(0, 4)}`, rows = rowsFromStays(t, TODAY_ISO), nb = id => `${unitName(t, id).replace('One Rosebank', 'OneRosebank')} ${unitOf(t, id).beds} Bed`, H = ['Room Name', 'Guest Name', 'Guest 2', 'Number of Guests', 'Booking ID', 'Notes', 'Nights'], part = st => rows.filter(r => r.st === st).map(r => [nb(r.unit), r.name, '', r.pax, Number(r.ref), '', r.nights]);
  writeXlsx('arr_and_dep.xlsx', [{ name: 'arrivals', cols: [30, 26, 12, 18, 12, 12, 10], rows: [[`Arrivals & Departures Report from ${us(TODAY_ISO)} to ${us(TODAY_ISO)}`], [], [`Arrival: ${us(TODAY_ISO)}`], [], H, ...part('A'), [], [], [`Departure: ${us(TODAY_ISO)}`], [], H, ...part('D')] }]);
  setTimeout(() => writeXlsx('inhouse.xlsx', [{ name: 'report', cols: [30, 26, 10, 14, 12, 16, 12], rows: [[`In-House - ${us(TODAY_ISO)}`], [], ['Room Name', 'Guest Name', 'Status', 'No. of Guests', 'Booking ID', 'Departure Date', 'Notes'], ...rows.map(r => [nb(r.unit), r.name, r.st, r.pax, Number(r.ref), xd(r.to), ''])] }]), 400);
}

/* ==========================================================================
   OWNERS: who owns which unit, and whether this month's statement went out
   ========================================================================== */
const ownersOf = t => { const m = {}; t.units.forEach(u => (m[u.owner] = m[u.owner] || []).push(u)); return Object.entries(m).map(([name, units]) => ({ name, units, info: (t.ownerInfo || {})[name] || {} })).sort((a, b) => a.name.localeCompare(b.name)); };
const ownerKey = name => 'o:' + name;
function ownersPart(t) {
  const key = monthNow(), ms = lastMonths(2), running = key === CUR_MONTH, list = ownersOf(t).map(o => { const sts = o.units.map(u => statement(t, u, key)); return { ...o, due: sum(sts, x => x.due), ok: sts.filter(x => x.ok).length, sent: bookOf(t, key, ownerKey(o.name)).sent }; }), ready = list.filter(o => o.ok === o.units.length && !o.sent);
  const head = `<div class="month"><button class="btn icon" data-action="mon" data-k="${ms[0]}" aria-label="Previous month" ${key === ms[0] ? 'disabled' : ''}>${ic('back')}</button><b>${monthLabel(key, true)}${running ? ' so far' : ''}</b><button class="btn icon flip" data-action="mon" data-k="${ms[1]}" aria-label="Next month" ${running ? 'disabled' : ''}>${ic('back')}</button></div>`;
  return {
    action: ready.length && !running ? `<button class="btn primary" data-action="send-all" data-k="${key}">${ic('send')}Send ${plural(ready.length, 'statement')}</button>` : '',
    html: `${head}<div class="owners">${list.map(o => `<div class="card owner"><div class="owner-h">${avatar(o.name, 'lg')}<span class="grow"><b>${esc(o.name)}</b><small>${o.units.map(uName).join(', ')}</small></span><span class="end"><b>${money(o.due)}</b><small>due to owner</small></span></div>
      <div class="owner-f"><span>${running ? '<small>Month not finished</small>' : o.sent ? `<span class="pos">${ic('check')}Sent ${fmtTs(o.sent)}</span>` : o.ok === o.units.length ? `<span>${ic('check')}Approved</span>` : `<span class="muted">${o.ok} of ${plural(o.units.length, 'statement')} approved</span>`}</span><span class="flex nowrap"><button class="btn sm ghost" data-action="owner-edit" data-v="${esc(o.name)}">${ic('pen')}Details</button><button class="btn sm" data-action="pdf-pack" data-v="${esc(o.name)}">${ic('download')}PDF</button>${running ? '' : `<button class="btn sm ${o.ok === o.units.length && !o.sent ? 'primary' : ''}" data-action="owner-send" data-v="${esc(o.name)}" ${o.ok === o.units.length ? '' : 'disabled'}>${ic('send')}${o.sent ? 'Send again' : 'Send'}</button>`}</span></div></div>`).join('')}</div>`,
  };
}
function ownerEditModal(name) {
  const t = T(), x = (t.ownerInfo = t.ownerInfo || {})[name] || {};
  openModal({ title: name, sub: 'Owner details', submit: 'Save', body: `${input('email', 'Email address', `type="email" maxlength="80" value="${esc(x.email || '')}" required`)}${input('phone', 'Mobile number', `data-rule="phone" value="${esc(x.phone || '')}"`)}${input('bank', 'Bank account for payments', `maxlength="60" value="${esc(x.bank || '')}" placeholder="Bank and account number"`)}`,
    onSubmit(d, form) { if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(d.email.trim())) return failField(form, 'email', 'Please enter a valid email address.'); t.ownerInfo[name] = { email: d.email.trim(), phone: d.phone.trim(), bank: d.bank.trim() }; commit(); toast('Details saved'); render(); } });
}
function ownerSendModal(names, key) {
  const t = T(), list = names.map(n => ({ name: n, info: (t.ownerInfo || {})[n] || {} })), none = list.filter(o => !o.info.email);
  if (none.length) { toast(`Please add an email address for ${none.map(o => o.name).join(', ')}.`, 'error'); if (none.length === 1) ownerEditModal(none[0].name); return; }
  openModal({ title: list.length > 1 ? `Send ${plural(list.length, 'statement')}` : `Send to ${esc(list[0].name)}`, sub: monthLabel(key, true), submit: 'Send now', body: `<ul class="bill">${list.map(o => `<li><span>${esc(o.name)}</span><small>${esc(o.info.email)}</small></li>`).join('')}</ul><p class="note">Each owner gets one PDF with all their units. This demo does not send real emails.</p>`,
    onSubmit() { list.forEach(o => setBook(t, key, ownerKey(o.name), { sent: nowTs() })); commit(); toast(`${plural(list.length, 'statement')} sent`); render(); } });
}
// One PDF per owner: a summary, then each unit
function writeUnit(d, t, u, key) {
  const x = statement(t, u, key);
  d.section(`${uName(u)}: ${rand(x.due)}`); d.pairs([['Nights booked', `${x.nights} of ${x.days}`], ['Guest income', rand(x.revenue)], ['Net receipts', rand(x.net)], ['Management fee', `${u.fee}%`]]);
  d.table([['Date', 1.1], ['Guest', 2.3], ['Channel', 1.4], ['Payment', 1.4], ['Charge', 1.2, 'right'], ['Commission', 1.2, 'right'], ['Card fee', 1.05, 'right']], x.rows.filter(r => r.s).map(r => [fmtDate(r.d), r.s.name, r.s.src, payName(r.s), rand(r.charge), r.com ? rand(r.com) : '-', r.fee ? rand(r.fee) : '-']));
  d.table([['Cost', 2.4], ['Details', 3], ['Amount', 1.3, 'right']], [...x.run.map(([a, b, c]) => [a, c, rand(b)]), ...x.buys.map(([a, b, c]) => [a, c, rand(b)])], { total: [['Airbnb paid to you', rand(x.direct)], ['Due to you', rand(x.due), true]] });
}
function ownerPack(t, name, key) {
  const units = t.units.filter(u => u.owner === name), d = makePdf(t, { title: 'Owner Statement', number: monthLabel(key, true), to: { name, phone: ((t.ownerInfo || {})[name] || {}).phone || '' } });
  d.section('Summary'); d.table([['Unit', 3], ['Nights', 1, 'right'], ['Income', 1.6, 'right'], ['Due to you', 1.6, 'right']], units.map(u => { const x = statement(t, u, key); return [uName(u), String(x.nights), rand(x.revenue), rand(x.due)]; }), { total: [['Total due', rand(sum(units, u => statement(t, u, key).due)), true]] });
  units.forEach(u => writeUnit(d, t, u, key)); d.save(`${name} ${monthLabel(key, true)}.pdf`);
}

/* ==========================================================================
   REPORTS: six months at a glance. One measure per chart.
   Channel colours are slots 1 to 3 of the validated chart palette, so they can be
   told apart with colour blindness too. Airbnb and Expedia share the third.
   ========================================================================== */
const CHANNELS = [['Direct', 'ch1', s => s.src === 'Direct'], ['Booking.com', 'ch2', s => s.src === 'Booking.com'], ['Airbnb and Expedia', 'ch3', s => s.src !== 'Direct' && s.src !== 'Booking.com']];
const chOf = s => CHANNELS.find(c => c[2](s));
function monthBars(labels, values, on, fmt, name) {
  const W = 560, H = 190, pl = 48, pb = 26, pt = 22, max = niceMax(Math.max(...values, 1)), ih = H - pt - pb, gw = (W - pl) / labels.length, bw = Math.min(44, gw * .56), y = v => pt + ih - v / max * ih;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} for the last ${labels.length} months">`;
  [0, .5, 1].forEach(f => { s += `<line x1="${pl}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="c-grid"/><text x="${pl - 8}" y="${y(max * f) + 4}" text-anchor="end" class="c-axis">${fmt(max * f, true)}</text>`; });
  labels.forEach((l, i) => { const x = pl + gw * i + (gw - bw) / 2, top = y(values[i]), h = pt + ih - top, r = Math.min(4, h);
    s += `<g class="mbar ${i === on ? 'on' : ''}" data-tip="${l[1]}: ${fmt(values[i])}" data-action="rep-m" data-k="${l[2]}"><rect class="hit" x="${pl + gw * i}" y="${pt}" width="${gw}" height="${ih + pb}"/>${h > 0 ? `<path d="M${x} ${pt + ih}V${top + r}q0 -${r} ${r} -${r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${pt + ih}z"/>` : ''}${i === on ? `<text x="${x + bw / 2}" y="${top - 7}" text-anchor="middle" class="c-val">${fmt(values[i])}</text>` : ''}<text x="${x + bw / 2}" y="${H - 7}" text-anchor="middle" class="c-label">${l[0]}</text></g>`; });
  return s + '</svg>';
}
function reportsPart(t) {
  const ms = lastMonths(6), key = ms.includes(ui.repM) ? ui.repM : ui.repM = ms[4], i = ms.indexOf(key), reps = ms.map(k => monthReport(t, k)), r = reps[i], labels = ms.map(k => [monthLabel(k).slice(0, 3), monthLabel(k, true) + (k === CUR_MONTH ? ' so far' : ''), k]);
  const nights = monthDays(key).filter(d => d <= TODAY_ISO).flatMap(d => t.units.map(u => stayOn(t, u.id, d)).filter(Boolean)), ch = CHANNELS.map(([name, cls, fn]) => { const n = nights.filter(fn); return { name, cls, n: n.length, income: sum(n, s => s.rate), com: sum(n, s => s.rate * (COMMISSION[s.src] || 0)) }; }), all = Math.max(1, nights.length);
  const builds = Object.values(BUILDINGS).map(b => { const us = r.units.filter(x => x.u.b === b), n = sum(us, x => x.nights), d = sum(us, x => x.days); return { b, units: us.length, occ: d ? n / d : 0, arr: n ? sum(us, x => x.revenue) / n : 0, revenue: sum(us, x => x.revenue) }; });
  const loads = loadsOf(t).filter(x => monthKey(x.at) === key), hungry = t.units.map(u => [u, perDay(u)]).sort((a, b) => b[1] - a[1]).slice(0, 5), money0 = (v, short) => short ? (v >= 1e6 ? `R${(v / 1e6).toFixed(1).replace('.0', '')}m` : moneyK(v)) : money(v), pct0 = v => pct(v);
  return {
    action: `<button class="btn" data-action="xl-report">${ic('download')}Download Excel</button>`,
    html: `<div class="month"><button class="btn icon" data-action="rep-m" data-k="${ms[i - 1] || ''}" aria-label="Previous month" ${i ? '' : 'disabled'}>${ic('back')}</button><b>${labels[i][1]}</b><button class="btn icon flip" data-action="rep-m" data-k="${ms[i + 1] || ''}" aria-label="Next month" ${ms[i + 1] ? '' : 'disabled'}>${ic('back')}</button></div>
      <div class="stats tall"><div class="stat"><span>Income</span><b>${money(r.revenue)}</b></div><div class="stat"><span>Occupancy</span><b>${pct(r.occ)}</b></div><div class="stat"><span>Average rate</span><b>${money(r.arr)}</b></div><div class="stat"><span>Nights booked</span><b>${num(r.nights)}</b></div></div>
      <div class="cols even"><div class="card"><h2>Income</h2>${monthBars(labels, reps.map(x => x.revenue), i, money0, 'Income')}</div><div class="card"><h2>Occupancy</h2>${monthBars(labels, reps.map(x => x.occ * 100), i, v => `${Math.round(v)}%`, 'Occupancy')}</div></div>
      <details class="fold"><summary>${ic('chev')}Show as a table</summary><div class="card"><div class="sheet rev"><div class="sh-head"><span>Month</span><span>Occupancy</span><span>Average rate</span><span>Income</span></div>${reps.map((x, n) => `<div class="sh-row"><span><b>${labels[n][1]}</b></span><span data-l="Occupancy">${pct(x.occ)}</span><span data-l="Average rate">${money(x.arr)}</span><span data-l="Income"><b>${money(x.revenue)}</b></span></div>`).join('')}</div></div></details>
      <div class="cols even"><div class="card"><h2>Booking channels</h2><div class="stack3" role="img" aria-label="${ch.map(c => `${c.name} ${pct(c.n / all)}`).join(', ')}">${ch.map(c => c.n ? `<i class="${c.cls}" style="flex:${c.n}"></i>` : '').join('')}</div><div class="list">${ch.map(c => `<div class="row"><span class="sw ${c.cls}"></span><span class="grow"><b>${c.name}</b><small>${plural(c.n, 'night')}${c.com ? ` · ${money(c.com)} commission` : ''}</small></span><span class="end"><b>${pct(c.n / all)}</b><small>${money(c.income)}</small></span></div>`).join('')}</div></div>
        <div class="card"><h2>By building</h2><div class="list">${builds.map(x => `<div class="row"><span class="grow"><b>${x.b}</b><small>${plural(x.units, 'unit')} · ${money(x.arr)} a night</small></span><span class="end"><b>${money(x.revenue)}</b><small><span class="occ"><i style="width:${pct(x.occ)}"></i></span>${pct(x.occ)} full</small></span></div>`).join('')}</div></div></div>
      <div class="cols even"><div class="card"><h2>Electricity</h2><div class="due plain"><span>Bought in ${monthLabel(key, true)}</span><b>${money(sum(loads, x => x.amount))}</b></div><h3 class="sub-h">Highest consumption</h3><div class="list">${hungry.map(([u, p]) => `<a class="row" href="#/unit/${u.id}"><span class="grow"><b>${uName(u)}</b><small>${plural(u.beds, 'bedroom')}</small></span><b>${Math.round(p)} units a day</b></a>`).join('')}</div></div>
        <div class="card"><h2>Outstanding payments</h2>${(() => { const owe = unpaidStays(t); return owe.length ? `<div class="due"><span>${plural(owe.length, 'guest')}</span><b>${money(sum(owe, stayTotal))}</b></div><a class="btn big" href="#/money">View details</a>` : '<p class="muted">Everyone has paid.</p>'; })()}</div></div>`,
    after() { bindTips($('.page')); },
  };
}
// A small label that follows the pointer over a bar
function bindTips(root) {
  let tip = $('#tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  $$('[data-tip]', root).forEach(g => { g.addEventListener('pointermove', e => { tip.textContent = g.dataset.tip; tip.style.left = `${e.clientX}px`; tip.style.top = `${e.clientY - 12}px`; tip.classList.add('on'); }); g.addEventListener('pointerleave', () => tip.classList.remove('on')); });
}
function reportXlsx(t) {
  const ms = lastMonths(6), rows = [[{ v: 'Six months', s: 'title' }], [], xh(['Month', 'Occupancy', 'Average rate', 'Nights', 'Income'])];
  ms.forEach(k => { const r = monthReport(t, k); rows.push([monthLabel(k, true), { v: r.occ, s: 'pct' }, xm(r.arr), r.nights, xm(r.revenue)]); });
  const key = ui.repM || ms[4], r = monthReport(t, key), b = [[{ v: `By building, ${monthLabel(key, true)}`, s: 'title' }], [], xh(['Building', 'Units', 'Occupancy', 'Income'])]; Object.values(BUILDINGS).forEach(n => { const us = r.units.filter(x => x.u.b === n), d = sum(us, x => x.days); b.push([n, us.length, { v: d ? sum(us, x => x.nights) / d : 0, s: 'pct' }, xm(sum(us, x => x.revenue))]); });
  writeXlsx(`Reports ${monthLabel(key, true)}.xlsx`, [{ name: 'Six months', cols: [18, 12, 16, 10, 18], rows }, { name: 'By building', cols: [18, 8, 12, 18], rows: b }]);
}

Object.assign(ACTIONS, {
  'send-all': el => { const t = T(), key = el.dataset.k; ownerSendModal(ownersOf(t).filter(o => o.units.every(u => bookOf(t, key, u.id).ok) && !bookOf(t, key, ownerKey(o.name)).sent).map(o => o.name), key); },
  'owner-send': el => ownerSendModal([el.dataset.v], monthNow()),
  'owner-edit': el => ownerEditModal(el.dataset.v),
  'pdf-pack': el => { const t = T(); makeDoc(() => ownerPack(t, el.dataset.v, monthNow())); },
  'rep-m': el => { if (!el.dataset.k) return; ui.repM = el.dataset.k; $('#tip')?.classList.remove('on'); render(); },
  'xl-report': () => reportXlsx(T()),
  'pay-how': el => { const t = T(), s = t.stays.find(x => x.id === el.dataset.id); s.pay = el.dataset.v; commit(); toast(`${s.name}: ${s.pay}`); render(); },
  'added': el => { setBook(T(), el.dataset.k, '_', { added: nowTs() }); commit(); go('#/money/month/approve'); },
  'fixed': () => fixedModal(),
  'pay-bill': el => payBillModal(el.dataset.id),
  'pdf-bill': el => { const t = T(); makeDoc(() => billPdf(t, t.stays.find(x => x.id === el.dataset.id))); },
  'guest-car': el => { const s = T().stays.find(x => x.id === el.dataset.id), from = maxS(s.from, TODAY_ISO); bookingModal({ sid: s.id, cid: s.cid, from, to: s.to > from ? s.to : iso(addDays(1, parse(from))) }); },
  'guest-trip': el => tripModal(el.dataset.id),
  'stay-pay': el => stayPayModal(el.dataset.id), 'cash-up': el => cashModal(el.dataset.d),
  'mon': el => { ui.mon = el.dataset.k; render(); },
  'costs': el => costsModal(el.dataset.id), 'add-cost': el => addCostModal(el.dataset.id),
  'cost-off': el => { const t = T(), key = monthNow(), id = el.dataset.id; setBook(t, key, id, { extra: bookOf(t, key, id).extra.filter((_, i) => i !== Number(el.dataset.i)) }); commit(); toast('Purchase removed'); render(); },
  'ok-owner': el => { const t = T(), key = monthNow(), id = el.dataset.id, was = bookOf(t, key, id).ok, bad = monthChecks(t, key).filter(c => c.unit === id), run = () => { setBook(t, key, id, { ok: was ? null : nowTs() }); commit(); toast(was ? 'Statement opened again' : `${unitName(t, id)} approved`); const n = t.units[t.units.indexOf(unitOf(t, id)) + 1]; if (!was && n) go(`#/owner/${n.id}`); else render(); }; if (was || !bad.length) return run(); openModal({ title: 'Approve anyway?', body: `<ul class="plain">${bad.map(x => `<li>${ic('alert')}${esc(x.t)}</li>`).join('')}</ul>`, submit: 'Approve statement', onSubmit: run }); },
  'ok-all': el => { const t = T(), key = el.dataset.k, bad = new Set(monthChecks(t, key).map(x => x.unit)), list = t.units.filter(u => !bad.has(u.id) && !bookOf(t, key, u.id).ok); if (!list.length) { go('#/money/month/fix'); return; } list.forEach(u => setBook(t, key, u.id, { ok: nowTs() })); commit(); toast(`${plural(list.length, 'statement')} approved`); render(); },
  'pdf-owner': el => makeDoc(() => ownerPdf(T(), unitOf(T(), el.dataset.id), monthNow())),
  'xl-owner': el => { const t = T(), u = unitOf(t, el.dataset.id), key = monthNow(); writeXlsx(`${uName(u)} ${monthLabel(key, true)}.xlsx`, [ownerSheet(t, u, key)]); },
  'xl-owners': el => { const t = T(), key = el.dataset.k; writeXlsx(`Owner statements ${monthLabel(key, true)}.xlsx`, t.units.map(u => ownerSheet(t, u, key))); },
  'xl-month': el => monthXlsx(T(), el.dataset.k),
});
