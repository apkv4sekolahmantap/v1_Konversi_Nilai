'use strict';
/* ════════════════════════════════════════════════════════
   E_KONVERSI NILAI BAGUYO — Frontend statis (GitHub Pages) ⇄ GAS REST API
   • Semua komunikasi: fetch(GAS_URL) POST text/plain (tanpa preflight CORS)
   • Frontend hanya memegang URL /exec (js/config.js). Rahasia TIDAK pernah ada di sini.
   • Token sesi di body POST (bukan query string); localStorage hanya untuk sesi & cache data
   • Data: 1 bootstrap → disimpan lokal → filter/hitung/pratinjau lokal (instan)
   • SWR + TTL, render hanya bila data berubah, TULIS OPTIMISTIK dengan antrean berurutan
   ════════════════════════════════════════════════════════ */

// ── Konstanta ──
const R_SA = 'Superadmin', R_OP = 'Operator', R_WK = 'Wali Kelas', R_GR = 'Guru';
const ALLR = [R_SA, R_OP, R_WK, R_GR], PRIVR = [R_SA, R_OP];
const LS = 'ekb:v1:';                 // naikkan versi bila bentuk data berubah
const FRESH_MS = 60000;               // jangan ke server bila data < 60 dtk
const READ_ACTIONS = /^(bootstrap|logs|batch|ping|publicInfo|keamananStatus|migrasiPindai)$/;
const LIBS = {
  xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  chart: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js',
  exceljs: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',   // Excel berformat (warna, merge, cetak) untuk Leger Nilai
  jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
};

// ── Konfigurasi (satu-satunya nilai: URL /exec; placeholder ditolak) ──
const GAS_URL = String((window.APP_CONFIG || {}).GAS_URL || '');
const CONFIG_OK = /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(GAS_URL) && !/GANTI|XXXX/i.test(GAS_URL);

// ── State aplikasi ──
const App = { token: null, user: null, page: null, bootT: 0, bootH: '', navOpen: false, booting: false, viewAs: '' };   // viewAs: hanya Superadmin (melihat data milik pengguna lain)
let DB = null, Ix = {};
const Sel = { kelas: '', kode: '' };          // pilihan kelas/mapel dibagikan antar halaman
const Act = {}, In = {}, Ch = {}, Sub = {};   // penangan event terdelegasi
const Pages = {};

// ── Util DOM & format ──
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c) => '<span class="ms ' + (c || '') + '" aria-hidden="true">' + n + '</span>';
const fmt = n => (n === '' || n == null || isNaN(n)) ? '–' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const splitK = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const debounce = (fn, ms) => { let t; return function () { const a = arguments, c = this; clearTimeout(t); t = setTimeout(() => fn.apply(c, a), ms); }; };
const hashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
const idle = fn => (window.requestIdleCallback || (f => setTimeout(f, 1500)))(fn);
const num = v => { if (v === '' || v == null) return ''; const n = Number(String(v).replace(',', '.')); return isNaN(n) ? NaN : n; };

// ── Penyimpanan lokal (namespace + versi skema) ──
const Store = {
  get(k, d) { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* tetap jalan tanpa cache */ } },
  del(k) { try { localStorage.removeItem(LS + k); } catch (e) {} }
};

// ── Ukur kinerja (P0) ──
const Perf = {
  rows: [],
  add(action, total, server, cached) { this.rows.push({ action, total, server: server == null ? null : server, net: server == null ? null : total - server, cache: cached ? '✓' : '', at: Date.now() }); if (this.rows.length > 200) this.rows.shift(); },
  table() { console.table(this.rows.slice(-30)); },
  summary() { const m = {}; this.rows.forEach(r => { const o = m[r.action] = m[r.action] || { n: 0, total: 0, server: 0 }; o.n++; o.total += r.total; o.server += r.server || 0; }); console.table(Object.keys(m).map(k => ({ aksi: k, n: m[k].n, 'rata total ms': Math.round(m[k].total / m[k].n), 'rata server ms': Math.round(m[k].server / m[k].n) }))); }
};

