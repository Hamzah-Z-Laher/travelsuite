'use strict';
/* ==========================================================================
   Travel Suite — Hotel rooms, car rental and shuttle (proof of concept)
   Plain HTML/CSS/JS. All data is DUMMY data stored in this browser only
   (localStorage). In the real product this moves to a backend + database.
   ========================================================================== */

const APP_NAME = 'Travel Suite';
const STORE_KEY = 'travelsuite-demo-v1';
const DATA_VERSION = 11; // bump when the dummy data changes shape
const SERVICE_INTERVAL = 15000;

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const money = n => (n < 0 ? '−R ' : 'R ') + num(Math.abs(n));
const moneyK = n => n >= 1000 ? 'R' + (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '') + 'k' : 'R' + Math.round(n);
const fmtKm = n => num(n) + ' km';
const sum = (arr, f) => arr.reduce((a, x) => a + (f ? f(x) : x), 0);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TODAY = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); })();
const addDays = (n, b = TODAY) => new Date(b.getFullYear(), b.getMonth(), b.getDate() + n);
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const TODAY_ISO = iso(TODAY);
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
// Dates always read dd/mm/yyyy
const fmtDate = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
// Day and month only, for tight places
const fmtShort = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const fmtTs = ts => (ts.length > 10 ? `${fmtDate(ts)}, ${ts.slice(11, 16)}` : fmtDate(ts));
const nowTs = () => { const d = new Date(); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const rel = s => {
  const n = diffDays(TODAY_ISO, s);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
};
const monthKey = s => s.slice(0, 7);
const CUR_MONTH = monthKey(TODAY_ISO);
const monthLabel = (k, long) => { const [y, m] = k.split('-').map(Number); return `${(long ? MONTHS_LONG : MONTHS)[m - 1]} ${y}`; };
const daysInMonth = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const lastMonths = n => Array.from({ length: n }, (_, i) => iso(new Date(TODAY.getFullYear(), TODAY.getMonth() - (n - 1 - i), 1)).slice(0, 7));
const maxS = (a, b) => (a > b ? a : b);
const minS = (a, b) => (a < b ? a : b);
const overlapDays = (aS, aE, bS, bE) => Math.max(0, diffDays(maxS(aS, bS), minS(aE, bE)));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const initials = name => String(name).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const maskId = id => id ? `${id.slice(0, 6)} •••• ${id.slice(-3)}` : '—';
const intlPhone = p => '27' + String(p).replace(/\D/g, '').replace(/^27/, '').replace(/^0/, '');

function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = p < 0 ? 0 : 255, f = Math.abs(p) / 100;
  r = Math.round((t - r) * f + r); g = Math.round((t - g) * f + g); b = Math.round((t - b) * f + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- icons (stroke icons, 24x24) ---------- */
const I = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  fuel: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  back: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  trend: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  swap: '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  id: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  bus: '<path d="M4 17V6a2 2 0 0 1 2-2h11a3 3 0 0 1 3 2.6l1 5.4v5h-2M9 17h6M4 17H3M4 11h16.5M10 4v7M15 4v7"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  sparkle: '<path d="m12 3 1.9 5.1a3 3 0 0 0 1.8 1.8L21 12l-5.3 2.1a3 3 0 0 0-1.8 1.8L12 21l-1.9-5.1a3 3 0 0 0-1.8-1.8L3 12l5.3-2.1a3 3 0 0 0 1.8-1.8z"/>',
  suite: '<path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><rect x="3.5" y="7" width="17" height="13" rx="3"/><path d="M9.5 10.3v2.2M14.5 10.3v2.2M9 15.4c1.7 1.6 4.3 1.6 6 0"/>',
  bag: '<rect x="4" y="7" width="16" height="13" rx="2.5"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M9 11v5M15 11v5"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v13"/>',
  minus: '<circle cx="12" cy="12" r="10"/><path d="M7.5 12h9"/>',
  signal: '<path d="m2 2 20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2-1.5M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5M12 20h.01"/>',
  bulb: '<path d="M9 18h6M10 22h4M15.1 14c.2-1 .6-1.700 1.400-2.500A5.800 5.800 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .2 2.200 1.500 3.500.7.7 1.200 1.500 1.400 2.500"/>',
  tv: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="m17 2-5 5-5-5"/>',
  drop: '<path d="M12 2.700s-7 7.300-7 12.300a7 7 0 0 0 14 0c0-5-7-12.300-7-12.300z"/>',
  snow: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9 4l3 3 3-3M9 20l3-3 3 3"/>',
  sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM5 19v2M19 19v2"/>',
  plug: '<path d="M12 22v-5M9 8V2M15 8V2M18 8v4a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8z"/>',
  shirt: '<path d="M20.400 3.500 16 2a4 4 0 0 1-8 0L3.600 3.500a2 2 0 0 0-1.300 2.200l.6 3.500a1 1 0 0 0 1 .8H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.100a1 1 0 0 0 1-.8l.6-3.500a2 2 0 0 0-1.300-2.200z"/>',
  ring: '<circle cx="12" cy="15" r="7"/><path d="m9 8-1.500-3L10 2h4l2.500 3L15 8"/>',
  more: '<circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/><circle cx="5" cy="12" r="1.300"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
};
const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[name] || ''}</svg>`;
const chip = (label, cls = 'grey') => `<span class="chip ${cls}">${esc(label)}</span>`;
const avatar = (name, size = '') => `<span class="avatar ${size}" style="--h:${hue(name)}">${esc(initials(name))}</span>`;

/* ---------- car illustration ---------- */
const BODIES = {
  sedan: {
    shell: 'M16 72 C14 62 18 56 30 54 L60 50 L84 32 C90 28 96 26 104 26 L140 26 C148 26 154 28 160 33 L180 50 C196 52 206 57 206 66 L206 72 C206 75 204 76 201 76 L182 76 A17 17 0 0 0 148 76 L72 76 A17 17 0 0 0 38 76 L20 76 C17 76 16 74 16 72 Z',
    windows: ['M90 50 L101 34 C103 31 106 30 110 30 L120 30 L120 50 Z', 'M126 30 L140 30 C146 30 150 32 154 36 L167 50 L126 50 Z'],
    door: 'M123 52 L123 74', line: 'M30 61 L200 61',
  },
  suv: {
    shell: 'M14 72 C12 60 13 46 17 34 C19 26 25 21 35 21 L148 21 C158 21 163 23 168 29 L186 48 C198 50 208 55 208 64 L208 72 C208 75 206 76 203 76 L182 76 A17 17 0 0 0 148 76 L72 76 A17 17 0 0 0 38 76 L18 76 C15 76 14 74 14 72 Z',
    windows: ['M24 46 L27 31 C28 27 31 25 35 25 L82 25 L82 46 Z', 'M88 25 L122 25 L122 46 L88 46 Z', 'M128 25 L148 25 C155 25 159 27 163 31 L176 46 L128 46 Z'],
    door: 'M125 48 L125 74 M85 48 L85 74', line: 'M18 58 L202 58', rail: 'M30 18 L150 18',
  },
  van: {
    shell: 'M12 72 L12 34 C12 24 18 18 30 18 L160 18 C172 18 180 24 186 34 L200 54 C206 56 210 60 210 66 L210 72 C210 75 208 76 205 76 L182 76 A17 17 0 0 0 148 76 L72 76 A17 17 0 0 0 38 76 L16 76 C13 76 12 75 12 72 Z',
    windows: ['M24 26 h30 v19 h-30 z', 'M62 26 h30 v19 h-30 z', 'M100 26 h30 v19 h-30 z', 'M138 26 h20 C166 26 172 30 176 36 L184 46 L138 46 Z'],
    door: 'M134 50 L134 74', line: 'M14 56 L206 56',
  },
};
BODIES.hatch = {
  shell: 'M18 72 C16 62 17 52 21 46 L33 31 C37 27 43 24 51 24 L132 24 C142 24 148 27 154 33 L176 50 C192 52 204 57 204 66 L204 72 C204 75 202 76 199 76 L182 76 A17 17 0 0 0 148 76 L72 76 A17 17 0 0 0 38 76 L22 76 C19 76 18 74 18 72 Z',
  windows: ['M33 48 L42 33 C45 29 49 28 54 28 L98 28 L98 48 Z', 'M104 28 L132 28 C140 28 145 30 149 34 L163 48 L104 48 Z'],
  door: 'M101 50 L101 74', line: 'M22 61 L198 61',
};
let gradSeq = 0;
function carSVG(v) {
  const g = 'cg' + (++gradSeq);
  const c = v.colourHex || '#9aa3b2';
  const b = BODIES[v.body] || BODIES.sedan;
  const wheel = x => `<g><circle cx="${x}" cy="76" r="13.5" fill="#0d0f14"/><circle cx="${x}" cy="76" r="8" fill="url(#${g}r)"/><circle cx="${x}" cy="76" r="2.6" fill="#2b313c"/></g>`;
  return `<svg class="car-svg" viewBox="0 0 220 96" aria-hidden="true">
    <defs>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, 14)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -22)}"/></linearGradient>
      <radialGradient id="${g}r"><stop offset="0" stop-color="#d6dbe4"/><stop offset="1" stop-color="#717a89"/></radialGradient>
      <linearGradient id="${g}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b4a6b"/><stop offset="1" stop-color="#0f1626"/></linearGradient>
    </defs>
    <ellipse cx="110" cy="90" rx="94" ry="4.5" fill="rgba(16,24,40,.16)"/>
    ${b.rail ? `<path d="${b.rail}" stroke="#20242c" stroke-width="3" stroke-linecap="round"/>` : ''}
    <path d="${b.shell}" fill="url(#${g})" stroke="rgba(0,0,0,.35)" stroke-width="1"/>
    ${b.windows.map(w => `<path d="${w}" fill="url(#${g}w)" stroke="rgba(255,255,255,.18)" stroke-width="1"/>`).join('')}
    <path d="${b.line}" stroke="rgba(255,255,255,.28)" stroke-width="1.2" fill="none"/>
    <path d="${b.door}" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>
    <path d="M${v.body === 'van' ? 200 : 194} 58 l10 3 l-1 4 l-10 -2 z" fill="#fff7d6"/>
    <rect x="${v.body === 'van' ? 12 : 15}" y="${v.body === 'van' ? 50 : 58}" width="6" height="7" rx="1.5" fill="#ef4444"/>
    ${wheel(55)}${wheel(165)}
  </svg>`;
}

const carPic = v => v.photo ? `<img src="${esc(v.photo)}" alt="" decoding="sync" ${v.photo.startsWith('data:') ? 'class="own"' : ''}>` : `<span class="nopic">${carSVG(v)}</span>`;

/* ==========================================================================
   DUMMY DATA
   ========================================================================== */
const COLOURS = { White: '#eef1f5', Silver: '#b9c1cc', Grey: '#7d8696', Black: '#2a2e35', Red: '#d9434b', Blue: '#3a6ad6', Navy: '#1f3a6e', Green: '#2f8f62', Orange: '#e07b2e', Gold: '#c9a24a' };

const SEED = {
  ismail: {
    id: 'ismail', code: 'ICH', name: "Ismail's Car Hire", owner: 'Ismail', city: 'Johannesburg', phone: '082 555 0142', seed: 4242,
    vehicles: [
      { make: 'Toyota', model: 'Corolla Quest', year: 2021, colour: 'White', plate: 'JK 42 PL GP', photo: 'img/corolla-quest.webp', body: 'sedan', type: 'rental', rate: 450, odo: 68200, licDays: 19, sinceService: 9100, insurance: 1150, loc: 'Sandton City, Sandton' },
      { make: 'Volkswagen', model: 'Polo Vivo', year: 2022, colour: 'Silver', plate: 'HT 18 ZW GP', photo: 'img/polo-vivo.webp', body: 'hatch', type: 'rental', rate: 420, odo: 41300, licDays: 133, sinceService: 7400, insurance: 1080, loc: 'Rosebank Mall, Rosebank' },
      { make: 'Suzuki', model: 'Swift', year: 2023, colour: 'Blue', plate: 'LM 07 RX GP', photo: 'img/swift.webp', demo: 'pickup-today', body: 'hatch', type: 'rental', rate: 380, odo: 21900, licDays: 241, sinceService: 4200, insurance: 960, loc: 'Mall of Africa, Midrand' },
      { make: 'Toyota', model: 'Fortuner', year: 2020, colour: 'Black', plate: 'FV 55 KD GP', photo: 'img/fortuner.webp', body: 'suv', type: 'rental', rate: 950, odo: 112400, licDays: 88, sinceService: 12800, insurance: 1890, loc: 'Fourways Mall, Fourways' },
      { make: 'Hyundai', model: 'Grand i10', year: 2022, colour: 'Grey', plate: 'KX 91 BN GP', photo: 'img/grand-i10.webp', demo: 'free', body: 'hatch', type: 'rental', rate: 350, odo: 35800, licDays: 302, sinceService: 14550, insurance: 890, loc: 'OR Tambo Airport, Kempton Park' },
    ],
    customers: [
      ['Thabo Nkosi', '072 418 9921', '14 Rivonia Rd, Sandton'],
      ['Lerato Mokoena', '083 227 4410', '22 Jan Smuts Ave, Rosebank'],
      ['Sipho Dlamini', '061 903 5512', '8 Main St, Midrand'],
      ['Ayesha Patel', '082 771 3049', '31 Oak Ave, Ferndale'],
      ['Johan van der Merwe', '079 355 1180', '5 Kingfisher Cres, Fourways'],
      ['Nomvula Khumalo', '076 612 0874', '17 Vilakazi St, Orlando West'],
      ['Kagiso Molefe', '084 190 6623', '40 Republic Rd, Randburg'],
      ['Fatima Essop', '073 508 2216', '9 Mint Rd, Fordsburg'],
      ['Pieter Botha', '071 244 7789', '3 Koppie St, Roodepoort', 'Returned vehicle 2 days late and has 3 unpaid traffic fines. Do not rent without approval.'],
      ['Zanele Mahlangu', '062 877 4301', '12 Bree St, Johannesburg CBD'],
    ],
    issues: [
      ['Dent on driver door', 'Client says it happened in a parking lot. Getting a panel beater quote.', 'high', 'open', 3800],
      ['Scratch on rear bumper', 'Not on the handover photos. Client agreed to cover the repair.', 'medium', 'open', 1200],
      ['Windscreen chip, passenger side', 'Small stone chip. Repair before it spreads.', 'low', 'open', 450],
      ['Cigarette smell inside', 'Smoking is not allowed. R500 cleaning fee charged.', 'medium', 'resolved', 500],
      ['Returned with quarter tank', 'Contract says full tank. Fuel charged to client.', 'low', 'resolved', 650],
    ],
  },
  mohammed: {
    id: 'mohammed', code: 'MSR', name: 'Mohammed Stays & Transport', owner: 'Mohammed', city: 'Johannesburg', phone: '083 555 0198', seed: 7777, hotel: 4242,
    vehicles: [
      { make: 'Toyota', model: 'Quantum 2.5 D-4D', year: 2019, colour: 'White', plate: 'JK 48 PL GP', photo: 'img/quantum.webp', body: 'van', type: 'shuttle', rate: 0, odo: 196000, licDays: 74, sinceService: 11200, insurance: 1650, loc: 'Rosebank, Johannesburg', seats: 14 },
      { make: 'Toyota', model: 'Corolla Cross', year: 2022, colour: 'Grey', plate: 'HN 27 TW GP', photo: 'img/corolla-cross.webp', body: 'suv', type: 'rental', rate: 650, odo: 47500, licDays: 160, sinceService: 6000, insurance: 1350, loc: 'Rosebank, Johannesburg' },
    ],
    customers: [
      ['Priya Naidoo', '083 664 2190', '12 Tyrwhitt Ave, Rosebank'],
      ['Sibusiso Zulu', '072 903 1147', '8 Jan Smuts Ave, Parktown North'],
      ['Ruan Pretorius', '082 410 7765', '31 Rivonia Rd, Sandton'],
      ['Yusuf Moosa', '076 288 5013', '5 Oxford Rd, Parkwood'],
      ['Nandi Ngcobo', '061 745 3388', '22 4th Ave, Parkhurst'],
    ],
    issues: [
      ['Kerbed front-left rim', 'Scuffed rim, not on the handover photos. Quote requested.', 'medium', 'open', 900],
      ['Sand all over the interior', 'Beach trip. Valet booked and charged to client.', 'low', 'resolved', 350],
    ],
  },
};
const ROUTES = [
  ['Rosebank', 'OR Tambo Airport', 30, 550], ['OR Tambo Airport', 'Rosebank', 30, 550], ['Rosebank', 'Sandton', 6, 180], ['Sandton', 'Rosebank', 6, 180],
  ['Rosebank', 'Melrose Arch', 5, 150], ['Rosebank', 'Lanseria Airport', 38, 650], ['Rosebank', 'Johannesburg CBD', 9, 220], ['Rosebank Gautrain', 'Parktown', 4, 120],
];
const SHUTTLE_CLIENTS = ['Walk-in', 'Apartment guest', 'Corporate account', 'Private booking', 'Airport transfer', 'Online booking'];
const OUT_NOTES = ['No new damage. Spare wheel & jack present.', 'Clean inside and out, full tank.', 'Existing scuff on rear bumper noted (see photo).', 'All good. Client walked around the car with us.', 'Tyres checked. Existing small chip on windscreen.'];
const IN_NOTES = ['Returned in good condition.', 'Returned slightly dirty, valet booked.', 'No new damage. Fuel topped up by client.', 'Returned on time, all good.', 'Small stone chip on bonnet, within fair wear.'];

function buildTenant(cfg) {
  const r = rng(cfg.seed);
  const pick = a => a[Math.floor(r() * a.length)];
  const between = (a, b) => a + Math.floor(r() * (b - a + 1));
  let n = 0;
  const id = p => `${p}${++n}`;
  const t = {
    id: cfg.id, code: cfg.code, name: cfg.name, owner: cfg.owner, city: cfg.city, phone: cfg.phone,
    vehicles: [], customers: [], rentals: [], inspections: [], contracts: [], issues: [], expenses: [], trips: [], blocks: [], activity: [], contractSeq: 0, units: [], stays: [], staff: [], jobs: [], lost: [], repairs: [], outbox: [], offline: {}, day: {},
  };

  cfg.customers.forEach(c => {
    const yy = between(70, 99), mm = between(1, 12), dd = between(1, 28);
    t.customers.push({
      id: id('c'), name: c[0], phone: c[1], email: c[0].toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
      idNumber: `${yy}${pad(mm)}${pad(dd)}${between(1000, 9999)}08${between(0, 9)}`,
      licence: `${between(1000, 9999)}0000${between(10000, 99999)}`,
      address: c[2], since: iso(addDays(-between(200, 700))), flagged: !!c[3], flagNote: c[3] || '', notes: '',
      docs: { id: true, licence: true, address: r() > 0.3 }, demo: true, licenceExpiry: iso(addDays(420 + t.customers.length * 137)),
    });
  });

  cfg.vehicles.forEach(v => {
    t.vehicles.push({
      id: id('v'), make: v.make, model: v.model, year: v.year, colour: v.colour, colourHex: COLOURS[v.colour], plate: v.plate, photo: v.photo, body: v.body,
      type: v.type, rate: v.rate, odometer: v.odo, licenceExpiry: iso(addDays(v.licDays)), insurance: v.insurance,
      location: v.loc, seats: v.seats || 5, vin: 'AHT' + Array.from({ length: 14 }, () => '0123456789ABCDEFGHJKLMNPRSTUVWXYZ'[between(0, 32)]).join(''),
      _since: v.sinceService, _demo: v.demo,
    });
  });

  const rentable = t.customers.filter(c => !c.flagged);
  for (const v of t.vehicles) {
    let odo = v.odometer - 14000 - between(0, 4000);
    if (v.type === 'rental') {
      let d = -178 + between(0, 6);
      while (d < 20) {
        const len = between(2, 9), now = d + len > 0;
        if (now && v._demo === 'free') break;
        const pickup = now && v._demo === 'pickup-today', s = pickup ? 0 : d, e = s + len;
        const c = pick(rentable);
        const status = e <= 0 ? 'completed' : s <= 0 && !pickup ? 'active' : 'upcoming';
        const kmDriven = len * between(70, 170);
        const created = Math.min(0, s - between(1, 5));
        const rent = {
          id: id('r'), vehicleId: v.id, customerId: c.id, start: iso(addDays(s)), end: iso(addDays(e)), rate: v.rate,
          startTime: pick(['09:00', '09:30', '10:00']), endTime: pick(['08:00', '08:30', '09:00']),
          status, odoOut: status === 'upcoming' ? null : odo, odoIn: null, fuelOut: 100, fuelIn: null, createdAt: iso(addDays(created)),
        };
        rent.total = len * v.rate;
        t.contractSeq++;
        const signed = status !== 'upcoming' || pickup || r() < 0.35;
        const base = rent.createdAt;
        const k = {
          id: id('k'), number: `${cfg.code}-${String(t.contractSeq).padStart(4, '0')}`, rentalId: rent.id,
          createdAt: `${base}T08:${pad(between(10, 50))}:00`, status: signed ? 'signed' : (r() < 0.6 ? 'sent' : 'draft'),
          sentAt: null, viewedAt: null, signedAt: null, signerName: c.name, signature: null, signerDevice: 'Mobile browser (WhatsApp link)',
        };
        if (k.status !== 'draft') k.sentAt = `${base}T09:${pad(between(0, 30))}:00`;
        if (signed) { k.viewedAt = `${base}T10:${pad(between(0, 20))}:00`; k.signedAt = `${base}T10:${pad(between(25, 59))}:00`; }
        rent.contractId = k.id;
        t.contracts.push(k);
        if (status !== 'upcoming') {
          t.inspections.push({ id: id('i'), vehicleId: v.id, rentalId: rent.id, type: 'out', date: rent.start, time: `${pad(between(9, 10))}:${pad(between(0, 59))}`, odo, fuel: 100, photos: [], notes: pick(OUT_NOTES), by: cfg.owner });
        }
        if (status === 'completed') {
          odo += kmDriven;
          rent.odoIn = odo; rent.fuelIn = pick([100, 100, 100, 75, 50]);
          t.inspections.push({ id: id('i'), vehicleId: v.id, rentalId: rent.id, type: 'in', date: rent.end, time: `${pad(between(7, 8))}:${pad(between(0, 59))}`, odo, fuel: rent.fuelIn, photos: [], notes: pick(IN_NOTES), by: cfg.owner });
        }
        t.rentals.push(rent);
        d = e + between(0, 4);
        if (status === 'upcoming') break;
      }
    } else {
      for (let d = -178; d <= 0; d++) {
        const date = addDays(d);
        if ((date.getDay() === 0 && r() < 0.6) || r() < 0.16) continue;
        const nTrips = d === 0 ? 1 : between(1, 3);
        const times = Array.from({ length: nTrips }, () => between(5, 19)).sort((a, b) => a - b);
        for (const h of times) {
          const rt = pick(ROUTES);
          const pax = between(1, 12);
          const tkm = rt[2] + between(-2, 5);
          t.trips.push({ id: id('t'), vehicleId: v.id, date: iso(date), time: `${pad(h)}:${pick(['00', '15', '30', '45'])}`, from: rt[0], to: rt[1], km: tkm, amount: rt[3] + (pax > 6 ? 200 : 0), pax, client: pick(SHUTTLE_CLIENTS), paid: r() > 0.08, method: ['Cash', 'EFT', 'Cash', 'Card'][(h + pax) % 4] });
          odo += tkm * 2;
        }
      }
    }
    v.odometer = odo;
    v.lastServiceOdo = odo - v._since;
    delete v._since;

    for (const key of lastMonths(6)) {
      const cur = key === CUR_MONTH;
      const maxDay = cur ? TODAY.getDate() : daysInMonth(key);
      const dt = dd => `${key}-${pad(Math.min(dd, maxDay))}`;
      const add = (date, category, amount, note) => t.expenses.push({ id: id('e'), vehicleId: v.id, date, category, amount, note });
      add(dt(1), 'Insurance', v.insurance, 'Monthly premium');
      add(dt(3), 'Tracker', 189, 'Tracking subscription');
      if (v.type === 'shuttle') add(dt(maxDay), 'Fuel', Math.round(between(5200, 7400) * (cur ? maxDay / daysInMonth(key) : 1)), 'Diesel, month total');
      if (r() < 0.22) add(dt(between(4, 26)), 'Service', between(2600, 4800), 'Minor service');
      if (r() < 0.12) add(dt(between(4, 26)), 'Tyres', between(2800, 5200), 'Tyre replacement');
      if (r() < 0.45) add(dt(between(4, 26)), 'Cleaning', between(250, 600), 'Valet between rentals');
    }
  }

  // give the flagged customer one older rental
  const flagged = t.customers.find(c => c.flagged);
  if (flagged) {
    const old = t.rentals.find(x => x.status === 'completed');
    if (old) { old.customerId = flagged.id; const k = t.contracts.find(x => x.id === old.contractId); if (k) k.signerName = flagged.name; }
  }

  // problems are reported when a car is returned
  const returns = t.rentals.filter(x => x.status === 'completed').sort((a, b) => b.end.localeCompare(a.end));
  cfg.issues.forEach(([title, desc, priority, status, cost], n) => {
    const r = returns[n * 2 + (status === 'resolved' ? 6 : 0)] || returns[n];
    const ins = t.inspections.find(i => i.rentalId === r.id && i.type === 'in');
    if (ins) ins.notes = title + '. ' + ins.notes;
    t.issues.push({ id: id('x'), vehicleId: r.vehicleId, rentalId: r.id, customerId: r.customerId, inspectionId: ins ? ins.id : null, title, description: desc, priority, status, createdAt: r.end, cost, resolvedAt: status === 'resolved' ? iso(addDays(2, parse(r.end))) : null });
  });
  t.vehicles.forEach(v => { if (v._demo === 'free') t.blocks.push({ id: id('b'), vehicleId: v.id, start: iso(addDays(6)), end: iso(addDays(8)), why: 'Service' }); delete v._demo; });

  // payments use their own random numbers, so the rest of the dummy data stays the same
  const pr = rng(cfg.seed + 31), how = () => ['EFT', 'EFT', 'Cash', 'Card'][Math.floor(pr() * 4)];
  const owing = returns.slice(1, 5).filter((x, i) => i % 3 === 0); // two recent rentals still owe money
  t.rentals.forEach(x => {
    x.payments = [];
    if (x.status === 'upcoming') return;
    const method = how(), k = t.contracts.find(y => y.id === x.contractId), ref = method === 'EFT' ? k.number : '', late = owing.indexOf(x);
    const amount = late === 0 ? 0 : late > 0 ? Math.round(x.total / 200) * 100 : x.total, moved = t.inspections.find(i => i.rentalId === x.id && i.type === 'out');
    if (amount) x.payments.push({ what: 'rental', amount, method, date: x.start, ref, at: `${x.start}T${moved ? moved.time : '09:30'}:00` });
  });
  if (cfg.hotel) buildStay(t, cfg.hotel);
  return t;
}

// saved photos of vehicles are kept in the img folder
function seedData() {
  return { version: DATA_VERSION, seededOn: TODAY_ISO, dirty: false, session: null, tenants: { ismail: buildTenant(SEED.ismail), mohammed: buildTenant(SEED.mohammed) } };
}

/* ---------- persistence ---------- */
function load() { try { const s = localStorage.getItem(STORE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
/* The data is shared by every open tab, so a supervisor's screen and a cleaner's phone
   can be shown next to each other. Who is signed in belongs to one tab. Opening
   index.html?as=nomsa signs that person in straight away, for the side-by-side demo. */
const AS = new URLSearchParams(location.search).get('as') || '', SESSION_KEY = 'travelsuite-session' + (AS && '-' + AS);
function save() { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(state.session)); localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, session: null })); return true; } catch (e) { return false; } }
let dataRev = 0; // goes up with every change, so lists worked out from the data are rebuilt
function commit() { dataRev++; state.dirty = true; if (!save()) toast('Storage is full. Changes will be kept for this session only.', 'error'); }

let state = null;
function boot() {
  let session = null; try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { /* ignore */ }
  state = load();
  if (!state || state.version !== DATA_VERSION || !state.dirty) { const keep = state && state.version === DATA_VERSION && state.seededOn === TODAY_ISO && Date.now() - state.made < 18e5; if (!keep) state = { ...seedData(), made: Date.now() }; }
  if (state.seededOn !== TODAY_ISO && state.dirty) newDay();
  state.session = session; if (!session && ACCOUNTS[AS]) state.session = { tenant: 'mohammed', mode: 'main', ...ACCOUNTS[AS] };
  save(); render();
}
// Work from an earlier day is kept, but the cleaning list starts empty
function newDay() { Object.values(state.tenants).forEach(t => { if (t.units.length && t.day.date !== TODAY_ISO) { t.jobs = []; t.outbox = []; t.offline = {}; t.day = {}; } }); state.seededOn = TODAY_ISO; }
/* Another tab saved something: take over its data without replacing the objects, so
   a form that is open keeps working on the right record. */
function sync(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) { const old = new Map(a.filter(x => x && x.id).map(x => [x.id, x])); a.splice(0, a.length, ...b.map(y => y && y.id && old.has(y.id) ? sync(old.get(y.id), y) : y)); return a; }
  Object.keys(a).forEach(k => { if (!(k in b)) delete a[k]; }); Object.keys(b).forEach(k => { const x = a[k], y = b[k]; a[k] = x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y) ? sync(x, y) : y; }); return a;
}
let stale = false;
const typing = () => !!$('.modal') || !!(document.activeElement && document.activeElement.matches('.page input, .page textarea, .page select'));
const refresh = () => { if (!stale || typing()) return; stale = false; render(); };
window.addEventListener('storage', e => { if (e.key !== STORE_KEY || !e.newValue || !state) return; const next = JSON.parse(e.newValue); if (next.version !== DATA_VERSION) return; delete next.session; const mine = state.session; delete state.session; sync(state, next); dataRev++; state.session = mine; stale = true; refresh(); });
document.addEventListener('focusout', () => setTimeout(refresh, 250));
setInterval(() => { if (state && state.session && ['day', 'staff'].includes(route().page)) stale = true; refresh(); }, 60000); // "4 min ago" stays right

try { document.documentElement.dataset.theme = localStorage.getItem('travelsuite-theme') || 'light'; } catch (e) { document.documentElement.dataset.theme = 'light'; }

const ui = { av: { from: TODAY_ISO, to: iso(addDays(3)) }, custQ: '', rVeh: 'all', rMonth: CUR_MONTH };

/* ---------- data accessors ---------- */
const T = () => state.tenants[state.session.tenant];
const veh = (t, id) => t.vehicles.find(v => v.id === id);
const cust = (t, id) => t.customers.find(c => c.id === id) || { name: 'Unknown', phone: '', id: '' };
/* Two parts: the apartments (mode "main") and Transport, which has the car rental
   and the shuttle. Vehicle pages only show vehicles from the side that is open. */
const RIDES = ['rental', 'shuttle'];
const mode = () => state.session.mode;
const hasMode = (t, m) => RIDES.includes(m) ? isRole('manager') && t.vehicles.some(v => v.type === m) : m === 'main' && t.units.length > 0;
const ride = t => RIDES.includes(state.session.ride) && hasMode(t, state.session.ride) ? state.session.ride : hasRentals(t) ? 'rental' : 'shuttle'; // the side of Transport used last
const everyCar = t => t.vehicles.filter(v => !RIDES.includes(mode()) || v.type === mode()); // includes vehicles that left the fleet
const ofType = (t, type) => t.vehicles.filter(v => v.type === type && !v.archived);
const fleet = t => everyCar(t).filter(v => !v.archived);
const hasRentals = t => t.vehicles.some(v => v.type === 'rental');
const hasShuttle = t => t.vehicles.some(v => v.type === 'shuttle');
const activeRental = (t, vid) => t.rentals.find(r => r.vehicleId === vid && r.status === 'active');
const nextRental = (t, vid) => t.rentals.filter(r => r.vehicleId === vid && r.status === 'upcoming').sort((a, b) => a.start.localeCompare(b.start))[0];
const vName = v => v ? `${v.make} ${v.model}` : '';

function vStatus(t, v) {
  if (v.type === 'shuttle') return { key: 'shuttle', label: 'In service', cls: 'green' };
  const a = activeRental(t, v.id);
  if (a) return a.end < TODAY_ISO ? { key: 'overdue', label: 'Overdue', cls: 'red' } : { key: 'rented', label: 'On rental', cls: 'blue' };
  if (v.archived) return { key: 'gone', label: 'No longer in fleet', cls: 'grey' };
  const b = blockedNow(t, v.id);
  if (b) return { key: 'blocked', label: b.why, cls: 'grey' };
  return { key: 'available', label: 'Available', cls: 'green' };
}
const K_STATUS = { draft: ['Unsigned', 'amber'], sent: ['Awaiting signature', 'amber'], signed: ['Signed', 'green'] };
const R_STATUS = { upcoming: ['Booked', 'violet'], active: ['On rental', 'blue'], completed: ['Completed', 'grey'], cancelled: ['Cancelled', 'grey'] };
const P_CLS = { high: 'red', medium: 'amber', low: 'blue' };

/* ---------- Cartrack (dummy) ----------
   In the real build this comes from the Cartrack API. Here it is generated
   from the vehicle id so it stays the same between refreshes. */
const PLACES = {
  Johannesburg: [['Sandton City', 58, 32], ['Rosebank', 44, 54], ['Midrand, N1 North', 62, 14], ['Fourways', 30, 22], ['OR Tambo Airport', 84, 56], ['Soweto', 18, 74], ['Randburg', 34, 38], ['Melrose Arch', 64, 68]],
  Durban: [['King Shaka Airport', 70, 12], ['Umhlanga Rocks', 62, 34], ['Gateway, Umhlanga', 54, 30], ['Durban CBD', 48, 66], ['Westville', 28, 58], ['Ballito', 80, 6], ['uShaka Marine World', 54, 78]],
};
function tracker(t, v) {
  const r = rng(hue(v.id + v.plate) * 97 + TODAY.getDate());
  const pick = a => a[Math.floor(r() * a.length)];
  const places = PLACES[t.city] || PLACES.Johannesburg;
  const a = activeRental(t, v.id);
  const busy = !!a || v.type === 'shuttle';
  const hr = new Date().getHours();
  const moving = busy && hr >= 6 && hr <= 21 && r() < 0.55;
  const idx = Math.max(0, t.vehicles.indexOf(v));
  const p = places[(idx * 3 + TODAY.getDate()) % places.length]; // every car gets its own spot
  const daysOut = a ? Math.max(0, diffDays(a.start, TODAY_ISO)) : 0;
  const odometer = v.odometer + (a ? daysOut * (70 + Math.floor(r() * 80)) : 0);
  const kmToday = busy ? 12 + Math.floor(r() * 140) : 0;
  const events = [];
  if (a && r() < 0.55) events.push({ icon: 'gauge', cls: 'red', t: `Speeding: ${118 + Math.floor(r() * 30)} km/h`, s: 'N1 · 120 zone', when: 'Yesterday, 17:42' });
  if (a && r() < 0.35) events.push({ icon: 'pin', cls: 'amber', t: `Left ${t.city === 'Durban' ? 'KwaZulu-Natal' : 'Gauteng'}`, s: 'Geofence alert', when: 'Today, 07:15' });
  if (busy && r() < 0.4) events.push({ icon: 'alert', cls: 'amber', t: 'Harsh braking', s: p[0], when: 'Today, 08:03' });
  if (!busy) events.push({ icon: 'check', cls: 'green', t: 'Parked at base', s: 'Ignition off since return', when: 'Today' });
  const trips = busy ? Array.from({ length: 2 + Math.floor(r() * 2) }, (_, n) => { const from = pick(places), to = pick(places); const h = 7 + n * 4 + Math.floor(r() * 3); return { from: from[0], to: to[0], start: `${pad(h)}:${pad(Math.floor(r() * 60))}`, km: 6 + Math.floor(r() * 40), max: 60 + Math.floor(r() * 65) }; }) : [];
  return { place: p[0], x: Math.min(94, Math.max(6, p[1] + (idx % 3 - 1) * 4)), y: Math.min(90, Math.max(8, p[2] + (idx % 2 ? 5 : -3))), moving, speed: moving ? 40 + Math.floor(r() * 70) : 0, ignition: moving, updated: 1 + Math.floor(r() * 4), odometer, kmToday, events, trips, battery: (12.4 + r() * 0.4).toFixed(1) };
}
function trackerMap(t, list, big) {
  return `<div class="map ${big ? 'big' : ''}">${list.map(({ v, tr }) => `<a class="mpin ${tr.moving ? 'moving' : ''}" href="#/car/${v.id}/tracker" aria-label="${esc(vName(v))}" style="left:${tr.x}%;top:${tr.y}%"><span class="mdot"></span>${big ? `<span class="mlabel">${esc(v.model)}</span>` : ''}</a>`).join('')}</div>`;
}

/* ---------- metrics (reports) ---------- */
function metrics(t, vid, key) {
  const vs = vid === 'all' ? everyCar(t) : t.vehicles.filter(v => v.id === vid);
  const [y, m] = key.split('-').map(Number);
  const mStart = `${key}-01`;
  const cur = key === CUR_MONTH;
  const mEndEx = cur ? iso(addDays(1)) : iso(new Date(y, m, 1));
  const periodDays = cur ? TODAY.getDate() : daysInMonth(key);
  const out = { income: 0, expenses: 0, km: 0, daysRented: 0, trips: 0, rentals: 0, cap: 0, periodDays };
  for (const v of vs) {
    if (v.type === 'rental') {
      out.cap += periodDays;
      for (const r of t.rentals) {
        if (r.vehicleId !== v.id || ['upcoming', 'cancelled'].includes(r.status)) continue;
        out.income += sum((r.charges || []).filter(x => monthKey(x.date) === key), x => x.amount);
        const ov = overlapDays(r.start, r.end, mStart, mEndEx);
        if (ov > 0) { out.daysRented += ov; out.income += ov * r.rate; out.rentals++; }
        if (r.status === 'completed' && r.odoIn != null && monthKey(r.end) === key) out.km += r.odoIn - r.odoOut;
      }
    } else {
      for (const tr of t.trips) if (tr.vehicleId === v.id && monthKey(tr.date) === key) { out.income += tr.amount; out.km += tr.km * 2; out.trips++; }
    }
    out.expenses += sum(t.expenses.filter(e => e.vehicleId === v.id && monthKey(e.date) === key), e => e.amount);
  }
  out.profit = out.income - out.expenses;
  out.util = out.cap ? out.daysRented / out.cap : null;
  return out;
}


/* ==========================================================================
   SHELL & ROUTER
   ========================================================================== */
const NAV = {
  main: [['day', 'Today', 'home'], ['units', 'Units', 'bed'], ['staff', 'Staff', 'users'], ['money', 'Finance', 'wallet']],
  supervisor: [['day', 'Today', 'home'], ['units', 'Units', 'bed'], ['staff', 'Staff', 'users']],
  rental: [['home', 'Home', 'home'], ['bookings', 'Bookings', 'calendar'], ['history', 'History', 'clock'], ['cars', 'Vehicles', 'car'], ['customers', 'Clients', 'users']],
  shuttle: [['home', 'Home', 'home'], ['trips', 'Trips', 'route'], ['cars', 'Shuttle', 'bus']],
};
const NAV_PARENT = { car: 'cars', map: 'cars', problems: 'cars', booking: 'bookings', customer: 'customers', unit: 'units', check: 'day', owner: 'money', bill: 'units', person: 'staff' };
const DEEP = ['car', 'booking', 'customer', 'unit', 'check', 'owner', 'bill', 'person'];
const BOSS_ONLY = ['money', 'owner', 'bill']; // supervisors do not see money
const navNow = () => RIDES.includes(mode()) ? NAV[mode()] : isRole('supervisor') ? NAV.supervisor : NAV.main;
const homeOf = () => RIDES.includes(mode()) ? 'home' : 'day';
const SIDES = [['rental', 'Car rental', 'car'], ['shuttle', 'Shuttle', 'bus']];
// Pages that live in one area. Opening one from somewhere else switches to that area.
const OWNER = { history: 'rental', bookings: 'rental', booking: 'rental', trips: 'shuttle' };
['day', 'units', 'staff', 'money', 'unit', 'check', 'owner', 'bill', 'person'].forEach(k => { OWNER[k] = 'main'; });
function modeFor(t, p, id) {
  const v = p === 'car' && veh(t, id); if (v) return v.type; if (OWNER[p]) return OWNER[p];
  if (['cars', 'map', 'problems', 'reports'].includes(p) && !RIDES.includes(mode())) return ride(t);
  return ['customers', 'customer'].includes(p) ? 'rental' : mode();
}
// Every visited address remembers its area, so Back returns to the right one
const trail = []; let step = 0;
const remember = () => { const h = history.state; if (h && h.i != null) step = h.i; else step++; trail[step] = location.hash; try { history.replaceState({ i: step, m: mode() }, ''); } catch (e) { /* ignore */ } };
const forget = () => { try { history.replaceState(null, ''); } catch (e) { /* ignore */ } };
function setMode(m) { state.session.mode = m; if (RIDES.includes(m)) state.session.ride = m; }

// #/page/id/tab
function route() {
  const [page = '', id = '', tab = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { page: page || 'home', id: decodeURIComponent(id), tab };
}

/* ---------- motion ----------
   Each kind of move looks different, so it shows where you went:
   side  another item in the nav: content glides in from that side
   open  into one car, booking or client: its picture grows into the page
   back  out again: the picture shrinks back into its row
   tab   inside a page: only the part under the tabs moves */
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// A soft spring: quick start, then it settles with almost no bounce
const SPRING = CSS.supports('transition-timing-function', 'linear(0, 1)')
  ? `linear(${Array.from({ length: 31 }, (_, i) => { const x = i / 30; return i === 30 ? 1 : (1 - Math.exp(-7 * x) * Math.cos(4 * x)).toFixed(3); }).join(', ')})` : 'cubic-bezier(.2, .9, .3, 1)';
document.documentElement.style.setProperty('--spring', SPRING);

// Number the parts of a page so CSS can bring them in one after the other
function cascade(el) {
  if (reduceMotion()) return;
  $$(':scope > *', el).forEach((x, i) => x.style.setProperty('--i', Math.min(i, 7)));
  $$('.list, .car-grid, .problem-grid, .stats, .ready, .acts, .facts, .av-list', el).forEach(l => [...l.children].slice(0, 10).forEach((x, i) => { x.style.setProperty('--n', i); x.classList.add('item'); }));
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
}
/* A page that just opened: figures count up, and squares and bookings arrive one after
   the other. The class is removed again, so filtering or typing does not replay it. */
/* Opening Apartments, Car rental or Shuttle shows the outline of the page for a
   moment, as the live system will while it loads. Not shown to people who ask for
   less motion. */
function loadPart() {
  if (reduceMotion()) return; ui.loading = true; clearTimeout(loadPart.t);
  loadPart.t = setTimeout(() => { ui.loading = false; last.key = 'loading'; render(); }, 1200);
}
function skeleton(m) {
  const line = (w, h = 12) => `<i class="sk" style="width:${w};height:${h}px"></i>`, rows = n => Array.from({ length: n }, (_, i) => `<div class="sk-row"><i class="sk sk-ic"></i><span>${line(`${62 - i * 7}%`)}${line(`${38 + i * 5}%`, 10)}</span>${line('56px', 12)}</div>`).join('');
  return { title: '', bare: true, html: `<div class="skel" aria-busy="true" aria-label="Loading"><div class="sk sk-banner"></div><div class="sk-acts">${'<i class="sk sk-act"></i>'.repeat(4)}</div>
    <div class="cols ${m === 'main' ? 'clean' : 'home'}"><div class="card sk-card">${line('34%', 16)}${rows(5)}</div><div class="card sk-card">${line('40%', 16)}${rows(m === 'main' ? 5 : 3)}</div></div></div>` };
}
function settle(el) {
  $$('.sq', el).forEach((x, i) => x.style.setProperty('--n', Math.min(i, 50)));
  $$('.cal-row', el).forEach((r, i) => $$('.bk', r).forEach(b => b.style.setProperty('--n', Math.min(i, 24))));
  el.classList.add('fresh'); clearTimeout(settle.t); settle.t = setTimeout(() => el.classList.remove('fresh'), 1400);
  $$('.stat b, .w-stats b, .big-n b, .counts b, .meter > b', el).forEach(b => {
    if (b.dataset.count != null || b.children.length) return;
    const m = /^(\D*?)(\d{1,3}(?: \d{3})+|\d+)((?:\.\d+)?)(.*)$/.exec(b.textContent), target = m ? Number(m[2].replace(/ /g, '')) : 0; if (!target) return;
    const t0 = performance.now(), step = now => { const p = Math.min(1, (now - t0) / 650); b.textContent = m[1] + num(target * (1 - Math.pow(1 - p, 4))) + (p < 1 ? '' : m[3]) + m[4]; if (p < 1 && b.isConnected) requestAnimationFrame(step); };
    b.textContent = m[1] + '0' + m[4]; requestAnimationFrame(step);
  });
}
function countUp(el) {
  const target = Number(el.dataset.count) || 0, t0 = performance.now();
  const step = now => { const p = Math.min(1, Math.max(0, now - t0) / 520); el.textContent = money(target * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* Pill switcher: main nav, Rentals/Shuttle and all tabs. The highlight belongs to
   the active item. After a redraw it starts from where it was and springs across,
   and the icons and labels glide to their new places with it. */
function pills(key, items, active, cls = '') {
  return `<div class="pills ${cls}" data-pill="${key}" style="--n:${items.length}">${items.map(x =>
    `<a ${x.href ? `href="${x.href}"` : `href="#" data-action="${x.action}" data-v="${x.k}"`} data-k="${x.k}" aria-label="${esc(x.label)}${x.n ? `, ${x.n}` : ''}" class="${x.k === active ? 'on' : ''}" ${x.k === active ? 'aria-current="true"' : ''}>${x.icon ? ic(x.icon) : ''}<span>${esc(x.label)}</span>${x.n ? `<em>${x.n}</em>` : ''}</a>`).join('')}</div>`;
}
function readPills() {
  const out = {};
  $$('[data-pill]').forEach(p => {
    const on = $('a.on', p), x0 = p.getBoundingClientRect().left, box = on && getComputedStyle(on, '::before'), kids = {};
    $$('a', p).forEach(a => [...a.children].forEach(c => { const r = c.getBoundingClientRect(); if (r.width) kids[a.dataset.k + c.tagName] = r.left - x0; }));
    out[p.dataset.pill] = { i: on ? $$('a', p).indexOf(on) : -1, left: on ? on.offsetLeft + (parseFloat(box.left) || 0) : null, width: on ? parseFloat(box.width) : 0, kids };
  });
  return out;
}
function slidePills(prev) {
  if (reduceMotion()) return;
  $$('[data-pill]').forEach(p => {
    const was = prev[p.dataset.pill], on = $('a.on', p); if (!was) return;
    const x0 = p.getBoundingClientRect().left, opts = { duration: 440, easing: SPRING };
    if (on && was.left != null && Math.abs(was.left - on.offsetLeft) + Math.abs(was.width - on.offsetWidth) > 1)
      on.animate([{ left: `${was.left - on.offsetLeft}px`, width: `${was.width}px` }, { left: '0px', width: `${on.offsetWidth}px` }], { ...opts, pseudoElement: '::before' });
    $$('a', p).forEach(a => [...a.children].forEach(c => {
      const r = c.getBoundingClientRect(); if (!r.width) return;
      const old = was.kids[a.dataset.k + c.tagName], dx = old == null ? 0 : old - (r.left - x0);
      if (old == null) c.animate([{ opacity: 0, transform: 'translateX(-5px)' }, { opacity: 0, transform: 'translateX(-5px)', offset: .25 }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      else if (Math.abs(dx) > .5) c.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], opts);
    }));
  });
}

let last = { key: null, nav: 0, deep: false }, tapped = null;
const scrolls = {};
const baseOf = hash => hash.split('/').slice(0, 3).join('/'); // '#/car/v1/photos' -> '#/car/v1'

/* Draw the page for the new address. Where the browser supports it, a view
   transition connects the old and new page, otherwise the page is just redrawn. */
function navigate() {
  closeModal();
  const { page, id } = route(), deep = DEEP.includes(page);
  const same = deep === last.deep && (deep ? last.page === page && last.id === id : (NAV_PARENT[page] || page) === last.parent);
  if (last.hash != null) scrolls[last.hash] = window.scrollY;
  if (same || !document.startViewTransition || reduceMotion() || document.hidden || page === 'sign' || !$('.page')) { render(); return; }
  const picOf = el => el && (el.querySelector('img') || el.querySelector('.nopic')), seen = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight ? el : null; };
  const from = seen(deep ? tapped && tapped.isConnected ? tapped : null : picOf($('.hero-pic'))), was = last.hash || ''; tapped = null;
  if (from) from.style.viewTransitionName = 'car-pic';
  let to = null;
  const vt = document.startViewTransition(() => {
    if (from) from.style.viewTransitionName = '';
    render();
    to = seen(deep ? picOf($('.hero-pic')) : picOf($$('.page a[href]').find(a => baseOf(a.getAttribute('href')) === baseOf(was) && picOf(a) && seen(a))));
    if (from && to) to.style.viewTransitionName = 'car-pic';
  });
  const done = () => { if (to) to.style.viewTransitionName = ''; };
  vt.ready.catch(() => {}); vt.finished.then(done, done);
}

function render() {
  const { page, id, tab } = route(), root = document.documentElement;
  document.body.classList.remove('print-paper');
  if (page === 'sign') { trail.length = 0; delete root.dataset.mode; return renderSign(id); }
  if (!state.session || !state.tenants[state.session.tenant]) { delete root.dataset.mode; delete root.dataset.role; last = { key: null, nav: 0, deep: false }; return renderLogin(); }
  const t = T();
  const was = history.state && history.state.m; if (was && NAV[was] && was !== mode()) setMode(was);
  if (!NAV[mode()] || !hasMode(t, mode())) setMode(hasMode(t, 'main') ? 'main' : ride(t));
  if (isRole('cleaner')) { delete root.dataset.mode; root.dataset.role = 'cleaner'; last = { key: null, nav: 0, deep: false }; renderCleaner(t); return; }
  root.dataset.role = state.session.role;

  let p = PAGES[page] ? page : 'home';
  const need = modeFor(t, p, id);
  if (need !== mode()) { if (hasMode(t, need)) { setMode(need); save(); } else p = 'home'; }
  if (mode() === 'main' && p === 'home' || isRole('supervisor') && BOSS_ONLY.includes(p)) p = 'day';
  remember(); root.dataset.mode = mode();

  // keep a history search while opening its results, start fresh from anywhere else
  if (p === 'history' && !ui.keepSearch && !['history', 'booking'].includes(last.page)) ui.h = { ...NO_FILTER };
  ui.keepSearch = false;
  // Back from a rental returns to the page it was opened from
  if (p === 'booking' && last.page !== 'booking') ui.back = ['history', 'customer', 'car', 'bookings', 'home', 'bill'].includes(last.page) ? last.hash : '';
  if (p === 'unit' && !['unit', 'check', 'owner', 'bill', 'booking'].includes(last.page)) ui.unitBack = NAV.main.some(n => n[0] === last.page) ? last.hash : '';
  if (p === 'customer' && !['customer', 'booking', 'car'].includes(last.page)) ui.custBack = ['customers', 'unit'].includes(last.page) ? last.hash : '';

  const out = ui.loading ? skeleton(mode()) : PAGES[p](t, id, tab);
  const deep = DEEP.includes(p), key = `${mode()}/${p}/${deep ? id : ''}`, past = p === 'booking' && ['completed', 'cancelled'].includes((bookingOf(t, id) || {}).status);
  const navKey = past ? 'history' : NAV_PARENT[p] || p, parent = NAV_PARENT[p] || p, nav = navNow().findIndex(n => n[0] === navKey);
  const moved = key !== last.key, first = last.key === null, back = !first && (last.deep && !deep || last.deep && location.hash === last.from);
  const prev = readPills(), n = alertsFor(t).length;
  document.body.classList.toggle('nav-moved', moved && !first); // the menu highlight grows in only when the page changes
  $('#app').innerHTML = shell(t, navKey, out, n);
  slidePills(prev);
  if (first && n) $('.ring-me').classList.add('ring');

  const el = $('.page'), tabs = $('.tabs', el), tabWas = tabs && prev[tabs.dataset.pill];
  const tabNow = tabs ? $$('a', tabs).findIndex(a => a.classList.contains('on')) : -1, tabMove = !first && tabWas && tabWas.i !== tabNow && (!moved || !deep && !last.deep);
  const move = first ? 'first' : tabMove ? 'tab' : !moved ? '' : back ? 'back' : deep ? 'open' : 'side';
  if (move && !reduceMotion()) {
    el.dataset.move = move;
    if (move === 'tab') { const dx = Math.sign(tabNow - tabWas.i) * 14; let x = tabs, i = 0; while ((x = x.nextElementSibling)) { x.style.setProperty('--dx', `${dx}px`); x.style.setProperty('--i', i++); x.classList.add('tab-in'); } }
    else { el.style.setProperty('--dx', `${(nav >= last.nav ? 1 : -1) * 16}px`); cascade(el); $$('[data-count]', el).forEach(countUp); settle(el); }
  }
  if (moved && move !== 'tab') window.scrollTo(0, back && scrolls[location.hash] || 0);
  if (!moved || location.hash !== last.hash) last = { key, nav, deep, page: p, id, parent, hash: location.hash, from: location.hash === last.hash ? last.from : last.hash };
  if (out.after) out.after();
}

function alertsPanel(t) {
  return `<div class="menu alerts" id="alerts"><div class="menu-h"><b>Notifications</b></div>${alertsFor(t).map(x => `<a class="row" href="${x.go}" ${x.m ? `data-m="${x.m}"` : ''} ${x.act ? `data-action="${x.act}"` : ''}><span class="ricon ${x.cls}">${ic(x.icon)}</span><span class="grow"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></a>`).join('') || empty('check', 'You have no notifications.')}</div>`;
}
/* The three parts of the business: Apartments, Car rental and Shuttle. The switch is in the
   top bar on a computer and at the top of the page on a phone. A red number shows what
   waits in a part that is not open. */
function modeSwitch(t, where) {
  const list = [['main', 'Apartments', 'bed'], ['rental', 'Car rental', 'car'], ['shuttle', 'Shuttle', 'bus']].filter(([k]) => hasMode(t, k));
  if (list.length < 2) return '';
  return `<div class="modes ${where}">${pills('modes-' + where, list.map(([k, label, icon]) => ({ k, label, icon, action: 'mode', n: k === mode() ? 0 : inMode(k, () => alertsFor(t)).length })), mode(), 'modes-p')}</div>`;
}
// A slim menu: icons with short names. Cars and shuttle show both sides in one list.
function sidebar(t, navKey) {
  // Cars and shuttle: only the pages of the side that is open. The toggle at the top changes side.
  const rides = RIDES.includes(mode()), items = rides ? [...NAV[mode()].map(([k, label, icon]) => [k, k === 'home' ? 'Overview' : k === 'cars' ? (mode() === 'shuttle' ? 'Vehicle' : 'Cars') : label, k === 'home' ? 'dashboard' : icon]), '-', ['reports', 'Reports', 'chart']] : navNow();
  const link = ([k, label, icon, m]) => { const on = navKey === k; return `<a href="#/${k}" ${m ? `data-m="${m}"` : ''} class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span></a>`; };
  return `<aside class="sidebar rail" aria-label="Menu"><a class="brand" href="#/${homeOf()}" aria-label="${APP_NAME}">${ic('suite')}<b>Travel<br>Suite</b></a>${items.map(x => x === '-' ? '<hr>' : link(x)).join('')}</aside>`;
}
const ROLE_NAME = { manager: 'Manager', supervisor: 'Supervisor', cleaner: 'Cleaner' };
function shell(t, navKey, out, n) {
  const dark = document.documentElement.dataset.theme === 'dark', who = me(t).name;
  return `
  ${sidebar(t, navKey)}
  <header class="top">
    ${modeSwitch(t, 'in-top')}<b class="top-name">${ic('suite')}${APP_NAME}</b>
    <button class="find" data-action="search">${ic('search')}<span>${RIDES.includes(mode()) ? 'Search clients, vehicles or trips' : 'Search units, guests or staff'}</span></button>
    <div class="top-right">
      <button class="bell find-sm" data-action="search" aria-label="Search">${ic('search')}</button>
      <div class="pop-wrap"><button class="bell ring-me" data-action="pop" data-pop="alerts" aria-label="${n ? plural(n, 'notification') : 'No notifications'}">${ic('bell')}${n ? `<em>${n}</em>` : ''}</button>${alertsPanel(t)}</div>
      <div class="pop-wrap"><button class="acct-btn" data-action="pop" data-pop="menu" aria-label="Account menu">${avatar(who)}<span><b>${esc(who)}</b><small>${ROLE_NAME[state.session.role]}</small></span></button>
        <div class="menu" id="menu"><div class="menu-h"><b>${esc(t.name)}</b><small>${esc(who)} · Demo</small></div>
          ${RIDES.includes(mode()) ? `<a href="#/reports">${ic('chart')}Reports</a>` : ''}
          <button data-action="toggle-theme">${ic(dark ? 'sun' : 'moon')}${dark ? 'Light mode' : 'Dark mode'}</button>
          <a href="demo.html" target="_blank" rel="noopener">${ic('phone')}Supervisor and phone demo</a>
          <button data-action="reset-demo">${ic('refresh')}Reset demo data</button>
          <button data-action="credits">${ic('image')}Photo credits</button>
          <button data-action="logout">${ic('logout')}Sign out</button></div></div>
    </div>
  </header>
  <nav class="nav" aria-label="Main">${pills('nav-' + mode(), navNow().map(([k, label, icon]) => ({ k, label, icon, href: '#/' + k })), navKey, 'main-nav')}</nav>
  <main class="page">
    ${out.back ? '' : modeSwitch(t, 'in-page')}
    ${out.bare ? '' : `<div class="page-head"><div class="grow">${out.back ? `<a class="back" href="${out.back}">${ic('back')}Back</a>` : ''}<h1>${esc(out.title)}</h1>${out.sub ? `<p>${esc(out.sub)}</p>` : ''}</div>${out.action ? `<div class="head-acts">${out.action}</div>` : ''}</div>`}
    ${out.html}
  </main>`;
}

/* ==========================================================================
   PAGES
   ========================================================================== */
const PAGES = {};
const empty = (icon, text, extra = '') => `<div class="empty">${ic(icon)}<span>${text}</span>${extra}</div>`;
const thumb = v => `<span class="thumb-car">${carPic(v)}</span>`;
// Information as tiles: [icon, label, value, class]
const facts = items => `<div class="facts">${items.filter(Boolean).map(([icon, label, value, cls = '']) => `<div class="fact ${cls}"><span class="fact-ic">${ic(icon)}</span><span><small>${label}</small><b>${value}</b></span></div>`).join('')}</div>`;
const period = (a, b, days, unit = 'day') => `<div class="period">${[a, b].map(([label, d, time]) => `<div><small>${label}</small><b>${fmtDate(d)}</b><span>${DAY3[parse(d).getDay()]}${time ? `, ${time}` : ''}</span></div>`).join(`<div class="period-mid"><em>${plural(days, unit)}</em></div>`)}</div>`;
const plate = v => `<span class="plate">${esc(v.plate)}</span>`;
const bigBtn = (action, icon, label, sub, attrs = '') => `<button class="qa" data-action="${action}" ${attrs}><span class="qa-ic">${ic(icon)}</span><span><b>${label}</b><small>${sub}</small></span></button>`;
const bookingOf = (t, id) => t.rentals.find(r => r.id === id);
const contractOf = (t, r) => t.contracts.find(k => k.id === r.contractId);
const openProblems = t => t.issues.filter(i => i.status !== 'resolved' && fleet(t).some(v => v.id === i.vehicleId));
// bookings that can be handed over now: not while the car is still out with someone else
const toHandOver = t => t.rentals.filter(r => r.status === 'upcoming' && r.end > TODAY_ISO && !activeRental(t, r.vehicleId)).sort((a, b) => a.start.localeCompare(b.start));
const toReturn = t => t.rentals.filter(r => r.status === 'active').sort((a, b) => a.end.localeCompare(b.end));

const speeding = (t, v) => tracker(t, v).events.find(e => e.icon === 'gauge');

function vehicleAlerts(t) {
  const out = [], n = openProblems(t).length;
  const owe = mode() === 'rental' ? payingClients(t) : [];
  if (mode() === 'rental') {
    const name = r => `${cust(t, r.customerId).name}, ${veh(t, r.vehicleId).model}`;
    t.rentals.filter(isLate).forEach(r => out.push({ cls: 'red', icon: 'flag', t: `Return overdue by ${plural(diffDays(r.end, TODAY_ISO), 'day')}`, s: name(r), go: `#/booking/${r.id}` }));
    t.rentals.filter(r => r.status === 'upcoming' && r.start < TODAY_ISO).forEach(r => out.push({ cls: 'red', icon: 'key', t: 'Vehicle not collected', s: name(r), go: `#/booking/${r.id}` }));
  }
  if (owe.length) out.push({ cls: 'red', icon: 'wallet', t: `${money(sum(owe, rentalOwed))} outstanding`, s: owe.map(r => cust(t, r.customerId).name).join(', '), go: '#/history', act: 'owed' });
  const docs = mode() === 'rental' ? t.rentals.filter(r => outstanding(t, r).length) : [];
  if (docs.length) out.push({ cls: 'amber', icon: 'id', t: 'Required documents outstanding', s: [...new Set(docs.map(r => cust(t, r.customerId).name))].join(', '), go: docs.length === 1 ? `#/booking/${docs[0].id}` : '#/bookings/upcoming' });
  if (n) out.push({ cls: 'red', icon: 'alert', t: `${plural(n, 'vehicle issue')} to resolve`, s: 'Reported at return', go: '#/problems' });
  fleet(t).forEach(v => {
    const dl = diffDays(TODAY_ISO, v.licenceExpiry), ns = v.lastServiceOdo + SERVICE_INTERVAL - v.odometer;
    if (dl <= 45) out.push({ cls: dl <= 21 ? 'red' : 'amber', icon: 'id', t: `Licence disc ${dl < 0 ? 'expired' : 'expires'} ${rel(v.licenceExpiry)}`, s: vName(v), go: `#/car/${v.id}` });
    if (ns <= 1500) out.push({ cls: ns <= 500 ? 'red' : 'amber', icon: 'wrench', t: ns <= 0 ? 'Service overdue' : `Service due in ${fmtKm(ns)}`, s: vName(v), go: `#/car/${v.id}` });
  });
  const fast = fleet(t).filter(v => speeding(t, v));
  if (fast.length) out.push({ cls: 'amber', icon: 'gauge', t: fast.length === 1 ? speeding(t, fast[0]).t : `${fast.length} vehicles exceeded the speed limit`, s: fast.map(v => v.model).join(', '), go: fast.length === 1 ? `#/car/${fast[0].id}/tracker` : '#/map' });
  return out;
}
const greeting = t => { const h = new Date().getHours(); return `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${t.owner}`; };

