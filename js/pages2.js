// ════════════════════════════════════════════════════════
// EKSPOR: unduh lokal (Blob) + arsip salinan ke Drive (latar, tidak kritis)
// ════════════════════════════════════════════════════════
function deliver(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('Berkas disiapkan: ' + name, 'success'); archiveBlob(blob, name);
}
function archiveBlob(blob, name) {
  if (!App.token || blob.size > 4.5 * 1024 * 1024) return;
  const r = new FileReader(); r.onload = () => { api('archive', { name, mime: blob.type, b64: String(r.result).split(',')[1] }); }; r.readAsDataURL(blob);
}
async function exportXlsx(sheetName, aoa, fileName, widths) {
  await loadLib('xlsx');
  const ws = XLSX.utils.aoa_to_sheet(aoa); if (widths) ws['!cols'] = widths.map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 30));
  deliver(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName);
}
async function exportPdf(title, sub, head, body, fileName, bad) {
  await Promise.all([loadLib('jspdf'), loadLib('autotable')]);
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14); doc.text(title, 40, 38); doc.setFontSize(9); doc.setTextColor(90); doc.text(sub, 40, 54);
  doc.autoTable({ head: [head], body, startY: 66, styles: { fontSize: 8, cellPadding: 4 }, headStyles: { fillColor: [58, 26, 20], textColor: [245, 185, 66] }, alternateRowStyles: { fillColor: [250, 246, 241] },
    didParseCell: d => { if (bad && d.section === 'body' && bad[d.row.index + ',' + d.column.index]) { d.cell.styles.textColor = [198, 40, 40]; d.cell.styles.fontStyle = 'bold'; } } });
  deliver(doc.output('blob'), fileName);
}
const safeName = s => String(s).replace(/[^A-Za-z0-9_-]+/g, '_');
const stamp = () => new Date().toISOString().slice(0, 10);
async function guard(btn, fn) { return busy(btn, async () => { try { await fn(); } catch (e) { toast(e.message || 'Gagal mengekspor.', 'error'); } }); }