// ════════════════════════════════════════════════════════
// API — fetch ke GAS dibungkus: timeout, retry baca, idempotensi tulis
// ════════════════════════════════════════════════════════
/** POST JSON ke GAS. Content-Type text/plain = "simple request" → tidak ada preflight CORS (GAS tidak menjawab OPTIONS). */
async function gcall(body, timeout) {
  if (!CONFIG_OK) return { success: false, message: 'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.', data: { code: 'CONFIG' } };
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow' });
    const txt = await r.text(); let j;
    try { j = JSON.parse(txt); } catch (e) { return { success: false, network: true, retryable: r.status >= 500, message: 'Server mengembalikan respons tidak valid. Pastikan deployment Web App: Execute as Me, Who has access Anyone, dan URL /exec benar.' }; }
    return j && typeof j === 'object' ? j : { success: false, message: 'Respons kosong.' };
  } catch (e) { return { success: false, network: true, retryable: true, message: e && e.name === 'AbortError' ? 'Server terlalu lama merespons.' : 'Koneksi gagal. Periksa internet Anda.' }; }
  finally { clearTimeout(t); }
}
const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
const _inflight = {}; let _writeEpoch = 0;
/** Pintu API klien: baca identik yang sedang berjalan DITUMPANGI (dedupe); tulis menaikkan epoch agar baca sesudahnya tidak basi. */
function api(action, data, opt) {
  if (App.viewAs && App.user && App.user.role === R_SA && ['login', 'darurat', 'publicInfo'].indexOf(action) < 0) data = Object.assign({ owner: App.viewAs, viewAs: App.viewAs }, data || {});
  if (!READ_ACTIONS.test(action)) { _writeEpoch++; return apiRun(action, data, opt); }
  const k = _writeEpoch + '|' + action + '|' + (App.token || '') + '|' + JSON.stringify(data || {});
  if (_inflight[k]) return _inflight[k];
  const p = apiRun(action, data, opt); _inflight[k] = p;
  p.then(() => delete _inflight[k], () => delete _inflight[k]);
  return p;
}
async function apiRun(action, data, opt) {
  opt = opt || {};
  const isRead = READ_ACTIONS.test(action), reqId = isRead ? '' : (opt.reqId || uuid());
  const tries = isRead ? 3 : 2, t0 = performance.now();
  let res;
  for (let i = 0; i < tries; i++) {
    if (i) { await new Promise(r => setTimeout(r, 1200 * i)); if (navigator.onLine === false) await waitOnline(15000); }
    res = await gcall({ action, token: App.token || '', reqId, data: data || {} }, isRead ? (i ? 40000 : 25000) : 60000);
    if (res.success || !res.retryable) break;
  }
  Perf.add(action, Math.round(performance.now() - t0), res.ms, res.cached);
  if (res.v && App.serverV !== res.v) App.serverV = res.v;
  const code = res.data && res.data.code;
  if (!res.success && code === 'AUTH' && App.token) onSessionExpired();
  if (!res.success && code === 'MUSTCHANGE') openChangePw(true);
  return res;
}
function waitOnline(ms) { return new Promise(r => { if (navigator.onLine !== false) return r(); const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); r(); } addEventListener('online', done); }); }

/** GET publik (tanpa token): info nama aplikasi/sekolah untuk landing. */
async function publicInfo() {
  if (!CONFIG_OK) return null;
  try { const r = await fetch(GAS_URL + '?action=publicInfo'); const j = await r.json(); return j && j.success ? j.data : null; } catch (e) { return null; }
}
/** Hangatkan cache server dari browser (tidak membaca respons). Maks 1×/4 menit per lingkup. */
function warmUpServer(scope) {
  if (!CONFIG_OK) return;
  try { const k = 'warm_' + scope, last = Number(sessionStorage.getItem(k) || 0); if (Date.now() - last < 240000) return; sessionStorage.setItem(k, String(Date.now())); fetch(GAS_URL + '?w=' + scope, { mode: 'no-cors' }).catch(() => {}); } catch (e) {}
}

