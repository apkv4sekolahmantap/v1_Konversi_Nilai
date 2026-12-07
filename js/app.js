// ════════════════════════════════════════════════════════
// KEAMANAN & RAHASIA (Superadmin) — hanya status tersamar, nilai asli tidak pernah ke browser
// ════════════════════════════════════════════════════════
async function loadSecurity() {
  const box = $('#secBox'); if (!box) return;
  box.innerHTML = '<div class="card">' + skeleton(3) + '</div>';
  const res = await api('keamananStatus');
  if (!$('#secBox')) return;
  if (!res.success) { $('#secBox').innerHTML = '<div class="card"><div class="retry"><p>' + esc(res.message) + '</p></div></div>'; return; }
  const s = res.data, kunci = s.daruratKunciSampai > Date.now();
  $('#secBox').innerHTML = '<div class="card"><div class="card-h"><div><h2 class="h3">' + ic('lock', 'amber') + ' Keamanan & rahasia</h2><p class="mute cap">Semua rahasia tersimpan di Script Properties server. Halaman ini hanya menampilkan statusnya.</p></div><span class="badge b-mute">Server v' + esc(s.versi) + '</span></div>' +
    '<div class="kv"><span class="mute">Secret sesi (SESSION_SECRET)</span><span class="badge ' + (s.sessionSecret ? 'b-ok' : 'b-bad') + '">' + (s.sessionSecret ? 'Aktif' : 'Belum ada') + '</span></div>' +
    '<div class="kv"><span class="mute">Akses darurat</span><span class="badge ' + (s.darurat ? (kunci ? 'b-bad' : 'b-ok') : 'b-bad') + '">' + (s.darurat ? (kunci ? 'Terkunci sementara' : 'Aktif') : 'Belum ada') + '</span></div>' +
    '<div class="kv"><span class="mute">ID spreadsheet database</span><b class="num">' + esc(s.spreadsheet || '—') + '</b></div>' +
    '<div class="kv"><span class="mute">Pemanasan server (keepWarm)</span><span class="badge ' + (s.keepWarm ? 'b-ok' : 'b-mute') + '">' + (s.keepWarm ? 'Aktif' : 'Dimatikan') + '</span></div>' +
    '<div class="kv"><span class="mute">Akun dengan hash sandi lama</span><b class="num">' + s.hashLama + '</b></div>' +
    '<div class="row mt"><button class="btn btn-danger" data-act="secRotSesi">' + ic('logout') + 'Keluarkan semua pengguna</button><button class="btn" data-act="secRotDarurat">' + ic('lock') + 'Ganti sandi akses darurat</button></div>' +
    '<p class="hint mt">Jangan bagikan spreadsheet database dan jangan menambah editor proyek Apps Script sembarangan: editor proyek dapat melihat Script Properties.</p></div>';
}
Act.secRotSesi = async () => {
  if (!await confirmBox('Keluarkan semua pengguna?', 'Secret sesi dirotasi sehingga seluruh sesi (termasuk Anda) berakhir. Semua orang perlu masuk kembali.', 'Rotasi & keluarkan', true)) return;
  const res = await api('rotasiSesi'); if (!res.success) return toast(res.message, 'error');
  toast(res.message, 'success', 5000); doLogout(true);
};
Act.secRotDarurat = () => openModal({ title: 'Ganti sandi akses darurat', body: '<form id="sdF" data-sub="rotDarurat" class="stack" novalidate>' + pwField('sdP', 'Sandi darurat baru (min. 12 karakter, huruf + angka)', 'pw', 'new-password') + '<div class="err-msg" id="sdE" role="alert"></div><button class="btn btn-primary btn-block" type="submit">Simpan</button></form><p class="hint mt">Sandi tidak ditampilkan lagi setelah disimpan. Catat di tempat aman. Sesi darurat yang lama akan dicabut.</p>' });
Sub.rotDarurat = async f => {
  const err = $('#sdE'); err.textContent = ''; const p = f.elements.pw.value;
  if (p.length < 12 || !/\d/.test(p) || !/[A-Za-z]/.test(p)) { err.textContent = 'Minimal 12 karakter dan memuat huruf serta angka.'; return; }
  await busy($('button[type=submit]', f), async () => { const res = await api('rotasiDarurat', { password: p }); if (!res.success) { err.textContent = res.message; return; } closeModal(); toast(res.message, 'success', 5000); loadSecurity(); });
};

