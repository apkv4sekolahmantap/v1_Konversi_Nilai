// ════════════════════════════════════════════════════════
// Pembantu render: hanya ubah DOM bila HTML berubah
// ════════════════════════════════════════════════════════
function paint(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; } }
const pageHead = (title, sub, right) => '<div class="pg-head"><div><h1 class="h2">' + esc(title) + '</h1>' + (sub ? '<p class="mute">' + esc(sub) + '</p>' : '') + '</div>' + (right ? '<div class="row">' + right + '</div>' : '') + '</div>';

// ════════════════════════════════════════════════════════
// HALAMAN PUBLIK: LANDING
// ════════════════════════════════════════════════════════
Pages.landing = {
  auth: false, title: 'E_Konversi Nilai Baguyo',
  tpl: () => '<div>' +
    '<header class="pub-nav"><span class="logo appn">' + esc(AN()) + '</span><div class="row">' +
    '<button class="btn btn-ghost" data-act="pub" data-p="register">Daftar</button><button class="btn btn-primary" data-act="pub" data-p="login">Masuk</button></div></header>' +
    '<section class="hero"><div class="hero-in"><div>' +
    '<span class="eyebrow"><i></i>NILAI KONVERSI, REKAP, SIAP E-RAPOR</span>' +
    '<h1 class="h1">Nilai Konversi &amp; <span class="amber">rekap nilai</span> rapor dalam <u>hitungan menit</u></h1>' +
    '<p class="mute" style="font-size:16px;line-height:24px;max-width:560px">Otomatisasi penyesuaian nilai berbasis KKM/KKTP untuk guru dan wali kelas. Cepat, transparan, dan langsung siap diimpor ke e-Rapor tanpa rumus rumit.</p>' +
    '<div class="row mt2"><button class="btn btn-primary" style="min-height:52px;padding:0 28px" data-act="pub" data-p="login">Mulai Sekarang ' + ic('arrow_forward') + '</button></div></div>' +
    '<div class="pv" aria-label="Contoh hasil konversi"><div class="row sp" style="margin-bottom:8px"><div><div class="h3">Nilai Konversi Matematika · VIII-A</div><div class="cap mute">12 / 12 siswa</div></div><span class="badge b-ok">' + ic('check_circle', 'fill') + 'Terkalibrasi</span></div>' +
    '<div class="row sp up mute" style="margin-top:14px;padding:0 12px"><span>Nama siswa</span><span>Nilai murni → konversi</span></div>' +
    [['Ahmad Fauzan', 58, 75], ['Siti Nurhaliza', 64, 79], ['Dimas Pratama', 70, 83], ['Rina Wulandari', 72, 84]].map(r => '<div class="r"><span><span class="av">' + initials(r[0]) + '</span>' + r[0] + '</span><span class="num"><span class="a">' + r[1] + '</span> → <span class="b">' + r[2] + '</span></span></div>').join('') +
    '<div class="cap mt" style="color:var(--danger)">' + ic('warning') + ' 0 siswa di bawah KKM/KKTP setelah konversi</div></div></div></section>' +
    '<section class="sec"><h2 class="h2" style="margin-bottom:20px">Mengapa <span class="appn">' + esc(AN()) + '</span>?</h2><div class="g g3">' +
    [['tune', 'Nilai Konversi Terstandar', 'Interpolasi linear atau kenaikan hingga KKM/KKTP. Proporsional, adil, dan urutan peringkat tetap terjaga.'],
     ['table_chart', 'Rekap Lintas Mapel', 'Semua mata pelajaran dalam satu tampilan, nilai di bawah KKM/KKTP langsung terlihat.'],
     ['menu_book', 'Leger Nilai', 'Daftar nilai seluruh mapel satu kelas lengkap dengan jumlah, peringkat, dan tanda tangan. Siap cetak atau unduh.'],
     ['fact_check', 'Siap e-Rapor', 'Unduh Excel/PDF yang rapi dan mudah disalin ke e-Rapor. Minim salah ketik dan salah rumus.']].map(f =>
      '<div class="card feat"><div class="ico">' + ic(f[0]) + '</div><h3 class="h3">' + f[1] + '</h3><p class="mute" style="margin-top:6px">' + f[2] + '</p></div>').join('') + '</div></section>' +
    '<section class="sec"><h2 class="h2" style="margin-bottom:20px">Cara kerja</h2><div class="g g3">' +
    [['Guru menginput nilai', 'Input manual atau impor Excel: harian, PTS, dan PAS per mapel.'], ['Wali kelas mengatur nilai konversi', 'Pilih metode, atur nilai min-maks, lihat pratinjau sebelum dan sesudah, lalu simpan.'], ['Rekap & unduh', 'Cek kesiapan seluruh mapel, lalu unduh untuk e-Rapor.']].map((s, i) =>
      '<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="stepn">' + (i + 1) + '</span><div><b>' + s[0] + '</b><p class="mute">' + s[1] + '</p></div></div>').join('') + '</div></section>' +
    '<footer class="sec foot" style="margin-top:48px"><span>© <span class="yr"></span> <span class="appn">' + esc(AN()) + '</span></span><span>Nilai Konversi &amp; rekap nilai siap e-Rapor</span></footer></div>',
  init: el => { $$('.yr', el).forEach(s => s.textContent = new Date().getFullYear()); },
  show: () => { warmUpServer('pub'); }
};
Act.pub = el => go(el.dataset.p);