// ════════════════════════════════════════════════════════
// TULIS OPTIMISTIK: UI langsung berubah, server menyusul lewat antrean BERURUTAN
// Gagal → toast + sinkron ulang dari server (sumber kebenaran).
// ════════════════════════════════════════════════════════
const WQ = { chain: Promise.resolve(), pending: 0, failed: false };
function saveState() {
  const el = $('#saveState'); if (!el) return;
  clearTimeout(saveState.t);
  if (WQ.pending > 0) { el.hidden = false; el.className = 'badge b-warn'; el.innerHTML = '<span class="spin"></span> Menyimpan…'; }
  else if (WQ.failed) { el.hidden = false; el.className = 'badge b-bad'; el.textContent = 'Gagal menyimpan'; }
  else if (!el.hidden) { el.className = 'badge b-ok'; el.innerHTML = ic('check_circle', 'fill') + ' Tersimpan'; saveState.t = setTimeout(() => { el.hidden = true; }, 1800); }
}
/** Kirim tulis di latar. onOk(res) opsional (mis. mengganti nilai lokal dengan hasil server). */
function queueWrite(action, data, onOk) {
  WQ.pending++; WQ.failed = false; saveState();
  WQ.chain = WQ.chain.then(async () => {
    const res = await api(action, data);
    WQ.pending--;
    if (res.success) { if (onOk) try { onOk(res); } catch (e) {} }
    else { WQ.failed = true; if (!(res.data && res.data.code === 'AUTH')) toast('Gagal menyimpan: ' + res.message + ' Data disinkronkan ulang dari server.', 'error', 8000); }
    saveState();
    if (WQ.pending === 0) { if (WQ.failed) { WQ.failed = false; await refreshBoot(true, true); saveState(); } else if (WQ.needRefresh) { WQ.needRefresh = false; refreshBoot(true, true); } }
  }).catch(() => { WQ.pending = Math.max(0, WQ.pending - 1); saveState(); });
}
window.addEventListener('beforeunload', e => { if (WQ.pending > 0) { e.preventDefault(); e.returnValue = ''; } });

// ════════════════════════════════════════════════════════
// UI dasar: toast, modal, konfirmasi, tombol sibuk, pustaka lazy
// ════════════════════════════════════════════════════════
function toast(msg, type, ms) {
  type = type || 'info';
  const icn = { success: 'check_circle', error: 'error', warn: 'warning', info: 'info' }[type];
  const el = document.createElement('div');
  el.className = 'toast ' + type; el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = ic(icn, 'fill') + '<div>' + esc(msg) + '</div>';
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .25s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, ms || (type === 'error' ? 6000 : 3500));
}

let modalState = null;
function openModal(o) {
  closeModal(true);
  const root = $('#modalRoot'), ov = document.createElement('div');
  ov.className = 'ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.innerHTML = '<div class="md ' + (o.size || '') + '"><div class="mh"><h3 class="h3" id="mdT">' + esc(o.title || '') + '</h3>' +
    (o.forced ? '' : '<button class="btn btn-ghost btn-ic btn-sm" data-act="closeModal" aria-label="Tutup">' + ic('close') + '</button>') +
    '</div><div class="mb">' + (o.body || '') + '</div>' + (o.footer ? '<div class="mf">' + o.footer + '</div>' : '') + '</div>';
  ov.setAttribute('aria-labelledby', 'mdT');
  if (!o.forced) ov.addEventListener('mousedown', e => { if (e.target === ov) Act.closeModal(); });
  root.appendChild(ov);
  modalState = { forced: !!o.forced, prev: document.activeElement };
  const f = $('input:not([type=hidden]),select,textarea,button.btn-primary', ov); if (f) setTimeout(() => { if (!ov.contains(document.activeElement)) f.focus(); }, 30);
  return ov;
}
function closeModal(silent) {
  const root = $('#modalRoot'); if (!root.firstChild) return;
  root.innerHTML = '';
  if (!silent && modalState && modalState.prev && modalState.prev.focus) try { modalState.prev.focus(); } catch (e) {}
  modalState = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalState && !modalState.forced) Act.closeModal(); });