// ════════════════════════════════════════════════════════
// AKSES DARURAT (tidak ditautkan dari mana pun; buka alamat  …/#/darurat )
// ════════════════════════════════════════════════════════
Pages.darurat = {
  auth: false, title: 'Akses Darurat',
  tpl: () => '<div class="auth"><div class="card"><div class="t-c" style="margin-bottom:20px"><div class="logo-c">' + ic('lock') + '</div><h1 class="h2">Akses darurat</h1><p class="mute">Khusus Superadmin bila akun utama tidak dapat dipakai.</p></div>' +
    '<form data-sub="darurat" class="stack" novalidate><div class="field"><label for="drU">Nama pengguna</label><input class="input" id="drU" name="username" autocomplete="off" autocapitalize="none" required></div>' + pwField('drP', 'Kata sandi', 'password', 'off') +
    '<div class="err-msg" id="drE" role="alert"></div><button class="btn btn-primary btn-block" type="submit">Masuk</button></form>' +
    '<p class="hint mt2">Lima percobaan gagal mengunci akses ini selama 15 menit. Setiap pemakaian dicatat.</p></div></div>',
  show: () => { }
};
Sub.darurat = async f => {
  const err = $('#drE'); err.textContent = '';
  await busy($('button[type=submit]', f), async () => {
    const res = await api('darurat', { username: f.elements.username.value.trim(), password: f.elements.password.value });
    if (!res.success) { err.textContent = res.message; return; }
    f.reset(); enterApp(res.data.user, res.data.boot, res.data.token); go('dashboard'); toast(res.message, 'warn', 5000);
  });
};

