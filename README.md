# E_Konversi Nilai Baguyo — Frontend

Aplikasi web konversi & rekap nilai rapor. Folder ini adalah **frontend statis** (HTML/CSS/JS murni) yang di-hosting di **GitHub Pages**
dan berbicara dengan **Google Apps Script** (backend REST API) lewat `fetch`.

```
index.html        halaman tunggal (SPA)
css/style.css     sistem desain
js/config.js      ← SATU-SATUNYA berkas yang perlu Anda edit (isi GAS_URL)
js/core.js        inti: API, cache, antrean tulis optimistik, router
js/pages1.js      landing, masuk/daftar, dashboard, input nilai
js/pages2.js      nilai konversi, nilai akhir, rekap, laporan, leger nilai (Excel Nilai Murni & Nilai Konversi, PDF)
js/pages3.js      data saya, pengguna, pengaturan, log
js/app.js         keamanan, akses darurat, migrasi data, inisialisasi
.nojekyll         menonaktifkan Jekyll di GitHub Pages
```

Langkah pemasangan lengkap ada di **PANDUAN-INSTALASI.md** (dokumen terpisah).
Jangan menaruh token, kunci API, atau kata sandi apa pun di repositori ini.