function confirmBox(title, text, okLabel, danger) {
  return new Promise(res => {
    openModal({ title, body: '<p class="mute">' + esc(text) + '</p>',
      footer: '<button class="btn" data-act="cfNo">Batal</button><button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-act="cfYes">' + esc(okLabel || 'Ya, lanjutkan') + '</button>' });
    Act.cfNo = () => { closeModal(); res(false); }; Act.cfYes = () => { closeModal(); res(true); }; Act.closeModal = () => { closeModal(); res(false); };
  }).finally(() => { Act.closeModal = () => closeModal(); });
}
async function busy(btn, fn) {
  if (!btn) return fn();
  const old = btn.innerHTML; btn.classList.add('busy'); btn.innerHTML = '<span class="spin"></span> Memproses…';
  try { return await fn(); } finally { btn.classList.remove('busy'); btn.innerHTML = old; }
}
const _libs = {};
function loadLib(k) {
  if (_libs[k]) return _libs[k];
  return (_libs[k] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LIBS[k]; s.async = true;
    s.onload = () => res(); s.onerror = () => { delete _libs[k]; rej(new Error('Gagal memuat pustaka ' + k + '. Periksa koneksi internet.')); };
    document.head.appendChild(s);
  }));
}
function emptyState(icon, title, text, cta) {
  return '<div class="empty">' + ic(icon) + '<b>' + esc(title) + '</b><div>' + esc(text || '') + '</div>' + (cta || '') + '</div>';
}
function skeleton(rows) { let h = '<div class="stack">'; for (let i = 0; i < (rows || 4); i++) h += '<div class="sk" style="height:' + (i ? 44 : 28) + 'px"></div>'; return h + '</div>'; }

// ════════════════════════════════════════════════════════
// Data lokal: indeks, izin, nilai akhir
// ════════════════════════════════════════════════════════
function buildIx() {
  Ix = { sis: {}, mp: {}, men: {}, kat: {}, byKelas: {} };
  DB.siswa.forEach(s => { Ix.sis[s.NIS] = s; (Ix.byKelas[s.Kelas] = Ix.byKelas[s.Kelas] || []).push(s); });
  DB.mapel.forEach(m => Ix.mp[m.Kode] = m);
  DB.nilai.forEach(n => Ix.men[n.NIS + '|' + n.Kode] = n);
  // Kompatibel dengan cache perangkat lama (kunci 'katrol' / kolom 'Katrol')
  DB.konversi = (DB.konversi || DB.katrol || []).map(r => (r.Konversi === undefined && r.Katrol !== undefined) ? Object.assign({}, r, { Konversi: r.Katrol }) : r); delete DB.katrol;
  DB.konversi.forEach(k => Ix.kat[k.NIS + '|' + k.Kode] = k);
}
const aktif = k => (Ix.byKelas[k] || []).filter(s => s.Status !== 'Nonaktif').sort((a, b) => a.Nama.localeCompare(b.Nama, 'id'));
const mapelOfKelas = k => DB.mapel.filter(m => splitK(m.Kelas).indexOf(k) >= 0);
const isPriv = () => !!(DB && DB.perm && DB.perm.priv);
// Setiap pengguna memiliki data sendiri → selalu boleh mengelolanya (kecuali periode dikunci; lihat isLocked()).
const canInput = () => true;
const canKonversi = () => true;
const isSA = () => role() === R_SA;
const ownerName = () => { if (!DB || !DB.owners) return ''; const o = DB.owners.find(x => x.username === DB.owner); return o ? o.nama : DB.owner; };
const isLocked = () => DB.settings.kunci && !isPriv();
const role = () => App.user ? App.user.role : '';
function pairsView() {
  const out = [], seen = {}; if (!DB) return out;
  const ok = k => DB.kelas.some(x => x.Nama === k);
  DB.mapel.forEach(m => splitK(m.Kelas).forEach(k => {
    if (!ok(k)) return;
    const key = m.Kode + '|' + k; if (!seen[key]) { seen[key] = 1; out.push({ kelas: k, kode: m.Kode }); }
  }));
  return out;
}
/** Nilai akhir efektif: Akhir (konversi/penyesuaian) → Murni → null */
function akhirOf(nis, kode) {
  const k = Ix.kat[nis + '|' + kode]; if (k && k.Akhir !== '' && k.Akhir != null) return Number(k.Akhir);
  const m = Ix.men[nis + '|' + kode]; if (m && m.Murni !== '' && m.Murni != null) return Number(m.Murni);
  return null;
}
const murniOf = (nis, kode) => { const m = Ix.men[nis + '|' + kode]; return m && m.Murni !== '' && m.Murni != null ? Number(m.Murni) : null; };
function mergeRows(arrName, rows) {
  const key = r => r.NIS + '|' + r.Kode, map = {};
  DB[arrName].forEach((r, i) => map[key(r)] = i);
  rows.forEach(r => { if (map[key(r)] !== undefined) DB[arrName][map[key(r)]] = r; else { map[key(r)] = DB[arrName].length; DB[arrName].push(r); } });
  buildIx(); persistBoot();
}
const bootKey = () => 'boot:' + App.user.username + ':' + (App.viewAs || '');
function persistBoot() { if (App.user) Store.set(bootKey(), { t: Date.now(), h: App.bootH, user: App.user, boot: DB }); }