PAGES.home = t => ({ shuttle: shuttleHome, rental: rentalHome })[mode()](t);

const act = (action, icon, label, attrs = '', n = 0) => `<button class="act" data-action="${action}" ${attrs}><span class="act-ic">${ic(icon)}${n ? `<em>${n}</em>` : ''}</span><span>${label}</span></button>`;
const actLink = (href, icon, label) => `<a class="act" href="${href}"><span class="act-ic">${ic(icon)}</span><span>${label}</span></a>`;
// The top of Home: greeting and three figures
const welcome = (t, line, stats) => `<section class="welcome"><div class="w-text"><p>${DAY3[TODAY.getDay()]} ${fmtDate(TODAY_ISO)}</p><h1>${esc(greeting(t))}</h1><span>${line}</span></div>
  <div class="w-stats">${stats.map(([n, label, href]) => `<a href="${href}"><b>${n}</b><span>${label}</span></a>`).join('')}</div></section>`;
const duo = items => `<div class="duo">${items.map(([icon, label, value, href, cls = '', attrs = '']) => `<a class="card" href="${href}" ${attrs}><span class="fact-ic ${cls}">${ic(icon)}</span><small>${label}</small><b data-count="${value}">${money(value)}</b></a>`).join('')}</div>`;
const dayLabel = d => d === TODAY_ISO ? 'Today' : d === iso(addDays(1)) ? 'Tomorrow' : fmtDay(d);