// ════════════════════════════════════════════════════════
// MASUK & DAFTAR
// ════════════════════════════════════════════════════════
const pwField = (id, label, name, auto) => '<div class="field"><label for="' + id + '">' + label + '</label><div class="pw"><input class="input" id="' + id + '" name="' + name + '" type="password" autocomplete="' + (auto || 'current-password') + '" required><button type="button" data-act="togglePw" data-t="' + id + '" aria-label="Tampilkan password">' + ic('visibility') + '</button></div></div>';
Act.togglePw = b => { const i = document.getElementById(b.dataset.t); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = ic(show ? 'visibility_off' : 'visibility'); };

Pages.login = {
  auth: false, title: 'Masuk',
  tpl: () => '<div class="auth"><div class="card"><div class="t-c" style="margin-bottom:20px"><div class="logo-c">' + ic('school', 'fill') + '</div><h1 class="h2">Masuk ke <span class="appn">' + esc(AN()) + '</span></h1><p class="mute">Gunakan akun yang diberikan Operator sekolah.</p></div>' +
    '<form data-sub="login" class="stack" novalidate><div class="field"><label for="lgU">Username</label><input class="input" id="lgU" name="username" autocomplete="username" autocapitalize="none" required></div>' +
    pwField('lgP', 'Password', 'password') + '<div class="err-msg" id="lgE" role="alert"></div>' +
    '<button class="btn btn-primary btn-block" type="submit">Masuk</button></form>' +
    '<p class="t-c mute mt2">Belum punya akun? <a href="javascript:void(0)" data-act="pub" data-p="register">Daftar</a></p>' +
    '<p class="t-c mt"><a href="javascript:void(0)" data-act="pub" data-p="landing" class="cap">← Kembali ke beranda</a></p></div></div>',
  show: el => { warmUpServer('pub'); const u = $('#lgU', el); if (u) requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) u.focus(); }); }
};
Sub.login = async f => {
  const err = $('#lgE'); err.textContent = '';
  const u = f.elements.username.value.trim(), p = f.elements.password.value;
  if (!u || !p) { err.textContent = 'Isi username dan password.'; return; }
  await busy($('button[type=submit]', f), async () => {
    const res = await api('login', { username: u, password: p });
    if (!res.success) { err.textContent = res.message; return; }
    f.reset(); enterApp(res.data.user, res.data.boot, res.data.token);
    go('dashboard'); toast(res.message, 'success');
    if (res.data.user.wajibGanti) openChangePw(true);
  });
};