// ════════════════════════════════════════════════════════
// Rumus Nilai Konversi — IDENTIK dengan konversiCalc_() di Kode.gs
// ════════════════════════════════════════════════════════
function konversiCalc(xs, metode, minT, maxT, kkm) {
  if (!xs.length) return [];
  const lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs);
  if (metode === 'kkm') {
    const above = xs.filter(x => x >= kkm), L = above.length ? Math.min.apply(null, above) : maxT;
    const cap = Math.max(kkm, Math.min(L, maxT));
    return xs.map(x => { if (x >= kkm) return x; const span = kkm - lo, t = span > 0 ? (x - lo) / span : 1; return Math.max(0, Math.min(100, Math.round(kkm + t * (cap - kkm)))); });
  }
  return xs.map(x => {
    if (x >= maxT) return x;
    let y = hi === lo ? maxT : minT + (x - lo) * (maxT - minT) / (hi - lo);
    y = Math.max(Math.round(y), Math.round(x));
    return Math.min(y, maxT);
  });
}

// ════════════════════════════════════════════════════════
// Nama aplikasi (dapat diedit di Pengaturan)
// ════════════════════════════════════════════════════════
const AN = () => (DB && DB.settings && DB.settings.namaAplikasi) || Store.get('appname', 'E_Konversi Nilai Baguyo');
function applyAppName() {
  const n = AN(); $$('.appn').forEach(e => { if (e.textContent !== n) e.textContent = n; });
  document.title = n + ' — Nilai Konversi & Rekap Nilai Rapor'; Store.set('appname', n);
}

// ════════════════════════════════════════════════════════
// Tema
// ════════════════════════════════════════════════════════
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const m = $('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#FBF3EA' : '#2B0F0B';
  const i = $('#themeIc'), x = $('#themeTx'); if (i) i.textContent = t === 'light' ? 'dark_mode' : 'light_mode'; if (x) x.textContent = t === 'light' ? 'Mode Gelap' : 'Mode Terang';
  Store.set('theme', t);
  if (Pages[App.page] && Pages[App.page].theme) Pages[App.page].theme();
}
Act.theme = () => applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');

// ════════════════════════════════════════════════════════
// Router SPA (halaman hidup, tanpa URL)
// ════════════════════════════════════════════════════════
const NAV = [
  { id: 'dashboard', ic: 'dashboard', t: 'Dashboard', roles: ALLR },
  { id: 'input', ic: 'edit_note', t: 'Input Nilai', roles: ALLR },
  { id: 'konversi', ic: 'tune', t: 'Nilai Konversi', roles: ALLR },
  { id: 'final', ic: 'calculate', t: 'Nilai Akhir', roles: ALLR },
  { id: 'rekap', ic: 'table_chart', t: 'Rekap Lintas Mapel', roles: ALLR },
  { id: 'leger', ic: 'menu_book', t: 'Leger Nilai', roles: ALLR },
  { id: 'laporan', ic: 'bar_chart', t: 'Laporan', roles: ALLR },
  { id: 'master', ic: 'database', t: 'Data Saya', roles: ALLR },
  { id: 'users', ic: 'manage_accounts', t: 'Pengguna', roles: PRIVR },
  { id: 'pengaturan', ic: 'settings', t: 'Pengaturan', roles: PRIVR },
  { id: 'migrasi', ic: 'sync_alt', t: 'Migrasi Data', roles: [R_SA] },
  { id: 'log', ic: 'history', t: 'Log Aktivitas', roles: [R_SA] }
];
const navFor = () => NAV.filter(n => n.roles.indexOf(role()) >= 0 && (!n.need || n.need()));