function rentalHome(t) {
  const m = metrics(t, 'all', CUR_MONTH), out = toReturn(t), ready = toHandOver(t), soon = iso(addDays(6)), owe = payingClients(t);
  const todo = [
    ...out.filter(r => r.end <= soon).map(r => ({ d: r.end, at: r.endTime || '', r, back: true })),
    ...t.rentals.filter(r => r.status === 'upcoming' && r.start <= soon).map(r => ({ d: r.start, at: r.startTime || '', r })),
  ].sort((a, b) => (a.d + a.at).localeCompare(b.d + b.at)), show = todo.slice(0, 5), due = todo.filter(e => e.d <= TODAY_ISO).length;
  const free = fleet(t).filter(v => !clash(t, v.id, TODAY_ISO, iso(addDays(1)))), groups = {};
  show.forEach(e => { const k = e.d < TODAY_ISO ? 'Overdue' : dayLabel(e.d); (groups[k] = groups[k] || []).push(e); });
  return {
    title: greeting(t), bare: true,
    html: `${welcome(t, free.length ? `${plural(free.length, 'vehicle')} ready to rent` : 'All vehicles are in use today', [[free.length, 'Available', '#/bookings'], [out.length, 'On rental', '#/bookings/active'], [due, 'Due today', '#/bookings/upcoming']])}
    <div class="acts">${act('new-booking', 'plus', 'New booking', 'data-main')}${act('pick-move', 'key', 'Handover', 'data-type="out"', ready.filter(r => r.start <= TODAY_ISO).length)}${act('pick-move', 'flag', 'Return', 'data-type="in"', out.filter(r => r.end <= TODAY_ISO).length)}${actLink('#/bookings', 'calendar', 'Availability')}</div>
    <div class="cols home">
      <section><div class="sec-h"><h2>Schedule</h2><a href="#/bookings/upcoming">View all</a></div><div class="card sched">${Object.entries(groups).map(([day, list]) => `<h3 class="${day === 'Overdue' ? 'neg' : ''}">${day}</h3>${list.map(e => { const v = veh(t, e.r.vehicleId), k = contractOf(t, e.r);
        return `<a class="sch" href="#/booking/${e.r.id}"><time>${e.at}</time>${thumb(v)}<span class="grow"><b>${esc(cust(t, e.r.customerId).name)}</b><small><i class="${e.back ? 'in' : 'out'}"></i>${e.back ? 'Return' : 'Collection'} · ${esc(v.model)}${k.status !== 'signed' ? '<em>Unsigned</em>' : ''}</small></span>${ic('chev', 'go')}</a>`; }).join('')}`).join('') || empty('calendar', 'No collections or returns this week.')}</div></section>
      <div class="stack">${free.length ? `<section><div class="sec-h"><h2>Available now</h2><a href="#/cars">View fleet</a></div><div class="ready">${free.slice(0, 10).map(v => { const u = freeUntil(t, v.id, TODAY_ISO); return `<button class="ready-car card" data-action="new-booking" data-vid="${v.id}" data-from="${TODAY_ISO}" aria-label="Book ${esc(vName(v))}"><span class="pic">${carPic(v)}</span><b>${esc(v.model)}</b><small>${u ? `Until ${fmtDate(u)}` : BODY_NAME[v.body] || ''}</small><span class="rate"><b>${money(v.rate)}</b> per day</span></button>`; }).join('')}</div></section>` : ''}
        ${duo([['trend', 'Income this month', Math.round(m.income), '#/reports'], ['wallet', 'Outstanding', sum(owe, rentalOwed), '#/history', owe.length ? 'amber' : '', 'data-action="owed"']])}</div>
    </div>`,
  };
}

function shuttleHome(t) {
  const m = metrics(t, 'all', CUR_MONTH), trips = shuttleTrips(t), today = trips.filter(x => x.date === TODAY_ISO), unpaid = trips.filter(x => !x.paid), v = fleet(t)[0];
  return {
    title: greeting(t), bare: true,
    html: `${welcome(t, `${plural(today.length, 'trip')} completed today`, [[today.length, 'Trips today', '#/trips'], [sum(today, x => x.pax), 'Passengers', '#/trips'], [m.trips, 'This month', '#/reports']])}
    <div class="acts">${act('new-trip', 'plus', 'Log a trip', 'data-main')}${actLink(`#/car/${v.id}`, 'bus', 'Vehicle')}${actLink('#/trips/unpaid', 'wallet', 'Payments')}${actLink('#/reports', 'chart', 'Reports')}</div>
    <div class="cols home"><section><div class="sec-h"><h2>Trips today</h2><a href="#/trips">View all</a></div><div class="card">${tripList(today, 'No trips recorded today.')}</div></section>
      <div class="stack">${duo([['trend', 'Income this month', Math.round(m.income), '#/reports'], ['wallet', 'Outstanding', sum(unpaid, x => x.amount), '#/trips/unpaid', unpaid.length ? 'amber' : '']])}</div></div>`,
  };
}

/* ---------- cars, map, problems ---------- */
const carPills = (t, on) => pills('cars', [
  { k: 'cars', label: 'Vehicles', href: '#/cars' }, { k: 'map', label: 'Map', href: '#/map' }, { k: 'problems', label: 'Issues', href: '#/problems', n: openProblems(t).length },
], on, 'tabs');
const carsTitle = () => mode() === 'shuttle' ? 'Shuttle' : 'Vehicles';

function carLine(t, v) {
  const a = activeRental(t, v.id), nx = nextRental(t, v.id);
  if (v.type === 'shuttle') return `${metrics(t, v.id, CUR_MONTH).trips} trips this month`;
  if (a) return `${cust(t, a.customerId).name} · due back ${rel(a.end)}`;
  return nx ? `Next booking ${rel(nx.start)}` : 'No upcoming bookings';
}
PAGES.cars = t => ({
  title: carsTitle(),
  action: `<button class="btn" data-action="new-car">${ic('plus')}Add vehicle</button>`,
  html: `${carPills(t, 'cars')}${searchBox('car-list', 'Search by make, model or registration')}<div class="car-grid" id="car-list">${fleet(t).map(v => { const st = vStatus(t, v);
    return `<a class="car-card" href="#/car/${v.id}" data-find="${esc(flat(v.plate))}"><span class="pic">${carPic(v)}${chip(st.label, st.cls)}</span>
      <span class="car-body"><span class="grow"><b>${esc(vName(v))}</b><small>${esc(carLine(t, v))}</small></span>${v.type === 'rental' ? `<span class="price"><b>${money(v.rate)}</b><small>per day</small></span>` : ''}</span></a>`; }).join('')}</div>`,
});

PAGES.map = t => {
  const list = fleet(t).map(v => ({ v, tr: tracker(t, v) }));
  return {
    title: carsTitle(),
    html: `${carPills(t, 'map')}<div class="card">${trackerMap(t, list, true)}<div class="list">${list.map(({ v, tr }) => `<a class="row" href="#/car/${v.id}/tracker">${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>${esc(tr.place)}${speeding(t, v) ? ` · <span class="neg">${speeding(t, v).t.toLowerCase()} yesterday</span>` : ''}</small></span>${chip(tr.moving ? `${tr.speed} km/h` : 'Parked', tr.moving ? 'green' : 'grey')}</a>`).join('')}</div><p class="note">Sample data. The live system receives this from Cartrack.</p></div>`,
  };
};

function problemCard(t, i) {
  const v = veh(t, i.vehicleId), done = i.status === 'resolved';
  return `<div class="problem ${done ? 'done' : ''}">
    <div class="problem-h">${thumb(v)}<span class="grow"><b>${esc(i.title)}</b><small>${esc(vName(v))}${i.customerId ? ' · ' + esc(cust(t, i.customerId).name) : ''}</small></span>${i.cost ? `<b>${money(i.cost)}</b>` : ''}</div>
    ${i.description ? `<p>${esc(i.description)}</p>` : ''}${i.photo ? `<img class="problem-pic" src="${i.photo}" alt="Photo of the issue">` : ''}
    <button class="btn ${done ? 'ghost' : ''} sm" data-action="problem" data-id="${i.id}">${done ? 'Reopen' : ic('check') + 'Mark as resolved'}</button></div>`;
}
PAGES.problems = t => {
  const all = t.issues.filter(i => fleet(t).some(v => v.id === i.vehicleId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const open = all.filter(i => i.status !== 'resolved'), done = all.filter(i => i.status === 'resolved');
  return {
    title: carsTitle(),
    html: `${carPills(t, 'problems')}${open.length > 2 ? searchBox('is-list', 'Search by issue, vehicle or client') : ''}${open.length ? `<div class="problem-grid" id="is-list">${open.map(i => problemCard(t, i)).join('')}</div>` : `<div class="card">${empty('check', 'There are no open issues.')}</div>`}
    ${done.length ? `<details class="fold"><summary>${ic('chev')}Resolved (${done.length})</summary><div class="problem-grid">${done.map(i => problemCard(t, i)).join('')}</div></details>` : ''}`,
  };
};

const MOVE = { out: ['Handed over', 'blue'], in: ['Returned', 'green'], check: ['Weekly inspection', 'violet'] };
const fuelLabel = f => ['Empty', '¼ tank', '½ tank', '¾ tank', 'Full tank'][Math.round(f / 25)];
function moveCard(t, i) {
  const r = i.rentalId && bookingOf(t, i.rentalId);
  const pics = i.photos.map((p, n) => `<button class="ph" data-action="photo" data-iid="${i.id}" data-n="${n}"><img src="${p.src}" alt="${esc(p.label)}"></button>`).join('');
  return `<div class="move"><span class="ricon ${i.type === 'out' ? 'blue' : i.type === 'in' ? 'green' : ''}">${ic({ out: 'key', in: 'flag', check: 'check' }[i.type])}</span><div class="grow"><b>${MOVE[i.type][0]}</b><small>${fmtDate(i.date)}, ${i.time}${r ? ` · ${esc(cust(t, r.customerId).name)}` : ''}</small>
    <div class="tags"><span>${ic('gauge')}${fmtKm(i.odo)}</span><span>${ic('fuel')}${fuelLabel(i.fuel)}</span></div>${i.notes ? `<p>${esc(i.notes)}</p>` : ''}${pics ? `<div class="move-pics">${pics}</div>` : ''}</div></div>`;
}

PAGES.car = (t, id, tab) => {
  const v = veh(t, id);
  if (!v) return notFound('Vehicle not found');
  const shuttle = v.type === 'shuttle', st = vStatus(t, v), a = activeRental(t, v.id);
  const tabs = [['info', 'Details'], ['tracker', 'Tracker'], ...(shuttle ? [] : [['photos', 'Photos']]), ['history', shuttle ? 'Trips' : 'History']]; // the shuttle has no inspections
  const on = tabs.some(x => x[0] === tab) ? tab : 'info';
  const ns = v.lastServiceOdo + SERVICE_INTERVAL - v.odometer, dl = diffDays(TODAY_ISO, v.licenceExpiry);
  let body;
  if (on === 'info') {
    const probs = t.issues.filter(i => i.vehicleId === v.id && i.status !== 'resolved');
    const used = Math.min(100, Math.max(3, (v.odometer - v.lastServiceOdo) / SERVICE_INTERVAL * 100)), gone = Math.min(100, Math.max(3, 100 - dl / 365 * 100)), level = x => (x > 94 ? 'red' : x > 85 ? 'amber' : '');
    const care = (icon, name, text, pct, action, label) => `<div class="care"><span class="fact-ic ${level(pct)}">${ic(icon)}</span><span class="grow"><b>${name}</b><small>${text}</small><i class="${level(pct)}"><i style="width:${pct}%"></i></i></span>${v.archived ? '' : `<button class="btn sm" data-action="${action}" data-vid="${v.id}">${label}</button>`}</div>`;
    body = `${shuttle ? '' : `<div class="card"><div class="card-h"><h2>Next 4 weeks</h2><button class="btn sm" data-action="block" data-vid="${v.id}">${ic('wrench')}Block dates</button></div>${planner(t, [v])}</div>`}${probs.length ? `<div class="problem-grid">${probs.map(i => problemCard(t, i)).join('')}</div>` : ''}<div class="cols even"><div class="card"><div class="card-h"><h2>Vehicle details</h2>${v.archived ? '' : `<button class="btn sm" data-action="edit-car" data-vid="${v.id}">${ic('pen')}Edit</button>`}</div>${facts([['id', 'Registration', esc(v.plate)], ['gauge', 'Odometer', fmtKm(v.odometer)], shuttle ? ['users', 'Seats', v.seats] : ['wallet', 'Daily rate', money(v.rate)], ['car', 'Type', BODY_NAME[v.body] || 'Vehicle'], v.year && ['calendar', 'Year', v.year], v.colour && ['image', 'Colour', esc(v.colour)]])}</div>
      <div class="card"><div class="card-h"><h2>Upkeep</h2>${v.archived ? '' : `<button class="btn sm" data-action="issue" data-vid="${v.id}">${ic('alert')}Report an issue</button>`}</div>${care('wrench', 'Service', ns <= 0 ? `Overdue by ${fmtKm(-ns)}` : `Due in ${fmtKm(ns)}`, used, 'service', 'Record')}${care('shield', 'Licence disc', `${dl < 0 ? 'Expired' : 'Expires'} ${fmtDate(v.licenceExpiry)}`, gone, 'disc', 'Renew')}</div></div>`;
  } else if (on === 'tracker') {
    const tr = tracker(t, v);
    body = `<div class="cols"><div class="card">${trackerMap(t, [{ v, tr }])}${facts([['pin', 'Location', esc(tr.place), 'wide'], ['gauge', 'Status', tr.moving ? `${tr.speed} km/h` : 'Parked'], ['route', 'Distance today', fmtKm(tr.kmToday)]])}<p class="note">Sample data. The live system receives this from Cartrack.</p></div>
      <div class="card"><h2>Recent activity</h2><div class="list">${tr.events.map(e => `<div class="row"><span class="ricon ${e.cls}">${ic(e.icon)}</span><span class="grow"><b>${esc(e.t)}</b><small>${esc(e.when)}</small></span></div>`).join('')}${tr.trips.map(x => `<div class="row"><span class="ricon">${ic('route')}</span><span class="grow"><b>${esc(x.from)} → ${esc(x.to)}</b><small>Today, ${x.start} · ${fmtKm(x.km)}</small></span></div>`).join('')}</div></div></div>`;
  } else if (on === 'photos') {
    const list = t.inspections.filter(i => i.vehicleId === v.id).sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time)).slice(0, 12);
    body = `<div class="card">${list.map(i => moveCard(t, i)).join('') || empty('camera', 'Inspections will appear here after the first handover.')}</div>`;
  } else {
    body = `<div class="card">${shuttle ? tripList(shuttleTrips(t).filter(x => x.vehicleId === v.id).slice(0, 30), 'No trips recorded.') : `<div class="card-h"><h2>Rental history</h2><button class="btn sm" data-action="h-car" data-vid="${v.id}">${ic('search')}Search by date</button></div>${bookingList(t, t.rentals.filter(r => r.vehicleId === v.id).sort((x, y) => y.start.localeCompare(x.start)).slice(0, 15), 'No rentals recorded', '', 'car')}`}</div>`;
  }
  return {
    title: vName(v), back: '#/cars',
    html: `<div class="hero"><div class="hero-pic">${carPic(v)}</div><div class="hero-info"><div class="flex">${chip(st.label, st.cls)}${plate(v)}</div><p>${esc(carLine(t, v))}</p>
      ${shuttle ? `<button class="btn primary big" data-action="new-trip">${ic('route')}Log a trip</button>`
      : `${a ? `<button class="btn primary big" data-action="move" data-type="in" data-rid="${a.id}">${ic('flag')}Return vehicle</button>` : ''}${v.archived ? '' : `<button class="btn ${a ? '' : 'primary'} big" data-action="new-booking" data-vid="${v.id}">${ic('calendar')}New booking</button>`}`}</div></div>
      ${pills('car-tabs', tabs.map(([k, label]) => ({ k, label, href: `#/car/${v.id}/${k}` })), on, 'tabs')}<div class="stack">${body}</div>`,
  };
};

/* ---------- payments ----------
   r.total is the rental (days x rate). r.charges holds extras such as fines, fuel or
   damage. r.payments holds { what: 'rental' | 'refund', amount, method, date, at, ref } */
const PAY_WHAT = { rental: 'Payment received', refund: 'Refund' };
const paidFor = (r, what) => sum(r.payments.filter(p => p.what === what), p => p.amount);
const paidNet = r => paidFor(r, 'rental') - paidFor(r, 'refund');
const billed = r => r.status === 'cancelled' ? 0 : r.total + sum(r.charges || [], x => x.amount);
const rentalOwed = r => Math.max(0, billed(r) - paidNet(r));
const creditOf = r => r.status === 'cancelled' ? 0 : Math.max(0, paidNet(r) - billed(r));
const payMethods = r => [...new Set(r.payments.filter(p => p.what === 'rental').map(p => p.method))];
const stampOf = date => (date === TODAY_ISO ? nowTs() : date); // the exact time, unless it is entered for an earlier day
const addPayment = (r, amount, method, date = TODAY_ISO, ref = '') => r.payments.push({ what: 'rental', amount, method, date, at: stampOf(date), ref });
// What the client signed, before any extension or early return
const signedTerms = r => { const ext = r.ext || [], end = ext.length ? ext[0].from : r.end; return { end, days: diffDays(r.start, end), total: r.total - sum(ext, x => x.amount) }; };
function payChip(r) {
  if (r.status === 'cancelled') return chip('Cancelled', 'grey');
  const owed = rentalOwed(r), credit = creditOf(r), how = payMethods(r);
  return owed ? chip(`${money(owed)} due`, 'red') : credit ? chip(`${money(credit)} to refund`, 'amber') : chip(how.length ? `Paid · ${how.join(' + ')}` : 'Paid', 'green');
}
const payingClients = t => t.rentals.filter(r => !['upcoming', 'cancelled'].includes(r.status) && rentalOwed(r) > 0);

function paymentCard(t, r) {
  const owed = rentalOwed(r), credit = creditOf(r), extra = r.charges || [], live = r.status !== 'cancelled';
  const undo = (kind, i, what) => `<button class="undo" data-action="undo" data-rid="${r.id}" data-kind="${kind}" data-i="${i}" aria-label="Remove ${what}">${ic('x')}</button>`;
  return `<div class="card pay"><div class="pay-top"><span><small>${live ? 'Total' : 'Payment'}</small><b>${money(billed(r))}</b></span>${r.status === 'upcoming' && owed ? chip('Payment pending', 'amber') : payChip(r)}</div>
    ${live ? `<ul class="bill"><li><span>${plural(diffDays(r.start, r.end), 'day')} at ${money(r.rate)}</span><b>${money(r.total)}</b></li>${extra.map((x, i) => `<li><span>${esc(x.what)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span><b>${money(x.amount)}${undo('charge', i, 'charge')}</b></li>`).join('')}</ul>` : ''}
    ${owed ? `<div class="due"><span><small>${r.status === 'upcoming' ? 'Due at collection' : 'Outstanding'}</small><b>${money(owed)}</b></span><button class="btn primary" data-action="pay" data-rid="${r.id}">Record payment</button></div>` : ''}
    ${credit ? `<div class="due"><span><small>Refund due to client</small><b>${money(credit)}</b></span><button class="btn primary" data-action="refund" data-rid="${r.id}">Record refund</button></div>` : ''}
    ${r.payments.length ? `<h3>Transactions</h3>${r.payments.map((p, i) => `<div class="txn"><span class="ricon ${p.what === 'refund' ? '' : 'green'}">${ic(p.what === 'refund' ? 'swap' : 'check')}</span><span class="grow"><b>${PAY_WHAT[p.what]} · ${esc(p.method)}</b><small>${fmtTs(p.at || p.date)}${p.ref ? `<br>Ref ${esc(p.ref)}` : ''}</small></span><b>${p.what === 'refund' ? '−' : ''}${money(p.amount)}</b>${p.method === 'Transfer' ? '' : undo('pay', i, 'payment')}</div>`).join('')}` : live ? '' : '<p class="note">No payment was received for this booking.</p>'}
    <div class="pay-acts"><button class="btn sm" data-action="pdf-invoice" data-rid="${r.id}">${ic('download')}Invoice</button>${['active', 'completed'].includes(r.status) ? `<button class="btn sm" data-action="charge" data-rid="${r.id}">${ic('plus')}Add charge</button>${owed ? `<button class="btn sm" data-action="remind" data-rid="${r.id}">${ic('chat')}Remind</button>` : ''}` : ''}</div></div>`;
}

/* Everything that happened on a booking, with the time it was recorded */
function activityCard(t, r) {
  const k = contractOf(t, r), out = [[k.createdAt, 'Booking created']], add = (ts, text) => ts && out.push([ts, text]);
  add(k.sentAt, 'Agreement sent for signature'); add(k.signedAt, `Agreement signed by ${k.signerName}`);
  t.inspections.filter(i => i.rentalId === r.id).forEach(i => add(`${i.date}T${i.time}:00`, `${i.type === 'out' ? 'Vehicle handed over' : 'Vehicle returned'} at ${fmtKm(i.odo)}`));
  r.payments.forEach(p => add(p.at || p.date, `${PAY_WHAT[p.what]}: ${money(p.amount)}, ${p.method}`)); (r.charges || []).forEach(x => add(x.at || x.date, `${x.what} charged: ${money(x.amount)}`));
  (r.ext || []).forEach(x => add(x.at || x.on, EXT_TEXT[x.kind](x))); (r.edits || []).forEach(x => add(x, 'Booking details changed')); (r.skipped || []).forEach(x => add(x.at || x.on, `${x.stage} continued without: ${x.items.join(', ')}`)); if (r.status === 'cancelled') add(r.cancelledAt, `Booking cancelled: ${r.cancelWhy.toLowerCase()}`);
  out.sort((a, b) => b[0].localeCompare(a[0]));
  return `<div class="card activity"><h2>Activity</h2><ol class="log">${out.map(([ts, text]) => `<li><b>${esc(text)}</b><time>${fmtTs(ts)}</time></li>`).join('')}</ol></div>`;
}

/* ---------- client documents ---------- */
const DOCS = { id: 'ID or passport copy', licence: "Driver's licence copy" };
// Uploaded documents are stored as pictures. Dummy clients get a plain sample card.
function docPic(c, kind) {
  if (typeof c.docs[kind] === 'string') return c.docs[kind];
  const no = kind === 'id' ? c.idNumber : c.licence;
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250" font-family="Arial, sans-serif"><rect width="400" height="250" fill="#eef1f3"/><rect width="400" height="46" fill="#cfd8dd"/><text x="20" y="31" font-size="19" font-weight="700" fill="#2b363c">${esc(DOCS[kind])}</text><text x="380" y="30" font-size="14" text-anchor="end" fill="#55636b">DEMO SAMPLE</text><rect x="20" y="66" width="104" height="132" rx="8" fill="#dbe2e6"/><circle cx="72" cy="116" r="24" fill="#a9b6bd"/><path d="M32 198c0-30 18-46 40-46s40 16 40 46z" fill="#a9b6bd"/><g fill="#55636b" font-size="14"><text x="146" y="84">Name</text><text x="146" y="144">Number</text></g><g fill="#11191c" font-size="19" font-weight="700"><text x="146" y="108">${esc(c.name)}</text><text x="146" y="168">${esc(no || '—')}</text></g><text x="20" y="230" font-size="13" fill="#7c8a92">Sample document for demonstration</text></svg>`);
}
const docTile = (c, kind) => c.docs[kind]
  ? `<button class="doc" data-action="doc" data-cid="${c.id}" data-kind="${kind}"><img src="${docPic(c, kind)}" alt="${esc(DOCS[kind])} of ${esc(c.name)}"><span>${esc(DOCS[kind])}</span></button>`
  : `<label class="doc add"><input type="file" accept="image/*" data-doc="${kind}" data-cid="${c.id}"><span class="doc-add">${ic('camera')}Upload</span><span>${esc(DOCS[kind])}</span></label>`;
const clientFacts = (c, ride = true) => facts(ride ? [['phone', 'Mobile', `<a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a>`], ['id', 'ID or passport', esc(c.idNumber) || 'Not provided', c.idNumber ? '' : 'none'], ['shield', 'Licence number', esc(c.licence) || 'Not provided', c.licence ? '' : 'none'], ['calendar', 'Licence expiry', c.licenceExpiry ? fmtDate(c.licenceExpiry) : 'Not provided', !c.licenceExpiry ? 'none' : c.licenceExpiry < TODAY_ISO ? 'bad-fact' : ''], ['pin', 'Address', esc(c.address) || 'Not provided', c.address ? 'wide' : 'wide none']] : [['phone', 'Mobile', `<a href="tel:${esc(c.phone.replace(/\s/g, ''))}">${esc(c.phone)}</a>`], ['id', 'ID or passport', esc(c.idNumber) || 'Not provided', c.idNumber ? '' : 'none']]);

/* ---------- Cartrack trips for one rental (dummy) ----------
   Built from the rental, so it is the same every time, and the trips add up to
   the km on the clock between handover and return. */
function rentalTrips(t, r) {
  if (r.odoOut == null) return [];
  const v = veh(t, r.vehicleId), done = r.status === 'completed';
  const km = done ? r.odoIn - r.odoOut : Math.max(0, tracker(t, v).odometer - r.odoOut);
  const first = minS(hadFrom(r), TODAY_ISO), end = done ? minS(hadUntil(r), TODAY_ISO) : TODAY_ISO, days = Math.max(0, diffDays(first, end)) + 1;
  if (km < 5) return [];
  const rand = rng(hue(r.id + v.plate + r.start) * 131 + r.odoOut), places = (PLACES[t.city] || PLACES.Johannesburg).map(p => p[0]), out = [];
  let at = places[Math.floor(rand() * places.length)];
  for (let i = 0; i < days; i++) {
    let h = i === 0 ? 10 : 7;
    for (let n = 1 + Math.floor(rand() * 3); n > 0; n--) {
      const to = places[(places.indexOf(at) + 1 + Math.floor(rand() * (places.length - 1))) % places.length];
      h += Math.floor(rand() * 3);
      out.push({ d: iso(addDays(i, parse(first))), time: `${pad(h)}:${pad(Math.floor(rand() * 60))}`, from: at, to, w: .4 + rand(), max: 62 + Math.floor(rand() * 68) });
      at = to; h += 2;
    }
  }
  const all = sum(out, x => x.w); let left = km;
  out.forEach((x, i) => { x.km = i === out.length - 1 ? left : Math.min(left, Math.round(x.w / all * km)); left -= x.km; });
  return out;
}

/* ---------- rental history ---------- */
// The days the client really had the car. r.outOn and r.inOn are saved at handover
// and return, and can differ from the booked dates (picked up early, returned late).
const hadFrom = r => r.outOn || r.start;
const hadUntil = r => r.status === 'active' ? maxS(r.end, TODAY_ISO) : r.inOn || r.end; // a late car is still out today
const lateDays = r => { const x = (r.ext || []).find(y => y.late); return x ? diffDays(x.from, x.to) : Math.max(0, diffDays(r.end, hadUntil(r))); };
const fmtRange = r => { const a = hadFrom(r), b = r.inOn || r.end; return a === b ? fmtDate(a) : `${fmtDate(a)} to ${fmtDate(b)}`; };
const NO_FILTER = { q: '', car: 'all', pay: 'all', from: '', to: '', all: false };
ui.h = { ...NO_FILTER };

function historyFind(t) {
  const { car, pay, from, to } = ui.h, q = ui.h.q.trim().toLowerCase(), tight = q.replace(/[\s-]/g, '');
  return t.rentals.filter(r => {
    if (r.status === 'upcoming' || (car !== 'all' && r.vehicleId !== car)) return false;
    if ((from && hadUntil(r) < from) || (to && hadFrom(r) > to)) return false;
    if (pay === 'owed' ? !rentalOwed(r) : pay !== 'all' && !payMethods(r).includes(pay)) return false;
    if (!q) return true;
    const c = cust(t, r.customerId), v = veh(t, r.vehicleId), k = contractOf(t, r);
    return [c.name, vName(v), k.number].some(x => x.toLowerCase().includes(q)) || [c.phone, c.idNumber || '', c.licence || '', v.plate].some(x => x.replace(/[\s-]/g, '').toLowerCase().includes(tight));
  }).sort((a, b) => hadFrom(b).localeCompare(hadFrom(a)));
}
function rentalRow(t, r, ctx) {
  const v = veh(t, r.vehicleId), k = contractOf(t, r), late = r.status === 'active' && r.end < TODAY_ISO;
  const tag = r.status === 'upcoming' ? (k.status === 'signed' ? chip('Booked', 'violet') : chip('Unsigned', 'amber')) : payChip(r);
  return `<a class="row rental" href="#/booking/${r.id}" data-find="${esc(flat(v.plate + cust(t, r.customerId).phone + k.number))}">${thumb(v)}<span class="grow"><span class="r-top"><b>${esc(ctx === 'client' ? vName(v) : cust(t, r.customerId).name)}</b>${tag}</span><span class="r-foot"><small>${ctx === 'car' ? k.number : ctx === 'client' ? esc(v.plate) : esc(v.model)}${r.status === 'active' ? ` · <span class="${late ? 'neg' : 'out-now'}">${late ? 'overdue' : 'on rental'}</span>` : ''}</small><b>${money(r.status === 'cancelled' ? r.total : billed(r))}</b></span><small class="r-date">${fmtRange(r).replace(' to ', ' – ')}</small></span></a>`;
}
const bookingList = (t, rs, none, id, ctx) => `<div class="list" ${id ? `id="${id}"` : ''}>${rs.map(r => rentalRow(t, r, ctx)).join('') || empty('calendar', none)}</div>`;

function historyResults(t) {
  const list = historyFind(t), show = ui.h.all ? list : list.slice(0, 30), h = ui.h;
  const on = Object.keys(NO_FILTER).some(k => k !== 'all' && h[k] !== NO_FILTER[k]);
  const groups = {};
  show.forEach(r => { (groups[monthKey(hadFrom(r))] = groups[monthKey(hadFrom(r))] || []).push(r); });
  return `<div class="found"><b>${plural(list.length, 'rental')}</b>${on ? `<button class="link" data-action="h-clear">Clear filters</button>` : ''}${list.length ? `<span class="flex push"><button class="btn sm ghost" data-action="pdf-history">${ic('download')}PDF</button><button class="btn sm ghost" data-action="h-csv">${ic('download')}Excel</button></span>` : ''}</div>
    ${Object.entries(groups).map(([k, rs]) => `<h2 class="month-h">${monthLabel(k, true)}</h2><div class="card">${bookingList(t, rs)}</div>`).join('') || `<div class="card">${empty('search', 'No rentals match your search criteria.')}</div>`}
    ${list.length > show.length ? `<button class="btn big" data-action="h-all">Show all ${list.length}</button>` : ''}`;
}
PAGES.history = t => {
  const h = ui.h, opt = (v, l, on) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(l)}</option>`;
  return {
    title: 'Rental history', sub: 'Search by client, vehicle or date',
    html: `<div class="card filters"><div class="search">${ic('search')}<input id="h-q" class="input" aria-label="Search rentals" placeholder="Client, mobile, ID or registration" value="${esc(h.q)}" autocomplete="off"></div>
      <div class="filter-row"><label class="field"><span class="label">Vehicle</span><select class="input" id="h-car">${opt('all', 'All vehicles', h.car)}${everyCar(t).map(v => opt(v.id, `${vName(v)} · ${v.plate}`, h.car)).join('')}</select></label>
      <label class="field"><span class="label">Payment</span><select class="input" id="h-pay">${[['all', 'Any'], ['Cash', 'Cash'], ['EFT', 'EFT'], ['Card', 'Card'], ['owed', 'Outstanding']].map(([v, l]) => opt(v, l, h.pay)).join('')}</select></label>
      <label class="field"><span class="label">From</span><input type="date" class="input" id="h-from" data-pair="to" max="${TODAY_ISO}" value="${h.from}"></label><label class="field"><span class="label">To</span><input type="date" class="input" id="h-to" data-pair="from" max="${TODAY_ISO}" value="${h.to}"></label></div></div>
      <div id="h-out">${historyResults(t)}</div>`,
    after() {
      const draw = () => { h.all = false; $('#h-out').innerHTML = historyResults(t); };
      $('#h-q').addEventListener('input', e => { h.q = e.target.value; draw(); });
      $('#h-car').addEventListener('change', e => { h.car = e.target.value; draw(); });
      $('#h-pay').addEventListener('change', e => { h.pay = e.target.value; draw(); });
      // choosing one date searches that single day; change the other one for a longer period
      const date = (me, other, wrong) => $('#h-' + me).addEventListener('change', e => { h[me] = e.target.value; if (h[me] && (!h[other] || wrong())) { h[other] = h[me]; $('#h-' + other).value = h[me]; } draw(); });
      date('from', 'to', () => h.to < h.from); date('to', 'from', () => h.from > h.to);
    },
  };
};

/* ---------- availability ----------
   A car is taken while it is booked, out, or blocked (service, private use).
   The day a car comes back counts as free, because it can go out again. A late
   car is not free today, because nobody knows when it will be back. */
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDay = s => `${DAY3[parse(s).getDay()]} ${fmtDate(s)}`;
const isLate = r => r.status === 'active' && r.end < TODAY_ISO;
const takenList = (t, vid, skip) => [
  ...t.rentals.filter(r => r.vehicleId === vid && ['active', 'upcoming'].includes(r.status) && r.id !== skip).map(r => ({ start: hadFrom(r), end: isLate(r) ? iso(addDays(1)) : r.end, r })),
  ...t.blocks.filter(b => b.vehicleId === vid).map(b => ({ start: b.start, end: b.end, b })),
].sort((a, b) => a.start.localeCompare(b.start));
const clash = (t, vid, from, to, skip) => takenList(t, vid, skip).find(x => overlapDays(x.start, x.end, from, to) > 0);
const blockedNow = (t, vid) => t.blocks.find(b => b.vehicleId === vid && b.start <= TODAY_ISO && b.end > TODAY_ISO);
function nextFree(t, vid, from, days) {
  for (let i = 0; i < 180; i++) { const s = iso(addDays(i, parse(from))); if (!clash(t, vid, s, iso(addDays(days, parse(s))))) return s; }
  return null;
}
const freeUntil = (t, vid, from) => (takenList(t, vid).find(x => x.start > from) || {}).start;
const whyTaken = (t, x) => x.b ? `${x.b.why} until ${fmtDay(x.b.end)}`
  : isLate(x.r) ? `Overdue from ${cust(t, x.r.customerId).name}`
  : x.r.status === 'active' ? `On rental to ${cust(t, x.r.customerId).name} until ${fmtDay(x.end)}` : `Booked by ${cust(t, x.r.customerId).name}, ${fmtDate(x.start)} to ${fmtDate(x.end)}`;

// The dates people usually ask for on the phone
function askDates() {
  const dow = TODAY.getDay(), fri = [5, 6, 0].includes(dow) ? 0 : 5 - dow, mon = (8 - dow) % 7 || 7, d = n => iso(addDays(n));
  return [['Today', d(0), d(1)], ['Tomorrow', d(1), d(2)], ['Weekend', d(fri), d(mon)], ['Next week', d(mon), d(mon + 7)]];
}
const askChips = on => askDates().map(([label, from, to]) => `<button type="button" class="ask ${on && ui.av.from === from && ui.av.to === to ? 'on' : ''}" data-action="ask" data-from="${from}" data-to="${to}">${label}</button>`).join('');

function freeResults(t) {
  const { from, to } = ui.av, days = from && to ? diffDays(from, to) : 0;
  if (days <= 0) return `<p class="note">The return date must be after the collection date.</p>`;
  const all = fleet(t).map(v => ({ v, x: clash(t, v.id, from, to) })), free = all.filter(a => !a.x), taken = all.filter(a => a.x);
  const short = x => x.b ? x.b.why : isLate(x.r) ? 'Return overdue' : x.r.status === 'active' ? 'On rental' : 'Booked';
  const yes = ({ v }) => `<div class="av-card">${thumb(v)}<div class="av-name"><b>${esc(vName(v))}</b><small>${BODY_NAME[v.body] || 'Vehicle'} · ${esc(v.plate)}</small></div><div class="av-price"><b>${money(v.rate * days)}</b><small>${plural(days, 'day')} at ${money(v.rate)}</small></div><button class="btn primary" data-action="new-booking" data-vid="${v.id}" data-from="${from}" data-to="${to}">Book</button></div>`;
  const no = ({ v, x }) => { const n = nextFree(t, v.id, from, days); return `<div class="av-off taken">${thumb(v)}<div class="av-name"><b>${esc(vName(v))}</b><small>${esc(short(x))}</small></div>${n ? `<button class="btn sm" data-action="ask" data-from="${n}" data-to="${iso(addDays(days, parse(n)))}" aria-label="${esc(vName(v))}, next available ${fmtDate(n)}"><small>Available from</small>${fmtDate(n)}</button>` : ''}</div>`; };
  const fold = (list, label, open) => list.length ? `<details class="fold" ${open ? 'open' : ''}><summary>${ic('chev')}${label}</summary>${list.join('')}</details>` : '';
  return `<div class="av-sum"><div class="grow"><b>${free.length ? `${free.length} of ${plural(all.length, 'vehicle')} available` : 'No vehicles available'}</b><small>${fmtDay(from)} to ${fmtDay(to)} · ${plural(days, 'day')}</small></div>${free.length ? `<div class="av-acts"><button class="btn" data-action="pdf-quote">${ic('download')}Quote PDF</button><button class="btn wa" data-action="quote">${ic('chat')}WhatsApp</button></div>` : ''}</div>
    <div class="list av-list">${free.slice(0, 8).map(yes).join('')}</div>${fold(free.slice(8).map(yes), `Show ${free.length - 8} more`)}${fold(taken.map(no), `Unavailable (${taken.length})`, !free.length || all.length <= 6)}`;
}

/* Planner: one row per car, one column per day. Tap an empty day to book that
   car from that day, or a bar to open the booking. */
const PLAN_DAYS = 28;
const BAR = { active: ['out', 'On rental'], signed: ['booked', 'Booked'], unsigned: ['unsigned', 'Agreement unsigned'], block: ['block', 'Unavailable'] };
function planner(t, cars, range) {
  const days = Array.from({ length: PLAN_DAYS }, (_, i) => iso(addDays(i))), last = days[PLAN_DAYS - 1];
  const cls = d => `${[0, 6].includes(parse(d).getDay()) ? 'we' : ''} ${d === TODAY_ISO ? 'now' : ''}`;
  const pos = (s, e) => { const a = s < TODAY_ISO ? 0 : diffDays(TODAY_ISO, s) + .5, b = e > last ? PLAN_DAYS : diffDays(TODAY_ISO, e) + .5; return `--a:${a};--w:${Math.max(.5, b - a)}`; };
  const bars = v => takenList(t, v.id).filter(x => x.start <= last && x.end >= TODAY_ISO).map(x => {
    const [c] = x.b ? BAR.block : x.r.status === 'active' ? BAR.active : contractOf(t, x.r).status === 'signed' ? BAR.signed : BAR.unsigned, name = x.b ? x.b.why : cust(t, x.r.customerId).name;
    const look = `class="p-bar ${c} ${x.start < TODAY_ISO ? 'cut-l' : ''} ${x.end > last ? 'cut-r' : ''}" style="${pos(x.start, x.end)}" title="${esc(name)}, ${fmtDate(x.start)} to ${fmtDate(x.end)}"`;
    return x.b ? `<button ${look} data-action="unblock" data-id="${x.b.id}"><span>${esc(name)}</span></button>` : `<a ${look} href="#/booking/${x.r.id}"><span>${esc(name)}</span></a>`;
  }).join('');
  return `<div class="plan" tabindex="0" aria-label="Planner for the next ${PLAN_DAYS} days" style="--days:${PLAN_DAYS}"><div class="p-row p-head"><span class="p-car"></span><div class="p-days">${days.map(d => `<span class="p-day ${cls(d)}"><small>${DAY3[parse(d).getDay()]}</small><b>${parse(d).getDate()}</b>${d === TODAY_ISO || parse(d).getDate() === 1 ? `<i>${d === TODAY_ISO ? 'Today' : MONTHS[parse(d).getMonth()]}</i>` : ''}</span>`).join('')}</div></div>
    ${cars.map(v => `<div class="p-row"><a class="p-car" href="#/car/${v.id}">${thumb(v)}<b>${esc(v.model)}</b></a><div class="p-days">${range ? `<i class="p-range" style="${pos(range.from, range.to)}"></i>` : ''}${days.map(d => `<button class="p-cell ${cls(d)}" tabindex="-1" data-action="new-booking" data-vid="${v.id}" data-from="${d}" aria-label="Book ${esc(v.model)} from ${fmtDay(d)}"></button>`).join('')}${bars(v)}</div></div>`).join('')}</div>
    <div class="p-key">${Object.values(BAR).map(([c, l]) => `<span class="${c}">${l}</span>`).join('')}</div>`;
}
const calendarHtml = t => `<div id="av-out" class="card">${freeResults(t)}</div>
  <div class="card"><div class="card-h"><h2>Next 4 weeks</h2><div class="flex"><button class="btn icon" data-action="plan-go" data-d="-1" aria-label="Earlier">${ic('back')}</button><button class="btn icon flip" data-action="plan-go" data-d="1" aria-label="Later">${ic('back')}</button></div></div><div id="plan-out">${planner(t, fleet(t), ui.av)}</div></div>`;
function planTo(date, smooth) {
  const el = $('#plan-out .plan'), cell = el && $('.p-cell', el); if (!cell) return;
  el.scrollTo({ left: Math.max(0, (diffDays(TODAY_ISO, date) - 1) * cell.offsetWidth), behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' });
}

/* ---------- bookings ---------- */
PAGES.bookings = (t, id) => {
  const on = ['active', 'upcoming'].includes(id) ? id : 'calendar', next = t.rentals.filter(r => r.status === 'upcoming').sort((a, b) => a.start.localeCompare(b.start)), out = toReturn(t);
  return {
    title: 'Bookings', action: `<button class="btn primary" data-action="new-booking">${ic('plus')}New booking</button>`,
    html: `${pills('bookings', [{ k: 'calendar', label: 'Calendar', href: '#/bookings' }, { k: 'active', label: 'On rental', href: '#/bookings/active', n: out.length }, { k: 'upcoming', label: 'Upcoming', href: '#/bookings/upcoming', n: next.length }], on, 'tabs')}
      ${on === 'calendar' ? `<div class="stack"><div class="card ask-card"><h2>Check availability</h2><div class="asks">${askChips(true)}</div><div class="two">${input('from', 'Collection', `type="date" id="av-from" required min="${TODAY_ISO}" max="${iso(addDays(730))}" value="${ui.av.from}"`)}${input('to', 'Return', `type="date" id="av-to" required min="${iso(addDays(1))}" max="${iso(addDays(760))}" value="${ui.av.to}"`)}</div></div>${calendarHtml(t)}</div>`
      : `${searchBox('bk-list', 'Search by client, mobile, vehicle or agreement number')}<div class="card">${on === 'active' ? bookingList(t, out, 'No vehicles are currently on rental.', 'bk-list') : bookingList(t, next, 'There are no upcoming bookings.', 'bk-list')}</div>`}`,
    after() {
      if (on !== 'calendar') return;
      planTo(ui.av.from);
      $('#av-from').addEventListener('change', e => { const days = Math.max(1, diffDays(ui.av.from, ui.av.to)); if (e.target.value) setAsk(e.target.value, iso(addDays(days, parse(e.target.value)))); });
      $('#av-to').addEventListener('change', e => { if (e.target.value > ui.av.from) setAsk(ui.av.from, e.target.value); else if (e.target.value) { e.target.value = ui.av.to; toast('The return date must be after the collection date.', 'error'); } });
    },
  };
};
// Change the dates without redrawing the whole page
function setAsk(from, to) {
  const t = T(); ui.av = { from, to };
  $('#av-from').value = from; $('#av-to').value = to; $('#av-to').min = iso(addDays(1, parse(from))); $('.asks').innerHTML = askChips(true);
  const out = $('#av-out'); out.innerHTML = freeResults(t); cascade(out);
  const at = $('#plan-out .plan').scrollLeft; $('#plan-out').innerHTML = planner(t, fleet(t), ui.av); $('#plan-out .plan').scrollLeft = at; planTo(from, true);
}

function extendModal(rid) {
  const t = T(), r = bookingOf(t, rid), v = veh(t, r.vehicleId), min = maxS(iso(addDays(1, parse(r.end))), TODAY_ISO), max = iso(addDays(365));
  openModal({
    title: 'Extend rental', sub: `${esc(cust(t, r.customerId).name)} · due back ${fmtDay(r.end)}`, submit: 'Extend rental',
    body: `${input('to', 'New return date', `type="date" min="${min}" max="${max}" data-min-msg="Please select a date after the current return date." value="${min}" required`)}<div id="ext-out"></div>`,
    onOpen(form) {
      const show = () => { const to = form.elements.to.value, n = to ? diffDays(r.end, to) : 0, x = n > 0 && clash(t, v.id, r.end, to, r.id);
        $('#ext-out').innerHTML = x ? `<div class="warn">${ic('alert')}<span>The rental cannot be extended to this date. ${esc(whyTaken(t, x))}.</span></div>` : n > 0 ? `<div class="total"><span>${plural(n, 'additional day')} at ${money(r.rate)}</span><b>${money(n * r.rate)}</b></div>` : ''; };
      form.elements.to.addEventListener('input', show); show();
    },
    onSubmit(d) {
      if (!(d.to > r.end)) { toast('Please select a later return date.', 'error'); return false; }
      if (clash(t, v.id, r.end, d.to, r.id)) { toast('The vehicle is already booked for these dates.', 'error'); return false; }
      changeEnd(r, d.to, 'extend'); commit(); toast(`Rental extended to ${fmtDay(d.to)}`); render();
    },
  });
}
function blockModal(vid) {
  const t = T(), v = veh(t, vid);
  openModal({
    title: 'Block dates', sub: `${esc(vName(v))} will be unavailable for bookings.`, submit: 'Block dates',
    body: `${field('Reason', choice('why', ['Service', 'Repairs', 'Private use'].map(x => [x, x]), 'Service'))}<div class="two">${input('start', 'From', `type="date" min="${TODAY_ISO}" value="${TODAY_ISO}" required`)}${input('end', 'Available again from', `type="date" min="${iso(addDays(1))}" value="${iso(addDays(1))}" required`)}</div>`,
    onSubmit(d) {
      if (!(d.end > d.start)) { toast('The available date must be after the start date.', 'error'); return false; }
      const x = clash(t, vid, d.start, d.end); if (x) { toast(`These dates are not available. ${whyTaken(t, x)}.`, 'error'); return false; }
      t.blocks.push({ id: uid('b'), vehicleId: vid, start: d.start, end: d.end, why: d.why }); commit(); toast('Dates blocked'); render();
    },
  });
}
function unblockModal(id) {
  const t = T(), b = t.blocks.find(x => x.id === id);
  openModal({ title: b.why, sub: `${esc(vName(veh(t, b.vehicleId)))} · ${fmtDay(b.start)} to ${fmtDay(b.end)}`, submit: 'Remove block', onSubmit() { t.blocks = t.blocks.filter(x => x !== b); commit(); toast('The vehicle is available again'); render(); } });
}

/* One page per rental, before, during and after. While it is running it shows the
   next thing to do. Afterwards it is the full record. */
function nextStep(t, r, k) {
  const c = cust(t, r.customerId), v = veh(t, r.vehicleId), first = esc(c.name.split(' ')[0]), busy = activeRental(t, v.id);
  if (r.status === 'cancelled') return `<h2>Booking cancelled</h2><p>${esc(r.cancelWhy)}, ${fmtTs(r.cancelledAt)}.</p>`;
  if (r.status === 'completed') return `<h2>Rental completed</h2><p>Returned ${fmtDate(hadUntil(r))} after ${fmtKm(r.odoIn - r.odoOut)}.</p><div class="flex">${payChip(r)}</div>`;
  if (r.status === 'active') return `<h2>${r.end < TODAY_ISO ? 'Return overdue' : 'Currently on rental'}</h2><p>Return due ${rel(r.end)}: ${when(r.end, r.endTime)}.</p><button class="btn primary big" data-action="move" data-type="in" data-rid="${r.id}">${ic('flag')}Return vehicle</button><button class="btn big" data-action="extend" data-rid="${r.id}">${ic('calendar')}Extend rental</button>`;
  if (k.status !== 'signed') return `<h2>${k.status === 'sent' ? 'Awaiting signature' : 'Signature required'}</h2><p>${k.status === 'sent' ? `The rental agreement was sent to ${first} for electronic signature.` : `Send the rental agreement to ${first} for electronic signature, or complete it in person on this device.`}</p>
    <button class="btn wa big" data-action="k-send" data-id="${k.id}">${ic('chat')}${k.status === 'sent' ? 'Resend on WhatsApp' : 'Send via WhatsApp'}</button><a class="btn big" href="#/sign/${t.id}.${k.id}">${ic('pen')}Sign on this device</a><button class="btn ghost sm" data-action="k-copy" data-id="${k.id}">${ic('link')}Copy signing link</button>`;
  if (busy) return `<h2>Awaiting vehicle return</h2><p>The vehicle is on rental to ${esc(cust(t, busy.customerId).name)} and is due back ${rel(busy.end)}.</p><a class="btn big" href="#/booking/${busy.id}">View current rental</a>`;
  return `<h2>${r.start < TODAY_ISO ? 'Vehicle not collected' : 'Ready for handover'}</h2><p>Collection ${r.start < TODAY_ISO ? 'was' : 'is'} scheduled for ${when(r.start, r.startTime)}. Record the odometer and fuel level before releasing the keys.</p><button class="btn primary big" data-action="move" data-type="out" data-rid="${r.id}">${ic('key')}Start handover</button>`;
}
PAGES.booking = (t, id, tab) => {
  const r = bookingOf(t, id);
  if (!r) return notFound('Rental not found');
  const k = contractOf(t, r), v = veh(t, r.vehicleId), c = cust(t, r.customerId), gone = r.status === 'cancelled', back = r.status === 'completed', done = back || gone;
  const at = done ? 4 : r.status === 'active' ? 3 : k.status === 'signed' ? 2 : 1;
  const tabs = [['summary', 'Summary'], ['client', 'Client'], ['trips', 'Trips'], ['contract', 'Agreement']], on = tabs.some(x => x[0] === tab) ? tab : 'summary';
  let body;
  if (on === 'summary') {
    const moves = t.inspections.filter(i => i.rentalId === r.id), probs = t.issues.filter(i => i.rentalId === r.id);
    body = `${outstandingCard(t, r)}<div class="cols even sum"><div class="stack">${paymentCard(t, r)}${activityCard(t, r)}</div><div class="stack"><div class="card"><h2>Rental period</h2>${(() => { const o = moves.find(i => i.type === 'out'), n = moves.find(i => i.type === 'in'); return period([o ? 'Collected' : 'Collection', o ? hadFrom(r) : r.start, o ? o.time : r.startTime], [n && back ? 'Returned' : 'Return due', back ? hadUntil(r) : r.end, n && back ? n.time : r.endTime], Math.max(1, diffDays(o ? hadFrom(r) : r.start, back ? hadUntil(r) : r.end))); })()}
      ${lateDays(r) && r.status !== 'upcoming' && !gone ? `<p class="late">${ic('alert')}${plural(lateDays(r), 'day')} overdue</p>` : ''}${facts([['car', 'Vehicle', `<a href="#/car/${v.id}">${esc(vName(v))}</a>`, 'wide'], ['id', 'Registration', esc(v.plate)], r.odoOut != null && ['gauge', 'Odometer out', fmtKm(r.odoOut)], r.odoIn != null && ['gauge', 'Odometer in', fmtKm(r.odoIn)], r.odoIn != null && ['route', 'Distance', fmtKm(r.odoIn - r.odoOut)], r.replaces && ['swap', 'Replaces', `<a href="#/booking/${r.replaces}">Previous vehicle</a>`], r.replacedBy && ['swap', 'Replaced by', `<a href="#/booking/${r.replacedBy}">New rental</a>`]])}</div>
      <div class="card"><div class="card-h"><h2>Inspections</h2>${moves.length ? `<button class="btn sm" data-action="pdf-inspection" data-rid="${r.id}">${ic('download')}Report</button>` : ''}</div>${moves.map(i => moveCard(t, i)).join('') || empty('camera', 'The handover and return will be recorded here.')}</div></div></div>
      ${probs.length ? `<div class="problem-grid">${probs.map(i => problemCard(t, i)).join('')}</div>` : ''}`;
  } else if (on === 'client') {
    const n = t.rentals.filter(x => x.customerId === c.id).length;
    body = `<div class="cols even"><div class="card"><h2>${esc(c.name)}</h2>${clientFacts(c)}<a class="btn big" href="#/customer/${c.id}">View all ${plural(n, 'rental')}</a></div><div class="card"><h2>Documents</h2><div class="docs">${docTile(c, 'id')}${docTile(c, 'licence')}</div></div></div>`;
  } else if (on === 'trips') {
    const ts = rentalTrips(t, r), days = [...new Set(ts.map(x => x.d))];
    body = ts.length ? `<div class="stats three"><div class="stat"><span>Distance</span><b>${fmtKm(sum(ts, x => x.km))}</b></div><div class="stat"><span>Trips</span><b>${ts.length}</b></div><div class="stat"><span>Top speed</span><b class="${Math.max(...ts.map(x => x.max)) > 120 ? 'neg' : ''}">${Math.max(...ts.map(x => x.max))} km/h</b></div></div>
      <div class="card">${days.map(d => `<h3 class="day-h">${fmtDate(d)}<span>${fmtKm(sum(ts.filter(x => x.d === d), x => x.km))}</span></h3>${ts.filter(x => x.d === d).map(x => `<div class="trip"><time>${x.time}</time><span class="grow"><b>${esc(x.from)} → ${esc(x.to)}</b><small>${fmtKm(x.km)} · top speed <span class="${x.max > 120 ? 'neg' : ''}">${x.max} km/h</span></small></span></div>`).join('')}`).join('')}<p class="note">Sample data. The live system receives this from Cartrack.</p></div>`
      : `<div class="card">${empty('route', r.status === 'upcoming' ? 'Cartrack trips will appear here once the rental starts.' : 'No trips were recorded for this rental.')}</div>`;
  } else {
    body = `<div class="contract"><div class="flex contract-h">${chip(...K_STATUS[k.status])}<span class="muted">${k.signedAt ? `Signed ${fmtTs(k.signedAt)}` : ''}</span><button class="btn sm primary" data-action="pdf-agreement" data-id="${k.id}">${ic('download')}Download PDF</button></div>${contractDoc(t, k)}</div>`;
  }
  return {
    title: c.name, sub: `${vName(v)} · ${fmtRange(r)}`, back: ui.back ? ui.back : done ? '#/history' : r.status === 'upcoming' ? '#/bookings/upcoming' : '#/bookings',
    html: `${done ? '' : `<ol class="steps">${['Booked', 'Signed', 'Handed over', 'Returned'].map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? ic('check') : i + 1}</i><span>${s}</span></li>`).join('')}</ol>`}
    ${hereNow(t, c) ? `<a class="gbill" href="#/bill/${hereNow(t, c).id}">${ic('bed')}<span class="grow"><b>Staying in ${unitName(t, hereNow(t, c).unit)}</b><small>Open the guest bill</small></span>${ic('chev', 'go')}</a>` : ''}
    <div class="hero"><div class="hero-pic">${carPic(v)}</div><div class="hero-info">${nextStep(t, r, k)}${r.status === 'upcoming' ? `<div class="actions"><button class="btn sm ghost" data-action="edit-booking" data-rid="${r.id}">${ic('pen')}Change booking</button><button class="btn sm ghost danger" data-action="cancel-booking" data-rid="${r.id}">${ic('x')}Cancel booking</button></div>` : r.status === 'active' && r.end > TODAY_ISO ? `<div class="actions"><button class="btn sm ghost" data-action="swap" data-rid="${r.id}">${ic('swap')}Replace vehicle</button></div>` : ''}</div></div>
    ${pills('rental-tabs', tabs.map(([x, label]) => ({ k: x, label, href: `#/booking/${r.id}/${x}` })), on, 'tabs four')}<div class="stack">${body}</div>`,
  };
};