Pages.register = {
  auth: false, title: 'Daftar',
  tpl: () => '<div class="auth"><div class="card"><div class="t-c" style="margin-bottom:20px"><div class="logo-c">' + ic('person_add') + '</div><h1 class="h2">Buat akun</h1><p class="mute">Akun akan aktif setelah disetujui Operator.</p></div>' +
    '<form data-sub="register" class="stack" novalidate><div class="field"><label for="rgN">Nama lengkap</label><input class="input" id="rgN" name="nama" autocomplete="name" required minlength="3"></div>' +
    '<div class="field"><label for="rgU">Username</label><input class="input" id="rgU" name="username" autocomplete="username" autocapitalize="none" required pattern="[a-z0-9._-]{4,30}"><span class="hint">4–30 karakter: huruf kecil, angka, titik, strip.</span></div>' +
    '<div class="field"><label for="rgR">Peran</label><select class="select" id="rgR" name="role"><option>Guru</option><option>Wali Kelas</option></select></div>' +
    pwField('rgP', 'Password (min. 8 karakter)', 'password', 'new-password') + pwField('rgP2', 'Ulangi password', 'password2', 'new-password') +
    '<div class="err-msg" id="rgE" role="alert"></div><button class="btn btn-primary btn-block" type="submit">Daftar</button></form>' +
    '<p class="t-c mute mt2">Sudah punya akun? <a href="javascript:void(0)" data-act="pub" data-p="login">Masuk</a></p></div></div>',
  show: () => { }
};
Sub.register = async f => {
  const err = $('#rgE'); err.textContent = '';
  const d = { nama: f.elements.nama.value.trim(), username: f.elements.username.value.trim().toLowerCase(), role: f.elements.role.value, password: f.elements.password.value };
  if (d.nama.length < 3) { err.textContent = 'Nama minimal 3 karakter.'; return; }
  if (!/^[a-z0-9._-]{4,30}$/.test(d.username)) { err.textContent = 'Format username tidak valid.'; return; }
  if (d.password.length < 8) { err.textContent = 'Password minimal 8 karakter.'; return; }
  if (d.password !== f.elements.password2.value) { err.textContent = 'Konfirmasi password tidak sama.'; return; }
  await busy($('button[type=submit]', f), async () => {
    const res = await api('register', d);
    if (!res.success) { err.textContent = res.message; return; }
    f.reset(); toast(res.message, 'success', 6000); go('login');
  });
};