function renderNav() {
  const items = navFor(), pend = DB && DB.users ? DB.users.filter(u => u.Status === 'Menunggu').length : 0;
  $('#nav').innerHTML = items.map(n => '<button class="nav-i" data-act="go" data-p="' + n.id + '" data-nav="' + n.id + '">' + ic(n.ic) + '<span>' + n.t + '</span>' +
    (n.id === 'users' && pend ? '<span class="bdg">' + pend + '</span>' : '') + '</button>').join('');
  const pref = ['dashboard', 'input', 'konversi', 'rekap', 'final', 'laporan'].map(id => items.find(n => n.id === id)).filter(Boolean).slice(0, 4);
  const b = pref.map(n => '<button data-act="go" data-p="' + n.id + '" data-nav="' + n.id + '" aria-label="' + n.t + '">' + ic(n.ic) + '<span>' + n.t.split(' ')[0] + '</span></button>').join('') +
    '<button data-act="openNav" aria-label="Menu lainnya">' + ic('menu') + '<span>Menu</span></button>';
  $('#bnav').innerHTML = b;
}
function setActiveNav(p) { $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === p)); }

function go(name, opt) {
  const def = Pages[name];
  if (!def) { if (name !== 'dashboard' && name !== 'landing') { toast('Halaman belum termuat sempurna. Muat ulang dengan Ctrl+Shift+R.', 'warn', 5000); if (Pages.dashboard && App.user) return go('dashboard'); } return; }
  const hash = '#/' + (name === 'landing' ? '' : name);
  if (location.hash !== hash && !(hash === '#/' && !location.hash)) { try { history[go.fromHash ? 'replaceState' : 'pushState'](null, '', hash); } catch (e) {} }
  if (def.auth !== false) {
    if (!App.user) return go('landing');
    const n = NAV.find(x => x.id === name);
    if (n && (n.roles.indexOf(role()) < 0 || (n.need && !n.need()))) { toast('Anda tidak memiliki akses ke halaman ini.', 'warn'); return go('dashboard'); }
  }
  const host = $('#app-container');
  let el = host.querySelector('.page[data-page="' + name + '"]');
  if (!el) { el = document.createElement('section'); el.className = 'page'; el.dataset.page = name; try { el.innerHTML = def.tpl(); host.appendChild(el); if (def.init) def.init(el); } catch (e) { console.error('Halaman ' + name + ':', e); el.innerHTML = '<div class="card"><div class="retry"><p>Halaman ini gagal ditampilkan.</p><button class="btn" data-act="reloadPage">Muat ulang halaman</button></div></div>'; host.appendChild(el); } }
  $$('.page', host).forEach(p => p.hidden = p !== el);
  App.page = name;
  document.body.classList.toggle('public', def.auth === false);
  if (def.auth !== false) { setActiveNav(name); $('#pageTitle').textContent = def.title; $('#crumb').textContent = DB ? DB.settings.namaSekolah : ''; closeNav(); }
  window.scrollTo({ top: 0, behavior: 'instant' });
  try { if (def.show) def.show(el, opt || {}); } catch (e) { console.error('Halaman ' + name + ':', e); el.innerHTML = '<div class="card"><div class="retry"><p>Terjadi kendala saat membuka halaman ini.</p><button class="btn" data-act="reloadPage">Coba lagi</button></div></div>'; }
}
Act.reloadPage = () => { const n = App.page; const h = $('#app-container'); const el = h && h.querySelector('.page[data-page="' + n + '"]'); if (el) el.remove(); go(n); };
Act.go = el => go(el.dataset.p);
function rerender() { const p = Pages[App.page]; if (p && p.show) p.show($('.page[data-page="' + App.page + '"]'), { soft: true }); }