/* ---------- clients ---------- */
function customerRows(t) {
  const q = ui.custQ.trim().toLowerCase(), digits = q.replace(/[\s-]/g, '');
  const list = t.customers.filter(c => {
    if (!q) return true;
    const plates = t.rentals.filter(r => r.customerId === c.id).map(r => veh(t, r.vehicleId).plate.replace(/[\s-]/g, '').toLowerCase()).join(' ');
    return c.name.toLowerCase().includes(q) || (digits && (c.phone.replace(/\s/g, '').includes(digits) || c.idNumber.includes(digits) || plates.includes(digits)));
  }).sort((a, b) => a.name.localeCompare(b.name));
  const more = list.length - 25;
  return (q ? `<p class="found-n">${plural(list.length, clientWord().toLowerCase())} found</p>` : '') + list.slice(0, ui.custAll ? undefined : 25).map(c => { const rs = t.rentals.filter(r => r.customerId === c.id);
    return `<a class="row" href="#/customer/${c.id}">${avatar(c.name)}<span class="grow"><b>${esc(c.name)}</b><small>${esc(c.phone)} · ${plural(rs.length, 'rental')}</small></span>${c.flagged ? chip('Caution', 'red') : clientChips(t, c, rs)}${ic('chev', 'go')}</a>`; }).join('') + (more > 0 && !ui.custAll ? `<button class="btn big" data-action="c-all">Show all ${list.length}</button>` : '') + (list.length ? '' : empty('search', 'No results match your search.'));
}
const clientWord = () => 'Client';
const hereNow = (t, c) => t.stays.find(s => s.cid === c.id && s.from <= TODAY_ISO && s.to > TODAY_ISO);
const clientChips = (t, c, rs) => `${hereNow(t, c) ? chip(unitName(t, hereNow(t, c).unit), 'green') : ''}${rs.some(r => r.status === 'active') ? chip('On rental', 'blue') : ''}`;
PAGES.customers = t => ({
  sub: plural(t.customers.length, 'client'),
  title: `${clientWord()}s`, action: `<button class="btn" data-action="new-customer">${ic('plus')}Add ${clientWord().toLowerCase()}</button>`,
  html: `<div class="search">${ic('search')}<input id="cust-q" class="input" aria-label="Search" placeholder="Name, mobile, ID or registration" value="${esc(ui.custQ)}" autocomplete="off"></div><div class="card"><div class="list" id="cust-list">${customerRows(t)}</div></div>`,
  after() { $('#cust-q').addEventListener('input', e => { ui.custQ = e.target.value; $('#cust-list').innerHTML = customerRows(t); }); },
});
const waLink = (c, msg) => `https://wa.me/${c.demo ? '' : intlPhone(c.phone)}?text=${encodeURIComponent(msg)}`;
PAGES.customer = (t, id) => {
  const c = t.customers.find(x => x.id === id);
  if (!c) return notFound('Client not found');
  const rs = t.rentals.filter(r => r.customerId === c.id).sort((a, b) => b.start.localeCompare(a.start));
  const stays = t.stays.filter(s => s.cid === c.id).sort((a, b) => b.from.localeCompare(a.from)), onlyHotel = stays.length > 0 && !rs.length;
  return {
    title: c.name, back: ui.custBack || '#/customers',
    html: `${c.flagged ? `<div class="warn">${ic('alert')}<span><b>Caution:</b> ${esc(c.flagNote)}</span></div>` : ''}
    <div class="card profile">${avatar(c.name, 'xl')}<div class="grow"><b>${[stays.length && plural(stays.length, 'stay'), (rs.length || !stays.length) && plural(rs.length, 'rental')].filter(Boolean).join(', ')}</b><small>Client since ${fmtDate(c.since)}</small>${rs.length ? `<small>${money(sum(rs, billed))} billed for rentals</small>` : ''}</div><div class="chips">${clientChips(t, c, rs)}</div></div>
    <div class="actions"><button class="btn primary" data-action="new-booking" data-cid="${c.id}">${ic(stays.length ? 'car' : 'calendar')}${stays.length ? 'Book a car' : 'New booking'}</button><button class="btn" data-action="edit-client" data-cid="${c.id}">${ic('pen')}Edit</button><a class="btn wa" href="${waLink(c, `Hi ${c.name.split(' ')[0]}, this is ${t.owner} from ${t.name}.`)}" target="_blank" rel="noopener">${ic('chat')}WhatsApp</a><a class="btn" href="tel:${esc(c.phone.replace(/\s/g, ''))}">${ic('phone')}Call</a></div>
    <div class="cols"><div class="stack">${stays.length ? `<div class="card"><h2>Stays</h2><div class="list">${stays.map(s => `<a class="row" href="#/unit/${s.unit}"><span class="ricon">${ic('bed')}</span><span class="grow"><b>${unitName(t, s.unit)}, ${plural(diffDays(s.from, s.to), 'night')}</b><small>${fmtDate(s.from)} to ${fmtDate(s.to)}</small></span>${chip(...(s.from > TODAY_ISO ? ['Coming', 'violet'] : s.to > TODAY_ISO ? ['Staying', 'green'] : ['Left', 'grey']))}</a>`).join('')}</div></div>` : ''}${onlyHotel ? '' : `<div class="card"><h2>Rental history</h2>${bookingList(t, rs.slice(0, 6), 'No rentals recorded', '', 'client')}${rs.length > 6 ? `<button class="btn big" data-action="h-client" data-cid="${c.id}">View all ${rs.length} rentals</button>` : ''}</div>`}</div>
      <div class="stack"><div class="card"><h2>Details</h2>${clientFacts(c, !onlyHotel)}</div><div class="card"><h2>Documents</h2><div class="docs">${docTile(c, 'id')}${onlyHotel ? '' : docTile(c, 'licence')}</div></div>
      <button class="btn ghost sm danger" data-action="toggle-flag" data-id="${c.id}">${ic('flag')}${c.flagged ? 'Remove caution' : 'Add caution note'}</button></div></div>`,
  };
};

/* ---------- contract ---------- */
const TERMS = [
  'The renter must return the vehicle on the agreed date and time, with the same fuel level as at handover.',
  'Only the renter named in this agreement may drive the vehicle, and must hold a valid driver’s licence at all times.',
  'The renter is responsible for all traffic fines, tolls and e-toll charges incurred during the rental period. An admin fee of R150 applies per fine.',
  'Smoking is not allowed in the vehicle. A cleaning fee of R500 applies if this is breached.',
  'The vehicle may not leave South Africa, be used off-road, or be used for ride-hailing without written permission.',
  'Any accident, damage or mechanical problem must be reported to the owner immediately. The renter is liable for damage not caused by fair wear and tear, up to the excess amount.',
  'Late returns are charged at the daily rate for each day or part of a day.',
  'Any outstanding amount, including fines, fuel, damage and late fees, is payable within 7 days after the vehicle is returned.',
  'The handover and return odometer readings, fuel levels and return photos form part of this agreement.',
];
function contractDoc(t, k) {
  const r = bookingOf(t, k.rentalId), v = veh(t, r.vehicleId), c = cust(t, r.customerId);
  const ext = r.ext || [], { end, days, total } = signedTerms(r);
  const g = rows => `<div class="paper-grid">${rows.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>`;
  return `<div class="paper">
    <div class="paper-h"><div><b>${esc(t.name)}</b><small>${esc(t.city)} · ${esc(t.phone)}</small></div><div><h2>Vehicle Rental Agreement</h2><small>No. ${esc(k.number)} · ${fmtTs(k.createdAt)}</small></div></div>
    <h3>Renter</h3>${g([['Full name', esc(c.name)], ['ID or passport number', esc(c.idNumber) || '—'], ['Licence number', esc(c.licence) || '—'], ['Licence expiry', c.licenceExpiry ? fmtDate(c.licenceExpiry) : '—'], ['Mobile number', esc(c.phone)], ['Address', esc(c.address) || '—']])}
    <h3>Vehicle</h3>${g([['Vehicle', `${v.year || ''} ${esc(vName(v))}`], ['Registration', esc(v.plate)], ['Colour', esc(v.colour) || '—'], ['Odometer at handover', r.odoOut != null ? fmtKm(r.odoOut) : 'Recorded at handover']])}
    <h3>Rental period and charges</h3>${g([['Collection', when(r.start, r.startTime)], ['Return', when(end, r.endTime)], ['Daily rate', `${money(r.rate)} × ${days} day${days === 1 ? '' : 's'}`], ['Rental total', money(total)]])}
    ${ext.length ? `<h3>Changes after signing</h3>${g(ext.map(x => [EXT_TEXT[x.kind](x), `${x.amount < 0 ? '−' : '+'} ${money(Math.abs(x.amount))}`]))}` : ''}
    <h3>Terms and conditions</h3><ol>${TERMS.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <div class="sigs"><div><div class="sig-box">${k.status === 'signed' ? (k.signature ? `<img src="${k.signature}" alt="Signature">` : `<span class="sig-script">${esc(k.signerName)}</span>`) : '<em>Awaiting signature</em>'}</div><small>Renter: ${esc(k.signerName)}${k.signedAt ? ' · ' + fmtTs(k.signedAt) : ''}</small></div>
      <div><div class="sig-box"><span class="sig-script">${esc(t.owner)}</span></div><small>For ${esc(t.name)}</small></div></div>
    <p class="paper-foot">Demo template only. Have the final wording checked by a legal professional.</p></div>`;
}
const signLink = (t, k) => `${location.href.split('#')[0]}#/sign/${t.id}.${k.id}`;