// ════════════════════════════════════════════════════════
// WAJIB / GANTI PASSWORD
// ════════════════════════════════════════════════════════
function openChangePw(forced) {
  if ($('#cpF')) return;
  openModal({ title: forced ? 'Ganti password awal' : 'Ganti password', forced: !!forced,
    body: (forced ? '<p class="mute" style="margin-bottom:14px">Demi keamanan, Anda wajib mengganti password sebelum melanjutkan.</p>' : '') +
      '<form id="cpF" data-sub="cpw" class="stack" novalidate>' + pwField('cpO', 'Password saat ini', 'old') + pwField('cpN', 'Password baru (min. 8 karakter)', 'pw', 'new-password') + pwField('cpN2', 'Ulangi password baru', 'pw2', 'new-password') +
      '<div class="bar" aria-hidden="true"><i id="cpBar" style="width:0"></i></div><div class="hint" id="cpHint">Gunakan kombinasi huruf besar, kecil, angka, dan simbol.</div><div class="err-msg" id="cpE" role="alert"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Simpan password baru</button></form>' });
  $('#cpN').addEventListener('input', e => {
    const v = e.target.value; let s = 0; if (v.length >= 8) s++; if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++; if (/\d/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
    const b = $('#cpBar'); b.style.width = (s * 25) + '%'; b.style.background = s <= 1 ? 'var(--danger)' : s <= 2 ? 'var(--accent)' : 'var(--success)';
    $('#cpHint').textContent = ['Terlalu lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][s];
  });
}
Sub.cpw = async f => {
  const err = $('#cpE'); err.textContent = '';
  if (f.elements.pw.value.length < 8) { err.textContent = 'Password baru minimal 8 karakter.'; return; }
  if (f.elements.pw.value !== f.elements.pw2.value) { err.textContent = 'Konfirmasi password tidak sama.'; return; }
  await busy($('button[type=submit]', f), async () => {
    const res = await api('changePassword', { old: f.elements.old.value, pw: f.elements.pw.value });
    if (!res.success) { err.textContent = res.message; return; }
    App.token = res.data.token; App.user = res.data.user; Store.set('token', App.token); persistBoot();
    modalState = null; closeModal(true); toast(res.message, 'success'); refreshBoot(true);
  });
};
Act.changePw = () => openChangePw(false);

// ════════════════════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════════════════════
function dashData() {
  const S = DB.settings, pairs = pairsView(), rows = [], kelasOk = {}, kelasAll = {};
  let terisi = 0; const bawahSet = {}; let sumKat = 0, nKat = 0; const mapelAvg = {};
  pairs.forEach(p => {
    const sis = aktif(p.kelas), kkm = (Ix.mp[p.kode] || {}).KKM || 75;
    let filled = 0, sum = 0;
    sis.forEach(s => {
      if (murniOf(s.NIS, p.kode) !== null) filled++;
      const a = akhirOf(s.NIS, p.kode);
      if (a !== null) { sum += a; if (a < kkm) bawahSet[s.NIS] = 1; }
      const k = Ix.kat[s.NIS + '|' + p.kode]; if (k && k.Akhir !== '' && k.Murni !== '') { sumKat += Number(k.Akhir) - Number(k.Murni); nKat++; }
    });
    const full = sis.length > 0 && filled === sis.length; if (full) terisi++;
    kelasAll[p.kelas] = 1; if (!full) kelasOk[p.kelas] = false; else if (kelasOk[p.kelas] === undefined) kelasOk[p.kelas] = true;
    rows.push({ kelas: p.kelas, kode: p.kode, nama: (Ix.mp[p.kode] || {}).Nama, total: sis.length, filled, pct: sis.length ? Math.round(filled / sis.length * 100) : 0 });
    if (filled) { const m = mapelAvg[p.kode] = mapelAvg[p.kode] || { s: 0, n: 0 }; m.s += sum; m.n += filled; }
  });
  const kelasSiap = Object.keys(kelasAll).filter(k => kelasOk[k] !== false).length;
  return { rows, terisi, totalPairs: pairs.length, bawah: Object.keys(bawahSet).length, kelasSiap, totalKelas: Object.keys(kelasAll).length, avgUp: nKat ? sumKat / nKat : null, mapelAvg,
    siswa: DB.siswa.filter(s => s.Status !== 'Nonaktif').length, S };
}
Pages.dashboard = {
  title: 'Dashboard',
  tpl: () => '<div id="dashBody">' + skeleton(5) + '</div>',
  show: el => {
    const d = dashData(), S = d.S, locked = S.kunci;
    const stat = (k, ico, v, s, cls) => '<div class="card stat"><div class="k"><span>' + k + '</span><span class="ico">' + ic(ico) + '</span></div><div class="v ' + (cls || '') + '">' + v + '</div><div class="s">' + s + '</div></div>';
    const low = Object.keys(d.mapelAvg).map(k => ({ k, v: d.mapelAvg[k].s / d.mapelAvg[k].n })).sort((a, b) => a.v - b.v)[0];
    const ins = [];
    if (!d.totalPairs) ins.push('Belum ada kelas dan mapel. Mulai dari menu Data Saya.');
    else {
      ins.push(d.bawah ? d.bawah + ' siswa masih memiliki nilai di bawah KKM/KKTP. Pertimbangkan Nilai Konversi pada mapel terkait.' : 'Seluruh nilai yang terisi sudah mencapai KKM/KKTP. 🎉');
      if (low) ins.push('Rata-rata terendah ada pada ' + (Ix.mp[low.k] || {}).Nama + ' (' + fmt(low.v) + ').');
      const pend = d.rows.filter(r => r.pct < 100).length; if (pend) ins.push(pend + ' kombinasi kelas–mapel belum lengkap diinput.');
      if (d.avgUp !== null) ins.push('Rata-rata kenaikan nilai akibat konversi/penyesuaian: +' + fmt(d.avgUp) + ' poin.');
    }
    const sorted = d.rows.slice().sort((a, b) => a.pct - b.pct || a.kelas.localeCompare(b.kelas, 'id'));
    const html = pageHead('Dashboard', 'Ringkasan kesiapan rapor ' + S.periode) +
      '<div class="g g4 keep2">' + stat('Total Siswa', 'groups', fmt(d.siswa), 'siswa aktif dalam cakupan Anda') + stat('Mapel Terisi', 'menu_book', d.terisi + ' / ' + d.totalPairs, d.totalPairs ? Math.round(d.terisi / d.totalPairs * 100) + '% kombinasi kelas–mapel lengkap' : 'belum ada data') +
      stat('Siswa Di Bawah KKM/KKTP', 'warning', d.bawah, d.bawah ? 'memerlukan penyesuaian nilai konversi' : 'semua tuntas', d.bawah ? 'amber' : '') + stat('Kelas Siap Rapor', 'task_alt', d.kelasSiap + ' / ' + d.totalKelas, 'semua mapel & siswa terisi', 'amber') + '</div>' +
      '<div class="split-2 mt"><div class="card"><div class="card-h"><div><h2 class="h3">Progres pengisian nilai</h2><p class="mute cap">Persentase siswa yang nilainya sudah lengkap, per kelas–mapel</p></div><span class="badge b-mute">Diperbarui ' + new Date(App.bootT).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + '</span></div>' +
      (sorted.length ? '<div class="stack" style="gap:14px;max-height:380px;overflow:auto;padding-right:6px">' + sorted.map(r => '<div><div class="row sp cap" style="margin-bottom:6px"><span><b>' + esc(r.nama) + '</b> · ' + esc(r.kelas) + '</span><span class="num">' + r.filled + '/' + r.total + ' · ' + r.pct + '%</span></div><div class="bar ' + (r.pct === 100 ? 'ok' : '') + '"><i style="width:' + r.pct + '%"></i></div></div>').join('') + '</div>' : emptyState('inventory_2', 'Belum ada data', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.')) + '</div>' +
      '<div class="stack"><div class="card"><div class="card-h"><div><h2 class="h3">Status periode</h2><p class="mute cap">Semester ' + esc(S.semester) + ' ' + esc(S.tahunAjaran) + '</p></div><span class="badge ' + (locked ? 'b-info' : 'b-ok') + '">' + ic(locked ? 'lock' : 'lock_open') + (locked ? 'Dikunci' : 'Dibuka') + '</span></div>' +
      '<div class="kv"><span class="mute">Batas akhir input</span><b>' + esc(S.batasInput || '—') + '</b></div><div class="kv"><span class="mute">Mode Nilai Konversi</span><b>' + (S.metode === 'kkm' ? 'Naik ke KKM/KKTP' : 'Interpolasi linear') + '</b></div><div class="kv"><span class="mute">Rentang target</span><b class="num">' + S.minTarget + ' – ' + S.maxTarget + '</b></div>' +
      (isPriv() ? '<button class="btn btn-primary btn-block mt" data-act="toggleLock">' + ic(locked ? 'lock_open' : 'lock') + (locked ? 'Buka Periode' : 'Kunci Periode') + '</button>' : '<p class="hint mt">' + (locked ? 'Periode dikunci. Input dan konversi dinonaktifkan oleh Operator.' : 'Pastikan nilai selesai diinput sebelum batas akhir.') + '</p>') + '</div>' +
      '<div class="card insight"><h2 class="h3">' + ic('trending_up') + ' Analisis otomatis</h2><ul>' + ins.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul></div></div></div>';
    paint($('#dashBody', el), html);
  }
};
Act.toggleLock = async () => {
  const to = !DB.settings.kunci;
  if (!await confirmBox(to ? 'Kunci periode input?' : 'Buka periode input?', to ? 'Guru dan wali kelas tidak dapat mengubah nilai sampai periode dibuka kembali.' : 'Guru dan wali kelas dapat kembali menginput dan mengubah nilai.', to ? 'Kunci' : 'Buka')) return;
  const res = await api('setLock', { locked: to });
  if (!res.success) return toast(res.message, 'error');
  DB.settings.kunci = to; persistBoot(); paintShell(); rerender(); toast(res.message, 'success');
};

// ════════════════════════════════════════════════════════
// INPUT NILAI MENTAH
// ════════════════════════════════════════════════════════
const IS = { key: '', vals: {}, dirty: {} };
const dirtyCount = () => Object.keys(IS.dirty).length;
function calcMurni(h, p, a) {
  const S = DB.settings, x = [num(h), num(p), num(a)];
  if (x.some(v => v === '' || isNaN(v))) return '';
  return Math.round((x[0] * S.bobotHarian + x[1] * S.bobotPTS + x[2] * S.bobotPAS) / ((S.bobotHarian + S.bobotPTS + S.bobotPAS) || 100) * 100) / 100;
}
const okScore = v => v === '' || (!isNaN(num(v)) && num(v) >= 0 && num(v) <= 100);
Pages.input = {
  title: 'Input Nilai Mentah',
  tpl: () => '<div id="inBody"></div>',
  show: (el, o) => { if (o && o.soft && dirtyCount()) return; renderInput(el); },
  theme: () => { }
};
function renderInput(el) {
  const host = $('#inBody', el), S = DB.settings, ok = () => true;
  const K = selKelasOpts(ok), M = selMapelOpts(Sel.kelas, ok);
  if (!K.list.length) { host.innerHTML = pageHead('Input Nilai Mentah', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas dan mapel', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya terlebih dahulu.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  const key = Sel.kelas + '|' + Sel.kode; if (IS.key !== key) { IS.key = key; IS.vals = {}; IS.dirty = {}; }
  const sis = aktif(Sel.kelas), locked = isLocked(), mp = Ix.mp[Sel.kode] || {};
  const rows = sis.map((s, i) => {
    const n = Ix.men[s.NIS + '|' + Sel.kode] || {}, v = IS.vals[s.NIS] || { h: n.Harian, p: n.PTS, a: n.PAS };
    const cell = (f, val) => '<td class="t-c"><input class="cell-in num" inputmode="decimal" autocomplete="off" aria-label="' + esc(s.Nama) + ' ' + ({ h: 'harian', p: 'PTS', a: 'PAS' })[f] + '" data-in="cell" data-nis="' + esc(s.NIS) + '" data-f="' + f + '" value="' + esc(val === undefined || val === null ? '' : val) + '"' + (locked ? ' disabled' : '') + '></td>';
    const mu = calcMurni(v.h, v.p, v.a);
    return '<tr data-nis="' + esc(s.NIS) + '"><td class="num mute">' + (i + 1) + '</td><td class="sc"><b>' + esc(s.Nama) + '</b><div class="cap mute num">' + esc(s.NIS) + '</div></td>' + cell('h', v.h) + cell('p', v.p) + cell('a', v.a) +
      '<td class="t-c num" id="mu-' + esc(s.NIS) + '"><b class="' + (mu !== '' && mu < mp.KKM ? 'bad' : '') + '">' + fmt(mu) + '</b></td></tr>';
  }).join('');
  host.innerHTML = pageHead('Input Nilai Mentah', 'Masukkan nilai harian, PTS, dan PAS. Nilai murni dihitung otomatis (bobot ' + S.bobotHarian + '/' + S.bobotPTS + '/' + S.bobotPAS + ').',
    '<button class="btn" data-act="inTpl">' + ic('download') + 'Unduh Template</button><button class="btn" data-act="inImp"' + (locked ? ' disabled' : '') + '>' + ic('upload_file') + 'Impor Excel</button><input type="file" id="inFile" accept=".xlsx,.xls,.csv" hidden data-ch="inFile">') +
    (locked ? '<div class="card-sm mt" style="border-color:var(--info);margin-bottom:16px">' + ic('lock', 'amber') + ' Periode input dikunci oleh Operator. Anda hanya dapat melihat nilai.</div>' : '') +
    '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="min-width:160px;max-width:240px"><label for="inK">Kelas</label><select class="select" id="inK" data-ch="inSel">' + K.html + '</select></div>' +
    '<div class="field grow" style="min-width:200px;max-width:320px"><label for="inM">Mata pelajaran</label><select class="select" id="inM" data-ch="inSel">' + M.html + '</select></div>' +
    '<div class="field"><label>KKM/KKTP</label><div class="badge b-warn" style="min-height:44px;padding:0 18px;font-size:15px">' + (mp.KKM || '–') + '</div></div></div>' +
    (sis.length ? '<div class="tw"><table class="tbl"><thead><tr><th>No</th><th class="sc">Siswa</th><th class="t-c">Harian</th><th class="t-c">PTS</th><th class="t-c">PAS</th><th class="t-c">Nilai murni</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : emptyState('groups', 'Belum ada siswa di kelas ini', 'Tambahkan siswa di menu Data Saya atau impor dari Excel.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>')) +
    '<div class="row sp mt"><span class="hint" id="inCount">' + (dirtyCount() ? dirtyCount() + ' perubahan belum disimpan' : 'Tidak ada perubahan') + '</span><button class="btn btn-primary" data-act="inSave" id="inSave"' + (locked || !dirtyCount() ? ' disabled' : '') + '>' + ic('save') + 'Simpan Nilai</button></div></div>';
}
Ch.inSel = async el => {
  if (dirtyCount() && !await confirmBox('Buang perubahan?', 'Ada ' + dirtyCount() + ' perubahan yang belum disimpan.', 'Buang & lanjut', true)) { renderInput($('.page[data-page=input]')); return; }
  if (el.id === 'inK') { Sel.kelas = el.value; Sel.kode = ''; } else Sel.kode = el.value;
  IS.key = ''; renderInput($('.page[data-page=input]'));
};
In.cell = el => {
  const nis = el.dataset.nis, f = el.dataset.f, n = Ix.men[nis + '|' + Sel.kode] || {};
  const cur = IS.vals[nis] || (IS.vals[nis] = { h: n.Harian, p: n.PTS, a: n.PAS });
  cur[f] = el.value.trim(); IS.dirty[nis] = 1;
  const bad = !okScore(el.value.trim()); el.classList.toggle('err', bad); el.setAttribute('aria-invalid', bad);
  const mu = calcMurni(cur.h, cur.p, cur.a), kkm = (Ix.mp[Sel.kode] || {}).KKM, c = document.getElementById('mu-' + nis);
  if (c) c.innerHTML = '<b class="' + (mu !== '' && mu < kkm ? 'bad' : '') + '">' + fmt(mu) + '</b>';
  $('#inCount').textContent = dirtyCount() + ' perubahan belum disimpan'; $('#inSave').disabled = false;
};
Act.inSave = () => {
  const rows = [], local = [];
  for (const nis of Object.keys(IS.dirty)) {
    const v = IS.vals[nis]; if (!v) continue;
    if (![v.h, v.p, v.a].every(x => okScore(x === undefined || x === null ? '' : String(x)))) { toast('Nilai harus angka 0–100.', 'error'); return; }
    const h = v.h === undefined || v.h === null ? '' : v.h, p = v.p === undefined || v.p === null ? '' : v.p, a = v.a === undefined || v.a === null ? '' : v.a;
    rows.push({ nis, harian: h, pts: p, pas: a });
    local.push({ NIS: nis, Kode: Sel.kode, Harian: num(h), PTS: num(p), PAS: num(a), Murni: calcMurni(h, p, a) });
  }
  if (!rows.length) return;
  const kelas = Sel.kelas, kode = Sel.kode;
  mergeRows('nilai', local); IS.vals = {}; IS.dirty = {}; renderInput($('.page[data-page=input]'));      // UI langsung
  toast(rows.length + ' nilai disimpan.', 'success', 2200);
  queueWrite('saveNilai', { kelas, kode, rows }, res => { mergeRows('nilai', res.data.nilai); if (App.page === 'input' && !dirtyCount()) renderInput($('.page[data-page=input]')); });
};
Act.inTpl = async () => {
  try { await loadLib('xlsx'); } catch (e) { return toast(e.message, 'error'); }
  const sis = aktif(Sel.kelas), aoa = [['NIS', 'Nama', 'Harian', 'PTS', 'PAS']];
  sis.forEach(s => { const n = Ix.men[s.NIS + '|' + Sel.kode] || {}; aoa.push([s.NIS, s.Nama, n.Harian === undefined ? '' : n.Harian, n.PTS === undefined ? '' : n.PTS, n.PAS === undefined ? '' : n.PAS]); });
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 14 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Nilai');
  deliver(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Template_' + Sel.kode + '_' + Sel.kelas + '.xlsx');
};
Act.inImp = () => $('#inFile').click();
Ch.inFile = async el => {
  const file = el.files[0]; el.value = ''; if (!file) return;
  if (file.size > 5 * 1024 * 1024) return toast('Ukuran berkas maksimal 5 MB.', 'error');
  try { await loadLib('xlsx'); const buf = await file.arrayBuffer(); const wb = XLSX.read(buf, { type: 'array' }); const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }); fillFromRows(data); }
  catch (e) { toast('Gagal membaca berkas: ' + e.message, 'error'); }
};
function fillFromRows(data) {
  const pick = (r, names) => { const k = Object.keys(r).find(x => names.indexOf(String(x).trim().toLowerCase()) >= 0); return k === undefined ? '' : r[k]; };
  const valid = {}; aktif(Sel.kelas).forEach(s => valid[s.NIS] = s);
  let ok = 0; const bad = [];
  data.forEach((r, i) => {
    const nis = String(pick(r, ['nis'])).trim(), h = String(pick(r, ['harian', 'nilai harian'])).trim(), p = String(pick(r, ['pts', 'uts'])).trim(), a = String(pick(r, ['pas', 'uas', 'pat'])).trim();
    if (!nis) return;
    if (!valid[nis]) { bad.push('Baris ' + (i + 2) + ': NIS ' + nis + ' bukan siswa kelas ' + Sel.kelas); return; }
    if (![h, p, a].every(okScore)) { bad.push('Baris ' + (i + 2) + ': nilai harus 0–100'); return; }
    IS.vals[nis] = { h, p, a }; IS.dirty[nis] = 1; ok++;
  });
  renderInput($('.page[data-page=input]'));
  if (ok) toast(ok + ' baris dimuat. Periksa lalu tekan Simpan Nilai.', 'success', 5000);
  if (bad.length) openModal({ title: bad.length + ' baris dilewati', body: '<ul class="mute" style="padding-left:18px;max-height:240px;overflow:auto">' + bad.slice(0, 30).map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>', footer: '<button class="btn btn-primary" data-act="closeModal">Mengerti</button>' });
  if (!ok && !bad.length) toast('Tidak ada baris data yang terbaca. Pastikan kolom NIS, Harian, PTS, PAS.', 'warn', 6000);
}