function openNav() { $('#side').classList.add('show'); $('#ovNav').classList.add('show'); }
function closeNav() { $('#side').classList.remove('show'); $('#ovNav').classList.remove('show'); }
Act.openNav = openNav; Act.closeNav = closeNav; Act.closeModal = () => closeModal();

// ════════════════════════════════════════════════════════
// Sesi, bootstrap, SWR
// ════════════════════════════════════════════════════════
function enterApp(user, boot, token) {
  App.user = user; App.token = token || App.token; DB = boot; App.bootH = hashStr(JSON.stringify(boot)); App.bootT = Date.now();
  buildIx(); Store.set('token', App.token); Store.set('last', App.user.username); App.viewAs = ''; Store.set('viewAs:' + App.user.username, ''); persistBoot();   // login selalu mulai dari data sendiri
  paintShell(); renderNav();
  idle(() => { loadLib('xlsx').catch(() => {}); loadLib('chart').catch(() => {}); });
}
function paintShell() {
  $('#uName').textContent = App.user.nama; $('#uRole').textContent = App.user.role + (App.user.kelas ? ' · ' + App.user.kelas : '');
  $('#uAv').textContent = initials(App.user.nama); applyAppName();
  $('#brandSchool').textContent = DB.settings.namaSekolah || 'Nilai Konversi & rekap nilai rapor';
  const pc = $('#periodChip'); pc.hidden = false; pc.innerHTML = (DB.settings.kunci ? ic('lock') : ic('lock_open')) + esc(DB.settings.periode);
  const os = $('#ownerSel');
  if (os) {
    os.hidden = !(App.user.role === R_SA && DB.owners);
    if (!os.hidden) os.innerHTML = DB.owners.map(o => '<option value="' + esc(o.username) + '"' + (o.username === DB.owner ? ' selected' : '') + '>' + (o.username === App.user.username ? 'Data saya' : esc(o.nama) + ' (@' + esc(o.username) + ')') + '</option>').join('');
    os.classList.toggle('viewing', !os.hidden && DB.owner !== App.user.username);
  }
  const vb = $('#viewBanner');
  if (vb) { const other = App.user.role === R_SA && DB.owner !== App.user.username; vb.hidden = !other;
    if (other) vb.innerHTML = '<div class="row sp">' + '<span>' + ic('visibility', 'amber') + ' Anda sedang melihat dan mengelola data milik <b>' + esc(ownerName()) + '</b>. Perubahan tersimpan di data pengguna tersebut.</span><button class="btn btn-sm" data-act="backToMine">Kembali ke data saya</button></div>'; }
  const bl = $('#brandLogo');
  if (DB.settings.logoUrl) bl.innerHTML = '<img alt="Logo sekolah" referrerpolicy="no-referrer" src="' + esc(DB.settings.logoUrl) + '">';
}
/** Segarkan data dari server (SWR): render hanya bila berubah. */
async function refreshBoot(force, afterDrain) {
  if (!App.user || App.booting) return;
  if (WQ.pending > 0 && !afterDrain) { WQ.needRefresh = true; return; }   // jangan menimpa perubahan optimistik yang belum tersimpan
  if (!force && Date.now() - App.bootT < FRESH_MS) return;
  App.booting = true; $('#syncBtn .ms').style.animation = 'sp .8s linear infinite';
  const res = await api('bootstrap');
  App.booting = false; $('#syncBtn .ms').style.animation = '';
  if (!res.success) { if (force && !(res.data && res.data.code === 'AUTH')) toast(res.message, 'error'); return; }
  App.bootT = Date.now(); App.user = res.data.user;
  if (App.viewAs && res.data.boot.owner === App.user.username) { App.viewAs = ''; Store.set('viewAs:' + App.user.username, ''); }   // pengguna yang dilihat sudah tidak ada
  const h = hashStr(JSON.stringify(res.data.boot));
  if (h !== App.bootH) { DB = res.data.boot; App.bootH = h; buildIx(); persistBoot(); paintShell(); renderNav(); rerender(); }
  if (App.user.wajibGanti) openChangePw(true);
}
Act.refresh = async () => { await refreshBoot(true); toast('Data diperbarui.', 'success', 1800); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && App.user && Date.now() - App.bootT > 120000) refreshBoot(true); });

