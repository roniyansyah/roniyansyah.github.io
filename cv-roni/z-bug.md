# Daftar Bug & Kekurangan (To-Do List)

Dokumen ini mencatat daftar bug, inkonsistensi, dan kekurangan yang perlu diperbaiki pada pengembangan berikutnya.

---

## 1. Bug Fungsional & UI (`app.js` & `script.js`)

- [ ] **Bug `resumeTemplate` & `coverLetterTemplate` pada mode Shared Link (`script.js`)**
  - Pada `renderStudioSettingsTable()`, `renderResumePreview()`, dan `renderCoverLetterFormAndPreview()`, pemilihan template masih memprioritaskan `state?.settings?.resumeTemplate || studioUiState.resumeTemplate` (berbeda dengan `resumeLang` & `coverLetterLang` yang sudah mengecek `APP().getSourceType() === "url"`).
  - Akibatnya, saat membuka profil dari *Shared Link* (`#data=` / `?data=`), pilihan template sementara yang diubah pengguna di dropdown Studio akan tertimpa kembali oleh nilai dari URL setiap kali UI dirender ulang.
  - **Target perbaikan:** Terapkan pengecekan `APP().getSourceType() === "url" ? studioUiState.resumeTemplate || ... : ...` (dan pola yang sama untuk `coverLetterTemplate`).

- [ ] **Checkbox Visibilitas `Profile Photo / Avatar` pada kolom Cover Letter tidak berefek (`app.js` & `script.js`)**
  - Pada `DEFAULT_BIODATA_VISIBILITY` (`app.js`), baris `avatar` memiliki checkbox kolom `Cover Letter` yang dapat dicentang di Studio Settings, dan `buildPublicExportState()` juga mempertahankan `bio.avatar` bila opsi tersebut aktif.
  - Namun `renderCoverLetterFormAndPreview()` dan `exportCoverLetterDocx()` (`script.js`) belum membaca `isBiodataVisible("avatar", "coverLetter", state)` dan belum menampilkan foto avatar pada header pratinjau maupun file DOCX Cover Letter.
  - **Target perbaikan:** Render avatar pada header Cover Letter (template `modern-clean` / opsional pada `formal-standard`) serta di `exportCoverLetterDocx()` saat `avatar` dicentang untuk Cover Letter, atau nonaktifkan kolom Cover Letter pada baris `avatar` bila memang tidak digunakan.

- [ ] **Navigasi Studio tersembunyi di layar Desktop (`studio.html` & `style.css`)**
  - Dua panel navigasi Studio (`#studio-floating-groups` di kiri bawah dan `#studio-floating-tabs` di kanan bawah) menggunakan `.toc-list` yang diset `display: none` tanpa aturan *media query* desktop, sehingga pengguna desktop harus mengklik tombol mengambang terlebih dahulu untuk melihat daftar tab utama maupun daftar 13 kelompok profil.

- [ ] **Inkonsistensi pola Edit/Simpan pada Pengaturan `Jumlah Item` (`studio.html` & `script.js`)**
  - Kartu *Tema*, *Privasi Mesin Pencari*, dan *Visibilitas Kolom Biodata* menggunakan pola *Edit $\rightarrow$ Simpan / Batal*, sedangkan input `Jumlah Item` (`#studio-items-per-page`) masih langsung *auto-save* saat `change`.

---

## 2. Kekurangan pada Ekspor Dokumen (DOCX & Print PDF)

- [ ] **Format WebP tanda tangan pada ekspor DOCX berisiko gagal/korup (`app.js` & `script.js`)**
  - `compressImageFileToDataUrl()` mengonversi unggahan gambar JPG/WebP menjadi `image/webp`. Sementara itu `ImageRun` pada `docx@8.5.0` tidak mendukung WebP di standar OOXML Microsoft Word.
  - Selain itu `exportCoverLetterDocx()` memaksa dimensi tetap `transformation: { width: 140, height: 55 }`, sehingga tanda tangan dengan rasio selain ~2.5:1 menjadi terdistorsi/gepeng.
  - **Target perbaikan:** Gunakan output `image/png` khusus untuk kompresi tanda tangan, dan hitung dimensi `transformation` secara proporsional mengikuti rasio lebar/tinggi gambar asli.