/* ---------- shuttle trips ---------- */
const shuttleTrips = t => t.trips.slice().sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time));
function tripList(ts, none) {
  return `<div class="list">${ts.map(x => `<div class="row"><span class="ricon">${ic('route')}</span><span class="grow"><b>${esc(x.from)} → ${esc(x.to)}</b><small>${x.date === TODAY_ISO ? 'Today' : fmtDate(x.date)}, ${x.time} · ${x.pax} passenger${x.pax === 1 ? '' : 's'}</small></span><span class="end"><b>${money(x.amount)}</b>${x.paid ? `<small>Paid · ${esc(x.method || 'Cash')}</small>` : `<button class="btn sm" data-action="paid" data-id="${x.id}">Record payment</button>`}</span></div>`).join('') || empty('route', none)}</div>`;
}
PAGES.trips = (t, id) => {
  const on = id === 'unpaid' ? 'unpaid' : 'all', all = shuttleTrips(t), unpaid = all.filter(x => !x.paid);
  const rows = () => { const q = (ui.tripQ || '').trim().toLowerCase(), list = (on === 'all' ? all : unpaid).filter(x => !q || `${x.from} ${x.to} ${x.client} ${fmtDate(x.date)} ${x.method || ''}`.toLowerCase().includes(q)); return tripList(list.slice(0, 40), q ? 'No trips match your search.' : on === 'all' ? 'No trips recorded.' : 'There are no outstanding payments.') + (list.length > 40 ? `<p class="note center">Showing the latest 40 of ${list.length} trips. Search to find others.</p>` : ''); };
  return {
    title: 'Trips', action: `<button class="btn primary" data-action="new-trip">${ic('plus')}Log a trip</button>`,
    after() { $('#trip-q').addEventListener('input', e => { ui.tripQ = e.target.value; $('#trip-list').innerHTML = rows(); }); },
    html: `${pills('trips', [{ k: 'all', label: 'All trips', href: '#/trips' }, { k: 'unpaid', label: 'Outstanding', href: '#/trips/unpaid', n: unpaid.length }], on, 'tabs')}<div class="search">${ic('search')}<input class="input" id="trip-q" type="search" aria-label="Search trips" placeholder="Search by place, client or date" value="${esc(ui.tripQ || '')}" autocomplete="off"></div><div class="card" id="trip-list">${rows()}</div>`,
  };
};

/* ---------- reports ---------- */
function niceMax(v) { if (v <= 0) return 1000; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
function barChart(labels, a, b, on) {
  const W = 560, H = 220, pl = 46, pr = 4, pt = 12, pb = 28, max = niceMax(Math.max(...a, ...b, 1));
  const ih = H - pt - pb, gw = (W - pl - pr) / labels.length, bw = 24, y = v => pt + ih - (v / max) * ih;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income and expenses for the last 6 months">`;
  for (let i = 0; i <= 2; i++) { const v = max * i / 2; s += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="c-grid"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" class="c-axis">${moneyK(v)}</text>`; }
  labels.forEach((l, i) => {
    const cx = pl + gw * i + gw / 2, bar = (x, v, cls, name) => `<rect x="${x}" y="${y(v)}" width="${bw}" height="${Math.max(0, pt + ih - y(v))}" rx="4" class="${cls}"><title>${l} · ${name}: ${money(v)}</title></rect>`;
    s += `<g class="${i === on ? '' : 'dim'}">${bar(cx - bw - 1, a[i], 'c-in', 'Income')}${bar(cx + 1, b[i], 'c-ex', 'Expenses')}</g><text x="${cx}" y="${H - 8}" text-anchor="middle" class="c-label ${i === on ? 'on' : ''}">${l}</text>`;
  });
  return s + '</svg>';
}
PAGES.reports = t => {
  const months = lastMonths(6);
  if (!months.includes(ui.rMonth)) ui.rMonth = CUR_MONTH;
  if (ui.rVeh !== 'all' && !fleet(t).some(v => v.id === ui.rVeh)) ui.rVeh = 'all';
  const one = ui.rVeh !== 'all' && veh(t, ui.rVeh), i = months.indexOf(ui.rMonth), series = months.map(k => metrics(t, ui.rVeh, k)), m = series[i];
  const ex = t.expenses.filter(e => monthKey(e.date) === ui.rMonth && (one ? e.vehicleId === one.id : fleet(t).some(v => v.id === e.vehicleId))).sort((a, b) => b.date.localeCompare(a.date));
  return {
    title: 'Reports', action: `<button class="btn primary" data-action="new-expense">${ic('plus')}Add expense</button>`,
    html: `<div class="month"><button class="btn icon" data-action="month" data-d="-1" aria-label="Previous month" ${i === 0 ? 'disabled' : ''}>${ic('back')}</button><b>${monthLabel(ui.rMonth, true)}</b><button class="btn icon flip" data-action="month" data-d="1" aria-label="Next month" ${i === months.length - 1 ? 'disabled' : ''}>${ic('back')}</button>
        ${one ? `<button class="btn sm" data-action="r-car" data-vid="all" aria-label="Show all vehicles">${esc(vName(one))}${ic('x')}</button>` : ''}</div>
      <div class="stats three"><div class="stat"><span>Income</span><b>${money(m.income)}</b></div><div class="stat"><span>Expenses</span><b>${money(m.expenses)}</b></div><div class="stat main"><span>Profit</span><b class="${m.profit < 0 ? 'neg' : ''}">${money(m.profit)}</b></div></div>
      <div class="cols even">
        <div class="stack"><div class="card"><div class="card-h"><h2>Last 6 months</h2><div class="legend"><span class="in">Income</span><span class="ex">Expenses</span></div></div>${barChart(months.map(k => monthLabel(k).slice(0, 3)), series.map(x => x.income), series.map(x => x.expenses), i)}</div>
        ${!one && fleet(t).length > 1 ? `<div class="card"><h2>Profit per vehicle</h2><div class="list">${fleet(t).map(v => { const x = metrics(t, v.id, ui.rMonth); return `<button class="row" data-action="r-car" data-vid="${v.id}">${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>Income ${money(x.income)} · Expenses ${money(x.expenses)}</small></span><b class="${x.profit < 0 ? 'neg' : 'pos'}">${money(x.profit)}</b></button>`; }).join('')}</div></div>` : ''}</div>
        <div class="card"><h2>Expenses</h2><div class="list">${ex.map(e => `<div class="row"><span class="grow"><b>${esc(e.category)}</b><small>${esc(vName(veh(t, e.vehicleId)))} · ${fmtDate(e.date)}</small></span><b>${money(e.amount)}</b></div>`).join('') || empty('wallet', 'No expenses recorded this month.')}</div></div>
      </div>
      <div class="actions"><button class="btn" data-action="pdf-report">${ic('download')}Download PDF</button><button class="btn ghost" data-action="export-csv">${ic('download')}Export to Excel</button></div>`,
  };
};
function notFound(msg) { return { title: msg, back: '#/home', html: `<div class="card">${empty('search', 'This record may have been removed when the demo data was reset.')}</div>` }; }

/* ---------- PDF documents ----------
   A small PDF writer, so documents download as real PDF files without a server or
   an outside library. Measurements are in points, from the top left of an A4 page. */
const PDF_WIDTHS = {
  n: '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number),
  b: '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number),
};
const PDF_WIDE = { 133: 1000, 145: 222, 146: 222, 147: 333, 148: 333, 149: 350, 151: 1000, 160: 278, 183: 278, 188: 834, 189: 834, 190: 834 };
const PDF_CHARS = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '−': 150 };
function pdfText(s) { // to the PDF's own character set; letters it does not have lose their accent
  return [...String(s ?? '').replace(/→/g, 'to')].map(c => { const n = c.codePointAt(0); if (n >= 32 && n < 127 || n >= 160 && n < 256) return c; if (PDF_CHARS[c]) return String.fromCharCode(PDF_CHARS[c]); const x = c.normalize('NFD').replace(/[̀-ͯ]/g, ''); return /^[\x20-\x7e]+$/.test(x) ? x : n < 32 ? ' ' : '?'; }).join('');
}
function makePdf(t, { title, number, date = nowTs(), to }) {
  const W = 595.28, H = 841.89, L = 46, R = W - 46, pages = [], images = [], INK = [.07, .1, .11], SOFT = [.36, .42, .46], RULE = [.87, .89, .9], BRAND = [.06, .46, .43];
  let ops, y;
  const f = n => Number(n.toFixed(2)), rgb = c => c.map(f).join(' ');
  const width = (s, size, bold) => [...pdfText(s)].reduce((a, c) => a + (PDF_WIDTHS[bold ? 'b' : 'n'][c.charCodeAt(0) - 32] ?? PDF_WIDE[c.charCodeAt(0)] ?? 556), 0) / 1000 * size;
  const d = {
    get y() { return y; }, set y(v) { y = v; }, L, R, W, H,
    page() { ops = []; pages.push({ ops, images: new Set() }); y = 46; },
    need(h) { if (y + h > H - 62) { d.page(); return true; } return false; },
    text(x, yy, s, { size = 10, bold, color = INK, align = 'left' } = {}) { const w = width(s, size, bold), px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x; ops.push(`BT /${bold ? 'B' : 'N'} ${size} Tf ${rgb(color)} rg ${f(px)} ${f(H - yy)} Td (${pdfText(s).replace(/[\\()]/g, '\\$&')}) Tj ET`); },
    line(x1, y1, x2, y2, color = RULE, w = .7) { ops.push(`${rgb(color)} RG ${w} w ${f(x1)} ${f(H - y1)} m ${f(x2)} ${f(H - y2)} l S`); },
    box(x, yy, w, h, color) { ops.push(`${rgb(color)} rg ${f(x)} ${f(H - yy - h)} ${f(w)} ${f(h)} re f`); },
    wrap(s, w, size = 10, bold) { const out = []; String(s ?? '').split('\n').forEach(p => { let row = ''; p.split(' ').forEach(x => { while (width(x, size, bold) > w && x.length > 4) { let n = x.length; while (width(x.slice(0, n), size, bold) > w) n--; if (row) { out.push(row); row = ''; } out.push(x.slice(0, n)); x = x.slice(n); } const next = row ? `${row} ${x}` : x; if (width(next, size, bold) > w) { out.push(row); row = x; } else row = next; }); out.push(row); }); return out; },
    para(s, { size = 10, bold, color = INK, x = L, w = R - L, gap = 4, lead = 1.4 } = {}) { d.wrap(s, w, size, bold).forEach(row => { d.need(size * lead); d.text(x, y + size, row, { size, bold, color }); y += size * lead; }); y += gap; },
    section(s) { d.need(56); y += 12; d.text(L, y + 11, s, { size: 11.5, bold: true, color: BRAND }); y += 18; d.line(L, y, R, y); y += 5; },
    pairs(rows, cols = 2) { // label and value, in columns
      const gap = 26, cw = (R - L - gap * (cols - 1)) / cols;
      for (let i = 0; i < rows.length; i += cols) { const set = rows.slice(i, i + cols).map(([a, b]) => [a, d.wrap(b === '' || b == null ? '-' : b, cw * .6, 9.5, true)]), h = Math.max(...set.map(x => x[1].length)) * 12.5 + 7; d.need(h); set.forEach(([a, b], c) => { const x = L + c * (cw + gap); d.text(x, y + 12, a, { size: 9.5, color: SOFT }); b.forEach((row, n) => d.text(x + cw, y + 12 + n * 12.5, row, { size: 9.5, bold: true, align: 'right' })); d.line(x, y + h - 1, x + cw, y + h - 1); }); y += h; }
      y += 4;
    },
    table(cols, rows, { total } = {}) { // cols: [title, width share, 'right'?]
      const sumW = sum(cols, c => c[1]), xs = []; let x = L; cols.forEach(c => { const w = c[1] / sumW * (R - L); xs.push([x, w]); x += w; });
      const head = () => { d.box(L, y, R - L, 20, [.95, .96, .97]); cols.forEach((c, i) => d.text(c[2] ? xs[i][0] + xs[i][1] - 6 : xs[i][0] + 6, y + 13.5, c[0], { size: 8.5, bold: true, color: SOFT, align: c[2] || 'left' })); y += 20; };
      d.need(60); head();
      rows.forEach(r => { const cells = r.map((s, i) => (cols[i][2] ? [String(s)] : d.wrap(s, xs[i][1] - 12, 9))) /* amounts never wrap */, h = Math.max(...cells.map(c => c.length)) * 12 + 8; if (d.need(h)) head(); cells.forEach((c, i) => c.forEach((row, n) => d.text(cols[i][2] ? xs[i][0] + xs[i][1] - 6 : xs[i][0] + 6, y + 13 + n * 12, row, { size: 9, align: cols[i][2] || 'left' }))); y += h; d.line(L, y, R, y); });
      (total || []).forEach(([a, b, strong]) => { d.need(22); d.text(R - 130, y + 15, a, { size: strong ? 11 : 9.5, bold: strong, color: strong ? INK : SOFT, align: 'right' }); d.text(R - 6, y + 15, b, { size: strong ? 11 : 9.5, bold: true, align: 'right' }); y += 20; });
      y += 6;
    },
    async load(src, max = 900) { const im = new Image(); im.src = src; await im.decode(); const s = Math.min(1, max / Math.max(im.naturalWidth || 400, im.naturalHeight || 250)), c = document.createElement('canvas'); c.width = Math.round((im.naturalWidth || 400) * s); c.height = Math.round((im.naturalHeight || 250) * s); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); images.push({ data: atob(c.toDataURL('image/jpeg', .82).split(',')[1]), w: c.width, h: c.height }); return images.length - 1; },
    image(i, x, yy, w, h) { const im = images[i], s = Math.min(w / im.w, h / im.h), iw = im.w * s, ih = im.h * s; pages.at(-1).images.add(i); ops.push(`q ${f(iw)} 0 0 ${f(ih)} ${f(x + (w - iw) / 2)} ${f(H - yy - (h + ih) / 2)} cm /I${i} Do Q`); },
    save(name) {
      pages.forEach((p, i) => { ops = p.ops; d.line(L, H - 44, R, H - 44); d.text(L, H - 30, `${t.name} · ${t.phone}`, { size: 8, color: SOFT }); d.text(R, H - 30, `Page ${i + 1} of ${pages.length}`, { size: 8, color: SOFT, align: 'right' }); });
      const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', `<< /Title (${pdfText(`${title} ${number || ''}`).replace(/[\\()]/g, '\\$&')}) /Author (${pdfText(t.name).replace(/[\\()]/g, '\\$&')}) /Creator (${APP_NAME}) >>`];
      const im0 = objs.length + 1; images.forEach(im => objs.push(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`));
      const kids = []; pages.forEach(p => { const body = p.ops.join('\n'); objs.push(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${objs.length} 0 R /Resources << /Font << /N 3 0 R /B 4 0 R >> /XObject << ${[...p.images].map(i => `/I${i} ${im0 + i} 0 R`).join(' ')} >> >> >>`); kids.push(`${objs.length} 0 R`); });
      objs[1] = `<< /Type /Pages /Count ${pages.length} /Kids [${kids.join(' ')}] >>`;
      let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at = objs.map((o, i) => { const n = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return n; }), x = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`;
      download(new Blob([Uint8Array.from(out, c => c.charCodeAt(0) & 255)], { type: 'application/pdf' }), name);
    },
  };
  d.page(); d.box(0, 0, W, 7, BRAND);
  d.text(L, 50, t.name, { size: 15, bold: true }); d.text(L, 65, `${t.city} · ${t.phone}`, { size: 9, color: SOFT });
  d.text(R, 50, title, { size: 15, bold: true, color: BRAND, align: 'right' }); d.text(R, 65, [number, fmtTs(date)].filter(Boolean).join(' · '), { size: 9, color: SOFT, align: 'right' });
  y = 80; if (to) { d.line(L, y, R, y); y += 8; d.text(L, y + 10, 'Prepared for', { size: 8.5, color: SOFT }); d.text(L, y + 24, to.name, { size: 11, bold: true }); d.text(L, y + 37, [to.phone, to.idNumber && `ID/passport ${to.idNumber}`].filter(Boolean).join(' · '), { size: 9, color: SOFT }); y += 44; }
  return d;
}
const mode0 = t => state.session && state.session.tenant === t.id && state.session.mode === 'shuttle' ? 'shuttle' : 'rental'; // the signing page has no session
const when = (d, time) => `${fmtDate(d)}${time ? `, ${time}` : ''}`;

async function agreementPdf(t, k) {
  const r = bookingOf(t, k.rentalId), v = veh(t, r.vehicleId), c = cust(t, r.customerId), s = signedTerms(r), d = makePdf(t, { title: 'Vehicle Rental Agreement', number: `No. ${k.number}`, date: k.createdAt });
  d.section('Renter'); d.pairs([['Full name', c.name], ['ID or passport number', c.idNumber], ['Licence number', c.licence], ['Licence expiry', c.licenceExpiry ? fmtDate(c.licenceExpiry) : ''], ['Mobile number', c.phone], ['Address', c.address]]);
  d.section('Vehicle'); d.pairs([['Vehicle', `${v.year || ''} ${vName(v)}`.trim()], ['Registration', v.plate], ['Colour', v.colour], ['Odometer at handover', r.odoOut != null ? fmtKm(r.odoOut) : 'Recorded at handover']]);
  d.section('Rental period and charges'); d.pairs([['Collection', when(r.start, r.startTime)], ['Return', when(s.end, r.endTime)], ['Daily rate', `${money(r.rate)} x ${plural(s.days, 'day')}`], ['Rental total', money(s.total)]]);
  if ((r.ext || []).length) { d.section('Changes after signing'); d.pairs(r.ext.map(x => [EXT_TEXT[x.kind](x), `${x.amount < 0 ? '-' : '+'} ${money(Math.abs(x.amount))}`]), 1); }
  d.section('Terms and conditions'); TERMS.forEach((x, i) => { const rows = d.wrap(x, d.R - d.L - 20, 9); d.need(rows.length * 12.5 + 3); d.text(d.L, d.y + 9, `${i + 1}.`, { size: 9 }); rows.forEach((row, n) => d.text(d.L + 20, d.y + 9 + n * 12.5, row, { size: 9 })); d.y += rows.length * 12.5 + 3; });
  d.need(120); d.y += 18; const half = (d.R - d.L - 30) / 2, y = d.y;
  if (k.signature) d.image(await d.load(k.signature), d.L, y, half, 52); else d.text(d.L + half / 2, y + 40, k.status === 'signed' ? k.signerName : 'Awaiting signature', { size: k.status === 'signed' ? 16 : 10, color: k.status === 'signed' ? [.12, .23, .54] : [.48, .52, .58], align: 'center' });
  d.text(d.L + half * 1.5 + 30, y + 40, t.owner, { size: 16, color: [.12, .23, .54], align: 'center' });
  [[d.L, `Renter: ${k.signerName}`, k.signedAt ? `Signed electronically on ${fmtTs(k.signedAt)}` : ''], [d.L + half + 30, `For ${t.name}`, '']].forEach(([x, a, b]) => { d.line(x, y + 56, x + half, y + 56, [.2, .24, .28]); d.text(x, y + 68, a, { size: 9 }); if (b) d.text(x, y + 80, b, { size: 8, color: [.45, .5, .55] }); });
  d.save(`Rental agreement ${k.number}.pdf`);
}
function invoicePdf(t, r) {
  const k = contractOf(t, r), v = veh(t, r.vehicleId), c = cust(t, r.customerId), d = makePdf(t, { title: 'Invoice', number: `INV-${k.number}`, to: c }), s = signedTerms(r), at = type => (t.inspections.find(i => i.rentalId === r.id && i.type === type) || {}).time;
  d.section('Rental'); d.pairs([['Vehicle', vName(v)], ['Registration', v.plate], ['Collection', when(hadFrom(r), at('out') || r.startTime)], ['Return', when(r.inOn || r.end, at('in') || r.endTime)], ['Agreement', k.number], ['Distance', r.odoIn != null ? fmtKm(r.odoIn - r.odoOut) : 'In progress']]);
  d.section('Charges'); d.table([['Description', 4], ['Date', 1.4], ['Amount', 1.4, 'right']], [...(r.status === 'cancelled' ? [['Cancelled booking', fmtDate(r.cancelledOn), money(0)]] : [[`Vehicle rental, ${plural(s.days, 'day')} at ${money(r.rate)}`, fmtDate(r.start), money(s.total)]]), ...(r.status === 'cancelled' ? [] : r.ext || []).map(x => [EXT_TEXT[x.kind](x), fmtDate(x.on), money(x.amount)]), ...(r.charges || []).map(x => [x.note ? `${x.what}: ${x.note}` : x.what, fmtDate(x.date), money(x.amount)])], { total: [['Total', money(billed(r)), true]] });
  if (r.payments.length) { d.section('Payments'); d.table([['Description', 4], ['Date', 1.4], ['Amount', 1.4, 'right']], r.payments.map(p => [`${PAY_WHAT[p.what]}, ${p.method}${p.ref ? `, ref ${p.ref}` : ''}`, fmtDate(p.date), money(p.what === 'refund' ? p.amount : -p.amount)]), {}); }
  d.need(50); d.y += 6; d.box(d.L, d.y, d.R - d.L, 34, [.94, .97, .96]); d.text(d.L + 12, d.y + 22, rentalOwed(r) ? 'Balance due' : 'Paid in full', { size: 12, bold: true }); d.text(d.R - 12, d.y + 22, money(rentalOwed(r)), { size: 14, bold: true, align: 'right' }); d.y += 46;
  if (rentalOwed(r)) d.para(`Please use ${k.number} as your payment reference.`, { size: 9, color: [.36, .42, .46] });
  d.save(`Invoice ${k.number}.pdf`);
}
function quotePdf(t) {
  const { from, to } = ui.av, days = diffDays(from, to), free = fleet(t).filter(v => !clash(t, v.id, from, to)), d = makePdf(t, { title: 'Quotation' });
  d.section('Rental period'); d.pairs([['Collection', fmtDay(from)], ['Return', fmtDay(to)], ['Duration', plural(days, 'day')], ['Prepared by', t.owner]]);
  d.section('Available vehicles'); d.table([['Vehicle', 3], ['Type', 1.4], ['Year', .8], ['Daily rate', 1.2, 'right'], ['Total', 1.2, 'right']], free.map(v => [vName(v), BODY_NAME[v.body] || '', String(v.year || ''), money(v.rate), money(v.rate * days)]));
  d.para('Prices are valid today and subject to availability at the time of booking. A valid driver’s licence and an ID or passport are required.', { size: 9, color: [.36, .42, .46] });
  d.save(`Quotation ${fmtDate(from).replace(/\//g, '-')}.pdf`);
}
async function inspectionPdf(t, r) {
  const v = veh(t, r.vehicleId), c = cust(t, r.customerId), k = contractOf(t, r), d = makePdf(t, { title: 'Inspection Report', number: k.number, to: c });
  d.section('Vehicle'); d.pairs([['Vehicle', vName(v)], ['Registration', v.plate]]);
  for (const i of t.inspections.filter(x => x.rentalId === r.id).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) {
    d.need(i.photos.length ? 260 : 110); d.section(i.type === 'out' ? 'Handover' : 'Return'); d.pairs([['Date and time', when(i.date, i.time)], ['Completed by', i.by], ['Odometer', fmtKm(i.odo)], ['Fuel level', fuelLabel(i.fuel)]]); if (i.notes) d.pairs([['Notes', i.notes]], 1);
    const w = (d.R - d.L - 14) / 2; for (let n = 0; n < i.photos.length; n += 2) { d.need(168); for (const [c2, p] of i.photos.slice(n, n + 2).entries()) { const x = d.L + c2 * (w + 14), im = await d.load(p.src); d.box(x, d.y + 4, w, 140, [.96, .97, .97]); d.image(im, x, d.y + 4, w, 140); d.text(x, d.y + 156, p.label, { size: 8.5, color: [.36, .42, .46] }); } d.y += 166; }
    if (!i.photos.length && i.type === 'in') d.para('No photos were recorded for this inspection.', { size: 9, color: [.36, .42, .46] });
  }
  const iss = t.issues.filter(i => i.rentalId === r.id); if (iss.length) { d.section('Reported issues'); d.table([['Description', 4], ['Status', 1.2], ['Estimated cost', 1.4, 'right']], iss.map(i => [i.title, i.status === 'resolved' ? 'Resolved' : 'Open', i.cost ? money(i.cost) : '-'])); }
  d.save(`Inspection report ${k.number}.pdf`);
}
function historyPdf(t) {
  const list = historyFind(t), d = makePdf(t, { title: 'Rental History' }), h = ui.h;
  d.section('Summary'); d.pairs([['Vehicle', h.car === 'all' ? 'All vehicles' : vName(veh(t, h.car))], ['Period', h.from || h.to ? `${h.from ? fmtDate(h.from) : 'Start'} to ${h.to ? fmtDate(h.to) : 'today'}` : 'All dates'], ['Rentals', String(list.length)], ['Total billed', money(sum(list, billed))]]);
  d.section('Rentals'); d.table([['Client', 2.15], ['Vehicle', 2.8], ['Period', 2.75], ['Agreement', 1.2], ['Billed', 1.15, 'right'], ['Due', .95, 'right']], list.map(r => [cust(t, r.customerId).name, `${veh(t, r.vehicleId).model} ${veh(t, r.vehicleId).plate}`, fmtRange(r), contractOf(t, r).number, r.status === 'cancelled' ? 'Cancelled' : money(billed(r)), money(rentalOwed(r))]));
  d.save('Rental history.pdf');
}
function reportPdf(t) {
  const key = ui.rMonth, all = ui.rVeh === 'all', cars = all ? fleet(t) : [veh(t, ui.rVeh)], m = metrics(t, ui.rVeh, key), d = makePdf(t, { title: 'Monthly Report', number: monthLabel(key, true) });
  d.section('Summary'); d.pairs([['Income', money(m.income)], ['Expenses', money(m.expenses)], ['Profit', money(m.profit)], ['Vehicles', all ? 'All vehicles' : vName(cars[0])]]);
  d.section('Per vehicle'); d.table([['Vehicle', 2.4], ['Registration', 1.5], ['Income', 1.2, 'right'], ['Expenses', 1.2, 'right'], ['Profit', 1.2, 'right']], cars.map(v => { const x = metrics(t, v.id, key); return [vName(v), v.plate, money(x.income), money(x.expenses), money(x.profit)]; }));
  const ex = t.expenses.filter(e => monthKey(e.date) === key && cars.some(v => v.id === e.vehicleId)).sort((a, b) => a.date.localeCompare(b.date)); if (ex.length) { d.section('Expenses'); d.table([['Date', 1.2], ['Category', 1.6], ['Vehicle', 2.4], ['Amount', 1.2, 'right']], ex.map(e => [fmtDate(e.date), e.category, vName(veh(t, e.vehicleId)), money(e.amount)]), { total: [['Total', money(sum(ex, e => e.amount)), true]] }); }
  d.save(`Report ${monthLabel(key, true)}.pdf`);
}
const makeDoc = async fn => { try { await fn(); toast('PDF downloaded'); } catch (e) { console.error(e); toast('The PDF could not be created. Please try again.', 'error'); } };

/* ==========================================================================
   LOGIN & CUSTOMER SIGNING PAGE
   ========================================================================== */
/* A simulation of signing in. This is NOT security: the details are in this file and
   anyone can read them. The live system checks passwords on the server. */
const DEMO_LOGIN = { username: 'mohammed', password: 'demo1234', tenant: 'mohammed', mode: 'main' };
const ACCOUNTS = { mohammed: { role: 'manager', who: 'boss' }, sarah: { role: 'supervisor', who: 's9' }, nomsa: { role: 'cleaner', who: 's1' } };
function renderLogin() {
  $('#app').innerHTML = `<main class="login enter">
    <div class="login-h">${ic('suite', 'logo')}<h1>${APP_NAME}</h1><p>Apartments, car rental and shuttle</p></div>
    <form class="login-card" id="login-form" novalidate><div><h2>Welcome back</h2><p>Sign in to manage your business.</p></div>
      ${input('username', 'Username', `value="${DEMO_LOGIN.username}" autocapitalize="none" spellcheck="false" required`)}
      <label class="field"><span class="label">Password</span><span class="pw"><input class="input" name="password" type="password" value="${DEMO_LOGIN.password}" autocomplete="off" required><button type="button" data-action="show-password" aria-label="Show password">${ic('eye')}</button></span></label>
      <p class="login-err" role="alert" hidden></p>
      <button class="btn primary big" type="submit">Sign in</button>
      <button class="link" type="button" data-action="forgot">Forgot your password?</button></form>
    <div class="accounts"><p>Demo accounts</p><div>${[['mohammed', 'Manager', 'Mohammed'], ['sarah', 'Supervisor', 'Sarah'], ['nomsa', 'Cleaner', 'Nomsa']].map(([k, role, name], i) => `<button type="button" class="${i ? '' : 'on'}" data-action="account" data-v="${k}">${avatar(name)}<span><b>${name}</b><small>${role}</small></span></button>`).join('')}</div></div>
    <p class="note">Demonstration version with sample data. <button class="link" data-action="credits">Photo credits</button></p></main>`;
  const form = $('#login-form'), err = $('.login-err', form), btn = $('[type=submit]', form);
  form.addEventListener('input', () => { err.hidden = true; });
  form.addEventListener('submit', e => {
    e.preventDefault(); if (btn.disabled || !validate(form)) return;
    const name = form.elements.username.value.trim().toLowerCase(), pass = form.elements.password.value;
    btn.disabled = true; btn.innerHTML = '<span class="spin" aria-hidden="true"></span>Signing in'; err.hidden = true;
    setTimeout(() => { // a short wait, as if a server answers
      if (!form.isConnected) return;
      const a = ACCOUNTS[name]; if (a && pass === DEMO_LOGIN.password) { signIn(DEMO_LOGIN.tenant, DEMO_LOGIN.mode, a.role, a.who); return; }
      btn.disabled = false; btn.textContent = 'Sign in'; err.textContent = 'Incorrect username or password. Please try again.'; err.hidden = false; form.elements.password.select();
    }, reduceMotion() ? 0 : 700);
  });
}
function signIn(tenant, side, role = 'manager', who = 'boss') {
  forget(); state.session = { tenant, mode: side, role, who }; loadPart(); Object.assign(ui, { unitQ: '', unitF: 'all', pick: [], files: null, again: false, mon: '', payM: '' }); ui.rVeh = 'all'; ui.custQ = ''; ui.av = { from: TODAY_ISO, to: iso(addDays(3)) }; ui.h = { ...NO_FILTER }; save(); go('#/' + homeOf());
}

function renderSign(id) {
  const [tid, kid] = String(id).split('.');
  const t = state.tenants[tid], k = t && t.contracts.find(c => c.id === kid);
  if (!k) { $('#app').innerHTML = `<main class="sign"><div class="card center"><h1>Link not found</h1><p>This signing link is no longer valid. Please contact the rental company.</p></div></main>`; return; }
  const owner = state.session && state.session.tenant === tid;
  const r = bookingOf(t, k.rentalId), v = veh(t, r.vehicleId), c = cust(t, r.customerId), days = diffDays(r.start, r.end);
  const back = owner ? `<a class="back" href="#/booking/${r.id}">${ic('back')}Back to ${APP_NAME}</a>` : '';
  const summary = `<div class="sign-car">${thumb(v)}<div class="grow"><b>${esc(vName(v))}</b><small>${fmtDate(r.start)} to ${fmtDate(r.end)} · ${days} day${days === 1 ? '' : 's'}</small></div></div>
    ${period(['Collection', r.start, r.startTime], ['Return', r.end, r.endTime], days)}<div class="due plain"><span><small>Rental total</small><b>${money(r.total)}</b></span></div>`;
  if (r.status === 'cancelled') { $('#app').innerHTML = `<main class="sign">${back}<div class="card center"><h1>Booking cancelled</h1><p>This booking was cancelled and no longer needs a signature.</p></div></main>`; return; }
  if (k.status === 'signed') {
    $('#app').innerHTML = `<main class="sign">${back}<div class="card"><div class="center"><span class="tick">${ic('check')}</span><h1>Agreement signed</h1><p>Thank you. ${esc(t.name)} has received your signed rental agreement.</p></div>${summary}<button class="btn big" data-action="pdf-agreement" data-tenant="${t.id}" data-id="${k.id}">${ic('download')}Download a copy</button>${owner ? `<a class="btn primary big" href="#/booking/${r.id}">Continue</a>` : ''}</div></main>`;
    return;
  }
  $('#app').innerHTML = `<main class="sign">${back}<form class="card" id="sign-form" novalidate><h1>Rental agreement</h1><p>${esc(t.name)} has prepared this agreement for ${esc(c.name)}. Please review and sign below.</p>${summary}
    <details class="fold"><summary>${ic('chev')}View terms and conditions</summary><ol class="terms">${TERMS.map(x => `<li>${esc(x)}</li>`).join('')}</ol></details>
    <div class="field"><div class="label">Signature <button type="button" class="link" data-action="sig-clear">Clear</button></div><div class="sig-pad"><canvas id="sig-canvas"></canvas><span>Sign here</span></div></div>
    <label class="check"><input type="checkbox" required><span>I accept the terms and conditions and consent to ${esc(t.name)} processing my personal information for this rental, in line with POPIA.</span></label>
    <button class="btn primary big" type="submit">${ic('pen')}Sign agreement</button></form></main>`;
  const pad = window.__sigPad = sigPad($('#sig-canvas'));
  $('#sign-form').addEventListener('submit', e => {
    e.preventDefault();
    if (!validate(e.target)) return;
    if (!pad.hasInk()) { toast('Please sign your full signature in the box before continuing.', 'error'); return; }
    Object.assign(k, { status: 'signed', signedAt: nowTs(), signerName: c.name, signature: pad.data() });
    commit(); render(); window.scrollTo(0, 0);
  });
}
function sigPad(canvas) {
  const ctx = canvas.getContext('2d'), b = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  let drawing = false, ink = 0, at = null;
  canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  Object.assign(ctx, { lineWidth: 2.6, lineCap: 'round', lineJoin: 'round', strokeStyle: '#14213d', fillStyle: '#14213d' });
  const pos = e => { const q = canvas.getBoundingClientRect(); return { x: e.clientX - q.left, y: e.clientY - q.top }; };
  canvas.addEventListener('pointerdown', e => {
    drawing = true; at = pos(e); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    ctx.beginPath(); ctx.arc(at.x, at.y, 1.3, 0, Math.PI * 2); ctx.fill(); canvas.parentElement.classList.add('inked');
  });
  canvas.addEventListener('pointermove', e => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(at.x, at.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ink += Math.hypot(p.x - at.x, p.y - at.y); at = p; });
  ['pointerup', 'pointercancel'].forEach(ev => canvas.addEventListener(ev, () => { drawing = false; }));
  return { clear() { ctx.clearRect(0, 0, b.width, b.height); ink = 0; canvas.parentElement.classList.remove('inked'); }, hasInk: () => ink > 60, /* a dot or a tap is not a signature */ data: () => canvas.toDataURL('image/png') };
}

/* ---------- date and time fields ----------
   Every <input type="date"> and <input type="time"> is dressed with our own field
   and calendar, so dates read dd/mm/yyyy on every device. The original input stays
   underneath and keeps the value (yyyy-mm-dd), so the rest of the code is unchanged. */
const dmy = s => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
const longDay = s => `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][parse(s).getDay()]} ${parse(s).getDate()} ${MONTHS_LONG[parse(s).getMonth()]}`; // read aloud by screen readers
function readDmy(text) {
  const x = text.trim(), m = x.match(/^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4}|\d{2})$/) || x.match(/^(\d{2})(\d{2})(\d{4})$/); if (!m) return '';
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), d = new Date(y, m[2] - 1, m[1]);
  return y > 1900 && d.getMonth() === m[2] - 1 && d.getDate() === Number(m[1]) ? iso(d) : '';
}
const readTime = text => { const m = text.trim().match(/^(\d{1,2})[:h.]?(\d{2})$/); return m && m[1] < 24 && m[2] < 60 ? `${pad(Number(m[1]))}:${m[2]}` : ''; };
const RAW = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