function onSessionExpired() {
  if (!App.token) return; toast('Sesi berakhir. Silakan masuk kembali.', 'warn'); doLogout(true);
}
function doLogout(silent) {
  Store.del('token'); if (App.user) Store.del('boot:' + App.user.username);
  App.token = null; App.user = null; DB = null; Ix = {}; App.bootT = 0;
  IS.key = ''; IS.vals = {}; IS.dirty = {}; FS.key = ''; FS.vals = {}; FS.dirty = {}; KS.init = false; LG.rows = null; LG.t = 0; Store.del('last'); App.viewAs = '';
  $('#app-container').innerHTML = ''; closeModal(true);
  go('landing');
  if (!silent) toast('Anda telah keluar.', 'info', 2200);
}
Act.logout = async () => { if (await confirmBox('Keluar dari aplikasi?', 'Anda perlu masuk kembali untuk mengakses data.', 'Keluar')) doLogout(); };

// ════════════════════════════════════════════════════════
// Penangan event terdelegasi
// ════════════════════════════════════════════════════════
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const f = Act[t.dataset.act]; if (f) { if (t.tagName === 'A') e.preventDefault(); f(t, e); }
});
document.addEventListener('input', e => { const t = e.target.closest('[data-in]'); if (t && In[t.dataset.in]) In[t.dataset.in](t, e); });
document.addEventListener('change', e => { const t = e.target.closest('[data-ch]'); if (t && Ch[t.dataset.ch]) Ch[t.dataset.ch](t, e); });
document.addEventListener('submit', e => { const f = e.target.closest('form[data-sub]'); if (f) { e.preventDefault(); if (Sub[f.dataset.sub]) Sub[f.dataset.sub](f, e); } });

// ── Superadmin: pilih data milik pengguna mana yang dilihat/dikelola ──
Ch.ownerSel = async el => {
  const v = el.value === App.user.username ? '' : el.value;
  App.viewAs = v; Store.set('viewAs:' + App.user.username, v);
  IS.key = ''; IS.vals = {}; IS.dirty = {}; FS.key = ''; FS.vals = {}; FS.dirty = {}; KS.init = false; Sel.kelas = ''; Sel.kode = '';
  const c = Store.get(bootKey());
  if (c && c.boot) { DB = c.boot; App.bootH = hashStr(JSON.stringify(DB)); buildIx(); paintShell(); rerender(); }
  await refreshBoot(true); toast(v ? 'Menampilkan data milik ' + ownerName() + '. Perubahan yang Anda buat tersimpan di data pengguna tersebut.' : 'Kembali ke data Anda.', 'info', 4500);
};

Act.backToMine = () => { const s = $('#ownerSel'); if (s) { s.value = App.user.username; Ch.ownerSel(s); } };

// ── Pemilih kelas/mapel bersama ──
function selKelasOpts(filterFn) {
  const ks = [...new Set(pairsView().filter(p => !filterFn || filterFn(p)).map(p => p.kelas))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  if (ks.indexOf(Sel.kelas) < 0) Sel.kelas = ks[0] || '';
  return { list: ks, html: ks.map(k => '<option value="' + esc(k) + '"' + (k === Sel.kelas ? ' selected' : '') + '>' + esc(k) + '</option>').join('') };
}
function selMapelOpts(kelas, filterFn) {
  const ms = pairsView().filter(p => p.kelas === kelas && (!filterFn || filterFn(p))).map(p => Ix.mp[p.kode]).filter(Boolean);
  if (!ms.some(m => m.Kode === Sel.kode)) Sel.kode = ms[0] ? ms[0].Kode : '';
  return { list: ms, html: ms.map(m => '<option value="' + esc(m.Kode) + '"' + (m.Kode === Sel.kode ? ' selected' : '') + '>' + esc(m.Nama) + '</option>').join('') };
}
