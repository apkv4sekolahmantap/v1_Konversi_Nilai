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
    rows.map((r, i) => '<tr><td class="num mute">' + (i + 1) + '</td><td class="sc"><b>' + esc(r.s.Nama) + '</b><div class="cap mute num">' + esc(r.s.NIS) + '</div></td>' + r.cells.map(c => '<td class="t-c num ' + (c.bad ? 'bad' : '') + (c.conv ? ' lg-cv' : '') + '">' + fmt(c.v) + '</td>').join('') + '<td class="t-c num"><b>' + fmt(r.rata === null ? null : Math.round(r.rata * 100) / 100) + '</b></td><td>' + (r.siap ? '<span class="badge b-ok">' + ic('check_circle', 'fill') + 'Siap</span>' : '<span class="badge b-warn">Belum lengkap</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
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
function legerData(kelas, mode) {      // mode 'murni' = nilai mentah sebelum konversi; selain itu = nilai akhir (hasil Nilai Konversi/penyesuaian)
  const d0 = rekapData(kelas), S = DB.settings, kl = DB.kelas.find(k => k.Nama === kelas) || {};
  const d = mode !== 'murni' ? d0 : Object.assign({}, d0, { rows: d0.rows.map(r => {
    const cells = d0.mapel.map(m => { const v = murniOf(r.s.NIS, m.Kode); return { v, bad: v !== null && v < m.KKM, conv: false }; });
    return Object.assign({}, r, { cells, siap: cells.length > 0 && cells.every(x => x.v !== null) });
  }) });
  if (mode !== 'murni') d.rows.forEach(r => r.cells.forEach((c, j) => {      // tandai sel yang benar-benar hasil Nilai Konversi tersimpan
    const k = Ix.kat[r.s.NIS + '|' + d.mapel[j].Kode]; c.conv = !!(k && k.Akhir !== '' && k.Akhir != null);
  }));
  const rows = d.rows.map((r, i) => ({
    no: i + 1, nis: r.s.NIS, nama: r.s.Nama, cells: r.cells, siap: r.siap,
    jml: r.cells.some(c => c.v !== null) ? Math.round(r.cells.reduce((a, c) => a + (c.v || 0), 0) * 100) / 100 : null, rank: null
  }));
  const urut = rows.filter(r => r.jml !== null).map(r => r.jml).sort((a, b) => b - a);   // peringkat kompetisi: nilai sama → peringkat sama; otomatis, berubah mengikuti nilai terisi
  rows.forEach(r => { if (r.jml !== null) r.rank = urut.indexOf(r.jml) + 1; });
  return {
    mapel: d.mapel, rows, kelas, sem: S.semester === 'Genap' ? 'II' : 'I', sekolah: (S.namaSekolah || '').toUpperCase(), periode: S.periode,
    kepsek: { nama: S.namaKepsek || '', nip: S.nipKepsek || '' }, wali: { nama: kl.Wali || '', nip: kl.WaliNIP || '' },
    stat: d.mapel.map((m, j) => ({ kode: m.Kode, total: d.rows.filter(r => r.cells[j].v !== null).length, conv: d.rows.filter(r => r.cells[j].conv).length })),
    tgl: (S.kotaTtd ? S.kotaTtd + ', ' : '') + tglId(), belum: rows.filter(r => !r.siap).length
  };
}
const LGR = { mode: 'konversi' };      // tampilan pratinjau Leger: 'murni' | 'konversi'
Pages.leger = { title: 'Leger Nilai', tpl: () => '<div id="lgBody"></div>', show: el => renderLeger(el) };
function renderLeger(el) {
  const host = $('#lgBody', el), K = selKelasOpts();
  if (!K.list.length) { host.innerHTML = pageHead('Leger Nilai', '') + '<div class="card">' + emptyState('database', 'Belum ada kelas', 'Tambahkan kelas, siswa, dan mata pelajaran Anda di menu Data Saya.', '<div class="mt"><button class="btn btn-primary" data-act="go" data-p="master">Buka Data Saya</button></div>') + '</div>'; return; }
  host.innerHTML = pageHead('Leger Nilai', 'Daftar nilai seluruh mata pelajaran satu kelas lengkap dengan jumlah, peringkat, dan kolom tanda tangan. Siap diunduh dan dicetak.',
    '<button class="btn" data-act="legerXlsMurni" title="Unduh Excel berisi nilai murni (sebelum konversi)">' + ic('grid_on') + 'Excel Nilai Murni</button><button class="btn" data-act="legerXlsKonversi" title="Unduh Excel berisi Nilai Konversi (hasil akhir)">' + ic('grid_on') + 'Excel Nilai Konversi</button><button class="btn btn-primary" data-act="legerPdf">' + ic('picture_as_pdf') + 'PDF</button>') +
    '<div class="card"><div class="row" style="margin-bottom:16px;align-items:flex-end"><div class="field grow" style="min-width:160px;max-width:240px"><label for="lgK">Kelas</label><select class="select" id="lgK" data-ch="lgSel">' + K.html + '</select></div>' +
    '<div class="tabs" role="tablist" aria-label="Tampilan leger"><button class="tab" role="tab" data-act="lgMode" data-m="murni" id="lgTm">Nilai Murni</button><button class="tab" role="tab" data-act="lgMode" data-m="konversi" id="lgTk">Nilai Konversi</button></div><div class="chips" id="lgChips"></div></div><div id="lgNote"></div><div id="lgSheet"></div></div>';
  paintLeger();
}
Act.lgMode = el => { LGR.mode = el.dataset.m === 'murni' ? 'murni' : 'konversi'; paintLeger(); };
Ch.lgSel = el => { Sel.kelas = el.value; renderLeger($('.page[data-page=leger]')); };
function paintLeger() {
  const L = legerData(Sel.kelas, LGR.mode), n = L.mapel.length, S = DB.settings, kv = LGR.mode !== 'murni';
  $('#lgTm').classList.toggle('on', !kv); $('#lgTk').classList.toggle('on', kv); $('#lgTm').setAttribute('aria-selected', String(!kv)); $('#lgTk').setAttribute('aria-selected', String(kv));
  const need = L.stat.filter(s => s.total > 0 && s.conv < s.total);
  $('#lgNote').innerHTML = kv && need.length ? '<div class="card-sm" style="border-color:var(--accent);margin-bottom:14px"><b>' + ic('warning', 'amber') + ' Belum semua nilai dikonversi</b><p class="mute cap" style="margin:6px 0 10px">Mapel yang hasil Nilai Konversinya belum tersimpan (tampil memakai nilai murni): ' + need.map(s => '<b>' + esc(s.kode) + '</b> (' + s.conv + '/' + s.total + ')').join(', ') + '. Buka menu Nilai Konversi, pilih mapel, lalu tekan <b>Simpan Hasil Konversi</b>. Bila sudah disimpan tetapi tetap sama, tekan tombol segarkan di pojok atas dan pastikan Kode.gs terbaru sudah di-deploy sebagai versi baru.</p><button class="btn btn-sm" data-act="go" data-p="konversi">' + ic('calculate') + 'Buka Nilai Konversi</button></div>' : '';
  $('#lgChips').innerHTML = '<span class="badge b-ok">Lengkap ' + (L.rows.length - L.belum) + '</span><span class="badge b-warn">Belum lengkap ' + L.belum + '</span>';
  if (!n || !L.rows.length) { $('#lgSheet').innerHTML = emptyState('menu_book', 'Leger belum bisa dibuat', 'Kelas ini belum memiliki siswa atau mata pelajaran.'); return; }
  const blank = '<span class="mute">…………………………</span>';
  const ttd = (judul, who, extra) => '<div class="lg-sg"><div>' + extra + '</div><div>' + judul + '</div><div class="lg-gap"></div><div class="lg-nm">' + (who.nama ? esc(who.nama) : blank) + '</div><div>NIP. ' + (who.nip ? esc(who.nip) : '………………') + '</div></div>';
  $('#lgSheet').innerHTML = '<div class="lg-doc"><div class="lg-h"><b>DAFTAR NILAI SEMESTER ' + L.sem + '</b><b>' + esc(L.sekolah || 'NAMA SEKOLAH') + '</b></div>' +
    '<div class="lg-k"><b>KELAS ' + esc(L.kelas.toUpperCase()) + '</b><b>LEGER · ' + (kv ? 'NILAI KONVERSI' : 'NILAI MURNI') + '</b></div>' +
    '<div class="tw"><table class="tbl lg-tbl"><thead><tr><th rowspan="2" class="t-c">No. Urut</th><th rowspan="2" class="sc">Nama</th><th colspan="' + n + '" class="t-c">Mata Pelajaran</th><th rowspan="2" class="t-c">Jumlah</th><th rowspan="2" class="t-c">Rank</th></tr>' +
    '<tr>' + L.mapel.map(m => '<th class="t-c" title="' + esc(m.Nama) + ' (KKM ' + m.KKM + ')">' + esc(m.Kode) + '</th>').join('') + '</tr></thead><tbody>' +
    L.rows.map(r => '<tr><td class="t-c num mute">' + r.no + '</td><td class="sc"><b>' + esc(r.nama) + '</b></td>' + r.cells.map(c => '<td class="t-c num ' + (c.bad ? 'bad' : '') + '">' + fmt(c.v) + '</td>').join('') +
      '<td class="t-c num' + (r.siap ? '' : ' mute') + '"><b>' + (r.jml === null ? '<span class="mute">–</span>' : fmt(r.jml)) + '</b></td><td class="t-c num' + (r.siap ? '' : ' mute') + '"><b>' + (r.rank === null ? '<span class="mute">–</span>' : r.rank) + '</b></td></tr>').join('') + '</tbody></table></div>' +
    (L.belum ? '<p class="hint mt">Jumlah dan rank dihitung otomatis. Baris berwarna pudar masih sementara karena ada mapel yang belum terisi; nilainya berubah mengikuti nilai yang masuk. Nilai merah berada di bawah KKM/KKTP.' + (kv ? ' Sel berlatar amber = hasil Nilai Konversi.' : '') + '</p>' : '<p class="hint mt">Nilai merah berada di bawah KKM/KKTP.' + (kv ? ' Sel berlatar amber = hasil Nilai Konversi.' : '') + '</p>') +
    '<div class="lg-ttd">' + ttd('Kepala Sekolah', L.kepsek, 'Mengetahui,') + ttd('Wali Kelas ' + esc(L.kelas), L.wali, esc(L.tgl)) + '</div>' +
    ((!S.namaKepsek || !L.wali.nama) ? '<p class="hint mt">' + ic('info') + ' Isi nama dan NIP Kepala Sekolah di menu Pengaturan, serta nama dan NIP wali kelas di Data Saya → Kelas, agar tanda tangan terisi otomatis.</p>' : '') + '</div>';
}
function legerFilename(ext) { return 'Leger_' + safeName(Sel.kelas) + '_' + stamp() + '.' + ext; }
// Excel berformat (ExcelJS): judul tengah, header bertingkat, zebra, peringkat berwarna, blok tanda tangan simetris, siap cetak A4 landscape.
async function legerExcel(mode) {
  const L = legerData(Sel.kelas, mode), n = L.mapel.length; if (!n || !L.rows.length) throw new Error('Kelas ini belum memiliki siswa atau mata pelajaran.');
  await loadLib('exceljs');
  const T = n + 4, cJ = n + 3, cR = n + 4, murni = mode === 'murni';
  const C = { maroon: 'FF3B1410', amber: 'FFF5B942', amberSoft: 'FFFFF3D6', cream: 'FFFFFAF0', line: 'FFD9C7B3', ink: 'FF2B0F0B', red: 'FFC62828', redSoft: 'FFFDECEA', blue: 'FF2F5D8C', mute: 'FF7A6A60' };
  const wb = new ExcelJS.Workbook(); wb.creator = AN(); wb.created = new Date();
  const ws = wb.addWorksheet(('Leger ' + L.kelas).replace(/[\\\/\?\*\[\]:]/g, '-').slice(0, 30), {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 7, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, printTitlesRow: '6:7', margins: { left: .4, right: .4, top: .5, bottom: .6, header: .3, footer: .3 } }
  });
  ws.headerFooter.oddFooter = '&L&8' + AN() + '&R&8Halaman &P dari &N';
  ws.getColumn(1).width = 9; ws.getColumn(2).width = 34; for (let c = 3; c < cJ; c++) ws.getColumn(c).width = 9; ws.getColumn(cJ).width = 12; ws.getColumn(cR).width = 9;
  const fill = rgb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: rgb } });
  const thin = { style: 'thin', color: { argb: C.line } }, box = { top: thin, left: thin, bottom: thin, right: thin };
  const put = (r, c1, c2, val, o) => {
    o = o || {}; if (c2 > c1) ws.mergeCells(r, c1, r, c2);
    const cell = ws.getCell(r, c1); cell.value = val;
    cell.font = { name: 'Calibri', size: o.size || 11, bold: !!o.bold, italic: !!o.italic, color: { argb: o.color || C.ink }, underline: !!o.underline };
    cell.alignment = { horizontal: o.h || 'center', vertical: 'middle', wrapText: !!o.wrap, indent: o.indent || 0 };
    if (o.bg) for (let c = c1; c <= c2; c++) ws.getCell(r, c).fill = fill(o.bg);
    if (o.box) for (let c = c1; c <= c2; c++) ws.getCell(r, c).border = box;
    if (o.h2) ws.getRow(r).height = o.h2; return cell;
  };
  // Kop (semua rata tengah agar simetris)
  put(1, 1, T, 'DAFTAR NILAI SEMESTER ' + L.sem, { size: 18, bold: true, color: C.maroon, h2: 30 });
  put(2, 1, T, L.sekolah || 'NAMA SEKOLAH', { size: 14, bold: true, h2: 24 });
  put(3, 1, T, 'KELAS ' + L.kelas.toUpperCase() + '   ·   LEGER   ·   ' + (L.periode || ''), { size: 11, bold: true, color: C.mute, h2: 20 });
  put(4, 1, T, murni ? 'NILAI MURNI  (sebelum Nilai Konversi)' : 'NILAI KONVERSI  (hasil akhir)', { size: 11, bold: true, color: murni ? 'FFFFFFFF' : C.maroon, bg: murni ? C.blue : C.amber, h2: 22 });
  ws.getRow(5).height = 8;
  // Header bertingkat
  const hd = { bold: true, color: 'FFFFFFFF', bg: C.maroon, box: true, wrap: true };
  ['NO.\nURUT', 'NAMA'].forEach((t, i) => { ws.mergeCells(6, i + 1, 7, i + 1); const x = put(6, i + 1, i + 1, t, hd); ws.getCell(7, i + 1).fill = fill(C.maroon); ws.getCell(7, i + 1).border = box; });
  put(6, 3, 2 + n, 'MATA PELAJARAN', Object.assign({ size: 12, h2: 26 }, hd));
  L.mapel.forEach((m, j) => put(7, 3 + j, 3 + j, m.Kode, { bold: true, color: C.maroon, bg: C.amber, box: true, h2: 24 }));
  [[cJ, 'JUMLAH'], [cR, 'RANK']].forEach(c => { ws.mergeCells(6, c[0], 7, c[0]); put(6, c[0], c[0], c[1], hd); ws.getCell(7, c[0]).fill = fill(C.maroon); ws.getCell(7, c[0]).border = box; });
  // Isi
  const medal = { 1: 'FFFFE08A', 2: 'FFE5E7EB', 3: 'FFF3D2B3' };
  L.rows.forEach((r, i) => {
    const row = 8 + i, zebra = i % 2 ? C.cream : 'FFFFFFFF';
    put(row, 1, 1, r.no, { color: C.mute, bg: zebra, box: true, h2: 21 });
    put(row, 2, 2, r.nama, { h: 'left', indent: 1, bold: true, bg: zebra, box: true });
    r.cells.forEach((x, j) => put(row, 3 + j, 3 + j, x.v === null ? null : x.v, { bg: x.bad ? C.redSoft : zebra, color: x.bad ? C.red : C.ink, bold: x.bad, box: true }));
    const A = ws.getCell(row, 3).address, B = ws.getCell(row, 2 + n).address, J = ws.getCell(row, cJ).address, JR = ws.getCell(8, cJ).address, JE = ws.getCell(7 + L.rows.length, cJ).address;
    const inc = r.siap ? {} : { italic: true, color: C.mute };      // baris sementara (mapel belum lengkap) tampil pudar
    // Rumus hidup: bila nilai diedit di Excel, Jumlah dan Rank ikut dihitung ulang (hasil awal ikut disimpan agar langsung tampil)
    put(row, cJ, cJ, { formula: 'IF(COUNT(' + A + ':' + B + ')=0,"",ROUND(SUM(' + A + ':' + B + '),2))', result: r.jml === null ? '' : r.jml }, Object.assign({ bold: true, bg: C.amberSoft, box: true }, inc));
    put(row, cR, cR, { formula: 'IF(' + J + '="","",RANK(' + J + ',$' + JR.replace(/(\D+)(\d+)/, '$1$$$2') + ':$' + JE.replace(/(\D+)(\d+)/, '$1$$$2') + ',0))', result: r.rank === null ? '' : r.rank }, Object.assign({ bold: true, bg: medal[r.rank] || zebra, box: true, size: 12 }, inc));
  });
  let y = 8 + L.rows.length;
  put(y, 1, T, 'Nilai merah = di bawah KKM/KKTP.   Jumlah dan Rank otomatis (rumus Excel); baris pudar = masih ada mapel yang belum terisi.', { size: 9, italic: true, color: C.mute, h: 'left', h2: 18 }); y += 2;
  // Tanda tangan simetris: blok kiri & kanan sama lebar, teks rata tengah
  const lw = Math.max(2, Math.min(5, Math.floor(T / 2) - 1)), l1 = 1, l2 = lw, r1 = T - lw + 1, r2 = T;
  put(y, l1, l2, 'Mengetahui,', { h2: 20 }); put(y, r1, r2, L.tgl);
  put(y + 1, l1, l2, 'Kepala Sekolah', { bold: true }); put(y + 1, r1, r2, 'Wali Kelas ' + L.kelas, { bold: true });
  for (let k = 2; k <= 4; k++) ws.getRow(y + k).height = 20;
  put(y + 5, l1, l2, L.kepsek.nama || '(................................)', { bold: true, underline: true, h2: 20 }); put(y + 5, r1, r2, L.wali.nama || '(................................)', { bold: true, underline: true });
  put(y + 6, l1, l2, 'NIP. ' + (L.kepsek.nip || '................'), { color: C.mute }); put(y + 6, r1, r2, 'NIP. ' + (L.wali.nip || '................'), { color: C.mute });
  const buf = await wb.xlsx.writeBuffer();
  deliver(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'Leger_' + safeName(Sel.kelas) + (murni ? '_Nilai-Murni_' : '_Nilai-Konversi_') + stamp() + '.xlsx');
}
Act.legerXlsMurni = b => guard(b, () => legerExcel('murni'));
Act.legerXlsKonversi = b => guard(b, () => legerExcel('konversi'));
Act.legerXls = Act.legerXlsKonversi;      // kompatibilitas
Act.legerPdf = b => guard(b, async () => {
  const L = legerData(Sel.kelas, LGR.mode), n = L.mapel.length; if (!n || !L.rows.length) throw new Error('Kelas ini belum memiliki siswa atau mata pelajaran.');
  await Promise.all([loadLib('jspdf'), loadLib('autotable')]);
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  doc.setTextColor(0); doc.setFont('times', 'bold'); doc.setFontSize(14);
  doc.text('DAFTAR NILAI SEMESTER ' + L.sem, W / 2, 38, { align: 'center' }); doc.text(L.sekolah || 'NAMA SEKOLAH', W / 2, 56, { align: 'center' });
  doc.setFontSize(11); doc.text('KELAS ' + L.kelas.toUpperCase(), 40, 78); doc.text('LEGER · ' + (LGR.mode === 'murni' ? 'NILAI MURNI' : 'NILAI KONVERSI'), 40, 94);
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