// ════════════════════════════════════════════════════════
// KONVERSI NILAI
// ════════════════════════════════════════════════════════
const KS = { metode: null, min: null, max: null, init: false };
function ksDefaults() { const S = DB.settings; KS.metode = S.metode; KS.min = S.minTarget; KS.max = S.maxTarget; KS.init = true; }
Pages.konversi = {
  title: 'Nilai Konversi',
  tpl: () => '<div id="kBody"></div>',
  show: (el, o) => { if (!KS.init) ksDefaults(); renderKonversi(el, o && o.soft); },
  theme: () => { }
};
function renderKonversi(el, soft) {
  const host = $('#kBody', el), K = selKelasOpts(), M = selMapelOpts(Sel.kelas);
  if (!K.list.length) { host.innerHTML = pageHead('Nilai Konversi', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas dan mapel', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  const can = canKonversi(Sel.kelas) && !isLocked(), mp = Ix.mp[Sel.kode] || {};
  const left = can ?
    '<div class="card"><div class="card-h"><h2 class="h3">Pengaturan Nilai Konversi</h2>' + ic('tune', 'amber') + '</div><div class="stack">' +
    '<div class="lbl">Metode Nilai Konversi</div>' +
    '<label class="opt"><input type="radio" name="kmet" value="linear" data-ch="kMet"' + (KS.metode === 'linear' ? ' checked' : '') + '><div><b>Interpolasi linear</b><span>Memetakan rentang nilai asli ke rentang target Min–Maks secara merata. Nilai tidak pernah turun.</span></div></label>' +
    '<label class="opt"><input type="radio" name="kmet" value="kkm" data-ch="kMet"' + (KS.metode === 'kkm' ? ' checked' : '') + '><div><b>Kenaikan ke KKM/KKTP</b><span>Menaikkan nilai di bawah KKM/KKTP secara proporsional tanpa mengubah urutan peringkat.</span></div></label>' +
    '<div class="g g2"><div class="field"><label for="kMin">Nilai min target</label><input class="input num" id="kMin" inputmode="numeric" data-in="kPar" value="' + KS.min + '"></div><div class="field"><label for="kMax">Nilai maks target</label><input class="input num" id="kMax" inputmode="numeric" data-in="kPar" value="' + KS.max + '"></div></div>' +
    '<div class="field"><label>KKM / KKTP (dari Master Mapel)</label><div class="input row sp" style="background:var(--surface2)"><b class="num">' + (mp.KKM || '–') + '</b><span class="cap mute">Batas tuntas</span></div></div>' +
    '<div class="err-msg" id="kErr" role="alert"></div></div></div>'
    : '<div class="card">' + emptyState('visibility', 'Periode dikunci', 'Operator mengunci periode ini. Konversi tidak dapat diubah sampai periode dibuka.') + '</div>';
  host.innerHTML = pageHead('Nilai Konversi', 'Simulasikan dan terapkan penyesuaian nilai secara proporsional sebelum diinput ke e-Rapor.', '<span class="badge b-info" id="kInfo"></span>') +
    '<div class="card" style="margin-bottom:16px"><div class="row"><div class="field grow" style="min-width:160px;max-width:240px"><label for="kK">Kelas</label><select class="select" id="kK" data-ch="kSel">' + K.html + '</select></div>' +
    '<div class="field grow" style="min-width:200px;max-width:320px"><label for="kM">Mata pelajaran</label><select class="select" id="kM" data-ch="kSel">' + M.html + '</select></div><span class="badge b-warn" id="kStat"></span></div></div>' +
    '<div class="split">' + left + '<div class="stack"><div class="card"><div class="card-h"><div><h2 class="h3">Perbandingan distribusi nilai</h2><p class="mute cap" id="kSub"></p></div><div class="lg"><span><i></i>Sebelum</span><span><i class="n"></i>Sesudah</span></div></div><div id="kChart"></div></div>' +
    '<div class="card"><div class="card-h"><h2 class="h3">Pratinjau hasil Nilai Konversi</h2><span class="badge b-ok" id="kTun"></span></div><div id="kTable"></div></div></div></div>' +
    (can ? '<div class="row mt" style="justify-content:flex-end"><button class="btn" data-act="kReset">Reset</button><button class="btn btn-primary" data-act="kSave" id="kSaveBtn">' + ic('save') + 'Simpan Hasil Konversi</button></div>' : '');
  updateKonversi();
}
Ch.kSel = el => { if (el.id === 'kK') { Sel.kelas = el.value; Sel.kode = ''; } else Sel.kode = el.value; renderKonversi($('.page[data-page=konversi]')); };
Ch.kMet = el => { KS.metode = el.value; updateKonversi(); };
In.kPar = debounce(() => { KS.min = num($('#kMin').value); KS.max = num($('#kMax').value); updateKonversi(); }, 120);
Act.kReset = () => { ksDefaults(); renderKonversi($('.page[data-page=konversi]')); };

function updateKonversi() {
  const can = canKonversi(Sel.kelas) && !isLocked(), mp = Ix.mp[Sel.kode] || {}, kkm = Number(mp.KKM) || 75;
  const list = aktif(Sel.kelas).map(s => ({ s, x: murniOf(s.NIS, Sel.kode), k: Ix.kat[s.NIS + '|' + Sel.kode] }));
  const have = list.filter(r => r.x !== null), missing = list.length - have.length, err = $('#kErr');
  let ys = null;
  if (can) {
    const bad = isNaN(KS.min) || isNaN(KS.max) || KS.min === '' || KS.max === '' || KS.min < 0 || KS.max > 100 || KS.min > KS.max;
    if (err) err.textContent = bad ? 'Nilai min/maks harus 0–100 dan min ≤ maks.' : '';
    if (!bad) ys = konversiCalc(have.map(r => r.x), KS.metode, KS.min, KS.max, kkm);
  }
  const rows = have.map((r, i) => ({ s: r.s, x: r.x, y: can ? (ys ? ys[i] : null) : (r.k && r.k.Akhir !== '' ? Number(r.k.Akhir) : null), saved: r.k }));
  const saved = have.filter(r => r.k).length, stale = have.filter(r => r.k && Number(r.k.Murni) !== r.x).length;
  $('#kStat').textContent = saved ? 'Tersimpan: ' + saved + '/' + have.length + ' siswa' + (stale ? ' · ' + stale + ' perlu dikonversi ulang' : '') : 'Belum disimpan';
  $('#kStat').className = 'badge ' + (stale ? 'b-bad' : saved ? 'b-ok' : 'b-mute');
  $('#kInfo').textContent = have.length + ' siswa bernilai' + (missing ? ' · ' + missing + ' belum diisi' : '');
  if (!have.length) { $('#kChart').innerHTML = ''; $('#kTable').innerHTML = emptyState('edit_note', 'Belum ada nilai murni', 'Input nilai mentah terlebih dahulu untuk mapel dan kelas ini.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="input">Ke Input Nilai</button></div>'); $('#kTun').textContent = '–'; $('#kSub').textContent = ''; return; }
  $('#kSub').textContent = 'KKM/KKTP ' + kkm + ' · ' + rows.length + ' siswa';
  $('#kChart').innerHTML = '<div class="cmp">' + rows.map(r => '<div class="c"><div class="pair"><i style="height:' + Math.max(2, r.x * 1.4) + 'px" title="Sebelum ' + r.x + '"></i><i class="n" style="height:' + (r.y === null ? 0 : Math.max(2, r.y * 1.4)) + 'px" title="Sesudah ' + (r.y === null ? '–' : r.y) + '"></i></div><small title="' + esc(r.s.Nama) + '">' + esc(r.s.Nama.split(' ')[0]) + '</small></div>').join('') + '</div>';
  const before = rows.filter(r => r.x >= kkm).length, after = rows.filter(r => r.y !== null && r.y >= kkm).length;
  $('#kTun').textContent = ys || !can ? Math.round(after / rows.length * 100) + '% tuntas (sebelum ' + Math.round(before / rows.length * 100) + '%)' : '–';
  $('#kTable').innerHTML = '<div class="tw"><table class="tbl"><thead><tr><th>Nama siswa</th><th class="t-r">Nilai murni</th><th class="t-r">Nilai konversi</th><th class="t-r">Selisih</th></tr></thead><tbody>' +
    rows.map(r => { const d = r.y === null ? null : r.y - r.x; return '<tr><td><b>' + esc(r.s.Nama) + '</b></td><td class="t-r num ' + (r.x < kkm ? 'bad' : '') + '">' + fmt(r.x) + '</td><td class="t-r num"><b class="' + (r.y !== null && r.y < kkm ? 'bad' : '') + '">' + (r.y === null ? '–' : fmt(r.y)) + '</b></td><td class="t-r num ' + (d > 0 ? 'up-c' : 'mute') + '">' + (d === null ? '–' : (d > 0 ? '+' : '') + fmt(d)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
}
Act.kSave = async () => {
  if (isNaN(KS.min) || isNaN(KS.max) || KS.min > KS.max) return toast('Periksa nilai min/maks target.', 'error');
  const exist = aktif(Sel.kelas).some(s => Ix.kat[s.NIS + '|' + Sel.kode]);
  if (exist && !await confirmBox('Timpa hasil konversi sebelumnya?', 'Penyesuaian nilai akhir manual pada mapel ini akan diganti dengan hasil konversi baru.', 'Ya, timpa', true)) return;
  const mp = Ix.mp[Sel.kode] || {}, kkm = Number(mp.KKM) || 75, kelas = Sel.kelas, kode = Sel.kode;
  const list = aktif(kelas).map(s => ({ s, x: murniOf(s.NIS, kode) })).filter(r => r.x !== null);
  if (!list.length) return toast('Belum ada nilai murni lengkap untuk kelas dan mapel ini.', 'error');
  const ys = konversiCalc(list.map(r => r.x), KS.metode, KS.min, KS.max, kkm);       // rumus identik dengan server
  const local = list.map((r, i) => ({ NIS: r.s.NIS, Kode: kode, Murni: r.x, Konversi: ys[i], Metode: KS.metode, Min: KS.min, Max: KS.max, Akhir: ys[i], Alasan: '' }));
  const payload = { kelas, kode, metode: KS.metode, min: KS.min, max: KS.max };
  mergeRows('konversi', local); renderKonversi($('.page[data-page=konversi]')); toast('Hasil konversi ' + local.length + ' siswa disimpan.', 'success', 2200);
  queueWrite('applyKonversi', payload, res => { mergeRows('konversi', res.data.konversi); if (App.page === 'konversi') updateKonversi(); });
};

// ════════════════════════════════════════════════════════
// PENYESUAIAN NILAI AKHIR
// ════════════════════════════════════════════════════════
const FS = { key: '', vals: {}, dirty: {} };
Pages.final = {
  title: 'Penyesuaian Nilai Akhir', tpl: () => '<div id="fBody"></div>',
  show: (el, o) => { if (o && o.soft && Object.keys(FS.dirty).length) return; renderFinal(el); }
};
function renderFinal(el) {
  const host = $('#fBody', el), K = selKelasOpts(p => canKonversi(p.kelas)), M = selMapelOpts(Sel.kelas, p => canKonversi(p.kelas));
  if (!K.list.length) { host.innerHTML = pageHead('Penyesuaian Nilai Akhir', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas dan mapel', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  const key = Sel.kelas + '|' + Sel.kode; if (FS.key !== key) { FS.key = key; FS.vals = {}; FS.dirty = {}; }
  const mp = Ix.mp[Sel.kode] || {}, kkm = Number(mp.KKM) || 75, locked = isLocked();
  const list = aktif(Sel.kelas).filter(s => murniOf(s.NIS, Sel.kode) !== null);
  const rows = list.map(s => {
    const k = Ix.kat[s.NIS + '|' + Sel.kode], x = murniOf(s.NIS, Sel.kode), base = k ? Number(k.Konversi) : x, v = FS.vals[s.NIS] || { a: k ? k.Akhir : x, r: k ? k.Alasan : '' };
    return '<tr data-nis="' + esc(s.NIS) + '"><td class="sc"><b>' + esc(s.Nama) + '</b></td><td class="t-r num">' + fmt(x) + '</td><td class="t-r num">' + (k ? fmt(k.Konversi) : '<span class="mute">–</span>') + '</td>' +
      '<td class="t-c"><input class="cell-in num" inputmode="decimal" aria-label="Nilai akhir ' + esc(s.Nama) + '" data-in="fCell" data-nis="' + esc(s.NIS) + '" data-f="a" data-base="' + base + '" value="' + esc(v.a) + '"' + (locked ? ' disabled' : '') + '></td>' +
      '<td><input class="cell-txt" maxlength="160" placeholder="Wajib bila nilai diubah" aria-label="Alasan ' + esc(s.Nama) + '" data-in="fCell" data-nis="' + esc(s.NIS) + '" data-f="r" value="' + esc(v.r) + '"' + (locked ? ' disabled' : '') + '></td><td id="fs-' + esc(s.NIS) + '">' + finalBadge(Number(v.a), base, kkm, k) + '</td></tr>';
  }).join('');
  host.innerHTML = pageHead('Penyesuaian Nilai Akhir', 'Sesuaikan nilai akhir per siswa. Setiap perubahan dari hasil konversi wajib disertai alasan.') +
    '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="min-width:160px;max-width:240px"><label for="fK">Kelas</label><select class="select" id="fK" data-ch="fSel">' + K.html + '</select></div><div class="field grow" style="min-width:200px;max-width:320px"><label for="fM">Mata pelajaran</label><select class="select" id="fM" data-ch="fSel">' + M.html + '</select></div><span class="badge b-warn">KKM/KKTP ' + kkm + '</span></div>' +
    (list.length ? '<div class="tw"><table class="tbl"><thead><tr><th class="sc">Siswa</th><th class="t-r">Murni</th><th class="t-r">Konversi</th><th class="t-c">Nilai akhir</th><th>Alasan perubahan</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : emptyState('edit_note', 'Belum ada nilai untuk disesuaikan', 'Nilai murni mapel ini belum diinput.')) +
    '<div class="row sp mt"><span class="hint" id="fCount">' + (Object.keys(FS.dirty).length ? Object.keys(FS.dirty).length + ' perubahan belum disimpan' : 'Tidak ada perubahan') + '</span><button class="btn btn-primary" id="fSave" data-act="fSave"' + (locked || !Object.keys(FS.dirty).length ? ' disabled' : '') + '>' + ic('save') + 'Simpan Semua</button></div></div>';
}
function finalBadge(a, base, kkm, k) {
  if (isNaN(a)) return '<span class="badge b-bad">Tidak valid</span>';
  if (a !== base) return '<span class="badge b-info">' + ic('edit') + 'Diubah</span>';
  return a >= kkm ? '<span class="badge b-ok">Tuntas</span>' : '<span class="badge b-bad">Belum tuntas</span>';
}
Ch.fSel = async el => {
  if (Object.keys(FS.dirty).length && !await confirmBox('Buang perubahan?', 'Ada perubahan yang belum disimpan.', 'Buang & lanjut', true)) { renderFinal($('.page[data-page=final]')); return; }
  if (el.id === 'fK') { Sel.kelas = el.value; Sel.kode = ''; } else Sel.kode = el.value; FS.key = ''; renderFinal($('.page[data-page=final]'));
};
In.fCell = el => {
  const nis = el.dataset.nis, f = el.dataset.f, tr = el.closest('tr'), a = tr.querySelector('[data-f=a]'), r = tr.querySelector('[data-f=r]');
  FS.vals[nis] = { a: a.value.trim(), r: r.value.trim() }; FS.dirty[nis] = 1;
  const v = num(a.value), base = Number(a.dataset.base), kkm = (Ix.mp[Sel.kode] || {}).KKM, bad = a.value.trim() === '' || isNaN(v) || v < 0 || v > 100;
  a.classList.toggle('err', bad); r.classList.toggle('err', !bad && v !== base && !r.value.trim());
  document.getElementById('fs-' + nis).innerHTML = finalBadge(bad ? NaN : v, base, kkm);
  $('#fCount').textContent = Object.keys(FS.dirty).length + ' perubahan belum disimpan'; $('#fSave').disabled = false;
};
Act.fSave = () => {
  const rows = [], local = [];
  for (const nis of Object.keys(FS.dirty)) {
    const tr = $('tr[data-nis="' + CSS.escape(nis) + '"]', $('.page[data-page=final]')), a = tr.querySelector('[data-f=a]'), v = num(a.value), base = Number(a.dataset.base), r = FS.vals[nis].r;
    if (a.value.trim() === '' || isNaN(v) || v < 0 || v > 100) return toast('Nilai akhir harus 0–100.', 'error');
    if (v !== base && !r) { tr.querySelector('[data-f=r]').focus(); return toast('Alasan wajib diisi untuk nilai yang diubah.', 'error'); }
    rows.push({ nis, kode: Sel.kode, akhir: v, alasan: r });
    const k = Ix.kat[nis + '|' + Sel.kode], x = murniOf(nis, Sel.kode);
    local.push({ NIS: nis, Kode: Sel.kode, Murni: k ? Number(k.Murni) : x, Konversi: k ? Number(k.Konversi) : x, Metode: k ? k.Metode : 'manual', Min: k ? k.Min : '', Max: k ? k.Max : '', Akhir: v, Alasan: r });
  }
  if (!rows.length) return;
  mergeRows('konversi', local); FS.vals = {}; FS.dirty = {}; renderFinal($('.page[data-page=final]')); toast(rows.length + ' nilai akhir disimpan.', 'success', 2200);
  queueWrite('saveFinal', { rows }, res => { mergeRows('konversi', res.data.konversi); if (App.page === 'final' && !Object.keys(FS.dirty).length) renderFinal($('.page[data-page=final]')); });
};

// ════════════════════════════════════════════════════════
// REKAP LINTAS MAPEL
// ════════════════════════════════════════════════════════
const RS = { q: '' };
function rekapData(kelas) {
  const mapel = mapelOfKelas(kelas).filter(m => pairsView().some(p => p.kelas === kelas && p.kode === m.Kode));
  const rows = aktif(kelas).map(s => {
    let sum = 0, n = 0, t = 0;
    const cells = mapel.map(m => { const v = akhirOf(s.NIS, m.Kode); if (v !== null) { sum += v; n++; if (v >= m.KKM) t++; } return { v, bad: v !== null && v < m.KKM }; });
    return { s, cells, rata: n ? sum / n : null, n, t, siap: mapel.length > 0 && n === mapel.length };
  });
  return { mapel, rows };
}
Pages.rekap = {
  title: 'Rekap Lintas Mapel', tpl: () => '<div id="rBody"></div>',
  show: el => renderRekap(el)
};
function renderRekap(el) {
  const host = $('#rBody', el), K = selKelasOpts();
  if (!K.list.length) { host.innerHTML = pageHead('Rekap Lintas Mapel', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  host.innerHTML = pageHead('Rekap Lintas Mapel', 'Kesiapan nilai seluruh mapel dalam satu tampilan sebelum dicetak atau dipindahkan ke e-Rapor.',
    '<button class="btn" data-act="rekapXls">' + ic('grid_on') + 'Excel</button><button class="btn" data-act="rekapPdf">' + ic('picture_as_pdf') + 'PDF</button>' + (canKonversi(Sel.kelas) ? '<button class="btn btn-primary" data-act="rekapSave">' + ic('save') + 'Simpan Snapshot</button>' : '')) +
    '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="min-width:160px;max-width:240px"><label for="rK">Kelas</label><select class="select" id="rK" data-ch="rSel">' + K.html + '</select></div>' +
    '<div class="field grow" style="min-width:200px;max-width:340px"><label for="rQ">Cari siswa</label><input class="input" id="rQ" type="search" placeholder="Nama atau NIS" data-in="rQ" value="' + esc(RS.q) + '"></div><div class="chips" id="rChips"></div></div><div id="rTable"></div></div>';
  paintRekap();
}
Ch.rSel = el => { Sel.kelas = el.value; renderRekap($('.page[data-page=rekap]')); };
In.rQ = debounce(el => { RS.q = el.value; paintRekap(); }, 200);
function paintRekap() {
  const d = rekapData(Sel.kelas), q = RS.q.trim().toLowerCase();
  const rows = d.rows.filter(r => !q || r.s.Nama.toLowerCase().indexOf(q) >= 0 || String(r.s.NIS).indexOf(q) >= 0);
  const siap = d.rows.filter(r => r.siap).length, below = d.rows.filter(r => r.cells.some(c => c.bad)).length;
  $('#rChips').innerHTML = '<span class="badge b-ok">Siap ' + siap + '</span><span class="badge b-warn">Belum lengkap ' + (d.rows.length - siap) + '</span><span class="badge b-bad">Di bawah KKM ' + below + '</span>';
  if (!d.mapel.length || !d.rows.length) { $('#rTable').innerHTML = emptyState('table_chart', 'Belum ada data rekap', 'Kelas ini belum memiliki siswa atau mapel.'); return; }
  $('#rTable').innerHTML = '<div class="tw"><table class="tbl"><thead><tr><th>No</th><th class="sc">Siswa</th>' + d.mapel.map(m => '<th class="t-c" title="' + esc(m.Nama) + ' (KKM ' + m.KKM + ')">' + esc(m.Kode) + '</th>').join('') + '<th class="t-c">Rata-rata</th><th>Status</th></tr></thead><tbody>' +
    rows.map((r, i) => '<tr><td class="num mute">' + (i + 1) + '</td><td class="sc"><b>' + esc(r.s.Nama) + '</b><div class="cap mute num">' + esc(r.s.NIS) + '</div></td>' + r.cells.map(c => '<td class="t-c num ' + (c.bad ? 'bad' : '') + '">' + fmt(c.v) + '</td>').join('') + '<td class="t-c num"><b>' + fmt(r.rata === null ? null : Math.round(r.rata * 100) / 100) + '</b></td><td>' + (r.siap ? '<span class="badge b-ok">' + ic('check_circle', 'fill') + 'Siap</span>' : '<span class="badge b-warn">Belum lengkap</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
    (rows.length ? '' : emptyState('search', 'Tidak ditemukan', 'Coba kata kunci lain.'));
}
function rekapExportData() {
  const d = rekapData(Sel.kelas), head = ['No', 'NIS', 'Nama'].concat(d.mapel.map(m => m.Nama), ['Rata-rata', 'Status']), bad = {};
  const body = d.rows.map((r, i) => { r.cells.forEach((c, j) => { if (c.bad) bad[i + ',' + (3 + j)] = 1; }); return [i + 1, r.s.NIS, r.s.Nama].concat(r.cells.map(c => c.v === null ? '' : c.v), [r.rata === null ? '' : Math.round(r.rata * 100) / 100, r.siap ? 'Siap' : 'Belum lengkap']); });
  return { head, body, bad };
}
Act.rekapXls = b => guard(b, async () => { const x = rekapExportData(); await exportXlsx('Rekap ' + Sel.kelas, [x.head].concat(x.body), 'Rekap_' + safeName(Sel.kelas) + '_' + stamp() + '.xlsx', [5, 14, 28].concat(x.head.slice(3).map(() => 14))); });
Act.rekapPdf = b => guard(b, async () => { const x = rekapExportData(); await exportPdf('Rekap Nilai Lintas Mapel · Kelas ' + Sel.kelas, DB.settings.namaSekolah + ' · ' + DB.settings.periode, x.head, x.body, 'Rekap_' + safeName(Sel.kelas) + '_' + stamp() + '.pdf', x.bad); });
Act.rekapSave = async btn => {
  await busy(btn, async () => { const res = await api('saveRekap', { kelas: Sel.kelas }); toast(res.message, res.success ? 'success' : 'error'); });
};

// ════════════════════════════════════════════════════════
// LAPORAN (grafik + tabel)
// ════════════════════════════════════════════════════════
const LP = { tab: 'grafik', kelas: '', kode: '', q: '', st: '', sk: 'nama', sd: 1, pg: 1 };
const charts = {};
Pages.laporan = {
  title: 'Laporan', tpl: () => '<div id="lBody"></div>',
  show: el => renderLaporan(el), theme: () => { if (LP.tab === 'grafik' && App.page === 'laporan') drawCharts(); }
};
function lpRows() {
  const out = [];
  pairsView().forEach(p => {
    if (LP.kelas && p.kelas !== LP.kelas) return; if (LP.kode && p.kode !== LP.kode) return;
    const mp = Ix.mp[p.kode]; if (!mp) return;
    aktif(p.kelas).forEach(s => {
      const m = murniOf(s.NIS, p.kode), a = akhirOf(s.NIS, p.kode); if (a === null) return;
      out.push({ kelas: p.kelas, nis: s.NIS, nama: s.Nama, kode: p.kode, mapel: mp.Nama, murni: m, akhir: a, kkm: mp.KKM, tuntas: a >= mp.KKM });
    });
  });
  return out;
}
function renderLaporan(el) {
  const host = $('#lBody', el), ks = [...new Set(pairsView().map(p => p.kelas))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  const ms = [...new Set(pairsView().filter(p => !LP.kelas || p.kelas === LP.kelas).map(p => p.kode))].map(k => Ix.mp[k]).filter(Boolean);
  if (LP.kode && !ms.some(m => m.Kode === LP.kode)) LP.kode = '';
  host.innerHTML = pageHead('Laporan', 'Statistik nilai sebelum dan sesudah konversi, serta tabel rekap yang dapat difilter dan diunduh.') +
    '<div class="row sp" style="margin-bottom:16px"><div class="tabs" role="tablist"><button class="tab ' + (LP.tab === 'grafik' ? 'on' : '') + '" role="tab" data-act="lpTab" data-t="grafik">Grafik</button><button class="tab ' + (LP.tab === 'tabel' ? 'on' : '') + '" role="tab" data-act="lpTab" data-t="tabel">Tabel</button></div>' +
    '<div class="row"><div class="field" style="min-width:150px"><label class="sr" for="lK">Kelas</label><select class="select" id="lK" data-ch="lpF"><option value="">Semua kelas</option>' + ks.map(k => '<option' + (k === LP.kelas ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div>' +
    '<div class="field" style="min-width:190px"><label class="sr" for="lM">Mapel</label><select class="select" id="lM" data-ch="lpF"><option value="">Semua mapel</option>' + ms.map(m => '<option value="' + esc(m.Kode) + '"' + (m.Kode === LP.kode ? ' selected' : '') + '>' + esc(m.Nama) + '</option>').join('') + '</select></div></div></div><div id="lPane"></div>';
  paintLaporan();
}
Ch.lpF = el => { if (el.id === 'lK') { LP.kelas = el.value; } else LP.kode = el.value; LP.pg = 1; renderLaporan($('.page[data-page=laporan]')); };
Act.lpTab = el => { LP.tab = el.dataset.t; renderLaporan($('.page[data-page=laporan]')); };
function paintLaporan() {
  const rows = lpRows(), pane = $('#lPane');
  if (!rows.length) { pane.innerHTML = '<div class="card">' + emptyState('bar_chart', 'Belum ada data untuk dilaporkan', 'Input nilai terlebih dahulu atau ubah filter kelas/mapel.') + '</div>'; return; }
  if (LP.tab === 'grafik') {
    pane.innerHTML = '<div class="g g2"><div class="card"><h2 class="h3">Distribusi nilai</h2><p class="mute cap">Jumlah nilai per rentang, sebelum dan sesudah konversi</p><div style="height:270px;margin-top:12px"><canvas id="cDist" role="img" aria-label="Grafik distribusi nilai"></canvas></div></div>' +
      '<div class="card"><h2 class="h3">Rata-rata per mapel</h2><p class="mute cap">Nilai murni vs nilai akhir</p><div style="height:270px;margin-top:12px"><canvas id="cMapel" role="img" aria-label="Grafik rata-rata per mapel"></canvas></div></div>' +
      '<div class="card"><h2 class="h3">Rata-rata per kelas</h2><p class="mute cap">Nilai akhir seluruh mapel</p><div style="height:270px;margin-top:12px"><canvas id="cKelas" role="img" aria-label="Grafik rata-rata per kelas"></canvas></div></div>' +
      '<div class="card"><h2 class="h3">Ketuntasan</h2><p class="mute cap">Persentase nilai tuntas dan belum tuntas (nilai akhir)</p><div style="height:270px;margin-top:12px"><canvas id="cTun" role="img" aria-label="Grafik ketuntasan"></canvas></div></div></div>';
    drawCharts();
  } else paintLpTable(rows);
}
async function drawCharts() {
  try { await loadLib('chart'); } catch (e) { const p = $('#lPane'); if (p) p.innerHTML = '<div class="card"><div class="retry"><p>' + esc(e.message) + '</p><button class="btn btn-primary mt" data-act="lpTab" data-t="grafik">Coba lagi</button></div></div>'; return; }
  if (!$('#cDist')) return;
  Object.keys(charts).forEach(k => { try { charts[k].destroy(); } catch (e) {} delete charts[k]; });
  const rows = lpRows(), cs = getComputedStyle(document.documentElement), col = n => cs.getPropertyValue(n).trim();
  const tx = col('--text2'), gr = col('--border'), amber = col('--accent'), grey = '#9C8F7B', ok = col('--success'), bad = col('--danger');
  const base = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tx, usePointStyle: true } } }, scales: { x: { ticks: { color: tx }, grid: { display: false } }, y: { ticks: { color: tx }, grid: { color: gr }, beginAtZero: true } } };
  const bins = ['< 60', '60–69', '70–79', '80–89', '90–100'], bi = v => v < 60 ? 0 : v < 70 ? 1 : v < 80 ? 2 : v < 90 ? 3 : 4;
  const b1 = [0, 0, 0, 0, 0], b2 = [0, 0, 0, 0, 0]; rows.forEach(r => { if (r.murni !== null) b1[bi(r.murni)]++; b2[bi(r.akhir)]++; });
  charts.a = new Chart($('#cDist'), { type: 'bar', data: { labels: bins, datasets: [{ label: 'Sebelum', data: b1, backgroundColor: grey, borderRadius: 6 }, { label: 'Sesudah', data: b2, backgroundColor: amber, borderRadius: 6 }] }, options: base });
  const mm = {}; rows.forEach(r => { const o = mm[r.mapel] = mm[r.mapel] || { s1: 0, n1: 0, s2: 0, n2: 0 }; if (r.murni !== null) { o.s1 += r.murni; o.n1++; } o.s2 += r.akhir; o.n2++; });
  const ml = Object.keys(mm), r2 = v => Math.round(v * 100) / 100;
  charts.b = new Chart($('#cMapel'), { type: 'bar', data: { labels: ml, datasets: [{ label: 'Murni', data: ml.map(k => mm[k].n1 ? r2(mm[k].s1 / mm[k].n1) : 0), backgroundColor: grey, borderRadius: 6 }, { label: 'Akhir', data: ml.map(k => r2(mm[k].s2 / mm[k].n2)), backgroundColor: amber, borderRadius: 6 }] }, options: Object.assign({}, base, { indexAxis: 'y', scales: { x: { ticks: { color: tx }, grid: { color: gr }, beginAtZero: true, max: 100 }, y: { ticks: { color: tx }, grid: { display: false } } } }) });
  const kk = {}; rows.forEach(r => { const o = kk[r.kelas] = kk[r.kelas] || { s: 0, n: 0 }; o.s += r.akhir; o.n++; });
  const kl = Object.keys(kk).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  charts.c = new Chart($('#cKelas'), { type: 'line', data: { labels: kl, datasets: [{ label: 'Rata-rata akhir', data: kl.map(k => r2(kk[k].s / kk[k].n)), borderColor: amber, backgroundColor: amber, tension: .3, pointRadius: 5, fill: false }] }, options: Object.assign({}, base, { scales: { x: base.scales.x, y: { ticks: { color: tx }, grid: { color: gr }, min: 0, max: 100 } } }) });
  const t = rows.filter(r => r.tuntas).length;
  charts.d = new Chart($('#cTun'), { type: 'doughnut', data: { labels: ['Tuntas', 'Belum tuntas'], datasets: [{ data: [t, rows.length - t], backgroundColor: [ok, bad], borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '64%', plugins: { legend: { position: 'bottom', labels: { color: tx, usePointStyle: true } } } } });
}
function lpFiltered(rows) {
  const q = LP.q.trim().toLowerCase();
  let r = rows.filter(x => (!q || x.nama.toLowerCase().indexOf(q) >= 0 || String(x.nis).indexOf(q) >= 0) && (!LP.st || (LP.st === 'tuntas') === x.tuntas));
  const k = LP.sk; r.sort((a, b) => { const x = a[k], y = b[k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true })) * LP.sd; });
  return r;
}
function paintLpTable(rows) {
  const pane = $('#lPane');
  if (!pane.querySelector('#lpT')) pane.innerHTML = '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="max-width:300px"><label class="sr" for="lQ">Cari</label><input class="input" id="lQ" type="search" placeholder="Cari nama atau NIS" data-in="lpQ" value="' + esc(LP.q) + '"></div>' +
    '<div class="field"><label class="sr" for="lS">Status</label><select class="select" id="lS" data-ch="lpS"><option value="">Semua status</option><option value="tuntas"' + (LP.st === 'tuntas' ? ' selected' : '') + '>Tuntas</option><option value="belum"' + (LP.st === 'belum' ? ' selected' : '') + '>Belum tuntas</option></select></div><span class="grow"></span>' +
    '<button class="btn" data-act="lpXls">' + ic('grid_on') + 'Excel</button><button class="btn" data-act="lpPdf">' + ic('picture_as_pdf') + 'PDF</button></div><div id="lpT"></div></div>';
  const all = lpFiltered(rows), per = 15, pages = Math.max(1, Math.ceil(all.length / per)); if (LP.pg > pages) LP.pg = pages;
  const view = all.slice((LP.pg - 1) * per, LP.pg * per), th = (k, t, c) => '<th class="' + (c || '') + '"><button class="btn btn-ghost btn-sm" style="min-height:28px;padding:0 6px;border:0;text-transform:inherit;letter-spacing:inherit;font-size:inherit" data-act="lpSort" data-k="' + k + '">' + t + (LP.sk === k ? (LP.sd > 0 ? ' ▲' : ' ▼') : '') + '</button></th>';
  $('#lpT').innerHTML = '<div class="tw"><table class="tbl"><thead><tr>' + th('kelas', 'Kelas') + th('nama', 'Siswa') + th('mapel', 'Mapel') + th('murni', 'Murni', 't-r') + th('akhir', 'Akhir', 't-r') + th('kkm', 'KKM', 't-r') + '<th>Status</th></tr></thead><tbody>' +
    view.map(r => '<tr><td>' + esc(r.kelas) + '</td><td><b>' + esc(r.nama) + '</b></td><td>' + esc(r.mapel) + '</td><td class="t-r num">' + fmt(r.murni) + '</td><td class="t-r num"><b class="' + (r.tuntas ? '' : 'bad') + '">' + fmt(r.akhir) + '</b></td><td class="t-r num mute">' + r.kkm + '</td><td>' + (r.tuntas ? '<span class="badge b-ok">Tuntas</span>' : '<span class="badge b-bad">Belum tuntas</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
    (all.length ? '' : emptyState('search', 'Tidak ada hasil', 'Ubah kata kunci atau filter.')) +
    '<div class="pg"><button data-act="lpPg" data-d="-1"' + (LP.pg <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + ic('chevron_left') + '</button><span class="cap mute">Halaman ' + LP.pg + ' / ' + pages + ' · ' + all.length + ' data</span><button data-act="lpPg" data-d="1"' + (LP.pg >= pages ? ' disabled' : '') + ' aria-label="Berikutnya">' + ic('chevron_right') + '</button></div>';
}
In.lpQ = debounce(el => { LP.q = el.value; LP.pg = 1; paintLpTable(lpRows()); }, 200);
Ch.lpS = el => { LP.st = el.value; LP.pg = 1; paintLpTable(lpRows()); };
Act.lpSort = el => { const k = el.dataset.k; if (LP.sk === k) LP.sd *= -1; else { LP.sk = k; LP.sd = 1; } paintLpTable(lpRows()); };
Act.lpPg = el => { LP.pg += Number(el.dataset.d); paintLpTable(lpRows()); };
function lpExportData() { const rows = lpFiltered(lpRows()); return { head: ['Kelas', 'NIS', 'Nama', 'Mapel', 'Murni', 'Akhir', 'KKM', 'Status'], body: rows.map(r => [r.kelas, r.nis, r.nama, r.mapel, r.murni === null ? '' : r.murni, r.akhir, r.kkm, r.tuntas ? 'Tuntas' : 'Belum tuntas']) }; }
Act.lpXls = b => guard(b, async () => { const x = lpExportData(); await exportXlsx('Laporan', [x.head].concat(x.body), 'Laporan_Nilai_' + stamp() + '.xlsx', [10, 14, 28, 24, 8, 8, 6, 14]); });
Act.lpPdf = b => guard(b, async () => { const x = lpExportData(), bad = {}; x.body.forEach((r, i) => { if (r[7] !== 'Tuntas') bad[i + ',5'] = 1; }); await exportPdf('Laporan Nilai', DB.settings.namaSekolah + ' · ' + DB.settings.periode, x.head, x.body, 'Laporan_Nilai_' + stamp() + '.pdf', bad); });

// ════════════════════════════════════════════════════════
// LEGER NILAI — daftar nilai seluruh mapel satu kelas: No. Urut · Nama · mapel · Jumlah · Rank · tanda tangan
// Dihitung di perangkat dari data bootstrap (instan, tanpa panggilan server). Nilai = nilai akhir efektif (akhirOf).
// ════════════════════════════════════════════════════════
const tglId = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
function legerData(kelas) {
  const d = rekapData(kelas), S = DB.settings, kl = DB.kelas.find(k => k.Nama === kelas) || {};
  const rows = d.rows.map((r, i) => ({
    no: i + 1, nis: r.s.NIS, nama: r.s.Nama, cells: r.cells, siap: r.siap,
    jml: r.siap ? Math.round(r.cells.reduce((a, c) => a + c.v, 0) * 100) / 100 : null, rank: null
  }));
  const urut = rows.filter(r => r.siap).map(r => r.jml).sort((a, b) => b - a);       // peringkat kompetisi: nilai sama → peringkat sama
  rows.forEach(r => { if (r.siap) r.rank = urut.indexOf(r.jml) + 1; });
  return {
    mapel: d.mapel, rows, kelas, sem: S.semester === 'Genap' ? 'II' : 'I', sekolah: (S.namaSekolah || '').toUpperCase(), periode: S.periode,
    kepsek: { nama: S.namaKepsek || '', nip: S.nipKepsek || '' }, wali: { nama: kl.Wali || '', nip: kl.WaliNIP || '' },
    tgl: (S.kotaTtd ? S.kotaTtd + ', ' : '') + tglId(), belum: rows.filter(r => !r.siap).length
  };
}
Pages.leger = { title: 'Leger Nilai', tpl: () => '<div id="lgBody"></div>', show: el => renderLeger(el) };
function renderLeger(el) {
  const host = $('#lgBody', el), K = selKelasOpts();
  if (!K.list.length) { host.innerHTML = pageHead('Leger Nilai', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  host.innerHTML = pageHead('Leger Nilai', 'Daftar nilai seluruh mata pelajaran satu kelas lengkap dengan jumlah, peringkat, dan kolom tanda tangan. Siap diunduh dan dicetak.',
    '<button class="btn" data-act="legerXls">' + ic('grid_on') + 'Excel</button><button class="btn btn-primary" data-act="legerPdf">' + ic('picture_as_pdf') + 'PDF</button>') +
    '<div class="card"><div class="row" style="margin-bottom:16px"><div class="field grow" style="min-width:160px;max-width:240px"><label for="lgK">Kelas</label><select class="select" id="lgK" data-ch="lgSel">' + K.html + '</select></div><div class="chips" id="lgChips"></div></div><div id="lgSheet"></div></div>';
  paintLeger();
}
Ch.lgSel = el => { Sel.kelas = el.value; renderLeger($('.page[data-page=leger]')); };
function paintLeger() {
  const L = legerData(Sel.kelas), n = L.mapel.length, S = DB.settings;
  $('#lgChips').innerHTML = '<span class="badge b-ok">Lengkap ' + (L.rows.length - L.belum) + '</span><span class="badge b-warn">Belum lengkap ' + L.belum + '</span>';
  if (!n || !L.rows.length) { $('#lgSheet').innerHTML = emptyState('menu_book', 'Leger belum bisa dibuat', 'Kelas ini belum memiliki siswa atau mata pelajaran.'); return; }
  const blank = '<span class="mute">…………………………</span>';
  const ttd = (judul, who, extra) => '<div class="lg-sg"><div>' + extra + '</div><div>' + judul + '</div><div class="lg-gap"></div><div class="lg-nm">' + (who.nama ? esc(who.nama) : blank) + '</div><div>NIP. ' + (who.nip ? esc(who.nip) : '………………') + '</div></div>';
  $('#lgSheet').innerHTML = '<div class="lg-doc"><div class="lg-h"><b>DAFTAR NILAI SEMESTER ' + L.sem + '</b><b>' + esc(L.sekolah || 'NAMA SEKOLAH') + '</b></div>' +
    '<div class="lg-k"><b>KELAS ' + esc(L.kelas.toUpperCase()) + '</b><b>LEGER</b></div>' +
    '<div class="tw"><table class="tbl lg-tbl"><thead><tr><th rowspan="2" class="t-c">No. Urut</th><th rowspan="2" class="sc">Nama</th><th colspan="' + n + '" class="t-c">Mata Pelajaran</th><th rowspan="2" class="t-c">Jumlah</th><th rowspan="2" class="t-c">Rank</th></tr>' +
    '<tr>' + L.mapel.map(m => '<th class="t-c" title="' + esc(m.Nama) + ' (KKM ' + m.KKM + ')">' + esc(m.Kode) + '</th>').join('') + '</tr></thead><tbody>' +
    L.rows.map(r => '<tr><td class="t-c num mute">' + r.no + '</td><td class="sc"><b>' + esc(r.nama) + '</b></td>' + r.cells.map(c => '<td class="t-c num ' + (c.bad ? 'bad' : '') + '">' + fmt(c.v) + '</td>').join('') +
      '<td class="t-c num"><b>' + (r.jml === null ? '<span class="mute">–</span>' : fmt(r.jml)) + '</b></td><td class="t-c num"><b>' + (r.rank === null ? '<span class="mute">–</span>' : r.rank) + '</b></td></tr>').join('') + '</tbody></table></div>' +
    (L.belum ? '<p class="hint mt">Jumlah dan rank baru muncul untuk siswa yang seluruh nilai mapelnya sudah terisi. Nilai merah berada di bawah KKM/KKTP.</p>' : '<p class="hint mt">Nilai merah berada di bawah KKM/KKTP.</p>') +
    '<div class="lg-ttd">' + ttd('Kepala Sekolah', L.kepsek, 'Mengetahui,') + ttd('Wali Kelas ' + esc(L.kelas), L.wali, esc(L.tgl)) + '</div>' +
    ((!S.namaKepsek || !L.wali.nama) ? '<p class="hint mt">' + ic('info') + ' Isi nama dan NIP Kepala Sekolah di menu Pengaturan, serta nama dan NIP wali kelas di Data Saya → Kelas, agar tanda tangan terisi otomatis.</p>' : '') + '</div>';
}
function legerFilename(ext) { return 'Leger_' + safeName(Sel.kelas) + '_' + stamp() + '.' + ext; }
Act.legerXls = b => guard(b, async () => {
  const L = legerData(Sel.kelas), n = L.mapel.length; if (!n || !L.rows.length) throw new Error('Kelas ini belum memiliki siswa atau mata pelajaran.');
  await loadLib('xlsx');
  const cJ = 2 + n, cR = 3 + n, aoa = [['DAFTAR NILAI SEMESTER ' + L.sem], [L.sekolah], ['KELAS ' + L.kelas.toUpperCase()], ['LEGER'], []];
  aoa.push(['NO. URUT', 'NAMA', 'MATA PELAJARAN'].concat(Array(n - 1).fill(''), ['JUMLAH', 'RANK']));
  aoa.push(['', ''].concat(L.mapel.map(m => m.Kode), ['', '']));
  L.rows.forEach(r => aoa.push([r.no, r.nama].concat(r.cells.map(c => c.v === null ? '' : c.v), [r.jml === null ? '' : r.jml, r.rank === null ? '' : r.rank])));
  aoa.push([]); const w = 2 + Math.floor(n / 2);
  const sig = (i, a, b) => { const row = Array(cR + 1).fill(''); row[1] = a; row[w] = b; aoa.push(row); };
  sig(0, 'Mengetahui,', L.tgl); sig(1, 'Kepala Sekolah', 'Wali Kelas ' + L.kelas); aoa.push([], [], []);
  sig(2, L.kepsek.nama, L.wali.nama); sig(3, 'NIP. ' + L.kepsek.nip, 'NIP. ' + L.wali.nip);
  const ws = XLSX.utils.aoa_to_sheet(aoa), m = (r1, c1, r2, c2) => ({ s: { r: r1, c: c1 }, e: { r: r2, c: c2 } });
  ws['!merges'] = [m(5, 0, 6, 0), m(5, 1, 6, 1), m(5, 2, 5, 1 + n), m(5, cJ, 6, cJ), m(5, cR, 6, cR)];
  ws['!cols'] = [{ wch: 9 }, { wch: 32 }].concat(L.mapel.map(() => ({ wch: 8 })), [{ wch: 10 }, { wch: 8 }]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, ('Leger ' + L.kelas).slice(0, 30));
  deliver(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), legerFilename('xlsx'));
});
Act.legerPdf = b => guard(b, async () => {
  const L = legerData(Sel.kelas), n = L.mapel.length; if (!n || !L.rows.length) throw new Error('Kelas ini belum memiliki siswa atau mata pelajaran.');
  await Promise.all([loadLib('jspdf'), loadLib('autotable')]);
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  doc.setTextColor(0); doc.setFont('times', 'bold'); doc.setFontSize(14);
  doc.text('DAFTAR NILAI SEMESTER ' + L.sem, W / 2, 38, { align: 'center' }); doc.text(L.sekolah || 'NAMA SEKOLAH', W / 2, 56, { align: 'center' });
  doc.setFontSize(11); doc.text('KELAS ' + L.kelas.toUpperCase(), 40, 78); doc.text('LEGER', 40, 94);
  const c = (t, o) => Object.assign({ content: t, styles: { halign: 'center', valign: 'middle' } }, o || {});
  const head = [[c('NO. URUT', { rowSpan: 2 }), c('NAMA', { rowSpan: 2 }), c('MATA PELAJARAN', { colSpan: n }), c('JUMLAH', { rowSpan: 2 }), c('RANK', { rowSpan: 2 })], L.mapel.map(m => c(m.Kode))];
  const body = L.rows.map(r => [r.no, r.nama].concat(r.cells.map(x => x.v === null ? '' : String(x.v)), [r.jml === null ? '' : String(r.jml), r.rank === null ? '' : String(r.rank)]));
  doc.autoTable({ head, body, startY: 104, theme: 'grid', styles: { font: 'times', fontSize: 9, cellPadding: 3, textColor: 0, lineColor: 0, lineWidth: .5, halign: 'center' },
    headStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: 'bold' }, columnStyles: { 1: { halign: 'left', cellWidth: 150 } } });
  let y = doc.lastAutoTable.finalY + 26; if (y + 120 > H - 30) { doc.addPage(); y = 50; }
  doc.setFont('times', 'normal'); doc.setFontSize(11);
  const xL = 60, xR = Math.max(W - 280, W / 2), under = (t, x, yy) => { doc.text(t, x, yy); doc.line(x, yy + 2, x + doc.getTextWidth(t), yy + 2); };
  doc.text('Mengetahui,', xL, y); doc.text('Kepala Sekolah', xL, y + 15); doc.text(L.tgl, xR, y); doc.text('Wali Kelas ' + L.kelas, xR, y + 15);
  under(L.kepsek.nama || '(................................)', xL, y + 75); under(L.wali.nama || '(................................)', xR, y + 75);
  doc.text('NIP. ' + (L.kepsek.nip || '................'), xL, y + 90); doc.text('NIP. ' + (L.wali.nip || '................'), xR, y + 90);
  deliver(doc.output('blob'), legerFilename('pdf'));
});
