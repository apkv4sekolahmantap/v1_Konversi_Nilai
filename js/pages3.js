// ════════════════════════════════════════════════════════
// MASTER DATA (Siswa · Kelas · Mapel)
// ════════════════════════════════════════════════════════
const MS = { tab: 'Siswa', q: '', kelas: '', pg: 1 };
Pages.master = {
  title: 'Data Saya', tpl: () => '<div id="mBody"></div>',
  show: el => renderMaster(el)
};
function renderMaster(el) {
  const host = $('#mBody', el);
  host.innerHTML = pageHead('Data Saya', isSA() && DB.owner !== App.user.username ? 'Mengelola data milik ' + ownerName() + '.' : 'Kelola kelas, siswa, dan mata pelajaran milik Anda. Pengguna lain tidak dapat melihat data ini.',
    (MS.tab === 'Siswa' ? '<button class="btn" data-act="msTpl">' + ic('download') + 'Unduh Template</button><button class="btn" data-act="msImp">' + ic('upload_file') + 'Impor Excel</button><input type="file" id="msFile" accept=".xlsx,.xls,.csv" hidden data-ch="msFile"><button class="btn btn-danger" data-act="msDelAll"' + (DB.siswa.length ? '' : ' disabled') + '>' + ic('delete') + 'Hapus Semua</button>' : '') + '<button class="btn btn-primary" data-act="msAdd">' + ic('add') + 'Tambah ' + MS.tab + '</button>') +
    '<div class="row sp" style="margin-bottom:16px"><div class="tabs" role="tablist">' + ['Siswa', 'Kelas', 'Mapel'].map(t => '<button class="tab ' + (MS.tab === t ? 'on' : '') + '" role="tab" data-act="msTab" data-t="' + t + '">' + t + '</button>').join('') + '</div>' +
    '<div class="row"><div class="field" style="min-width:220px"><label class="sr" for="mQ">Cari</label><input class="input" id="mQ" type="search" placeholder="Cari…" data-in="msQ" value="' + esc(MS.q) + '"></div>' +
    (MS.tab === 'Siswa' ? '<div class="field"><label class="sr" for="mK">Kelas</label><select class="select" id="mK" data-ch="msK"><option value="">Semua kelas</option>' + DB.kelas.map(k => '<option' + (k.Nama === MS.kelas ? ' selected' : '') + '>' + esc(k.Nama) + '</option>').join('') + '</select></div>' : '') + '</div></div><div id="mTable"></div>';
  paintMaster();
}
Act.msTab = el => { MS.tab = el.dataset.t; MS.q = ''; MS.pg = 1; renderMaster($('.page[data-page=master]')); };
In.msQ = debounce(el => { MS.q = el.value; MS.pg = 1; paintMaster(); }, 200);
Ch.msK = el => { MS.kelas = el.value; MS.pg = 1; paintMaster(); };
const actBtns = (sheet, key) => '<div class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-ghost btn-ic btn-sm" data-act="msEdit" data-k="' + esc(key) + '" aria-label="Ubah">' + ic('edit') + '</button><button class="btn btn-ghost btn-ic btn-sm" data-act="msDel" data-k="' + esc(key) + '" aria-label="Hapus">' + ic('delete') + '</button></div>';
function paintMaster() {
  const q = MS.q.trim().toLowerCase(), box = $('#mTable'); let html = '';
  if (MS.tab === 'Siswa') {
    const all = DB.siswa.filter(s => (!MS.kelas || s.Kelas === MS.kelas) && (!q || s.Nama.toLowerCase().indexOf(q) >= 0 || s.NIS.indexOf(q) >= 0)).sort((a, b) => a.Kelas.localeCompare(b.Kelas, 'id', { numeric: true }) || a.Nama.localeCompare(b.Nama, 'id'));
    const per = 15, pages = Math.max(1, Math.ceil(all.length / per)); if (MS.pg > pages) MS.pg = pages;
    html = all.length ? '<div class="tw"><table class="tbl"><thead><tr><th>NIS</th><th>NISN</th><th>Nama</th><th>Kelas</th><th>Status</th><th></th></tr></thead><tbody>' + all.slice((MS.pg - 1) * per, MS.pg * per).map(s => '<tr><td class="num">' + esc(s.NIS) + '</td><td class="num mute">' + esc(s.NISN) + '</td><td><b>' + esc(s.Nama) + '</b></td><td>' + esc(s.Kelas) + '</td><td>' + (s.Status === 'Nonaktif' ? '<span class="badge b-mute">Nonaktif</span>' : '<span class="badge b-ok">Aktif</span>') + '</td><td>' + actBtns('Siswa', s.NIS) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="pg"><button data-act="msPg" data-d="-1"' + (MS.pg <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + ic('chevron_left') + '</button><span class="cap mute">Halaman ' + MS.pg + ' / ' + pages + ' · ' + all.length + ' siswa</span><button data-act="msPg" data-d="1"' + (MS.pg >= pages ? ' disabled' : '') + ' aria-label="Berikutnya">' + ic('chevron_right') + '</button></div>' : emptyState('groups', 'Belum ada siswa', 'Tambahkan siswa atau impor dari Excel.');
  } else if (MS.tab === 'Kelas') {
    const all = DB.kelas.filter(k => !q || k.Nama.toLowerCase().indexOf(q) >= 0).sort((a, b) => a.Nama.localeCompare(b.Nama, 'id', { numeric: true }));
    html = all.length ? '<div class="tw"><table class="tbl"><thead><tr><th>Kelas</th><th>Wali Kelas</th><th class="t-r">Jumlah siswa</th><th class="t-r">Jumlah mapel</th><th></th></tr></thead><tbody>' + all.map(k => '<tr><td><b>' + esc(k.Nama) + '</b></td><td>' + (k.Wali ? esc(k.Wali) : '<span class="mute">–</span>') + '</td><td class="t-r num">' + (Ix.byKelas[k.Nama] || []).length + '</td><td class="t-r num">' + mapelOfKelas(k.Nama).length + '</td><td>' + actBtns('Kelas', k.Nama) + '</td></tr>').join('') + '</tbody></table></div>' : emptyState('school', 'Belum ada kelas', 'Mulailah dengan menambahkan kelas Anda (mis. VIII-A), lalu siswa dan mata pelajaran.');
  } else {
    const all = DB.mapel.filter(m => !q || m.Nama.toLowerCase().indexOf(q) >= 0 || m.Kode.toLowerCase().indexOf(q) >= 0);
    html = all.length ? '<div class="tw"><table class="tbl"><thead><tr><th>Kode</th><th>Mata pelajaran</th><th class="t-r">KKM/KKTP</th><th>Diajarkan di kelas</th><th></th></tr></thead><tbody>' + all.map(m => { return '<tr><td><b>' + esc(m.Kode) + '</b></td><td>' + esc(m.Nama) + '</td><td class="t-r num">' + m.KKM + '</td><td>' + splitK(m.Kelas).map(k => '<span class="badge b-mute" style="margin:2px">' + esc(k) + '</span>').join('') + '</td><td>' + actBtns('Mapel', m.Kode) + '</td></tr>'; }).join('') + '</tbody></table></div>' : emptyState('menu_book', 'Belum ada mata pelajaran', 'Tambahkan mata pelajaran yang Anda ajar beserta KKM/KKTP dan kelasnya.');
  }
  box.innerHTML = html;
}
Act.msPg = el => { MS.pg += Number(el.dataset.d); paintMaster(); };
Act.msAdd = () => {
  if (MS.tab === 'Siswa' && !DB.kelas.length) { toast('Tambahkan kelas terlebih dahulu sebelum menambah siswa.', 'warn', 4500); MS.tab = 'Kelas'; renderMaster($('.page[data-page=master]')); return; }
  msForm(null);
};
Act.msEdit = el => msForm(el.dataset.k);
function msForm(key) {
  const sh = MS.tab, ed = key !== null; let row = {}, body = '';
  if (sh === 'Siswa') {
    row = ed ? Ix.sis[key] : { Status: 'Aktif', Kelas: DB.kelas[0] ? DB.kelas[0].Nama : '' };
    body = fld('NIS', 'NIS', row.NIS, ed ? 'readonly' : 'required') + fld('NISN', 'NISN', row.NISN) + fld('Nama', 'Nama lengkap', row.Nama, 'required') +
      '<div class="field"><label for="f_Kelas">Kelas</label><select class="select" id="f_Kelas" name="Kelas">' + DB.kelas.map(k => '<option' + (k.Nama === row.Kelas ? ' selected' : '') + '>' + esc(k.Nama) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="f_Status">Status</label><select class="select" id="f_Status" name="Status"><option' + (row.Status !== 'Nonaktif' ? ' selected' : '') + '>Aktif</option><option' + (row.Status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>';
  } else if (sh === 'Kelas') {
    row = ed ? DB.kelas.find(k => k.Nama === key) : {};
    body = fld('Nama', 'Nama kelas (mis. VIII-A)', row.Nama, ed ? 'readonly' : 'required') + (ed ? '<input type="hidden" name="_old" value="' + esc(row.Nama) + '"><p class="hint">Nama kelas tidak dapat diubah karena menjadi acuan data siswa.</p>' : '') +
      fld('Wali', 'Nama wali kelas (untuk tanda tangan Leger Nilai)', row.Wali) + fld('WaliNIP', 'NIP wali kelas', row.WaliNIP);
  } else {
    row = ed ? Ix.mp[key] : { KKM: 75, Kelas: '' };
    const kl = splitK(row.Kelas);
    body = fld('Kode', 'Kode mapel (mis. MTK)', row.Kode, ed ? 'readonly' : 'required') + fld('Nama', 'Nama mata pelajaran', row.Nama, 'required') + fld('KKM', 'KKM / KKTP (0–100)', row.KKM, 'required inputmode="numeric"') +
      '<div class="field"><span class="lbl">Diajarkan di kelas</span>' + (DB.kelas.length ? '' : '<span class="hint">Belum ada kelas. Tambahkan kelas terlebih dahulu pada tab Kelas.</span>') + '<div class="chips">' + DB.kelas.map(k => '<label class="chip" style="cursor:pointer"><input type="checkbox" name="kl" value="' + esc(k.Nama) + '"' + (kl.indexOf(k.Nama) >= 0 ? ' checked' : '') + ' style="accent-color:var(--accent)"> ' + esc(k.Nama) + '</label>').join('') + '</div></div>';
  }
  openModal({ title: (ed ? 'Ubah ' : 'Tambah ') + sh, body: '<form id="msF" data-sub="master" class="stack" novalidate>' + body + '<div class="err-msg" id="msE" role="alert"></div></form>',
    footer: '<button class="btn" data-act="closeModal">Batal</button><button class="btn btn-primary" data-act="msSave">Simpan</button>' });
}
const fld = (n, label, val, attr) => '<div class="field"><label for="f_' + n + '">' + esc(label) + '</label><input class="input" id="f_' + n + '" name="' + n + '" value="' + esc(val === undefined || val === null ? '' : val) + '" ' + (attr || '') + (/readonly/.test(attr || '') ? ' style="opacity:.7"' : '') + ' autocomplete="off"></div>';
Act.msSave = () => Sub.master($('#msF'));
/** Validasi sisi klien (cermin aturan server) agar kesalahan langsung terlihat tanpa menunggu jaringan. */
function validateMaster(sh, r) {
  if (sh === 'Siswa') {
    if (!/^[0-9A-Za-z]{3,20}$/.test(r.NIS || '')) return 'NIS 3–20 karakter (huruf/angka).';
    if ((r.Nama || '').trim().length < 2) return 'Nama siswa wajib diisi.';
    if (!DB.kelas.some(k => k.Nama === r.Kelas)) return 'Kelas belum terdaftar. Tambahkan kelas terlebih dahulu.';
  } else if (sh === 'Kelas') {
    if (!(r.Nama || '').trim()) return 'Nama kelas wajib diisi.';
  } else {
    if (!/^[A-Za-z0-9_-]{2,12}$/.test(r.Kode || '')) return 'Kode mapel 2–12 karakter (huruf/angka).';
    if ((r.Nama || '').trim().length < 2) return 'Nama mapel wajib diisi.';
    const kkm = Number(r.KKM); if (r.KKM === '' || isNaN(kkm) || kkm < 0 || kkm > 100) return 'KKM/KKTP harus 0–100.';
  }
  return '';
}
Sub.master = f => {
  const sh = MS.tab, fd = new FormData(f), row = {}; fd.forEach((v, k) => { if (k !== 'kl') row[k] = String(v).trim(); });
  if (sh === 'Mapel') { row.Kelas = fd.getAll('kl').join(','); }
  const err = $('#msE'); err.textContent = '';
  const bad = validateMaster(sh, row); if (bad) { err.textContent = bad; return; }
  patchMaster(sh, row); closeModal(); renderMaster($('.page[data-page=master]')); toast('Data ' + sh.toLowerCase() + ' tersimpan.', 'success', 2200);   // langsung
  queueWrite('masterSave', { sheet: sh, row });
};
function patchMaster(sh, r) {
  if (sh === 'Siswa') { const o = { NIS: r.NIS, NISN: r.NISN || '', Nama: r.Nama, Kelas: r.Kelas, Status: r.Status || 'Aktif' }; const i = DB.siswa.findIndex(s => s.NIS === r.NIS); if (i >= 0) DB.siswa[i] = o; else DB.siswa.push(o); }
  else if (sh === 'Kelas') { const o = { Nama: r.Nama, Wali: r.Wali || '', WaliNIP: r.WaliNIP || '' }; const i = DB.kelas.findIndex(k => k.Nama === r.Nama); if (i >= 0) DB.kelas[i] = o; else DB.kelas.push(o); }
  else { const o = { Kode: r.Kode.toUpperCase(), Nama: r.Nama, KKM: Number(r.KKM), Guru: (r.Guru || '').toLowerCase(), Kelas: r.Kelas }; const i = DB.mapel.findIndex(m => m.Kode === o.Kode); if (i >= 0) DB.mapel[i] = o; else DB.mapel.push(o); }
  buildIx(); persistBoot();
}
Act.msDel = async el => {
  const k = el.dataset.k, sh = MS.tab, extra = sh === 'Siswa' ? ' Seluruh nilai siswa ini juga akan dihapus.' : sh === 'Mapel' ? ' Seluruh nilai mapel ini juga akan dihapus.' : '';
  if (sh === 'Kelas' && (Ix.byKelas[k] || []).length) return toast('Kelas masih memiliki siswa. Pindahkan atau hapus siswanya dahulu.', 'error');
  if (!await confirmBox('Hapus ' + sh.toLowerCase() + ' "' + k + '"?', 'Tindakan ini tidak dapat dibatalkan.' + extra, 'Hapus', true)) return;
  if (sh === 'Siswa') { DB.siswa = DB.siswa.filter(s => s.NIS !== k); DB.nilai = DB.nilai.filter(n => n.NIS !== k); DB.konversi = DB.konversi.filter(n => n.NIS !== k); }
  else if (sh === 'Kelas') { DB.kelas = DB.kelas.filter(x => x.Nama !== k); DB.mapel.forEach(m => { m.Kelas = splitK(m.Kelas).filter(x => x !== k).join(','); }); }
  else { DB.mapel = DB.mapel.filter(m => m.Kode !== k); DB.nilai = DB.nilai.filter(n => n.Kode !== k); DB.konversi = DB.konversi.filter(n => n.Kode !== k); }
  buildIx(); persistBoot(); renderMaster($('.page[data-page=master]')); toast('Data dihapus.', 'success', 2000);   // langsung
  queueWrite('masterDelete', { sheet: sh, key: k });
};
Act.msImp = () => $('#msFile').click();
Ch.msFile = async el => {
  const file = el.files[0]; el.value = ''; if (!file) return;
  try {
    await loadLib('xlsx'); const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' }), data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const pick = (r, ns) => { const k = Object.keys(r).find(x => ns.indexOf(String(x).trim().toLowerCase()) >= 0); return k === undefined ? '' : String(r[k]).trim(); };
    const rows = data.map(r => ({ nis: pick(r, ['nis']), nisn: pick(r, ['nisn']), nama: pick(r, ['nama', 'nama siswa']), kelas: pick(r, ['kelas']) })).filter(r => r.nis || r.nama);
    if (!rows.length) return toast('Tidak ada data terbaca. Gunakan kolom NIS, NISN, Nama, Kelas.', 'warn', 6000);
    if (!await confirmBox('Impor ' + rows.length + ' siswa?', 'Siswa dengan NIS yang sudah ada akan diperbarui. Kelas yang belum ada dibuat otomatis.', 'Impor')) return;
    const res = await api('importSiswa', { rows });
    toast(res.message, res.success ? 'success' : 'error', 6000);
    if (res.success) { if (res.data.gagal.length) openModal({ title: 'Baris yang dilewati', body: '<ul class="mute" style="padding-left:18px">' + res.data.gagal.map(g => '<li>' + esc(g) + '</li>').join('') + '</ul>', footer: '<button class="btn btn-primary" data-act="closeModal">Mengerti</button>' }); await refreshBoot(true); renderMaster($('.page[data-page=master]')); }
  } catch (e) { toast('Gagal membaca berkas: ' + e.message, 'error'); }
};

// ── Template data siswa (Excel) ──
Act.msTpl = btn => guard(btn, async () => {
  await loadLib('xlsx');
  const kls = DB.kelas.length ? DB.kelas.map(k => k.Nama) : ['VIII-A'];
  // Lembar 1 "Data Siswa": hanya header + kolom NIS/NISN berformat TEKS (angka 0 di depan tidak hilang). Lembar inilah yang dibaca saat impor.
  const ws = XLSX.utils.aoa_to_sheet([['NIS', 'NISN', 'Nama', 'Kelas']]);
  for (let r = 2; r <= 501; r++) { ws['A' + r] = { t: 's', v: '', z: '@' }; ws['B' + r] = { t: 's', v: '', z: '@' }; }
  ws['!ref'] = 'A1:D501'; ws['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 32 }, { wch: 12 }];
  const ex = XLSX.utils.aoa_to_sheet([['NIS', 'NISN', 'Nama', 'Kelas'], ['2026001', '0081234567', 'Contoh Siswa Satu', kls[0]], ['2026002', '0081234568', 'Contoh Siswa Dua', kls[0]]]);
  ex['!cols'] = ws['!cols'];
  const ph = XLSX.utils.aoa_to_sheet([['PETUNJUK PENGISIAN TEMPLATE DATA SISWA'], [''],
    ['1. Isi data pada lembar "Data Siswa" mulai baris 2. Jangan mengubah judul kolom (NIS, NISN, Nama, Kelas).'],
    ['2. NIS wajib diisi (3–20 huruf/angka) dan harus unik. NISN boleh dikosongkan.'],
    ['3. Nama minimal 2 karakter. Kelas wajib diisi; kelas yang belum ada akan dibuat otomatis saat impor.'],
    ['4. Kelas yang sudah terdaftar: ' + kls.join(', ')],
    ['5. Siswa dengan NIS yang sudah ada akan DIPERBARUI (bukan digandakan).'],
    ['6. Lembar "Contoh" hanya contoh dan tidak ikut diimpor. Simpan berkas, lalu gunakan tombol Impor Excel.']]);
  ph['!cols'] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Data Siswa'); XLSX.utils.book_append_sheet(wb, ex, 'Contoh'); XLSX.utils.book_append_sheet(wb, ph, 'Petunjuk');
  deliver(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Template_Data_Siswa.xlsx');
});

// ── Hapus SEMUA data siswa (konfirmasi dengan mengetik teks) ──
Act.msDelAll = () => {
  const nSis = DB.siswa.length, nNil = DB.nilai.length + DB.konversi.length;
  openModal({ title: 'Hapus semua data siswa?',
    body: '<div class="card-sm" style="border-color:var(--danger);background:rgba(var(--danger-rgb),.08)"><p><b>' + nSis + ' siswa</b> beserta seluruh nilainya (' + nNil + ' catatan nilai murni/konversi) dan snapshot rekap akan dihapus permanen, untuk semua periode.</p><p class="mute cap" style="margin-top:6px">Hanya data ' + (isSA() && DB.owner !== App.user.username ? 'milik ' + esc(ownerName()) : 'milik Anda') + ' yang terhapus. Kelas dan mata pelajaran tetap ada. Tindakan ini tidak dapat dibatalkan.</p></div>' +
      '<div class="field mt"><label for="delAllIn">Ketik <b>HAPUS SEMUA</b> untuk melanjutkan</label><input class="input" id="delAllIn" data-in="delAllIn" autocomplete="off" autocapitalize="characters" placeholder="HAPUS SEMUA"></div>',
    footer: '<button class="btn" data-act="closeModal">Batal</button><button class="btn btn-danger" id="delAllBtn" data-act="delAllGo" disabled>' + ic('delete') + 'Hapus Semua Siswa</button>' });
};
In.delAllIn = el => { const b = $('#delAllBtn'); if (b) b.disabled = el.value.trim() !== 'HAPUS SEMUA'; };
Act.delAllGo = async btn => {
  if ($('#delAllIn').value.trim() !== 'HAPUS SEMUA') return;
  await busy(btn, async () => {
    const res = await api('deleteAllSiswa', { confirm: 'HAPUS SEMUA' });
    if (!res.success) return toast(res.message, 'error');
    DB.siswa = []; DB.nilai = []; DB.konversi = []; IS.key = ''; FS.key = ''; buildIx(); persistBoot();
    closeModal(); renderMaster($('.page[data-page=master]')); toast(res.message, 'success', 5000); refreshBoot(true);
  });
};

// ════════════════════════════════════════════════════════
// PENGGUNA
// ════════════════════════════════════════════════════════
const roleBadge = r => '<span class="badge ' + ({ Superadmin: 'b-warn', Operator: 'b-info', 'Wali Kelas': 'b-ok', Guru: 'b-mute' }[r] || 'b-mute') + '">' + esc(r) + '</span>';
Pages.users = { title: 'Manajemen Pengguna', tpl: () => '<div id="uBody"></div>', show: el => renderUsers(el) };
const canManageUser = u => role() === R_SA || (u.Role === R_WK || u.Role === R_GR);
function renderUsers(el) {
  const host = $('#uBody', el), us = DB.users || [], pend = us.filter(u => u.Status === 'Menunggu');
  host.innerHTML = pageHead('Manajemen Pengguna', 'Setujui pendaftaran, kelola akun, dan atur peran. Data setiap pengguna bersifat pribadi dan hanya terlihat oleh Superadmin.', '<button class="btn btn-primary" data-act="uAdd">' + ic('person_add') + 'Tambah Pengguna</button>') +
    (pend.length ? '<div class="card insight" style="margin-bottom:16px"><h2 class="h3">' + ic('person_add') + ' Menunggu persetujuan (' + pend.length + ')</h2><div class="stack mt">' + pend.map(u => '<div class="row sp card-sm"><div><b>' + esc(u.Nama) + '</b> <span class="mute cap">@' + esc(u.Username) + '</span><div>' + roleBadge(u.Role) + '</div></div><div class="row">' +
      '<button class="btn btn-primary btn-sm" data-act="uApprove" data-u="' + esc(u.Username) + '">Setujui</button><button class="btn btn-danger btn-sm" data-act="uReject" data-u="' + esc(u.Username) + '">Tolak</button></div></div>').join('') + '</div></div>' : '') +
    '<div class="card"><div class="tw"><table class="tbl"><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>' +
    us.filter(u => u.Status !== 'Menunggu').map(u => '<tr><td><b>' + esc(u.Nama) + '</b></td><td class="mute">@' + esc(u.Username) + '</td><td>' + roleBadge(u.Role) + '</td><td>' + (u.Status === 'Aktif' ? '<span class="badge b-ok">Aktif</span>' : '<span class="badge b-bad">Nonaktif</span>') + '</td><td class="cap mute">' + (u.LoginTerakhir ? new Date(u.LoginTerakhir).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '–') + '</td><td>' +
      (canManageUser(u) ? '<div class="row" style="gap:4px;justify-content:flex-end;flex-wrap:nowrap"><button class="btn btn-ghost btn-ic btn-sm" data-act="uEdit" data-u="' + esc(u.Username) + '" aria-label="Ubah">' + ic('edit') + '</button><button class="btn btn-ghost btn-ic btn-sm" data-act="uReset" data-u="' + esc(u.Username) + '" aria-label="Reset password">' + ic('restart_alt') + '</button>' + (u.Username !== App.user.username ? '<button class="btn btn-ghost btn-ic btn-sm" data-act="uDel" data-u="' + esc(u.Username) + '" aria-label="Hapus">' + ic('delete') + '</button>' : '') + '</div>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>';
}
function userForm(u) {
  const ed = !!u, roles = role() === R_SA ? [R_SA, R_OP, R_WK, R_GR] : [R_WK, R_GR];
  u = u || { Role: R_GR, Status: 'Aktif' };
  openModal({ title: ed ? 'Ubah pengguna' : 'Tambah pengguna', body: '<form id="uF" class="stack" novalidate>' + fld('Nama', 'Nama lengkap', u.Nama, 'required') + fld('Username', 'Username', u.Username, ed ? 'readonly' : 'required autocapitalize="none"') +
    '<div class="field"><label for="f_Role">Peran</label><select class="select" id="f_Role" name="Role">' + roles.map(r => '<option' + (r === u.Role ? ' selected' : '') + '>' + r + '</option>').join('') + '</select></div>' +
    '<div class="field"><label for="f_Status">Status</label><select class="select" id="f_Status" name="Status"><option' + (u.Status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (u.Status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
    (ed ? '' : '<div class="field"><label for="f_password">Password awal (opsional)</label><input class="input" id="f_password" name="password" autocomplete="new-password"><span class="hint">Kosongkan untuk memakai username sebagai password awal. Pengguna wajib menggantinya saat login pertama.</span></div>') +
    '<div class="err-msg" id="uE" role="alert"></div></form>', footer: '<button class="btn" data-act="closeModal">Batal</button><button class="btn btn-primary" data-act="uSave">Simpan</button>' });
}
Act.uAdd = () => userForm(null);
Act.uEdit = el => userForm((DB.users || []).find(u => u.Username === el.dataset.u));
Act.uSave = async btn => {
  const f = $('#uF'), fd = new FormData(f), user = {}; fd.forEach((v, k) => user[k] = String(v).trim()); const err = $('#uE'); err.textContent = '';
  await busy(btn, async () => {
    const res = await api('userSave', { user }); if (!res.success) { err.textContent = res.message; return; }
    closeModal(); toast(res.message, 'success', 5000); await refreshBoot(true); renderUsers($('.page[data-page=users]')); renderNav();
  });
};
Act.uApprove = async btn => {
  const u = btn.dataset.u;
  await busy(btn, async () => { const res = await api('userApprove', { username: u }); toast(res.message, res.success ? 'success' : 'error'); if (res.success) { await refreshBoot(true); renderUsers($('.page[data-page=users]')); renderNav(); } });
};
Act.uReject = async btn => { if (!await confirmBox('Tolak pendaftaran?', 'Akun pendaftar akan dihapus.', 'Tolak', true)) return; const res = await api('userApprove', { username: btn.dataset.u, reject: true }); toast(res.message, res.success ? 'success' : 'error'); if (res.success) { await refreshBoot(true); renderUsers($('.page[data-page=users]')); renderNav(); } };
Act.uReset = async btn => { const u = btn.dataset.u; if (!await confirmBox('Reset password @' + u + '?', 'Password menjadi sama dengan username dan wajib diganti saat login berikutnya.', 'Reset')) return; const res = await api('resetPassword', { username: u }); toast(res.message, res.success ? 'success' : 'error', 5000); };
Act.uDel = async btn => { const u = btn.dataset.u; if (!await confirmBox('Hapus akun @' + u + '?', 'Akun beserta SELURUH data miliknya (kelas, siswa, mapel, nilai) akan dihapus permanen dan tidak dapat dipulihkan.', 'Hapus', true)) return; const res = await api('userDelete', { username: u }); toast(res.message, res.success ? 'success' : 'error'); if (res.success) { await refreshBoot(true); renderUsers($('.page[data-page=users]')); } };

// ════════════════════════════════════════════════════════
// PENGATURAN
// ════════════════════════════════════════════════════════
Pages.pengaturan = { title: 'Pengaturan', tpl: () => '<div id="sBody"></div>', show: (el, o) => { if (o && o.soft && $('#sF', el) && $('#sF', el).dataset.dirty) return; renderSettings(el); } };
function renderSettings(el) {
  const S = DB.settings, host = $('#sBody', el);
  const perf = Perf.rows.slice(-8).reverse();
  host.innerHTML = pageHead('Pengaturan', 'Identitas sekolah, periode, dan parameter standar konversi.', '<button class="btn" data-act="changePw">' + ic('lock') + 'Ganti Password Saya</button>') +
    '<form id="sF" data-sub="settings" class="stack" novalidate data-ch="sDirty" data-in="sDirty">' +
    '<div class="card"><h2 class="h3" style="margin-bottom:16px">Identitas & periode</h2><div class="g g2">' + fld('namaAplikasi', 'Nama aplikasi (tampil di menu, halaman masuk, dan judul)', S.namaAplikasi, 'required maxlength="40"') + fld('namaSekolah', 'Nama sekolah', S.namaSekolah) + fld('tahunAjaran', 'Tahun ajaran (2026/2027)', S.tahunAjaran, 'required') +
    '<div class="field"><label for="f_semester">Semester</label><select class="select" id="f_semester" name="semester"><option' + (S.semester === 'Ganjil' ? ' selected' : '') + '>Ganjil</option><option' + (S.semester === 'Genap' ? ' selected' : '') + '>Genap</option></select></div>' +
    fld('batasInput', 'Batas akhir input (mis. 20 Desember 2026)', S.batasInput) + fld('namaKepsek', 'Nama Kepala Sekolah (untuk Leger Nilai)', S.namaKepsek) + fld('nipKepsek', 'NIP Kepala Sekolah', S.nipKepsek) + fld('kotaTtd', 'Kota tanda tangan (mis. Tarakan)', S.kotaTtd) + '<div class="field" style="grid-column:1/-1"><label for="f_logoUrl">URL logo sekolah (https, opsional)</label><input class="input" id="f_logoUrl" name="logoUrl" value="' + esc(S.logoUrl) + '" placeholder="https://…"></div></div></div>' +
    '<div class="card"><h2 class="h3" style="margin-bottom:16px">Parameter standar Nilai Konversi</h2><div class="g g3">' +
    '<div class="field"><label for="f_metode">Metode default</label><select class="select" id="f_metode" name="metode"><option value="linear"' + (S.metode === 'linear' ? ' selected' : '') + '>Interpolasi linear</option><option value="kkm"' + (S.metode === 'kkm' ? ' selected' : '') + '>Kenaikan ke KKM/KKTP</option></select></div>' +
    fld('minTarget', 'Nilai min target', S.minTarget, 'inputmode="numeric" required') + fld('maxTarget', 'Nilai maks target', S.maxTarget, 'inputmode="numeric" required') + '</div>' +
    '<h3 class="lbl mt2" style="margin-bottom:8px">Bobot nilai murni (total harus 100)</h3><div class="g g3">' + fld('bobotHarian', 'Harian (%)', S.bobotHarian, 'inputmode="numeric" required') + fld('bobotPTS', 'PTS (%)', S.bobotPTS, 'inputmode="numeric" required') + fld('bobotPAS', 'PAS (%)', S.bobotPAS, 'inputmode="numeric" required') + '</div></div>' +
    '<div class="card"><div class="row sp"><div><h2 class="h3">Kunci periode input</h2><p class="mute cap">Saat dikunci, guru dan wali kelas tidak dapat mengubah nilai.</p></div><label class="sw"><input type="checkbox" id="lockSw" data-ch="lockSw"' + (S.kunci ? ' checked' : '') + ' aria-label="Kunci periode input"><i></i></label></div></div>' +
    '<div class="err-msg" id="sE" role="alert"></div><div class="row" style="justify-content:flex-end"><button class="btn btn-primary" type="submit">' + ic('save') + 'Simpan Pengaturan</button></div></form>' +
    '<div class="card mt2"><h2 class="h3">Kinerja aplikasi</h2><p class="mute cap" style="margin-bottom:10px">Waktu respons terakhir (ms): total di perangkat vs waktu proses di server.</p>' +
    (perf.length ? '<div class="tw"><table class="tbl"><thead><tr><th>Aksi</th><th class="t-r">Total</th><th class="t-r">Server</th><th class="t-r">Jaringan</th></tr></thead><tbody>' + perf.map(p => '<tr><td>' + esc(p.action) + '</td><td class="t-r num">' + p.total + '</td><td class="t-r num">' + (p.server === null ? '–' : p.server) + '</td><td class="t-r num">' + (p.net === null ? '–' : p.net) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="mute">Belum ada data.</p>') + '</div>' + (isSA() ? '<div id="secBox" class="mt2"></div>' : '');
  if (isSA()) loadSecurity();
}
In.sDirty = Ch.sDirty = () => { const f = $('#sF'); if (f) f.dataset.dirty = '1'; };
Ch.lockSw = async el => {
  const to = el.checked; if (!await confirmBox(to ? 'Kunci periode input?' : 'Buka periode input?', to ? 'Guru dan wali kelas tidak dapat mengubah nilai.' : 'Guru dan wali kelas dapat kembali mengubah nilai.', to ? 'Kunci' : 'Buka')) { el.checked = !to; return; }
  const res = await api('setLock', { locked: to }); if (!res.success) { el.checked = !to; return toast(res.message, 'error'); }
  DB.settings.kunci = to; persistBoot(); paintShell(); toast(res.message, 'success');
};
Sub.settings = async f => {
  const fd = new FormData(f), s = {}; fd.forEach((v, k) => s[k] = String(v).trim()); const err = $('#sE'); err.textContent = '';
  const n = k => Number(s[k]); const bt = n('bobotHarian') + n('bobotPTS') + n('bobotPAS');
  if (isNaN(bt) || bt !== 100) { err.textContent = 'Total bobot harian + PTS + PAS harus 100 (sekarang ' + (isNaN(bt) ? '?' : bt) + ').'; return; }
  if (n('minTarget') > n('maxTarget')) { err.textContent = 'Nilai min target tidak boleh lebih besar dari maks target.'; return; }
  await busy($('button[type=submit]', f), async () => {
    const res = await api('saveSettings', { settings: s }); if (!res.success) { err.textContent = res.message; return; }
    f.dataset.dirty = ''; KS.init = false; DB.settings.namaAplikasi = s.namaAplikasi; applyAppName(); toast(res.message, 'success'); await refreshBoot(true); renderSettings($('.page[data-page=pengaturan]'));
  });
};

// ════════════════════════════════════════════════════════
// LOG AKTIVITAS (SWR: cache lokal dulu, segarkan di latar)
// ════════════════════════════════════════════════════════
const LG = { q: '', aksi: '', rows: null, t: 0 };
Pages.log = {
  title: 'Log Aktivitas', tpl: () => '<div id="gBody">' + skeleton(6) + '</div>',
  show: async el => {
    if (!LG.rows) { const c = Store.get('logs:' + App.user.username); if (c) { LG.rows = c.rows; LG.t = c.t; } }
    renderLog(el);
    if (Date.now() - LG.t > 30000) {
      const res = await api('logs');
      if (res.success) { LG.t = Date.now(); const h = hashStr(JSON.stringify(res.data)); if (!LG.rows || hashStr(JSON.stringify(LG.rows)) !== h) { LG.rows = res.data; Store.set('logs:' + App.user.username, { t: LG.t, rows: res.data }); if (App.page === 'log') renderLog(el); } }
      else if (!LG.rows) $('#gBody', el).innerHTML = '<div class="retry"><p>' + esc(res.message) + '</p><button class="btn btn-primary mt" data-act="logRetry">Coba lagi</button></div>';
    }
  }
};
Act.logRetry = () => { LG.t = 0; Pages.log.show($('.page[data-page=log]')); };
function renderLog(el) {
  const host = $('#gBody', el); if (!LG.rows) { host.innerHTML = skeleton(6); return; }
  const aksis = [...new Set(LG.rows.map(r => r.aksi))].sort();
  host.innerHTML = pageHead('Log Aktivitas', 'Jejak perubahan nilai dan aktivitas penting (300 terbaru).') +
    '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="max-width:300px"><label class="sr" for="gQ">Cari</label><input class="input" id="gQ" type="search" placeholder="Cari pengguna atau detail" data-in="lgQ" value="' + esc(LG.q) + '"></div>' +
    '<div class="field"><label class="sr" for="gA">Aksi</label><select class="select" id="gA" data-ch="lgA"><option value="">Semua aksi</option>' + aksis.map(a => '<option' + (a === LG.aksi ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></div></div><div id="gTable"></div></div>';
  paintLog();
}
In.lgQ = debounce(el => { LG.q = el.value; paintLog(); }, 200); Ch.lgA = el => { LG.aksi = el.value; paintLog(); };
function paintLog() {
  const q = LG.q.trim().toLowerCase(), rows = LG.rows.filter(r => (!LG.aksi || r.aksi === LG.aksi) && (!q || (r.user + ' ' + r.detail).toLowerCase().indexOf(q) >= 0)).slice(0, 150);
  const bd = a => /KATROL|KONVERSI|NILAI/.test(a) ? 'b-warn' : /HAPUS|TOLAK|KUNCI/.test(a) ? 'b-bad' : /LOGIN|DAFTAR/.test(a) ? 'b-mute' : 'b-info';
  $('#gTable').innerHTML = rows.length ? '<div class="tw"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>' + rows.map(r => '<tr><td class="cap mute" style="white-space:nowrap">' + new Date(r.t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + '</td><td><b>' + esc(r.user) + '</b><div class="cap mute">' + esc(r.role) + '</div></td><td><span class="badge ' + bd(r.aksi) + '">' + esc(r.aksi) + '</span></td><td>' + esc(r.detail) + '</td></tr>').join('') + '</tbody></table></div>' : emptyState('history', 'Belum ada aktivitas', 'Aktivitas akan muncul di sini.');
}