function dressField(el) {
  if (el.dressed) return; el.dressed = true;
  const time = el.type === 'time', wrap = document.createElement('span'), text = document.createElement('input'), btn = document.createElement('button');
  const label = el.closest('label')?.querySelector('.label')?.textContent.trim() || el.getAttribute('aria-label') || (time ? 'Time' : 'Date');
  wrap.className = `dp ${time ? 'time' : ''}`; el.before(wrap);
  Object.assign(text, { type: 'text', className: 'input dp-text', placeholder: time ? 'hh:mm' : 'dd/mm/yyyy', maxLength: 10, autocomplete: 'off', inputMode: 'numeric' }); text.setAttribute('aria-label', `${label}, ${time ? 'hours and minutes' : 'day, month, year'}`);
  text.readOnly = window.matchMedia('(hover: none)').matches; // on a phone, tapping opens the calendar instead of the keyboard
  Object.assign(btn, { type: 'button', className: 'dp-btn', tabIndex: -1 }); btn.setAttribute('aria-label', time ? 'Choose a time' : 'Open calendar'); btn.innerHTML = ic(time ? 'clock' : 'calendar');
  el.classList.add('dp-native'); el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
  wrap.append(text, btn, el);
  const show = () => { const v = RAW.get.call(el); text.value = time ? v : dmy(v); };
  Object.defineProperty(el, 'value', { configurable: true, get: () => RAW.get.call(el), set: v => { RAW.set.call(el, v); delete el.dataset.typo; show(); } });
  ['input', 'change'].forEach(x => el.addEventListener(x, show)); // filled in by the browser
  const tell = () => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  el.pick = v => { el.value = v; tell(); };
  const typed = done => {
    if (!done && text.value.length < (time ? 5 : 10)) return; // wait for the full date, 20/01/20 is not 2020
    const v = time ? readTime(text.value) : readDmy(text.value), was = RAW.get.call(el);
    RAW.set.call(el, v); if (text.value.trim() && !v) el.dataset.typo = '1'; else delete el.dataset.typo;
    if (done && v) show(); if (v !== was || el.dataset.typo) tell();
  };
  text.addEventListener('input', e => {
    e.stopPropagation();
    if (!(e.inputType || '').startsWith('delete') && /^[\d/:]*$/.test(text.value)) { const d = text.value.replace(/\D/g, ''); text.value = time ? (d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2, 4)}` : d) : [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/') + (d.length === 2 || d.length === 4 ? '/' : ''); }
    typed(false);
  });
  text.addEventListener('change', e => { e.stopPropagation(); typed(true); });
  const open = () => openPicker(el, wrap, text, time);
  text.addEventListener('click', open); btn.addEventListener('click', () => (picker && picker.el === el ? closePicker() : open()));
  text.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || (e.key === 'Enter' && text.readOnly)) { e.preventDefault(); open(); $('.dp-pop .sel, .dp-pop .today, .dp-pop button:not(:disabled)')?.focus(); } });
  show();
}
new MutationObserver(() => $$('input[type=date], input[type=time]').forEach(dressField)).observe(document.body, { childList: true, subtree: true });

let picker = null;
function closePicker(focus) {
  if (!picker) return; const { pop, off, text } = picker; picker = null; off(); pop.remove(); if (focus) text.focus();
}
function openPicker(el, wrap, text, time) {
  if (picker && picker.el === el) return; closePicker();
  const pop = document.createElement('div'); pop.className = `dp-pop ${time ? 'times' : ''}`; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', time ? 'Choose a time' : 'Choose a date');
  const lo = el.min || '', hi = el.max || '', ok = d => (!lo || d >= lo) && (!hi || d <= hi), clamp = d => (lo && d < lo ? lo : hi && d > hi ? hi : d);
  const pair = el.dataset.pair && el.form && el.form.elements[el.dataset.pair], other = () => (pair && pair.value) || '';
  let month = clamp(el.value || other() || TODAY_ISO).slice(0, 7);
  const drawTimes = () => { const on = el.value, all = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`); pop.innerHTML = `<div class="dp-times">${all.map(x => `<button type="button" data-v="${x}" class="${x === on ? 'sel' : ''}">${x}</button>`).join('')}</div>`; const s = $('.sel', pop) || $('[data-v="08:00"]', pop); s.parentElement.scrollTop = s.offsetTop - 70; };
  const draw = dir => {
    const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), start = addDays(-((first.getDay() + 6) % 7), first), y0 = lo ? Number(lo.slice(0, 4)) : Math.min(y, TODAY.getFullYear()) - 3, y1 = hi ? Number(hi.slice(0, 4)) : Math.max(y, TODAY.getFullYear()) + 3, v = el.value, o = other(), a = v && o ? minS(v, o) : '', z = v && o ? maxS(v, o) : '';
    const edge = n => { const k = iso(new Date(y, m - 1 + n, 1)).slice(0, 7); return (n < 0 && lo && k < lo.slice(0, 7)) || (n > 0 && hi && k > hi.slice(0, 7)); };
    pop.innerHTML = `<div class="dp-head"><button type="button" class="dp-nav" data-n="-1" aria-label="Previous month" ${edge(-1) ? 'disabled' : ''}>${ic('chev')}</button><span><select data-m aria-label="Month">${MONTHS_LONG.map((x, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${x}</option>`).join('')}</select><select data-y aria-label="Year">${Array.from({ length: y1 - y0 + 1 }, (_, i) => `<option ${y0 + i === y ? 'selected' : ''}>${y0 + i}</option>`).join('')}</select></span><button type="button" class="dp-nav" data-n="1" aria-label="Next month" ${edge(1) ? 'disabled' : ''}>${ic('chev')}</button></div>
      <div class="dp-grid ${dir ? 'slide' : ''}" style="--dx:${(dir || 0) * 14}px">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(x => `<i>${x}</i>`).join('')}${Array.from({ length: 42 }, (_, i) => { const d = iso(addDays(i, start)); return `<button type="button" data-v="${d}" aria-label="${longDay(d)} ${d.slice(0, 4)}" ${ok(d) ? '' : 'disabled'} class="${d.slice(0, 7) === month ? '' : 'off'} ${d === TODAY_ISO ? 'today' : ''} ${d === v ? 'sel' : ''} ${d === o ? 'other' : ''} ${a && d > a && d < z ? 'in' : ''} ${a && a !== z && d === a ? 'first' : ''} ${a && a !== z && d === z ? 'last' : ''}">${parse(d).getDate()}</button>`; }).join('')}</div>
      <div class="dp-foot">${ok(TODAY_ISO) ? `<button type="button" data-v="${TODAY_ISO}">Today</button>` : '<span></span>'}${el.required ? '' : '<button type="button" data-v="">Clear</button>'}</div>`;
  };
  time ? drawTimes() : draw();
  pop.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n) { const [y, m] = month.split('-').map(Number); month = iso(new Date(y, m - 1 + Number(b.dataset.n), 1)).slice(0, 7); draw(Number(b.dataset.n)); return; }
    if (b.dataset.v != null) { closePicker(true); el.pick(b.dataset.v); }
  });
  pop.addEventListener('change', e => { e.stopPropagation(); month = `${$('[data-y]', pop).value}-${pad(Number($('[data-m]', pop).value))}`; if (lo && month < lo.slice(0, 7)) month = lo.slice(0, 7); if (hi && month > hi.slice(0, 7)) month = hi.slice(0, 7); draw(); });
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePicker(true); return; }
    const at = document.activeElement, step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!step || !pop.contains(at) || !at.dataset.v) return;
    e.preventDefault();
    if (time) { const all = $$('[data-v]', pop); all[all.indexOf(at) + Math.sign(step)]?.focus(); return; }
    const d = clamp(iso(addDays(step, parse(at.dataset.v)))); if (d.slice(0, 7) !== month) { month = d.slice(0, 7); draw(); } $(`.dp-grid [data-v="${d}"]`, pop)?.focus();
  };
  const away = e => { if (!pop.contains(e.target) && !wrap.contains(e.target)) closePicker(); }, moved = e => { if (!pop.contains(e.target)) closePicker(); };
  document.body.appendChild(pop);
  const phone = window.matchMedia('(max-width: 760px)').matches; pop.classList.toggle('phone', phone);
  if (!phone) { const r = wrap.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth; pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`; pop.style.top = `${r.bottom + 6 + h > innerHeight && r.top > h ? r.top - h - 6 : Math.min(r.bottom + 6, Math.max(8, innerHeight - h - 8))}px`; document.addEventListener('scroll', moved, true); }
  document.addEventListener('keydown', key, true); setTimeout(() => document.addEventListener('pointerdown', away, true));
  picker = { el, pop, text, off() { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', away, true); document.removeEventListener('scroll', moved, true); } };
}
// The app works with "today". If it stays open past midnight, start again on the new day.
setInterval(() => { if (iso(new Date()) !== TODAY_ISO && !$('.modal')) location.reload(); }, 30000);

/* ==========================================================================
   FORMS
   ========================================================================== */
function openModal({ title, sub, body = '', submit, danger, tall, onSubmit, onOpen }) {
  $('#modal-root').innerHTML = `<div class="modal-backdrop"><form class="modal ${tall ? 'tall' : ''}" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="modal-h"><div class="grow"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="btn icon ghost" data-action="close-modal" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b">${body}</div>${submit ? `<div class="modal-f"><button class="btn ${danger ? 'red' : 'primary'} big" type="submit">${submit}</button></div>` : ''}</form></div>`;
  const form = $('#modal-root form'), bd = form.parentElement;
  let done = false; form.noValidate = true; // checked by validate(), so the messages are our own
  form.addEventListener('submit', e => {
    e.preventDefault(); closePicker();
    if (done) return; // a double tap must not save twice
    if (!validate(form)) return;
    const data = Object.fromEntries(new FormData(form));
    if (onSubmit && onSubmit(data, form) === false) return;
    done = true; closeModal(bd);
  });
  bd.addEventListener('mousedown', e => { if (e.target === bd) closeModal(); });
  if (onOpen) onOpen(form);
}
function closeModal(bd = $('#modal-root .modal-backdrop')) {
  closePicker(); if (stale) setTimeout(refresh, 260);
  if (!bd || !bd.isConnected) return;
  if (reduceMotion()) { bd.remove(); return; }
  bd.classList.add('closing'); setTimeout(() => bd.remove(), 200);
}
const field = (label, inner, cls = '') => `<div class="field ${cls}"><div class="label">${label}</div>${inner}</div>`;
const input = (name, label, attrs = '') => `<label class="field"><span class="label">${label}</span><input class="input" name="${name}" autocomplete="off" ${attrs}></label>`;
const NUM = 'type="number" min="0" inputmode="numeric"';
const choice = (name, items, on) => `<div class="choice">${items.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === on ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const photoSlot = (label, name) => `<label class="pslot"><input type="file" accept="image/*" data-slot="${name}">${ic('camera')}<span>${label}</span></label>`;

function compressImage(file, max = 640) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/') || file.size > 25e6) { reject(new Error('Not a usable image')); return; }
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });
}
function bindPhotos(form) {
  const photos = {};
  $$('input[type=file]', form).forEach(inp => inp.addEventListener('change', async () => {
    if (!inp.files[0]) return;
    const slot = inp.closest('.pslot');
    try {
      const data = photos[inp.dataset.slot] = await compressImage(inp.files[0]);
      let img = $('img', slot); if (!img) { img = document.createElement('img'); img.alt = ''; slot.appendChild(img); }
      img.src = data; slot.classList.add('filled');
    } catch (err) { toast('This image could not be read. Please try another file.', 'error'); }
  }));
  return photos;
}

/* ---------- form checks ----------
   Every form is checked here, with the message shown under the field.
   Use data-rule="phone" (and so on) for the rules below. min, max and required
   are read from the field itself, and data-min-msg replaces the standard text. */
const flat = s => String(s || '').replace(/[\s-]/g, '').toLowerCase();
const luhn = s => [...s].reverse().reduce((a, ch, i) => { let d = Number(ch); if (i % 2) { d *= 2; if (d > 9) d -= 9; } return a + d; }, 0) % 10 === 0;
function saIdError(v) {
  const yy = Number(v.slice(0, 2)), mm = Number(v.slice(2, 4)), dd = Number(v.slice(4, 6)), year = yy + (yy > TODAY.getFullYear() % 100 ? 1900 : 2000), born = new Date(year, mm - 1, dd);
  if (born.getMonth() !== mm - 1 || born.getDate() !== dd || !luhn(v)) return 'This is not a valid South African ID number. Please check the digits.';
  return new Date(year + 18, mm - 1, dd) > TODAY ? 'The client must be at least 18 years old.' : '';
}
const RULES = {
  name: v => /[\d<>@#]/.test(v) ? 'A name cannot contain numbers or symbols.' : v.split(/\s+/).filter(x => x.length > 1).length < 2 ? 'Please enter a first name and surname.' : '',
  phone: v => { const d = v.replace(/[\s()-]/g, ''); return /^0[1-8]\d{8}$/.test(d) || /^\+27[1-8]\d{8}$/.test(d) || /^\+(?!27)\d{8,15}$/.test(d) ? '' : 'Please enter a valid number, for example 082 123 4567 or +44 7700 900123.'; },
  idno: v => { const d = v.replace(/[\s-]/g, ''); return /^\d{13}$/.test(d) ? saIdError(d) : /^\d+$/.test(d) && d.length > 9 ? 'A South African ID number has 13 digits.' : /^[a-z0-9]{6,12}$/i.test(d) ? '' : 'Please enter a 13-digit ID number or a valid passport number.'; },
  licence: v => /^[a-z0-9\s/-]{6,16}$/i.test(v) ? '' : 'Please enter a valid licence number.',
  plate: v => /^[a-z0-9\s-]{2,12}$/i.test(v) && /[a-z]/i.test(v) ? '' : 'Please enter a valid registration number.',
  text: v => v.replace(/[^\p{L}\p{N}]/gu, '').length < 2 ? 'Please enter at least two characters.' : '',
};
const checkText = el => {
  const v = el.value.trim();
  if (el.dataset.typo) return el.type === 'time' ? 'Please enter a valid time, for example 09:30.' : 'Please enter a valid date as dd/mm/yyyy.';
  if (el.type === 'checkbox') return el.required && !el.checked ? 'Please confirm this before continuing.' : '';
  if (!v) return el.required ? (el.tagName === 'SELECT' ? 'Please select an option.' : el.type === 'date' ? 'Please select a valid date.' : el.type === 'number' && el.validity.badInput ? 'Please enter a number.' : 'This field is required.') : el.validity.badInput ? 'Please enter a valid value.' : '';
  if (el.type === 'number') {
    const n = Number(v), show = x => el.dataset.km != null ? fmtKm(x) : num(x);
    if (!Number.isFinite(n)) return 'Please enter a number.';
    if (el.min !== '' && n < Number(el.min)) return el.dataset.minMsg || `The minimum is ${show(Number(el.min))}.`;
    if (el.max !== '' && n > Number(el.max)) return el.dataset.maxMsg || `The maximum is ${show(Number(el.max))}.`;
    if (!Number.isInteger(n)) return 'Please enter a whole number.';
  }
  if (el.type === 'date') {
    if (el.min && v < el.min) return el.dataset.minMsg || `The earliest date is ${fmtDate(el.min)}.`;
    if (el.max && v > el.max) return el.dataset.maxMsg || `The latest date is ${fmtDate(el.max)}.`;
  }
  return el.dataset.rule ? RULES[el.dataset.rule](v) : '';
};
function showError(el, msg, html) {
  const box = el.closest('.field, .check') || el.parentElement, old = $(':scope > .err', box);
  if (old) old.remove();
  box.classList.toggle('bad', !!msg); el.toggleAttribute('aria-invalid', !!msg);
  if (msg) box.insertAdjacentHTML('beforeend', `<span class="err" role="alert">${html || esc(msg)}</span>`);
}
const visible = el => !!(el.offsetParent || el.type === 'checkbox' && el.closest('.check')?.offsetParent);
const focusField = el => ($('.dp-text', el.closest('.dp') || document.createElement('i')) || el).focus({ preventScroll: true });
function validate(form) {
  const bad = $$('input:not([type=file]):not([type=radio]):not([type=hidden]):not(.dp-text), select, textarea', form).filter(el => { if (!visible(el)) { showError(el, ''); return false; } const m = checkText(el); showError(el, m); return m; });
  if (!bad.length) return true;
  focusField(bad[0]); (bad[0].closest('.field, .check') || bad[0]).scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
  return false;
}
// Show an error on one field from a form's own check
function failField(form, name, msg, html) { const el = form.elements[name]; showError(el, msg, html); focusField(el); return false; }
// Another client with the same mobile or ID number
const sameClient = (t, phone, idNumber, skip) => { const p = intlPhone(phone), i = flat(idNumber); return t.customers.find(c => c.id !== skip && ((phone && intlPhone(c.phone) === p) || (i && flat(c.idNumber) === i))); };

/* Choose which booking, then go straight to the handover or return form */
function pickMove(type) {
  const t = T(), list = type === 'out' ? toHandOver(t) : toReturn(t);
  if (list.length === 1) return moveModal({ type, rid: list[0].id });
  openModal({
    title: type === 'out' ? 'Select a booking for handover' : 'Select a vehicle to return',
    body: list.length ? `${list.length > 4 ? searchBox('pm-list', 'Search by client, vehicle or registration') : ''}<div class="list" id="pm-list">${list.map(r => { const v = veh(t, r.vehicleId), c = cust(t, r.customerId); return `<button type="button" class="row" data-action="move" data-type="${type}" data-rid="${r.id}" data-find="${esc(flat(v.plate + c.phone))}">${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>${esc(c.name)} · ${type === 'out' ? 'collection' : 'due'} ${rel(type === 'out' ? r.start : r.end)}</small></span>${ic('chev', 'go')}</button>`; }).join('')}</div>`
      : empty(type === 'out' ? 'key' : 'flag', type === 'out' ? 'There are no bookings ready for handover.' : 'No vehicles are currently on rental.', type === 'out' ? `<button type="button" class="btn primary" data-action="new-booking">${ic('plus')}New booking</button>` : ''),
  });
}

const SLOTS = ['Front', 'Back', 'Left', 'Right'];
const METHODS = [['Cash', 'Cash'], ['EFT', 'EFT'], ['Card', 'Card']];
const MAX_KM = 2000000;
const odoInput = (name, label, value, min) => input(name, label, `type="number" inputmode="numeric" data-km value="${value}" min="${min}" max="${MAX_KM}" data-min-msg="The reading cannot be lower than the last recorded reading of ${fmtKm(min)}." required`);
// "R" amounts: whole rands, more than zero, with a sensible limit to catch typing errors
const cash = (max = 500000) => `type="number" inputmode="numeric" min="1" max="${max}" data-min-msg="The amount must be more than zero."`;

function payModal(rid) {
  const t = T(), r = bookingOf(t, rid), k = contractOf(t, r), owed = rentalOwed(r);
  openModal({
    title: 'Record payment', sub: `${esc(cust(t, r.customerId).name)} · ${money(owed)} due`, submit: 'Record payment',
    body: `${field('Payment method', choice('method', METHODS, 'EFT'))}${input('amount', 'Amount (R)', `${cash(owed)} data-max-msg="The amount cannot be more than the ${money(owed)} due." value="${owed}" required`)}${input('date', 'Date received', `type="date" value="${TODAY_ISO}" min="${r.createdAt}" max="${TODAY_ISO}" data-max-msg="The payment date cannot be in the future." required`)}${input('ref', 'Reference (optional)', `maxlength="40" value="${esc(k.number)}"`)}`,
    onSubmit(d) { addPayment(r, Number(d.amount), d.method, d.date, d.method === 'Cash' ? '' : d.ref.trim()); commit(); toast('Payment recorded'); render(); },
  });
}
function refundModal(rid) {
  const t = T(), r = bookingOf(t, rid), max = creditOf(r);
  openModal({
    title: 'Record refund', sub: `${esc(cust(t, r.customerId).name)} · ${money(max)} to refund`, submit: 'Record refund',
    body: `${field('Refund method', choice('method', METHODS, 'EFT'))}${input('amount', 'Amount (R)', `${cash(max)} data-max-msg="The refund cannot be more than ${money(max)}." value="${max}" required`)}`,
    onSubmit(d) { r.payments.push({ what: 'refund', amount: Number(d.amount), method: d.method, date: TODAY_ISO, at: nowTs(), ref: '' }); commit(); toast('Refund recorded'); render(); },
  });
}
function markPaidModal(id) {
  const x = T().trips.find(y => y.id === id);
  openModal({ title: 'Record payment', sub: `${esc(x.from)} → ${esc(x.to)} · ${money(x.amount)}`, submit: 'Record payment', body: field('Payment method', choice('method', METHODS, 'Cash')), onSubmit(d) { x.paid = true; x.method = d.method; commit(); toast('Payment recorded'); render(); } });
}

/* Anything billed on top of the rental itself */
const CHARGES = ['Traffic fine', 'Damage', 'Fuel', 'Cleaning', 'Toll fees', 'Other'];
function chargeModal(rid) {
  const t = T(), r = bookingOf(t, rid);
  openModal({
    title: 'Add charge', sub: `${esc(cust(t, r.customerId).name)} · ${esc(vName(veh(t, r.vehicleId)))}`, submit: 'Add charge',
    body: `${field('Type', choice('what', CHARGES.map(x => [x, x]), CHARGES[0]), 'wrap')}${input('amount', 'Amount (R)', `${cash(200000)} required`)}${input('date', 'Date', `type="date" value="${TODAY_ISO}" min="${hadFrom(r)}" max="${TODAY_ISO}" data-min-msg="The date cannot be before the rental started." required`)}${input('note', 'Reference or description', 'maxlength="80" placeholder="For example, fine notice number"')}<p class="note" id="fee"></p>`,
    onOpen(form) {
      const show = () => { const fine = form.elements.what.value === 'Traffic fine'; $('#fee').textContent = fine ? 'An administration fee of R 150 will be added, as stated in the rental agreement.' : ''; form.elements.note.required = form.elements.what.value === 'Other'; showError(form.elements.note, ''); };
      $$('input[name=what]', form).forEach(x => x.addEventListener('change', show)); show();
    },
    onSubmit(d) { addCharge(r, d.what, Number(d.amount), d.note.trim(), d.date); if (d.what === 'Traffic fine') addCharge(r, 'Administration fee', 150, '', d.date); commit(); toast('Charge added'); render(); },
  });
}
const addCharge = (r, what, amount, note = '', date = TODAY_ISO) => (r.charges = r.charges || []).push({ id: uid('g'), what, amount, note, date, at: stampOf(date) });
// Corrections: remove a payment or charge that was entered by mistake
function undoModal(rid, kind, i) {
  const r = bookingOf(T(), rid), list = kind === 'pay' ? r.payments : r.charges, x = list[i], name = kind === 'pay' ? `${PAY_WHAT[x.what]} (${x.method})` : x.what;
  openModal({ title: kind === 'pay' ? 'Remove payment?' : 'Remove charge?', sub: `${esc(name)} · ${money(x.amount)} · ${fmtDate(x.date)}. Only remove this if it was recorded by mistake.`, submit: 'Remove', danger: true, onSubmit() { list.splice(i, 1); commit(); toast(kind === 'pay' ? 'Payment removed' : 'Charge removed'); render(); } });
}

/* Handover, return and weekly inspection */
function moveModal({ type, rid, vid }) {
  const t = T(), r = rid && bookingOf(t, rid), v = veh(t, r ? r.vehicleId : vid), tr = tracker(t, v), out = type === 'out', back = type === 'in';
  if (out && activeRental(t, v.id)) { toast('This vehicle is still on rental and must be returned first.', 'error'); return; }
  if (out && r.end <= TODAY_ISO) { toast('The rental period has passed. Please change the booking dates first.', 'error'); return; }
  const k = r && contractOf(t, r), due = out ? rentalOwed(r) : 0, late = back ? Math.max(0, diffDays(r.end, TODAY_ISO)) : 0, lastDay = r && maxS(TODAY_ISO, iso(addDays(1, parse(r.start)))), early = back ? Math.max(0, diffDays(lastDay, r.end)) : 0; // at least one day is always billed
  const hit = out && r.start > TODAY_ISO && clash(t, v.id, TODAY_ISO, r.start, r.id);
  if (hit) { toast(`The vehicle is not available before ${fmtDate(r.start)}. ${whyTaken(t, hit)}.`, 'error'); return; }
  const min = Math.max(v.odometer, back ? r.odoOut : 0), issues = t.issues.filter(i => i.vehicleId === v.id && i.status !== 'resolved');
  let photos;
  openModal({
    title: { out: 'Vehicle handover', in: 'Vehicle return', check: 'Weekly inspection' }[type], sub: `${esc(vName(v))}${r ? ' · ' + esc(cust(t, r.customerId).name) : ''}`,
    submit: { out: 'Complete handover', in: 'Complete return', check: 'Save inspection' }[type],
    body: `${out && k.status !== 'signed' ? `<div class="warn amber">${ic('pen')}<span>The rental agreement has not been signed. <a href="#/booking/${r.id}" data-action="open-booking" data-rid="${r.id}">Sign now</a></span></div>` : ''}
      ${field(`Vehicle photos${out ? ' <small>before the client drives away</small>' : ''}`, `<div class="photo-grid">${SLOTS.map((s, i) => photoSlot(s, i)).join('')}</div>`)}
      ${field(`Fuel level${back ? ` <small>${fuelLabel(r.fuelOut)} at handover</small>` : ''}`, choice('fuel', [['0', 'Empty'], ['25', '¼'], ['50', '½'], ['75', '¾'], ['100', 'Full']], '100'))}
      ${back ? `<div id="fuel-fee" hidden>${input('fuelFee', 'Refuelling charge (R)', cash(10000))}</div>` : ''}
      ${odoInput('odo', `Odometer (km) <small>last recorded ${fmtKm(min)}</small>`, Math.max(min, tr.odometer), min)}
      ${out ? '' : `${field('Vehicle condition', choice('ok', [['yes', 'No new damage'], ['no', 'Report an issue']], 'yes'))}
      <div class="reveal" id="wrong" hidden>${input('what', 'Description', 'data-rule="text" maxlength="80" placeholder="For example, scratch on rear bumper" required')}${input('cost', 'Estimated repair cost (R, optional)', cash(500000))}${back ? field('Charge this to the client?', choice('bill', [['yes', 'Yes'], ['', 'No']], '')) : ''}</div>`}
      ${late ? field(`Late return: ${plural(late, 'day')} <small>${money(r.rate)} a day</small>`, choice('late', [['yes', `Charge ${money(late * r.rate)}`], ['', 'Waive fee']])) : ''}
      ${early ? field(`Early return: ${plural(early, 'day')} <small>${money(r.rate)} a day</small>`, choice('early', [['', 'Charge full period'], ['yes', `Deduct ${money(early * r.rate)}`]])) : ''}
      ${due ? field(`Payment <small>${money(due)} due</small>`, choice('pay', [...METHODS, ['', 'Unpaid']])) : ''}`,
    onOpen(form) {
      photos = bindPhotos(form); const f = form.elements;
      $$('input[name=ok]', form).forEach(x => x.addEventListener('change', () => { $('#wrong').hidden = f.ok.value !== 'no'; if (f.ok.value === 'no') f.what.focus(); }));
      if (back) $$('input[name=fuel]', form).forEach(x => x.addEventListener('change', () => { $('#fuel-fee').hidden = Number(f.fuel.value) >= r.fuelOut; }));
    },
    onSubmit(d, form) {
      const now = new Date(), odo = Number(d.odo), fuel = Number(d.fuel), bad = d.ok === 'no', what = (d.what || '').trim(), low = back && fuel < r.fuelOut, cost = bad ? Number(d.cost) || 0 : 0, fee = low ? Number(d.fuelFee) || 0 : 0;
      if (bad && d.bill && !cost) return failField(form, 'cost', 'Enter the amount to charge the client.');
      const shots = SLOTS.filter((x, i) => !photos[i]).length, days = back ? Math.max(1, diffDays(hadFrom(r), TODAY_ISO)) : 1, km = back ? odo - r.odoOut : odo - v.odometer;
      const skipped = [...(out ? docsMissing(cust(t, r.customerId), {}, r.end) : []), ...(out && k.status !== 'signed' ? ['Signed rental agreement'] : []),
        ...(shots ? [shots === SLOTS.length ? 'Vehicle photos' : `Vehicle photos (${SLOTS.length - shots} of ${SLOTS.length} taken)`] : []),
        ...(due && !('pay' in d) ? ['Payment method'] : []), ...(late && !('late' in d) ? ['Late return fee'] : []), ...(early && !('early' in d) ? ['Early return option'] : []), ...(low && !fee ? ['Refuelling charge'] : [])];
      const check = [...(out && r.start > TODAY_ISO ? [`Collection is booked for ${fmtDate(r.start)}, not today.`] : []), ...(out && v.licenceExpiry < r.end ? [`The vehicle licence disc ${v.licenceExpiry < TODAY_ISO ? 'has expired' : 'expires during this rental'} (${fmtDate(v.licenceExpiry)}).`] : []),
        ...(out && issues.length ? [`This vehicle has ${plural(issues.length, 'open issue')}: ${issues.map(i => i.title.toLowerCase()).join(', ')}.`] : []),
        ...(back && km > days * 800 ? [`The odometer shows ${fmtKm(km)} in ${plural(days, 'day')}. Please check the reading.`] : []), ...(!back && odo > tr.odometer + 500 ? [`The odometer is ${fmtKm(odo - tr.odometer)} higher than the Cartrack reading. Please check it.`] : [])];
      if (!passOrAsk(form, type, skipped, r ? undefined : 'You can add photos at the next inspection.', check)) return false;
      const ins = { id: uid('i'), vehicleId: v.id, rentalId: r ? r.id : null, type, date: TODAY_ISO, time: `${pad(now.getHours())}:${pad(now.getMinutes())}`, odo, fuel, notes: bad ? what : '', by: t.owner, photos: SLOTS.map((label, i) => photos[i] && { label, src: photos[i] }).filter(Boolean) };
      t.inspections.push(ins); v.odometer = odo;
      const title = out ? 'Handover' : 'Return'; if (r) recordSkipped(r, title, skipped);
      if (out) Object.assign(r, { status: 'active', outOn: TODAY_ISO, odoOut: odo, fuelOut: fuel });
      if (back) {
        if (late && d.late) changeEnd(r, TODAY_ISO, 'late'); if (early && d.early) changeEnd(r, lastDay, 'early');
        if (fee) addCharge(r, 'Fuel', fee, `Returned at ${fuelLabel(fuel).toLowerCase()}`); if (bad && d.bill) addCharge(r, 'Damage', cost, what);
        Object.assign(r, { status: 'completed', inOn: TODAY_ISO, odoIn: odo, fuelIn: fuel });
      }
      if (bad) addIssue(t, v.id, what, cost, ins.photos[0] ? ins.photos[0].src : null, r, ins.id);
      if (due && d.pay) addPayment(r, due, d.pay, TODAY_ISO, d.pay === 'Cash' ? '' : k.number);
      commit(); toast(out ? 'Handover completed' : back ? (rentalOwed(r) ? `Return completed. ${money(rentalOwed(r))} is outstanding.` : 'Return completed') : 'Inspection saved');
      go(r ? `#/booking/${r.id}` : `#/car/${v.id}/photos`);
    },
  });
}
const addIssue = (t, vid, title, cost, photo, r, insId = null) => t.issues.push({ id: uid('x'), vehicleId: vid, rentalId: r ? r.id : null, customerId: r ? r.customerId : null, inspectionId: insId, title, description: '', priority: 'medium', status: 'open', createdAt: TODAY_ISO, cost, photo, resolvedAt: null });