- [ ] **Ekspor DOCX mengabaikan Template, Tema Warna, Avatar, dan Error Handling (`script.js`)**
  - `exportDocxDocument()` dan `exportCoverLetterDocx()` belum menyesuaikan tata letak berdasarkan pilihan `resumeTemplate` (*Clean Modern*, *Classic Formal ATS*, *Compact*) maupun `coverLetterTemplate` (*Formal Standard*, *Modern Clean*).
  - Warna aksen pada DOCX masih *hardcoded* (`#1D4ED8`), belum mengikuti `settings.theme.accentColor`.
  - Foto avatar belum ikut diekspor ke `profile-resume.docx` meskipun visibilitas `avatar` untuk *Profile & Resume* aktif.
  - `Packer.toBlob(doc)` belum dibungkus `try/catch` sehingga kegagalan saat generate DOCX tidak memunculkan pesan error yang ramah ke pengguna.

- [x] **Print to PDF (`index.html`) terpotong Pagination & duplikasi Hero Highlights (`script.js` & `style.css`)**
  - Diperbaiki via `beforeprint`/`afterprint` untuk merender seluruh item secara penuh saat cetak, menyembunyikan `.hero-highlights`, menjaga kontras tema dark hero, mempertahankan warna (`print-color-adjust: exact`), mencegah *orphan heading*, menampilkan URL tautan eksternal, dan menyetel judul file PDF otomatis.

---

## 3. Penyimpanan (`localStorage`), Offline/Portabilitas & Keamanan/SEO

- [ ] **Risiko kuota `localStorage` (~5 MB) cepat penuh tanpa indikator kapasitas (`app.js` & `studio.html`)**
  - 9 jenis foto (Avatar, Signature, Achievement, Course, Publication, Book, Organization, Project, Interest) disimpan sebagai string Base64 di dalam JSON state. Dengan hingga 7 Bookmark + 1 State Aktif + 1 Auto-backup, gambar yang sama dapat terduplikasi hingga 9 kali di `localStorage`.
  - **Target perbaikan:** Tambahkan indikator perkiraan pemakaian kapasitas `localStorage` (misal `% terpakai dari ~5 MB`) pada modal Bookmark & Backup, serta peringatan proaktif sebelum kuota habis.

- [ ] **Halaman Studio belum dilindungi dari indeks mesin pencari (`studio.html`)**
  - `studio.html` belum menyertakan `<meta name="robots" content="noindex, nofollow" />`, sehingga halaman editor berpotensi ikut terindeks oleh Google/Bing saat di-host di GitHub Pages.

- [ ] **Ketergantungan CDN saat dibuka Offline (`file://` atau tanpa internet)**
  - `lz-string`, `docx`, `file-saver`, `lucide`, dan font *Plus Jakarta Sans* dimuat dari CDN. Saat dibuka tanpa internet, ikon Lucide tidak muncul dan fitur *Shareable Link* serta ekspor DOCX tidak berjalan (perlu opsi *vendor fallback* lokal atau pesan offline yang informatif).
  - Pada mode `file://` di beberapa browser, `localStorage` antar file HTML (`index.html` vs `studio.html`) dapat terisolasi dan `fetch('./profile.txt')` diblokir oleh kebijakan CORS browser; perlu tombol cepat *Import .txt* langsung di `index.html` saat mode `file://`.

---

## 4. Kebersihan Kode & Sinkronisasi Minor (Opsional)

- [ ] Hapus aturan CSS yang tidak lagi dipakai di `style.css` (`.studio-main-tabs`, `.studio-tab-btn`, `.studio-edit-layout`, `.studio-group-sidebar`, `.studio-mobile-group-picker`, `.studio-group-tabs`, `.bio-titles-list`, `.bio-title-row`, `.hero-actions`, `.bio-detail-grid`).
- [ ] Bersihkan properti yatim `"lastEducation"` dari `profile.txt` dan `SENSITIVE_BIO_KEYS` (`app.js`) atau tampilkan kembali jika memang dibutuhkan.
- [ ] Tambahkan `<link rel="icon">` (data SVG atau file ikon) di `index.html` dan `studio.html` untuk mencegah error 404 `/favicon.ico` di konsol browser.



# periksa bagian studio
1. sekarang cek halaman studio bagaian Bookmark itu kira kira apa maskdnya fitur di dalamnya yaitu muat, timpa, dan hapus itu dan oerbaiki utnuk jendela pop up hapus yang tidak muncul di bookmark
2. Back up restore shareabale link itu diperbaiki tampilannya dan mungkin kodenya juga
3. menu resume dan cover letter perlu perbaikan