// ════════════════════════════════════════════════════════
// MIGRASI DATA (Superadmin): import dari spreadsheet aplikasi lama — Pindai (dry-run) → Jalankan → delta sync
// ════════════════════════════════════════════════════════
const MG_SHEETS = [['Users', 'Pengguna'], ['Kelas', 'Kelas'], ['Siswa', 'Siswa'], ['Mapel', 'Mata pelajaran'], ['Nilai_Mentah', 'Nilai mentah'], ['Nilai_Konversi', 'Nilai konversi / akhir']];
Pages.migrasi = {
  title: 'Migrasi Data', tpl: () => '<div id="mgBody"></div>',
  show: el => {
    const host = $('#mgBody', el), own = (DB.owners || []).map(o => '<option value="' + esc(o.username) + '"' + (o.username === App.user.username ? ' selected' : '') + '>' + (o.username === App.user.username ? 'Saya (' + esc(o.username) + ')' : esc(o.nama) + ' (@' + esc(o.username) + ')') + '</option>').join('');
    if (host._built) { const s = $('#mgOwner', host); if (s) { const v = s.value; s.innerHTML = own; if (v) s.value = v; } return; }
    host._built = true;
    host.innerHTML = pageHead('Migrasi Data', 'Pindahkan data dari spreadsheet aplikasi lama ke aplikasi ini. Spreadsheet lama hanya DIBACA, tidak pernah diubah.') +
      '<div class="card"><div class="stack"><div class="field"><label for="mgSrc">URL atau ID spreadsheet aplikasi lama</label><input class="input" id="mgSrc" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"><span class="hint">Harus milik akun Google yang sama dengan proyek Apps Script ini.</span></div>' +
      '<div class="field"><label for="mgOwner">Pemilik tujuan (untuk data sumber yang tidak punya kolom Owner)</label><select class="select" id="mgOwner">' + own + '</select></div>' +
      '<div class="field"><span class="lbl">Data yang dipindahkan</span><div class="chips">' + MG_SHEETS.map(s => '<label class="chip" style="cursor:pointer"><input type="checkbox" class="mgChk" value="' + s[0] + '" checked style="accent-color:var(--accent)"> ' + s[1] + '</label>').join('') + '</div></div>' +
      '<label class="row" style="flex-wrap:nowrap;align-items:flex-start;gap:10px"><input type="checkbox" id="mgOver" style="accent-color:var(--accent);width:18px;height:18px;margin-top:3px"><span><b>Timpa data yang sudah ada</b><br><span class="hint">Default mati: data yang sudah ada di aplikasi ini tidak diubah. Aktifkan hanya bila ingin memperbarui dari sumber.</span></span></label>' +
      '<div class="err-msg" id="mgErr" role="alert"></div><div class="row"><button class="btn" data-act="mgScan">' + ic('search') + 'Pindai (dry-run)</button><button class="btn btn-primary" data-act="mgRun">' + ic('upload_file') + 'Jalankan Import</button></div></div></div><div id="mgOut" class="mt2"></div>' +
      '<div class="card-sm mt2"><b>Cutover:</b> <span class="mute">(1) Pindai → (2) Jalankan Import → (3) cek data dengan satu akun → (4) tepat sebelum pindah, jalankan Import sekali lagi untuk menangkap data baru (delta sync; aman diulang, tidak menggandakan). Sesi lama tidak ikut pindah: pengguna cukup masuk ulang.</span></div>';
  }
};
function mgPayload() { return { source: $('#mgSrc').value.trim(), owner: $('#mgOwner').value, overwrite: $('#mgOver').checked, sheets: $$('.mgChk').filter(c => c.checked).map(c => c.value) }; }
async function mgRunOnce(btn, dry) {
  const p = mgPayload(), err = $('#mgErr'); err.textContent = '';
  if (!p.source) { err.textContent = 'Isi URL atau ID spreadsheet lama.'; return; }
  if (!p.sheets.length) { err.textContent = 'Pilih minimal satu jenis data.'; return; }
  if (!dry && !await confirmBox('Jalankan import sekarang?', 'Data dari spreadsheet lama akan ditulis ke aplikasi ini. Sebaiknya Pindai dulu. Proses aman diulang (tidak menggandakan data).', 'Jalankan')) return;
  await busy(btn, async () => {
    const res = await api(dry ? 'migrasiPindai' : 'migrasiJalankan', p);
    if (!res.success) { err.textContent = res.message; return; }
    const r = res.data, rows = MG_SHEETS.filter(s => r.report[s[0]]);
    $('#mgOut').innerHTML = '<div class="card"><div class="card-h"><div><h2 class="h3">' + (r.dryRun ? 'Hasil pindai (belum ada yang ditulis)' : 'Hasil import') + '</h2><p class="mute cap">Sumber: ' + esc(r.source.name) + '</p></div><span class="badge ' + (r.dryRun ? 'b-info' : 'b-ok') + '">' + (r.dryRun ? 'Dry-run' : 'Selesai') + '</span></div>' +
      '<div class="tw"><table class="tbl"><thead><tr><th>Data</th><th class="t-r">Di sumber</th><th class="t-r">Ditambah</th><th class="t-r">Diperbarui</th><th class="t-r">Dilewati</th></tr></thead><tbody>' +
      rows.map(s => { const x = r.report[s[0]]; return '<tr><td><b>' + s[1] + '</b>' + (x.missing ? ' <span class="badge b-mute">tidak ada di sumber</span>' : '') + '</td><td class="t-r num">' + x.source + '</td><td class="t-r num up-c">' + x.inserted + '</td><td class="t-r num">' + x.updated + '</td><td class="t-r num mute">' + x.skipped + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (r.warnings.length ? '<div class="card-sm mt" style="border-color:var(--accent)"><b>' + ic('warning', 'amber') + ' Perhatian</b><ul class="mute" style="padding-left:18px;margin:8px 0 0">' + r.warnings.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div>' : '') + '</div>';
    toast(res.message, 'success', 4000);
    if (!dry) { await refreshBoot(true); }
  });
}
Act.mgScan = b => mgRunOnce(b, true);
Act.mgRun = b => mgRunOnce(b, false);

// ════════════════════════════════════════════════════════
// KONFIGURASI BELUM LENGKAP (GAS_URL masih placeholder)
// ════════════════════════════════════════════════════════
Pages.konfigurasi = {
  auth: false, title: 'Konfigurasi',
  tpl: () => '<div class="auth"><div class="card"><div class="t-c"><div class="logo-c">' + ic('warning') + '</div><h1 class="h2">Konfigurasi belum lengkap</h1></div><p class="mute mt">Buka berkas <b>js/config.js</b> lalu isi <b>GAS_URL</b> dengan URL Web App Google Apps Script (berakhiran <code>/exec</code>). Setelah itu <code>git add .</code>, <code>git commit</code>, <code>git push</code>, dan muat ulang halaman ini (Ctrl+Shift+R).</p></div></div>'
};

// ════════════════════════════════════════════════════════
// INISIALISASI & ROUTER HASH (tombol Back/Forward browser berfungsi)
// ════════════════════════════════════════════════════════
function hideSplash() { const s = $('#splash'); if (!s) return; s.classList.add('out'); setTimeout(() => s.remove(), 400); }
function routeFromHash() {
  const name = (location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0] || '';
  go.fromHash = true;
  try {
    if (!CONFIG_OK) go('konfigurasi');
    else if (App.user) go(Pages[name] && Pages[name].auth !== false ? name : 'dashboard');
    else go(['login', 'register', 'darurat'].indexOf(name) >= 0 ? name : 'landing');
  } finally { go.fromHash = false; }
}
function init() {
  $('#yr').textContent = new Date().getFullYear(); applyAppName();
  // Tampilkan ikon hanya setelah font ikon siap (hindari teks ligatur bocor bila font gagal dimuat)
  if (document.fonts && document.fonts.load) document.fonts.load('20px "Material Symbols Outlined"', 'dashboard').then(f => { if (f && f.length) document.documentElement.classList.add('icons-ready'); }).catch(() => {});
  applyTheme(Store.get('theme', 'dark'));
  window.addEventListener('popstate', routeFromHash);
  if (!CONFIG_OK) { routeFromHash(); hideSplash(); return; }
  const tok = Store.get('token'), last = Store.get('last'), va = last ? Store.get('viewAs:' + last, '') : '', c = last && (Store.get('boot:' + last + ':' + va) || Store.get('boot:' + last + ':'));
  if (tok && c && c.boot && c.user) {                    // masuk instan dari cache perangkat, lalu segarkan di latar (SWR)
    App.token = tok; App.user = c.user; App.viewAs = (c.user.role === R_SA && Store.get('boot:' + last + ':' + va)) ? va : ''; DB = c.boot; App.bootH = hashStr(JSON.stringify(DB)); App.bootT = c.t || 0;
    buildIx(); paintShell(); renderNav(); routeFromHash(); hideSplash();
    refreshBoot(true).then(() => { if (App.user && App.user.wajibGanti) openChangePw(true); });
    idle(() => { loadLib('xlsx').catch(() => {}); loadLib('chart').catch(() => {}); });
  } else {
    routeFromHash(); hideSplash(); warmUpServer('pub');
    publicInfo().then(d => { if (d && d.namaAplikasi) { Store.set('appname', d.namaAplikasi); if (!App.user) applyAppName(); } });
  }
}
window.addEventListener('online', () => { toast('Koneksi pulih.', 'success', 2000); if (App.user) refreshBoot(true); });
window.addEventListener('offline', () => toast('Anda sedang offline. Data tersimpan di perangkat tetap dapat dilihat.', 'warn', 5000));
window.addEventListener('unhandledrejection', e => { console.error(e.reason); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