/* Change the end of a rental. kind: extend, late, early or swap. The change is
   kept separately, so the agreement still shows what the client signed. */
function changeEnd(r, to, kind) {
  const amount = diffDays(r.end, to) * r.rate;
  (r.ext = r.ext || []).push({ on: TODAY_ISO, at: nowTs(), from: r.end, to, amount, kind, late: kind === 'late' });
  r.end = to; r.total += amount;
}
const EXT_TEXT = { extend: x => `Extended to ${fmtDate(x.to)}`, late: x => `Late return, ${fmtDate(x.to)}`, early: x => `Early return, ${fmtDate(x.to)}`, swap: x => `Vehicle replaced, ${fmtDate(x.to)}` };

const CANCEL = ['Client cancelled', 'No-show', 'Vehicle unavailable', 'Booked in error'];
function cancelModal(rid) {
  const t = T(), r = bookingOf(t, rid), paid = paidNet(r);
  openModal({
    title: 'Cancel booking', sub: `${esc(cust(t, r.customerId).name)} · ${esc(vName(veh(t, r.vehicleId)))} · ${fmtRange(r)}`, submit: 'Cancel booking', danger: true,
    body: `${field('Reason', choice('why', CANCEL.map(x => [x, x]), r.start < TODAY_ISO ? 'No-show' : CANCEL[0]), 'pair')}${paid ? `${input('refund', `Amount to refund (R) <small>${money(paid)} received</small>`, `type="number" inputmode="numeric" min="0" max="${paid}" data-max-msg="The refund cannot be more than the ${money(paid)} received." value="${paid}" required`)}${field('Refund method', choice('method', METHODS, payMethods(r)[0] || 'EFT'))}` : '<p class="note">No payment has been received for this booking.</p>'}`,
    onSubmit(d) {
      const back = Number(d.refund) || 0; if (back) r.payments.push({ what: 'refund', amount: back, method: d.method, date: TODAY_ISO, at: nowTs(), ref: '' });
      Object.assign(r, { status: 'cancelled', cancelledOn: TODAY_ISO, cancelledAt: nowTs(), cancelWhy: d.why }); commit(); toast('Booking cancelled'); render();
    },
  });
}

/* Breakdown or accident during a rental: the first rental ends today and a new one
   starts with another vehicle for the days that are left. */
function swapModal(rid) {
  const t = T(), r = bookingOf(t, rid), old = veh(t, r.vehicleId), left = diffDays(TODAY_ISO, r.end), free = ofType(t, 'rental').filter(v => v.id !== old.id && !clash(t, v.id, TODAY_ISO, r.end));
  openModal({
    title: 'Replace vehicle', sub: `${esc(cust(t, r.customerId).name)} · ${plural(left, 'day')} remaining`, submit: free.length ? 'Replace vehicle' : '',
    body: free.length ? `${field('Reason', choice('why', [['Breakdown', 'Breakdown'], ['Accident', 'Accident'], ['Client request', 'Client request']], 'Breakdown'))}${odoInput('odoOld', `${esc(old.model)} odometer (km)`, Math.max(old.odometer, tracker(t, old).odometer), old.odometer)}
      <label class="field"><span class="label">Replacement vehicle</span><select class="input" name="vid" required><option value="">Select a vehicle</option>${free.map(v => `<option value="${v.id}">${esc(vName(v))} · ${esc(v.plate)}</option>`).join('')}</select></label><div id="odo-new"></div><p class="note">The daily rate of ${money(r.rate)} stays the same. A new rental agreement is created for the replacement vehicle.</p>`
      : empty('car', `No other vehicles are available until ${fmtDate(r.end)}.`),
    onOpen(form) { const s = form.elements.vid; if (s) s.addEventListener('change', () => { const v = veh(t, s.value); $('#odo-new').innerHTML = v ? odoInput('odoNew', `${esc(v.model)} odometer (km)`, Math.max(v.odometer, tracker(t, v).odometer), v.odometer) : ''; }); },
    onSubmit(d) {
      const v = veh(t, d.vid), k0 = contractOf(t, r), now = new Date(), time = `${pad(now.getHours())}:${pad(now.getMinutes())}`, end = r.end;
      changeEnd(r, maxS(TODAY_ISO, r.start), 'swap'); Object.assign(r, { status: 'completed', inOn: TODAY_ISO, odoIn: Number(d.odoOld), fuelIn: r.fuelOut }); old.odometer = Number(d.odoOld);
      const { r: n, k } = createRental(t, { vid: v.id, cid: r.customerId, from: TODAY_ISO, to: end, rate: r.rate });
      Object.assign(n, { status: 'active', outOn: TODAY_ISO, odoOut: Number(d.odoNew), fuelOut: 100, replaces: r.id }); v.odometer = Number(d.odoNew); r.replacedBy = n.id;
      const over = paidNet(r) - billed(r); // money already paid moves with the client
      if (over > 0) { r.payments.push({ what: 'refund', amount: over, method: 'Transfer', date: TODAY_ISO, at: nowTs(), ref: k.number }); n.payments.push({ what: 'rental', amount: Math.min(over, n.total), method: 'Transfer', date: TODAY_ISO, at: nowTs(), ref: k0.number }); }
      t.inspections.push({ id: uid('i'), vehicleId: old.id, rentalId: r.id, type: 'in', date: TODAY_ISO, time, odo: r.odoIn, fuel: r.fuelIn, notes: `Replaced: ${d.why.toLowerCase()}`, by: t.owner, photos: [] }, { id: uid('i'), vehicleId: v.id, rentalId: n.id, type: 'out', date: TODAY_ISO, time, odo: n.odoOut, fuel: 100, notes: 'Replacement vehicle', by: t.owner, photos: [] });
      if (d.why !== 'Client request') addIssue(t, old.id, d.why, 0, null, r);
      commit(); toast('Vehicle replaced. The new agreement must be signed.'); go(`#/booking/${n.id}`);
    },
  });
}
function createRental(t, { vid, cid, from, to, rate }) {
  const r = { id: uid('r'), vehicleId: vid, customerId: cid, start: from, end: to, rate, total: diffDays(from, to) * rate, status: 'upcoming', odoOut: null, odoIn: null, fuelOut: null, fuelIn: null, payments: [], createdAt: TODAY_ISO };
  const k = { id: uid('k'), number: `${t.code}-${String(++t.contractSeq).padStart(4, '0')}`, rentalId: r.id, createdAt: nowTs(), status: 'draft', sentAt: null, signedAt: null, signerName: cust(t, cid).name, signature: null };
  r.contractId = k.id; t.rentals.push(r); t.contracts.push(k); return { r, k };
}

/* Vehicle upkeep, so that service and licence notifications can be cleared */
function serviceModal(vid) {
  const t = T(), v = veh(t, vid);
  openModal({
    title: 'Record service', sub: esc(vName(v)), submit: 'Record service',
    body: `${input('date', 'Service date', `type="date" value="${TODAY_ISO}" max="${TODAY_ISO}" data-max-msg="The service date cannot be in the future." required`)}${input('odo', 'Odometer at service (km)', `type="number" inputmode="numeric" data-km value="${v.odometer}" min="${v.lastServiceOdo}" max="${MAX_KM}" data-min-msg="The reading cannot be lower than at the last service (${fmtKm(v.lastServiceOdo)})." required`)}${input('cost', 'Cost (R, optional)', cash(200000))}<p class="note">The next service will be due ${fmtKm(SERVICE_INTERVAL)} after this reading.</p>`,
    onSubmit(d, form) {
      const odo = Number(d.odo); if (!passOrAsk(form, 'service', [], undefined, odo > v.odometer + 1000 ? [`The reading is ${fmtKm(odo - v.odometer)} higher than the last recorded reading.`] : [])) return false;
      v.lastServiceOdo = odo; v.odometer = Math.max(v.odometer, odo); if (Number(d.cost)) t.expenses.push({ id: uid('e'), vehicleId: v.id, date: d.date, category: 'Service', amount: Number(d.cost), note: 'Service' });
      commit(); toast('Service recorded'); render();
    },
  });
}
function discModal(vid) {
  const t = T(), v = veh(t, vid), min = iso(addDays(1, parse(maxS(v.licenceExpiry, TODAY_ISO))));
  openModal({
    title: 'Renew licence disc', sub: `${esc(vName(v))} · expires ${fmtDate(v.licenceExpiry)}`, submit: 'Save',
    body: `${input('date', 'New expiry date', `type="date" min="${min}" max="${iso(addDays(800))}" value="${iso(new Date(parse(v.licenceExpiry).getFullYear() + 1, parse(v.licenceExpiry).getMonth(), parse(v.licenceExpiry).getDate()))}" data-min-msg="The new date must be after the current expiry date." required`)}${input('cost', 'Cost (R, optional)', cash(20000))}`,
    onSubmit(d) { v.licenceExpiry = d.date; if (Number(d.cost)) t.expenses.push({ id: uid('e'), vehicleId: v.id, date: TODAY_ISO, category: 'Licence', amount: Number(d.cost), note: 'Licence disc' }); commit(); toast('Licence disc updated'); render(); },
  });
}
function issueModal(vid) {
  const t = T(), v = veh(t, vid); let photos;
  openModal({
    title: 'Report an issue', sub: esc(vName(v)), submit: 'Report issue',
    body: `${input('what', 'Description', 'data-rule="text" maxlength="80" required')}${input('cost', 'Estimated repair cost (R, optional)', cash(500000))}${field('Photo (optional)', `<div class="photo-grid one-up">${photoSlot('Upload photo', 'x')}</div>`)}`,
    onOpen(form) { photos = bindPhotos(form); }, onSubmit(d) { addIssue(t, vid, d.what.trim(), Number(d.cost) || 0, photos.x || null, activeRental(t, vid)); commit(); toast('Issue reported'); render(); },
  });
}

/* ---------- search ---------- */
const searchBox = (list, label, value = '') => `<div class="search">${ic('search')}<input class="input" type="search" data-filter="${list}" aria-label="${label}" placeholder="${label}" value="${esc(value)}" autocomplete="off"></div>`;
// Filters a list that is already on the page. data-find holds extra text, such as a registration.
function filterList(inp) {
  const box = $('#' + inp.dataset.filter); if (!box) return;
  const q = inp.value.trim().toLowerCase(), tight = flat(q); let hits = 0;
  [...box.children].forEach(x => { if (x.classList.contains('none')) return; const yes = !q || x.textContent.toLowerCase().includes(q) || (tight && (x.dataset.find || '').includes(tight)); x.hidden = !yes; if (yes) hits++; });
  $(':scope > .none', box)?.remove(); if (q && !hits) box.insertAdjacentHTML('beforeend', `<div class="none">${empty('search', 'No results match your search.')}</div>`);
}
function searchAll(t, text) {
  const q = text.trim().toLowerCase(), d = flat(q); if (q.length < 2) return null;
  const has = (...x) => x.some(y => String(y || '').toLowerCase().includes(q) || (d.length > 1 && flat(y).includes(d)));
  const m = mode(), main = m === 'main', boss = isRole('manager'), out = main && !boss ? [] : [['Vehicles', fleet(t).filter(v => has(vName(v), v.plate)).map(v => `<a class="row" href="#/car/${v.id}">${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>${esc(v.plate)} · ${esc(carLine(t, v))}</small></span></a>`)]];
  if (main) out.unshift(['Units', t.units.filter(u => has(uName(u), u.meter, u.b)).map(u => `<a class="row" href="#/unit/${u.id}"><span class="ricon">${ic('bed')}</span><span class="grow"><b>${uName(u)}</b><small>${esc((taken(t, u) || { name: 'Vacant' }).name)}</small></span>${chip(...unitState(t, u))}</a>`)], ['Guests', t.stays.filter(s => s.to >= TODAY_ISO && has(s.name, s.ref)).sort((a, b) => a.from.localeCompare(b.from)).map(s => `<a class="row" href="#/unit/${s.unit}">${avatar(s.name)}<span class="grow"><b>${esc(s.name)}</b><small>${unitName(t, s.unit)} · ${fmtDate(s.from)} to ${fmtDate(s.to)}</small></span></a>`)], ['Staff', t.staff.filter(s => has(s.name)).map(s => `<a class="row" href="#/person/${s.id}">${avatar(s.name)}<span class="grow"><b>${esc(s.name)}</b><small>${s.role}</small></span></a>`)], ['Lost items', t.lost.filter(x => has(x.item, x.guest)).map(x => `<a class="row" href="#/units/lost"><span class="ricon">${ic('bag')}</span><span class="grow"><b>${esc(x.item)}</b><small>${unitName(t, x.unit)} · ${fmtDate(x.at)}</small></span></a>`)]);
  if (m === 'rental' || main && boss) out[main ? 'push' : 'unshift']([`${clientWord()}s`, t.customers.filter(c => has(c.name, c.phone, c.idNumber)).map(c => `<a class="row" href="#/customer/${c.id}">${avatar(c.name)}<span class="grow"><b>${esc(c.name)}</b><small>${esc(c.phone)}</small></span>${clientChips(t, c, t.rentals.filter(r => r.customerId === c.id))}</a>`)]);
  if (m === 'rental' || main && boss) {
    const rank = { active: 0, upcoming: 1, completed: 2, cancelled: 3 };
    out.push(['Rentals', t.rentals.filter(r => has(contractOf(t, r).number, cust(t, r.customerId).name, veh(t, r.vehicleId).plate, vName(veh(t, r.vehicleId)))).sort((a, b) => rank[a.status] - rank[b.status] || b.start.localeCompare(a.start)).map(r => rentalRow(t, r))]);
  }
  if (m === 'shuttle' || main && boss) out.push(['Shuttle trips', shuttleTrips(t).filter(x => has(x.from, x.to, x.client)).map(x => `<a class="row" href="#/trips"><span class="ricon">${ic('route')}</span><span class="grow"><b>${esc(x.from)} → ${esc(x.to)}</b><small>${fmtShort(x.date)} · ${money(x.amount)}</small></span></a>`)]);
  return out.filter(g => g[1].length);
}
function searchModal() {
  const t = T();
  openModal({
    title: 'Search', tall: true, body: `<div class="search">${ic('search')}<input class="input" id="all-q" type="search" aria-label="Search" placeholder="${{ main: 'Unit, guest, staff or lost item', rental: 'Client, vehicle, registration or agreement number', shuttle: 'Vehicle or trip' }[mode()]}" autocomplete="off"></div><div id="all-out"></div>`,
    onOpen(form) {
      const q = $('#all-q', form), draw = () => { const g = searchAll(t, q.value); $('#all-out').innerHTML = g === null ? '<p class="note center">Enter at least two characters.</p>' : g.map(([name, rows]) => `<p class="found-n">${name} (${rows.length})</p><div class="list">${rows.slice(0, 5).join('')}</div>`).join('') || empty('search', 'No results match your search.'); };
      q.addEventListener('input', draw); draw(); q.focus();
    }, onSubmit() { const a = $('#all-out a'); if (a) location.hash = a.getAttribute('href'); return false; },
  });
}

/* ---------- required items ----------
   Some items are required, such as an ID copy, but staff can go on without them
   if they confirm it. What was skipped is saved on the booking. */
const docsMissing = (c, extra = {}, until = TODAY_ISO) => [...Object.keys(DOCS).filter(k => !c.docs[k] && !extra[k]).map(k => DOCS[k]), ...(!c.licenceExpiry ? ['Licence expiry date'] : c.licenceExpiry < until ? [`Valid driver's licence (expires ${fmtDate(c.licenceExpiry)})`] : [])];
// items: required but not completed. checks: values that look unusual.
function confirmMissing(form, items, where, checks = []) {
  return new Promise(done => {
    const box = document.createElement('div'), head = items.length ? 'Required information missing' : 'Please confirm', ul = x => `<ul>${x.map(y => `<li>${esc(y)}</li>`).join('')}</ul>`;
    box.className = 'sure';
    box.innerHTML = `<div class="sure-box" role="alertdialog" aria-modal="true" aria-label="${head}"><span class="sure-ic">${ic('alert')}</span><h3>${head}</h3>
      ${items.length ? `<p>The following ${items.length === 1 ? 'item has' : 'items have'} not been completed:</p>${ul(items)}` : ''}${checks.length ? `${items.length ? '<p>Please also check:</p>' : ''}${ul(checks)}` : ''}
      <button type="button" class="btn primary big" data-no>${items.length ? 'Go back and complete' : 'Go back'}</button><button type="button" class="btn big" data-yes>${items.length ? `Continue without ${items.length === 1 ? 'it' : 'them'}` : 'Continue'}</button>
      ${items.length ? `<small>${where}</small>` : ''}</div>`;
    const close = yes => { box.remove(); document.removeEventListener('keydown', key, true); done(yes); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    document.addEventListener('keydown', key, true);
    $('[data-no]', box).addEventListener('click', () => close(false)); $('[data-yes]', box).addEventListener('click', () => close(true));
    form.appendChild(box); $('[data-no]', box).focus();
  });
}
// In a form: returns true when there is nothing to ask, or it was already confirmed
function passOrAsk(form, stage, items, where = 'This will be recorded on the booking.', checks = []) {
  const sig = stage + ':' + [...items, ...checks].join('|');
  if (!items.length && !checks.length || form.dataset.confirmed === sig) return true;
  confirmMissing(form, items, where, checks).then(yes => { if (yes) { form.dataset.confirmed = sig; form.requestSubmit(); } });
  return false;
}
const recordSkipped = (r, stage, items) => { if (items.length) (r.skipped = r.skipped || []).push({ on: TODAY_ISO, at: nowTs(), stage, items }); };

// What still has to be completed for a booking that is not finished
function outstanding(t, r) {
  if (['completed', 'cancelled'].includes(r.status)) return [];
  const c = cust(t, r.customerId), k = contractOf(t, r);
  return [...docsMissing(c, {}, r.end).map(label => Object.values(DOCS).includes(label) ? { label, go: `#/booking/${r.id}/client`, act: 'Upload' } : { label, go: `#/customer/${c.id}`, act: 'Update' }), ...(k.status !== 'signed' && r.status === 'active' ? [{ label: 'Signed rental agreement', go: `#/sign/${t.id}.${k.id}`, act: 'Sign' }] : [])];
}
function outstandingCard(t, r) {
  const list = outstanding(t, r);
  if (!list.length) return '';
  return `<div class="card todo-card"><h2>Outstanding items</h2>${list.length ? `<div class="list">${list.map(x => `<a class="row" href="${x.go}"><span class="ricon amber">${ic('alert')}</span><span class="grow"><b>${esc(x.label)}</b></span><span class="btn sm">${x.act}</span></a>`).join('')}</div>` : ''}
</div>`;
}

/* ---------- new booking ----------
   Four short steps. Vehicles and clients are found by searching, so it works the
   same with a large fleet and hundreds of clients. */
const BODY_NAME = { hatch: 'Hatchback', sedan: 'Sedan', suv: 'SUV', van: 'Minibus' };
const WIZ = ['Rental dates', 'Select a vehicle', 'Select a client', 'Review and confirm'];
function recentClients(t) {
  const seen = new Map();
  t.rentals.slice().sort((a, b) => (b.createdAt + b.start).localeCompare(a.createdAt + a.start)).forEach(r => { if (!seen.has(r.customerId)) seen.set(r.customerId, 1); });
  const ids = [...seen.keys()];
  return [...t.customers.filter(c => !seen.has(c.id)).reverse(), ...ids.map(id => t.customers.find(c => c.id === id))].filter(Boolean);
}
const clientMatch = (c, q) => { const x = q.trim().toLowerCase(), d = x.replace(/[\s-]/g, ''); return c.name.toLowerCase().includes(x) || (d && [c.phone, c.idNumber || '', c.licence || ''].some(y => y.replace(/[\s-]/g, '').toLowerCase().includes(d))); };

// Two bookings on the same day must not overlap: a vehicle due back at 14:00 cannot go out at 09:00
const timeClash = (t, vid, from, fromAt, to, toAt, skip) => takenList(t, vid, skip).find(x => x.r && ((x.end === from && (x.r.endTime || '09:00') > fromAt) || (x.start === to && (x.r.startTime || '09:00') < toAt)));

// edit: the id of a booking to change instead of making a new one
function bookingModal({ vid, cid, from, to, edit, sid } = {}) {
  const guest = sid && T().stays.find(s => s.id === sid);
  const t = T(), cars = ofType(t, 'rental'), DAYS = 3, was = edit && bookingOf(t, edit), given = !!from;
  if (was) ({ vehicleId: vid, customerId: cid, start: from, end: to } = was);
  if (!from) { // for a chosen vehicle, start on the first day it is available
    let d = 0; if (vid) while (d < 90 && clash(t, vid, iso(addDays(d)), iso(addDays(d + DAYS)))) d++;
    from = iso(addDays(d));
  }
  const next = vid && freeUntil(t, vid, from), usual = iso(addDays(DAYS, parse(from)));
  const b = { from, to: to || (next && next < usual ? next : usual), vid: vid || '', cid: cid || '', isNew: !!guest && !cid, name: guest ? guest.name : '', phone: '', idNumber: '', licenceExpiry: '', docs: {}, rate: was ? was.rate : null, startTime: (was && was.startTime) || '09:00', endTime: (was && was.endTime) || '09:00', q: '', cq: '', type: 'all' };
  let step = was ? 3 : given ? (vid ? 2 : 1) : 0, form;
  const days = () => (b.from && b.to ? diffDays(b.from, b.to) : 0), taken = v => clash(t, v.id, b.from, b.to, edit) || timeClash(t, v.id, b.from, b.startTime, b.to, b.endTime, edit), isFree = v => !taken(v), car = () => veh(t, b.vid), client = () => t.customers.find(c => c.id === b.cid);
  const missing = () => b.isNew ? [...(b.idNumber.trim() ? [] : ['ID or passport number']), ...docsMissing({ docs: {}, licenceExpiry: b.licenceExpiry }, b.docs, b.to)] : docsMissing({ ...client(), licenceExpiry: b.licenceExpiry || client().licenceExpiry }, b.docs, b.to);

  const owes = c => sum(t.rentals.filter(r => r.customerId === c.id && !['upcoming', 'cancelled'].includes(r.status)), rentalOwed);
  const docSlots = have => `<div class="photo-grid two-up">${Object.entries(DOCS).map(([k, label]) => have[k] ? `<div class="pslot filled ok">${ic('check')}<span>${label}</span></div>` : `<label class="pslot ${b.docs[k] ? 'filled' : ''}"><input type="file" accept="image/*" data-wdoc="${k}">${ic('camera')}<span>${label}</span>${b.docs[k] ? `<img src="${b.docs[k]}" alt="">` : ''}</label>`).join('')}</div>`;
  const carRow = v => { const x = taken(v), n = x && clash(t, v.id, b.from, b.to, edit) && nextFree(t, v.id, b.from, days());
    return `<button type="button" class="row pick ${b.vid === v.id ? 'sel' : ''} ${x ? 'taken' : ''}" ${x ? 'disabled' : `data-pick-car="${v.id}"`}>${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>${esc(v.plate)} · ${BODY_NAME[v.body] || 'Vehicle'}${x && n ? ` · available ${fmtDate(n)}` : x && !n ? ` · only from ${x.r && x.end === b.from ? x.r.endTime : 'another time'}` : ''}</small></span>${x ? chip('Unavailable', 'grey') : `<span class="end"><b>${money(v.rate * days())}</b><small>${money(v.rate)} per day</small></span>`}</button>`; };
  const carList = () => {
    const q = b.q.trim().toLowerCase(), hit = cars.filter(v => (b.type === 'all' || v.body === b.type) && `${vName(v)} ${v.plate} ${v.plate.replace(/[\s-]/g, '')}`.toLowerCase().includes(q));
    const free = hit.filter(isFree).sort((a, z) => a.rate - z.rate), taken = hit.filter(v => !isFree(v));
    return `${free.length ? `<p class="found-n">${plural(free.length, 'vehicle')} available</p><div class="list">${free.map(carRow).join('')}</div>` : empty('car', hit.length ? 'No matching vehicles are available for these dates.' : 'No vehicles match your search.')}
      ${taken.length ? `<details class="fold" ${free.length ? '' : 'open'}><summary>${ic('chev')}Unavailable (${taken.length})</summary><div class="list">${taken.map(carRow).join('')}</div></details>` : ''}`;
  };
  const clientList = () => {
    const q = b.cq.trim(), all = q ? t.customers.filter(c => clientMatch(c, q)).sort((x, y) => x.name.localeCompare(y.name)) : recentClients(t), show = all.slice(0, q ? 8 : 5);
    return `<p class="found-n">${q ? `${plural(all.length, 'client')} found` : 'Recent clients'}</p><div class="list">${show.map(c => `<button type="button" class="row pick" data-pick-client="${c.id}">${avatar(c.name)}<span class="grow"><b>${esc(c.name)}</b><small>${esc(c.phone)}${c.idNumber ? ` · ID ${esc(maskId(c.idNumber))}` : ''}</small></span>${c.flagged ? chip('Caution', 'red') : docsMissing(c).length ? chip('Documents required', 'amber') : ic('chev', 'go')}</button>`).join('')}</div>${all.length > show.length && q ? '<p class="note">Continue typing to narrow the results.</p>' : ''}
      ${q && !all.length ? `<button type="button" class="btn big" data-new-client>${ic('plus')}Add “${esc(q)}” as a new client</button>` : ''}`;
  };

  const views = [
    () => `<div class="asks">${askDates().map(([label, f, z]) => `<button type="button" class="ask ${b.from === f && b.to === z ? 'on' : ''}" data-dates="${f},${z}">${label}</button>`).join('')}</div>
      <div class="two">${input('start', 'Collection date', `type="date" data-pair="end" min="${was && was.start < TODAY_ISO ? was.start : TODAY_ISO}" max="${iso(addDays(730))}" value="${b.from}" required`)}${input('startTime', 'Collection time', `type="time" value="${b.startTime}" required`)}${input('end', 'Return date', `type="date" data-pair="start" min="${iso(addDays(1, parse(b.from)))}" max="${iso(addDays(1095))}" data-min-msg="The return date must be after the collection date." value="${b.to}" required`)}${input('endTime', 'Return time', `type="time" value="${b.endTime}" required`)}</div><div id="w-days"></div>`,
    () => `${cars.length > 4 ? `<div class="search">${ic('search')}<input class="input" id="w-q" aria-label="Search vehicles" placeholder="Search by make, model or registration" value="${esc(b.q)}" autocomplete="off"></div>` : ''}
      ${new Set(cars.map(v => v.body)).size > 1 ? `<div class="types">${['all', ...new Set(cars.map(v => v.body))].map(x => `<button type="button" class="ask ${b.type === x ? 'on' : ''}" data-type-f="${x}">${x === 'all' ? 'All' : BODY_NAME[x]}</button>`).join('')}</div>` : ''}<div id="w-list">${carList()}</div>`,
    () => b.isNew ? `<div class="card-h"><h3>New client</h3><button type="button" class="link" data-find-client>Search existing clients</button></div>${input('nName', 'Full name', `data-rule="name" maxlength="60" value="${esc(b.name)}" required`)}<div class="two">${input('nPhone', 'Mobile number', `data-rule="phone" inputmode="tel" value="${esc(b.phone)}" required`)}${input('nId', 'ID or passport number', `data-rule="idno" value="${esc(b.idNumber)}"`)}</div>${input('nExp', "Driver's licence expiry date", `${LICENCE_DATE} value="${b.licenceExpiry}"`)}${field('Required documents', docSlots({}))}<label class="check"><input type="checkbox" name="consent" ${b.consent ? 'checked' : ''} required><span>The client consents to the processing of their personal information for this rental, in line with POPIA.</span></label>`
      : client() ? `<div class="chosen">${avatar(client().name, 'lg')}<span class="grow"><b>${esc(client().name)}</b><small>${esc(client().phone)} · ${plural(t.rentals.filter(r => r.customerId === b.cid).length, 'previous rental')}</small></span><button type="button" class="link" data-find-client>Change</button></div>${client().flagged ? `<div class="warn">${ic('alert')}<span><b>Caution:</b> ${esc(client().flagNote)}</span></div>` : ''}${owes(client()) ? `<div class="warn amber">${ic('wallet')}<span>${money(owes(client()))} is outstanding from previous rentals.</span></div>` : ''}${field('Required documents', docSlots(client().docs))}${!client().licenceExpiry || client().licenceExpiry < b.to ? input('nExp', `Driver's licence expiry date${client().licenceExpiry ? ` <small>on record: ${fmtDate(client().licenceExpiry)}</small>` : ''}`, `${LICENCE_DATE} value="${b.licenceExpiry}"`) : ''}`
      : `<div class="search">${ic('search')}<input class="input" id="w-cq" aria-label="Search clients" placeholder="Search by name, mobile or ID number" value="${esc(b.cq)}" autocomplete="off"></div><button type="button" class="row pick add" data-new-client><span class="ricon green">${ic('plus')}</span><span class="grow"><b>Add a new client</b></span></button><div id="w-clients">${clientList()}</div>`,
    () => { const v = car(), miss = missing(); return `<div class="chosen">${thumb(v)}<span class="grow"><b>${esc(vName(v))}</b><small>${esc(v.plate)}</small></span><button type="button" class="link" data-step="1">Edit</button></div>
      <dl class="kv"><dt>Client</dt><dd>${esc(b.isNew ? b.name : client().name)} <button type="button" class="link" data-step="2">Edit</button></dd><dt>Collection</dt><dd>${when(b.from, b.startTime)} <button type="button" class="link" data-step="0">Edit</button></dd><dt>Return</dt><dd>${when(b.to, b.endTime)} <button type="button" class="link" data-step="0">Edit</button></dd><dt>Documents</dt><dd>${miss.length ? `<span class="warn-t">${esc(miss.join(', '))} outstanding</span>` : '<span class="pos">Complete</span>'}</dd></dl>
      ${input('rate', 'Daily rate (R)', `${cash(20000)} value="${b.rate}" required`)}<div class="total"><span id="w-calc"></span><b id="w-total"></b></div>`; },
  ];

  // keep what was typed before a step is redrawn
  const keep = () => { const f = form.elements; if (f.nName) { b.name = f.nName.value; b.phone = f.nPhone.value; b.idNumber = f.nId.value; b.consent = f.consent.checked; } if (f.nExp) b.licenceExpiry = f.nExp.value; if (f.startTime) { b.startTime = f.startTime.value || b.startTime; b.endTime = f.endTime.value || b.endTime; } if (f.rate) { b.rate = Number(f.rate.value); } };
  const dateInfo = () => { const n = days(), k = n > 0 ? cars.filter(isFree).length : 0; $('#w-days').innerHTML = n > 0 ? `<div class="total"><span>${plural(n, 'day')}<br>${k} of ${plural(cars.length, 'vehicle')} available</span></div>` : '<p class="note">The return date must be after the collection date.</p>'; };
  const sums = () => { const n = days(); $('#w-calc').textContent = `${plural(n, 'day')} at ${money(Number(form.elements.rate.value))}`; $('#w-total').textContent = money(n * Number(form.elements.rate.value)); };
  const show = (n, dir = 0) => {
    step = n; $('.modal-h h2', form).textContent = WIZ[n]; $('.modal-h p', form).textContent = was ? 'Change booking' : `New booking, step ${n + 1} of ${WIZ.length}`;
    const body = $('.modal-b', form); body.innerHTML = `<div class="wiz-bar" aria-hidden="true">${WIZ.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><div class="wiz-view">${views[n]()}</div>`; body.scrollTop = 0;
    if (dir && !reduceMotion()) { const w = $('.wiz-view', form); w.style.setProperty('--dx', `${dir * 18}px`); w.classList.add('tab-in'); }
    $('[data-back]', form).hidden = n === 0;
    const pick = n === 1 || n === 2 && !b.isNew && !client(), btn = $('.modal-f [type=submit]', form);
    btn.textContent = n === 3 ? (was ? 'Save changes' : 'Confirm booking') : 'Continue'; btn.hidden = pick && !(n === 1 && b.vid && isFree(car()));
    if (n === 0) dateInfo();
    if (n === 3) sums();
    const s = $('#w-q, #w-cq', form); if (s && window.matchMedia('(hover: hover)').matches) s.focus();
  };

  openModal({
    title: WIZ[0], sub: ' ', submit: 'Continue', tall: true,
    onOpen(f) {
      form = f;
      $('.modal-f', form).insertAdjacentHTML('afterbegin', `<button type="button" class="btn big" data-back>Back</button>`);
      show(step);
      form.addEventListener('click', e => {
        const el = e.target.closest('[data-back], [data-dates], [data-pick-car], [data-pick-client], [data-new-client], [data-find-client], [data-step], [data-type-f]'); if (!el) return;
        const d = el.dataset; keep();
        if ('back' in d) show(step - 1, -1);
        else if (d.dates) { [b.from, b.to] = d.dates.split(','); show(0); }
        else if (d.pickCar) { if (b.vid !== d.pickCar || b.rate == null) { b.vid = d.pickCar; b.rate = null; } if (was && b.rate == null) b.rate = car().rate; show(was ? 3 : 2, 1); }
        else if (d.pickClient) { b.cid = d.pickClient; b.isNew = false; b.docs = {}; b.licenceExpiry = ''; show(2, 1); }
        else if ('newClient' in d) { const q = b.cq.trim(); b.isNew = true; b.cid = ''; b.docs = {}; if (q && !b.name) { if (/\d{3}/.test(q)) b.phone = b.phone || q; else b.name = q.replace(/(^|\s)\S/g, x => x.toUpperCase()); } show(2, 1); }
        else if ('findClient' in d) { b.isNew = false; b.cid = ''; b.docs = {}; show(2, -1); }
        else if (d.step) show(Number(d.step), -1);
        else if (d.typeF) { b.type = d.typeF; show(1); }
      });
      form.addEventListener('input', e => {
        const x = e.target;
        if (x.id === 'w-q') { b.q = x.value; $('#w-list').innerHTML = carList(); }
        if (x.id === 'w-cq') { b.cq = x.value; $('#w-clients').innerHTML = clientList(); }
        if (x.name === 'start' && x.value) { const n = Math.max(1, days()); b.from = x.value; if (b.to <= b.from) { b.to = iso(addDays(n, parse(b.from))); form.elements.end.value = b.to; } form.elements.end.min = iso(addDays(1, parse(b.from))); dateInfo(); }
        if (x.name === 'startTime' || x.name === 'endTime') { keep(); dateInfo(); }
        if (x.name === 'end') { b.to = x.value; dateInfo(); }
        if (x.name === 'rate') sums();
      });
      form.addEventListener('change', async e => {
        const k = e.target.dataset.wdoc, file = e.target.files && e.target.files[0]; if (!k || !file) return;
        try { b.docs[k] = await compressImage(file, 900); keep(); show(2); } catch (err) { toast('This image could not be read. Please try another file.', 'error'); }
      });
    },
    onSubmit() {
      keep();
      if (step === 0) { if (days() <= 0) { toast('The return date must be after the collection date.', 'error'); return false; } if (days() > 365) { toast('A rental cannot be longer than 365 days.', 'error'); return false; } if (b.vid && !isFree(car())) b.vid = ''; show(!b.vid ? 1 : was ? 3 : 2, 1); return false; }
      if (step === 1) { show(was ? 3 : 2, 1); return false; }
      if (step === 2) {
        if (!b.isNew && !client()) { toast('Please select a client.', 'error'); return false; }
        const twin = b.isNew && sameClient(t, b.phone, b.idNumber); if (twin) return failField(form, intlPhone(twin.phone) === intlPhone(b.phone) ? 'nPhone' : 'nId', 'x', `Already registered to ${esc(twin.name)}. <button type="button" class="link" data-pick-client="${twin.id}">Use this client</button>`);
        if (!passOrAsk(form, 'docs', missing())) return false;
        if (b.rate == null) b.rate = car().rate;
        show(3, 1); return false;
      }
      if (!isFree(car())) { toast('This vehicle is no longer available for the selected dates.', 'error'); show(1, -1); return false; }
      const miss = missing(), c = b.isNew ? addCustomer(t, b.name, b.phone, b.idNumber, b.docs, b.licenceExpiry) : client(); if (guest) guest.cid = c.id;
      if (!b.isNew) { Object.assign(c.docs, b.docs); if (b.licenceExpiry) c.licenceExpiry = b.licenceExpiry; }
      if (was) { // a signed agreement no longer matches once the details change
        const k = contractOf(t, was), same = was.vehicleId === b.vid && was.customerId === c.id && was.start === b.from && was.end === b.to && was.rate === b.rate && was.startTime === b.startTime && was.endTime === b.endTime;
        if (same) { commit(); toast('No changes were made'); return; }
        const signed = k.status === 'signed'; Object.assign(was, { vehicleId: b.vid, customerId: c.id, start: b.from, end: b.to, startTime: b.startTime, endTime: b.endTime, rate: b.rate, total: days() * b.rate }); (was.edits = was.edits || []).push(nowTs());
        Object.assign(k, { status: 'draft', sentAt: null, signedAt: null, signature: null, signerName: c.name });
        commit(); toast(signed ? 'Booking updated. The agreement must be signed again.' : 'Booking updated'); render(); return;
      }
      const { r } = createRental(t, { vid: b.vid, cid: c.id, from: b.from, to: b.to, rate: b.rate }); Object.assign(r, { startTime: b.startTime, endTime: b.endTime });
      recordSkipped(r, 'Booking', miss);
      commit(); toast('Booking confirmed'); go(`#/booking/${r.id}`);
    },
  });
}

function addCustomer(t, name, phone, idNumber, docs = {}, licenceExpiry = '') {
  const c = { id: uid('c'), name: name.trim().replace(/\s+/g, ' '), phone: phone.trim(), email: '', idNumber: (idNumber || '').trim().toUpperCase(), licence: '', licenceExpiry, address: '', since: TODAY_ISO, flagged: false, flagNote: '', notes: '', docs: { id: docs.id || false, licence: docs.licence || false } };
  t.customers.push(c); return c;
}
const LICENCE_DATE = `type="date" min="${TODAY_ISO}" max="${iso(addDays(5500))}" data-min-msg="This licence has expired. The client cannot rent a vehicle with it."`;
// Add a client, or change one when cid is given
function customerModal(cid) {
  const t = T(), was = cid && t.customers.find(c => c.id === cid), v = was || { name: '', phone: '', idNumber: '', licence: '', licenceExpiry: '', address: '' }; let photos;
  openModal({
    title: was ? 'Edit client' : 'Add client', submit: was ? 'Save changes' : 'Save client',
    body: `${input('name', 'Full name', `data-rule="name" maxlength="60" value="${esc(v.name)}" required`)}<div class="two">${input('phone', 'Mobile number', `data-rule="phone" inputmode="tel" value="${esc(v.phone)}" required`)}${input('idNumber', 'ID or passport number', `${was && was.demo ? '' : 'data-rule="idno"'} value="${esc(v.idNumber)}"`)}${input('licence', "Driver's licence number", `data-rule="licence" value="${esc(v.licence)}"`)}${input('licenceExpiry', 'Licence expiry date', `${LICENCE_DATE} value="${v.licenceExpiry || ''}"`)}</div>${input('address', 'Residential address', `maxlength="120" value="${esc(v.address)}"`)}
      ${was ? '' : `${field('Required documents', `<div class="photo-grid two-up">${photoSlot(DOCS.id, 'id')}${photoSlot(DOCS.licence, 'licence')}</div>`)}<label class="check"><input type="checkbox" required><span>The client consents to the processing of their personal information, in line with POPIA.</span></label>`}`,
    onOpen(form) { photos = bindPhotos(form); },
    onSubmit(d, form) {
      const twin = sameClient(t, d.phone, d.idNumber, cid);
      if (twin) { const n = intlPhone(twin.phone) === intlPhone(d.phone) ? 'phone' : 'idNumber'; return failField(form, n, 'x', `Already registered to <a href="#/customer/${twin.id}">${esc(twin.name)}</a>.`); }
      const missing = [...(d.idNumber.trim() ? [] : ['ID or passport number']), ...(d.licenceExpiry ? [] : ['Licence expiry date']), ...(was ? [] : docsMissing({ docs: {}, licenceExpiry: d.licenceExpiry || 'x' }, photos))];
      if (!passOrAsk(form, 'client', missing, 'You can add these later on the client’s profile.')) return false;
      const c = was || addCustomer(t, d.name, d.phone, d.idNumber, photos);
      Object.assign(c, { name: d.name.trim().replace(/\s+/g, ' '), phone: d.phone.trim(), idNumber: d.idNumber.trim().toUpperCase(), licence: d.licence.trim(), licenceExpiry: d.licenceExpiry, address: d.address.trim() });
      commit(); toast(was ? 'Client updated' : 'Client added'); go(`#/customer/${c.id}`);
    },
  });
}
function tripModal(sid) {
  const t = T(), guest = sid && t.stays.find(s => s.id === sid), vs = ofType(t, 'shuttle'), now = new Date();
  openModal({
    title: guest ? 'Shuttle trip' : 'Log a trip', sub: guest ? esc(guest.name) : '', submit: 'Save trip',
    body: `<div class="two">${input('from', 'From', 'data-rule="text" maxlength="60" placeholder="Rosebank" required')}${input('to', 'To', 'data-rule="text" maxlength="60" placeholder="OR Tambo Airport" required')}</div>
      <div class="two">${input('km', 'Distance (km)', 'type="number" inputmode="numeric" min="1" max="3000" data-km required')}${input('amount', 'Fare (R)', `${cash(50000)} required`)}</div>
      ${field('Passengers', `<div class="stepper"><button type="button" data-action="step" data-d="-1" aria-label="Fewer">−</button><input name="pax" type="number" min="1" max="60" value="1" required aria-label="Passengers"><button type="button" data-action="step" data-d="1" aria-label="More">+</button></div>`)}
      ${field('Payment', choice('paid', [...METHODS, ['', guest ? 'On the bill' : 'Unpaid']], guest ? '' : 'Cash'))}
      ${vs.length > 1 ? `<label class="field"><span class="label">Vehicle</span><select class="input" name="vehicleId">${vs.map(v => `<option value="${v.id}">${esc(vName(v))} · ${esc(v.plate)}</option>`).join('')}</select></label>` : `<input type="hidden" name="vehicleId" value="${vs[0].id}">`}
      <details class="fold"><summary>${ic('chev')}Change date and time</summary><div class="two">${input('date', 'Date', `type="date" value="${TODAY_ISO}" max="${TODAY_ISO}" data-max-msg="The trip date cannot be in the future." required`)}${input('time', 'Time', `type="time" value="${pad(now.getHours())}:${pad(now.getMinutes())}"`)}</div></details>`,
    onOpen(form) { form.elements.from.focus(); },
    onSubmit(d, form) {
      const from = d.from.trim(), to = d.to.trim(), km = Number(d.km);
      if (flat(from) === flat(to)) return failField(form, 'to', 'The start and end of the trip cannot be the same.');
      t.trips.push({ id: uid('t'), vehicleId: d.vehicleId, date: d.date || TODAY_ISO, time: d.time || '12:00', from, to, km, amount: Number(d.amount), pax: Number(d.pax), client: guest ? guest.name : 'Walk-in', ...(guest ? { bid: guest.id } : {}), paid: !!d.paid, method: d.paid });
      veh(t, d.vehicleId).odometer += km * 2;
      commit(); toast('Trip recorded'); render();
    },
  });
}
function expenseModal() {
  const t = T(), vs = fleet(t), on = ui.rVeh;
  openModal({
    title: 'Add expense', submit: 'Save expense',
    body: `${field('Category', choice('category', ['Fuel', 'Service', 'Repairs', 'Tyres', 'Cleaning', 'Other'].map(x => [x, x]), 'Fuel'), 'wrap')}
      ${input('amount', 'Amount (R)', `${cash()} required`)}
      <label class="field"><span class="label">Vehicle</span><select class="input" name="vehicleId">${vs.map(v => `<option value="${v.id}" ${v.id === on ? 'selected' : ''}>${esc(vName(v))}</option>`).join('')}</select></label>${input('date', 'Date', `type="date" value="${TODAY_ISO}" max="${TODAY_ISO}" min="${iso(addDays(-730))}" data-max-msg="The expense date cannot be in the future." required`)}`,
    onSubmit(d) {
      t.expenses.push({ id: uid('e'), vehicleId: d.vehicleId, date: d.date, category: d.category, amount: Number(d.amount), note: d.category });
      if (lastMonths(6).includes(monthKey(d.date))) ui.rMonth = monthKey(d.date);
      commit(); toast('Expense recorded'); render();
    },
  });
}

// Add a vehicle, or change one when vid is given
function carModal(vid) {
  const t = T(), shuttle = mode() === 'shuttle', was = vid && veh(t, vid), v = was || { make: '', model: '', plate: '', year: '', colour: '', rate: '', seats: 14, body: 'hatch', odometer: '' }; let photos;
  openModal({
    title: was ? 'Edit vehicle' : 'Add vehicle', submit: was ? 'Save changes' : 'Add vehicle',
    body: `${field('Photo (optional)', `<div class="photo-grid one-up">${photoSlot('Upload photo', 'car')}</div>`)}
      <div class="two">${input('make', 'Make', `data-rule="text" maxlength="30" value="${esc(v.make)}" required`)}${input('model', 'Model', `data-rule="text" maxlength="30" value="${esc(v.model)}" required`)}
      ${input('plate', 'Registration', `data-rule="plate" style="text-transform:uppercase" value="${esc(v.plate)}" required`)}${input('year', 'Year', `type="number" inputmode="numeric" min="1980" max="${TODAY.getFullYear() + 1}" data-min-msg="Please enter a valid year." data-max-msg="Please enter a valid year." value="${v.year}" required`)}
      ${input('colour', 'Colour', `data-rule="text" maxlength="20" value="${esc(v.colour)}" required`)}${shuttle ? input('seats', 'Seats', `type="number" inputmode="numeric" min="2" max="60" value="${v.seats}" required`) : `<label class="field"><span class="label">Vehicle type</span><select class="input" name="body">${Object.entries(BODY_NAME).map(([x, l]) => `<option value="${x}" ${v.body === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}
      ${shuttle ? '' : input('rate', 'Daily rate (R)', `${cash(20000)} value="${v.rate}" required`)}${was ? '' : `${input('odometer', 'Odometer (km)', `type="number" inputmode="numeric" data-km min="0" max="${MAX_KM}" required`)}${input('lastServiceOdo', 'Last service (km)', `type="number" inputmode="numeric" data-km min="0" max="${MAX_KM}"`)}${input('licenceExpiry', 'Licence disc expiry', `type="date" min="${TODAY_ISO}" max="${iso(addDays(800))}" data-min-msg="The licence disc has expired." required`)}`}</div>
      ${was ? `<button type="button" class="btn ghost sm danger" data-action="remove-car" data-vid="${v.id}">Remove from fleet</button>` : ''}`,
    onOpen(form) { photos = bindPhotos(form); },
    onSubmit(d, form) {
      const plate = d.plate.trim().toUpperCase().replace(/\s+/g, ' '), twin = t.vehicles.find(x => x.id !== vid && !x.archived && flat(x.plate) === flat(plate));
      if (twin) return failField(form, 'plate', `This registration is already used by the ${vName(twin)}.`);
      if (d.lastServiceOdo && Number(d.lastServiceOdo) > Number(d.odometer)) return failField(form, 'lastServiceOdo', 'This cannot be higher than the current odometer.');
      const set = { make: d.make.trim(), model: d.model.trim(), plate, year: Number(d.year), colour: d.colour.trim(), ...(shuttle ? { seats: Number(d.seats) } : { rate: Number(d.rate), body: d.body }), ...(photos.car ? { photo: photos.car } : {}) };
      if (was) { Object.assign(was, set); commit(); toast('Vehicle updated'); render(); return; }
      const n = { id: uid('v'), colourHex: COLOURS[set.colour] || COLOURS.Silver, photo: '', body: 'van', type: mode(), rate: 0, odometer: Number(d.odometer), lastServiceOdo: d.lastServiceOdo ? Number(d.lastServiceOdo) : Number(d.odometer), licenceExpiry: d.licenceExpiry, insurance: 0, location: t.city, seats: 5, vin: '', ...set };
      t.vehicles.push(n); commit(); toast(`${vName(n)} added`); go(`#/car/${n.id}`);
    },
  });
}
// Sold or retired vehicles leave the fleet, but their history stays
function removeCarModal(vid) {
  const t = T(), v = veh(t, vid), open = t.rentals.filter(r => r.vehicleId === vid && ['active', 'upcoming'].includes(r.status)).length;
  if (open) { toast(`This vehicle has ${plural(open, 'current or upcoming rental')}. Please complete or change these first.`, 'error'); return; }
  if (fleet(t).length === 1) { toast('At least one vehicle must remain in the fleet.', 'error'); return; }
  openModal({ title: 'Remove from fleet?', sub: `${esc(vName(v))}, ${esc(v.plate)}. Its rental history and reports are kept.`, submit: 'Remove vehicle', danger: true, onSubmit() { v.archived = TODAY_ISO; commit(); toast('Vehicle removed from the fleet'); go('#/cars'); } });
}

/* Car photos are from Wikimedia Commons. These licences require the credit. */
const CREDITS = [
  { car: "Toyota Corolla Quest", author: "Ethan Llamas", licence: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0", page: "https://commons.wikimedia.org/wiki/File:2016_Toyota_Corolla_Altis_2.0_V_in_White_Pearl_Crystal_Shine,_front_right.jpg" },
  { car: "Volkswagen Polo Vivo", author: "OSX", licence: "Public domain", url: "", page: "https://commons.wikimedia.org/wiki/File:2010-2011_Volkswagen_Polo_(6R)_77TSI_Comfortline_5-door_hatchback_(2011-11-18)_01.jpg" },
  { car: "Suzuki Swift", author: "Vauxford", licence: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0", page: "https://commons.wikimedia.org/wiki/File:2018_Suzuki_Swift_SZ5_Boosterjet_SHVS_1.0_Front.jpg" },
  { car: "Toyota Fortuner", author: "オーバードライブ83", licence: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0", page: "https://commons.wikimedia.org/wiki/File:2021_Toyota_Fortuner_2.4_VRZ_4x2_GUN165R_(20220215).jpg" },
  { car: "Hyundai Grand i10", author: "RL GNZLZ", licence: "CC BY-SA 2.0", url: "https://creativecommons.org/licenses/by-sa/2.0", page: "https://commons.wikimedia.org/wiki/File:Hyundai_Grand_i10_1.2_Plus_2022.jpg" },
  { car: "Toyota Quantum", author: "Manoj Prasad", licence: "CC BY-SA 2.0", url: "https://creativecommons.org/licenses/by-sa/2.0", page: "https://commons.wikimedia.org/wiki/File:2014_Toyota_HiAce_Window_Van_(19725566842).jpg" },
  { car: "Toyota Corolla Cross", author: "Celica21gtfour", licence: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0", page: "https://commons.wikimedia.org/wiki/File:CorollaCrossZSG10Graphite4X7FL.jpg" },
];

/* ==========================================================================
   ACTIONS (event delegation)
   ========================================================================== */
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const ACTIONS = {
  'show-password': el => { const i = $('input', el.parentElement), show = i.type === 'password'; i.type = show ? 'text' : 'password'; el.classList.toggle('on', show); el.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); },
  'forgot': () => toast('In the live system, a reset link is sent by email.'),
  'mode': el => {
    const v = el.dataset.v === 'ride' ? ride(T()) : el.dataset.v; if (v === mode()) { if (route().page !== homeOf()) go('#/' + homeOf()); return; }
    setMode(v); ui.rVeh = 'all'; ui.h = { ...NO_FILTER }; save(); loadPart(); const to = '#/' + homeOf(); if (location.hash === to) { forget(); render(); } else go(to);
  },
  'account': el => { const f = $('#login-form'); f.elements.username.value = el.dataset.v; f.elements.password.value = DEMO_LOGIN.password; $$('.accounts button').forEach(b => b.classList.toggle('on', b === el)); },
  'logout': () => { forget(); state.session = null; save(); go('#/'); },
  'pop': el => { const m = $('#' + el.dataset.pop), open = !m.classList.contains('open'); $$('.menu.open').forEach(x => x.classList.remove('open')); m.classList.toggle('open', open); },
  'toggle-theme': () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; try { localStorage.setItem('travelsuite-theme', d); } catch (e) { /* ignore */ } render(); },
  'reset-demo': () => openModal({ title: 'Reset demo data?', sub: 'All changes will be removed and the original sample data restored.', submit: 'Reset data', danger: true, onSubmit() { const s = state.session; state = { ...seedData(), made: Date.now() }; state.session = s; save(); toast('Demo data reset'); go('#/' + homeOf()); } }),
  'credits': () => openModal({ title: 'Photo credits', sub: 'Source images: Wikimedia Commons. Backgrounds and number plates have been removed. Images show similar models.', body: `<div class="list">${CREDITS.map(c => `<div class="row"><span class="grow"><b>${esc(c.car)}</b><small>${esc(c.author)} · ${c.url ? `<a href="${c.url}" target="_blank" rel="noopener">${c.licence}</a>` : c.licence} · <a href="${c.page}" target="_blank" rel="noopener">Original</a></small></span></div>`).join('')}</div>` }),
  'close-modal': () => closeModal(),
  'open-booking': el => { closeModal(); go(`#/booking/${el.dataset.rid}`); },
  'new-booking': el => bookingModal({ vid: el.dataset.vid, cid: el.dataset.cid, from: el.dataset.from, to: el.dataset.to }),
  'ask': el => { const { from, to } = el.dataset; if ($('#av-from')) setAsk(from, to); else { ui.av = { from, to }; go('#/bookings'); } },
  'plan-go': el => { const p = $('#plan-out .plan'); p.scrollBy({ left: Number(el.dataset.d) * 7 * $('.p-cell', p).offsetWidth, behavior: reduceMotion() ? 'auto' : 'smooth' }); },
  'quote': () => {
    const t = T(), { from, to } = ui.av, days = diffDays(from, to), free = fleet(t).filter(v => !clash(t, v.id, from, to));
    const text = `Good day. The following vehicles are available from ${fmtDay(from)} to ${fmtDay(to)} (${plural(days, 'day')}):\n\n${free.map(v => `${vName(v)}: ${money(v.rate * days)} (${money(v.rate)} per day)`).join('\n')}\n\nPlease let us know which vehicle you would like to reserve.\n\nKind regards\n${t.owner}\n${t.name}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  },
  'extend': el => extendModal(el.dataset.rid),
  'search': () => searchModal(),
  'edit-booking': el => bookingModal({ edit: el.dataset.rid }),
  'cancel-booking': el => cancelModal(el.dataset.rid),
  'swap': el => swapModal(el.dataset.rid),
  'charge': el => chargeModal(el.dataset.rid),
  'undo': el => undoModal(el.dataset.rid, el.dataset.kind, Number(el.dataset.i)),
  'service': el => serviceModal(el.dataset.vid),
  'disc': el => discModal(el.dataset.vid),
  'issue': el => issueModal(el.dataset.vid),
  'edit-car': el => carModal(el.dataset.vid),
  'remove-car': el => removeCarModal(el.dataset.vid),
  'edit-client': el => customerModal(el.dataset.cid),
  'pdf-agreement': el => { const t = el.dataset.tenant ? state.tenants[el.dataset.tenant] : T(); makeDoc(() => agreementPdf(t, t.contracts.find(k => k.id === el.dataset.id))); },
  'pdf-invoice': el => makeDoc(() => invoicePdf(T(), bookingOf(T(), el.dataset.rid))),
  'pdf-inspection': el => makeDoc(() => inspectionPdf(T(), bookingOf(T(), el.dataset.rid))),
  'pdf-quote': () => makeDoc(() => quotePdf(T())),
  'pdf-history': () => makeDoc(() => historyPdf(T())),
  'pdf-report': () => makeDoc(() => reportPdf(T())),
  'remind': el => { const t = T(), r = bookingOf(t, el.dataset.rid), c = cust(t, r.customerId); window.open(waLink(c, `Good day ${c.name.split(' ')[0]}. This is a friendly reminder that ${money(rentalOwed(r))} is outstanding for your rental of the ${vName(veh(t, r.vehicleId))} (${fmtRange(r)}). Please use ${contractOf(t, r).number} as your payment reference.\n\nKind regards\n${t.owner}\n${t.name}`), '_blank', 'noopener'); },
  'block': el => blockModal(el.dataset.vid),
  'unblock': el => unblockModal(el.dataset.id),
  'pick-move': el => pickMove(el.dataset.type),
  'move': el => moveModal(el.dataset),
  'new-customer': () => customerModal(),
  'new-trip': () => tripModal(),
  'new-expense': () => expenseModal(),
  'new-car': () => carModal(),
  'step': el => { const i = $('input', el.parentElement); i.value = Math.min(60, Math.max(1, (Number(i.value) || 1) + Number(el.dataset.d))); },
  'paid': el => markPaidModal(el.dataset.id),
  'pay': el => payModal(el.dataset.rid),
  'refund': el => refundModal(el.dataset.rid),
  'doc': el => { const c = T().customers.find(x => x.id === el.dataset.cid), kind = el.dataset.kind; openModal({ title: DOCS[kind], sub: esc(c.name), body: `<img class="full-pic" src="${docPic(c, kind)}" alt="${esc(DOCS[kind])}">` }); },
  'c-all': () => { ui.custAll = true; $('#cust-list').innerHTML = customerRows(T()); },
  'h-client': el => { ui.h = { ...NO_FILTER, q: cust(T(), el.dataset.cid).name }; ui.keepSearch = true; go('#/history'); },
  'h-clear': () => { ui.h = { ...NO_FILTER }; render(); },
  'h-all': () => { ui.h.all = true; $('#h-out').innerHTML = historyResults(T()); },
  'h-car': el => { ui.h = { ...NO_FILTER, car: el.dataset.vid }; ui.keepSearch = true; go('#/history'); },
  'owed': () => { ui.h = { ...NO_FILTER, pay: 'owed' }; ui.keepSearch = true; go('#/history'); },
  'h-csv': () => {
    const t = T(), rows = [['Client', 'Phone', 'ID number', 'Vehicle', 'Registration', 'From', 'To', 'Distance (km)', 'Total billed', 'Paid', 'Outstanding', 'Payment method', 'Agreement']];
    historyFind(t).forEach(r => { const c = cust(t, r.customerId), v = veh(t, r.vehicleId); rows.push([c.name, c.phone, c.idNumber, vName(v), v.plate, fmtDate(hadFrom(r)), fmtDate(r.inOn || r.end), r.odoIn == null ? '' : r.odoIn - r.odoOut, billed(r), paidNet(r), rentalOwed(r), payMethods(r).join(' + '), contractOf(t, r).number]); });
    saveCsv(rows, `${t.code}-rental-history.csv`);
  },
  'month': el => { const ms = lastMonths(6); ui.rMonth = ms[ms.indexOf(ui.rMonth) + Number(el.dataset.d)] || ui.rMonth; render(); },
  'r-car': el => { ui.rVeh = el.dataset.vid; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  'toggle-flag': el => {
    const c = T().customers.find(x => x.id === el.dataset.id);
    if (c.flagged) { c.flagged = false; c.flagNote = ''; commit(); toast('Caution note removed'); render(); return; }
    openModal({ title: 'Add caution note', sub: `Shown whenever a booking is made for ${esc(c.name)}.`, submit: 'Save note', body: '<label class="field"><span class="label">Reason</span><textarea class="input" name="note" rows="3" required placeholder="For example, unpaid traffic fines"></textarea></label>', onSubmit(d) { c.flagged = true; c.flagNote = d.note.trim(); commit(); toast('Caution note saved'); render(); } });
  },
  'problem': el => { const i = T().issues.find(x => x.id === el.dataset.id), open = i.status !== 'resolved'; i.status = open ? 'resolved' : 'open'; i.resolvedAt = open ? TODAY_ISO : null; commit(); toast(open ? 'Issue resolved' : 'Issue reopened'); render(); },
  'photo': el => { const ins = T().inspections.find(x => x.id === el.dataset.iid), p = ins.photos[Number(el.dataset.n)]; openModal({ title: esc(p.label), sub: fmtDate(ins.date), body: `<img class="full-pic" src="${p.src}" alt="${esc(p.label)}">` }); },
  'k-send': el => {
    const t = T(), k = t.contracts.find(x => x.id === el.dataset.id), r = bookingOf(t, k.rentalId), c = cust(t, r.customerId);
    window.open(waLink(c, `Hi ${c.name.split(' ')[0]}, please find your rental agreement for the ${vName(veh(t, r.vehicleId))} (${fmtDate(r.start)} to ${fmtDate(r.end)}) from ${t.name}. Please review and sign it here: ${signLink(t, k)}`), '_blank', 'noopener');
    markSent(k);
  },
  'k-copy': async el => {
    const t = T(), k = t.contracts.find(x => x.id === el.dataset.id), link = signLink(t, k);
    try { await navigator.clipboard.writeText(link); toast('Signing link copied'); } catch (e) { openModal({ title: 'Signing link', body: `<input class="input" value="${esc(link)}" readonly>` }); }
    markSent(k);
  },
  'k-print': () => { document.body.classList.add('print-paper'); window.print(); setTimeout(() => document.body.classList.remove('print-paper'), 500); },
  'export-csv': () => {
    const t = T(), key = ui.rMonth, rows = [['Vehicle', 'Registration', 'Month', 'Income', 'Expenses', 'Profit', 'Km', 'Days rented', 'Trips']];
    fleet(t).filter(v => ui.rVeh === 'all' || v.id === ui.rVeh).forEach(v => { const m = metrics(t, v.id, key); rows.push([vName(v), v.plate, monthLabel(key, true), m.income, m.expenses, m.profit, m.km, m.daysRented, m.trips]); });
    saveCsv(rows, `${t.code}-${mode()}-report-${key}.csv`);
  },
  'sig-clear': () => window.__sigPad && window.__sigPad.clear(),
};
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
function saveCsv(rows, name) {
  // a leading = + - @ would run as a formula in Excel, so those cells are kept as text
  const cell = x => `"${(typeof x === 'string' ? x.replace(/^[=+\-@]/, "'$&") : String(x)).replace(/"/g, '""')}"`;
  download(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }), name); toast('File downloaded');
}
function markSent(k) { if (k.status === 'draft') { k.status = 'sent'; k.sentAt = nowTs(); commit(); render(); } }

document.addEventListener('click', e => {
  if (!e.target.closest('.pop-wrap') || e.target.closest('.menu a, .menu button')) $$('.menu.open').forEach(x => x.classList.remove('open'));
  const link = e.target.closest('a[href]'); tapped = link && link.querySelector('.thumb-car img, .pic img, .thumb-car .nopic, .pic .nopic'); // the picture that grows into the next page
  // History in the nav always starts a new search. The Back link keeps the last one.
  if (e.target.closest('.main-nav a[href="#/history"], .sidebar a[href="#/history"], .card-h a[href="#/history"]')) { ui.h = { ...NO_FILTER }; if (location.hash === '#/history') render(); }
  if (link && link.dataset.m) { setMode(link.dataset.m); save(); if (location.hash === link.getAttribute('href')) { forget(); render(); } }
  if (link && link.matches('.back') && step > 0 && trail[step - 1] === link.getAttribute('href')) { e.preventDefault(); history.back(); return; }
  const el = e.target.closest('[data-action]');
  if (el && ACTIONS[el.dataset.action]) { e.preventDefault(); ACTIONS[el.dataset.action](el); }
});
// Search boxes over a list, and form messages that clear as soon as they are fixed
document.addEventListener('input', e => { if (e.target.dataset.filter) filterList(e.target); });
['input', 'change'].forEach(ev => document.addEventListener(ev, e => { const el = e.target; if (el.closest('.bad') && !el.classList.contains('dp-text')) showError(el, checkText(el)); }));
document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.closest('input, textarea, select') && !$('.modal') && $('.page')) { e.preventDefault(); searchModal(); } });
// "Add photo" on a client's ID copy or licence
document.addEventListener('change', async e => {
  const inp = e.target.closest('[data-doc]'); if (!inp || !inp.files[0]) return;
  const c = T().customers.find(x => x.id === inp.dataset.cid);
  try { c.docs[inp.dataset.doc] = await compressImage(inp.files[0], 900); commit(); toast('Document uploaded'); render(); } catch (err) { toast('This image could not be read. Please try another file.', 'error'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); $$('.menu.open').forEach(x => x.classList.remove('open')); } });
window.addEventListener('hashchange', navigate);

/* ---------- toast ---------- */
function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.innerHTML = `${ic(type === 'error' ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2800);
}

