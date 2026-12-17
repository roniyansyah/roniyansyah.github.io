# Flow Fase Pengembangan

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

---

## Struktur File Inti (Vanilla HTML/CSS/JS)

* `index.html` — Halaman *My Profile* publik & responsif (Hero + Ringkasan *Experience*/*Project*, Biodata terfilter 14 kolom, 12 kelompok profil tampil, modal pagination, lightbox foto, *Floating ToC*, *WhatsApp FAB*, Print PDF & Share WhatsApp).
* `studio.html` — Halaman *Workspace*: Edit Biodata & 12 kelompok profil (penambahan/edit item via pop-up modal `#studio-item-modal`), *Settings* (Jumlah Item, Tema 4 Warna, Privasi `noindex`, Visibilitas 14 kolom Biodata), *Resume*, *Cover Letter*, pop-up modal **Bookmark / Snapshot** (maks. 7), pop-up modal **Backup / Restore `.txt` & Shareable Link**, serta dialog konfirmasi `#studio-confirm-modal`.
* `app.js` — State engine, migrasi & normalisasi skema (`v1.8`), pelacakan sumber data (`sourceOrigin`), sanitasi & auto-normalisasi URL (`sanitizeUrl`), kompresi gambar Canvas, *auto-backup*, manajemen maksimal 7 *bookmarks*, pemulihan draf form darurat, ekspor publik vs lengkap, deteksi pembaruan server berbasis `./waktunya.txt` & *content hash* (bebas bias zona waktu/jam perangkat), serta kompresi URL `#data=`.
* `script.js` — UI/DOM controller, Hero highlights, *scrollspy*, *modal pagination*, *lightbox*, *signature pad*, proteksi perubahan belum disimpan (termasuk sinkronisasi form aktif saat menyimpan/menimpa Bookmark), animasi progres spinner (`Memproses...` $\rightarrow$ `Finish` / `Failed`), *live preview*, dan ekspor PDF/DOCX.
* `style.css` — Styling *mobile-first*, Hero highlight cards, tema 4 warna & nuansa latar, *floating panels*, pop-up modal Studio, indikator progres berputar, template dokumen Resume & Cover Letter, serta `@media print` A4.
* `profile.txt` — Data awal bawaan berformat JSON (`schemaVersion: "1.8"`).
* `waktunya.txt` — Penanda versi/waktu rilis server ringan (mis. `profile-16-12-2026-1923`) untuk deteksi pembaruan `./profile.txt` yang akurat tanpa bergantung pada jam sistem perangkat.

---

## Fase Pengembangan & Pemeliharaan

1. **Data Engine, Keamanan URL & Pelacakan Sumber (`app.js`, `profile.txt`, `waktunya.txt`)**
   - Skema data JSON (`meta` + `sourceOrigin`, `settings`, `profile` 13 kelompok: `bio` + 12 kelompok array, `coverLetter`).
   - *Data precedence*: `#data=` / `?data=` $\rightarrow$ `localStorage` $\rightarrow$ `./profile.txt`.
   - Indikator sumber akurat di Studio (`Server (./profile.txt)`, `Lokal — Berbasis ./profile.txt (Diedit)`, `Lokal — Import: <namafile>`, `Lokal — Bookmark: "<label>"`, `Tautan Berbagi`).
   - Deteksi pembaruan server menggunakan `./waktunya.txt` + *content hash* `./profile.txt` (dengan opsi mengabaikan versi tertentu) sehingga tidak terpengaruh perbedaan zona waktu atau jam perangkat.
   - `sanitizeUrl()` memvalidasi path lokal aman, mengizinkan `http:`/`https:`/`mailto:`/`tel:`/`data:image/*`, memblokir `javascript:`/`vbscript:`/`//`, dan otomatis menambahkan `https://` pada domain valid tanpa protokol (tanpa salah mengubah ID atau DOI numerik menjadi tautan).
   - Auto-backup otomatis sebelum reset/import serta batas maksimal 7 bookmark lokal (termasuk auto-bookmark saat import `.txt`).

2. **Halaman Publik `My Profile` (`index.html` & `style.css`)**
   - *Hero* menampilkan foto avatar/inisial, nama + gelar depan (`titlePrefix`) & belakang (`titleSuffix`), *headline*, `bio.summary`, meta strip kontak/LinkedIn, serta kartu ringkasan hingga 3 judul terbaru **Experience** & **Project** yang dapat diklik ke bagian terkait (bagian `#sec-bio` terpisah ditiadakan).
   - Menampilkan **Biodata Terfilter** (dari 14 kolom visibilitas) dengan tombol salin cepat untuk email/telepon, serta 12 kelompok profil tampil otomatis jika berisi item (*Education*, *Experience*, *Skill* dengan skala 0–100, *Achievement*, *Course & Training*, *Publication*, *Book*, *Language* dengan rincian 4 kemampuan bahasa, *Organization*, *Project*, *Interest*, *Social Media* dengan ikon platform berwarna), *Load More* ke *Modal Pagination* berfitur pencarian, *Lightbox* foto, *Floating ToC* + *Scrollspy*, dan *WhatsApp FAB*.

3. **Workspace `Studio` & Pop-up Modal (`studio.html` & `script.js`)**
   - Top bar Studio menyediakan akses pop-up modal **Bookmark / Snapshot (maks. 7)** dan **Backup / Restore `.txt` & Shareable Link**.
   - Navigasi workspace (*Kelola Data Profil*, *Visibilitas, Privasi & Tema*, *Resume*, *Cover Letter*) diakses melalui *Floating Panel* kanan bawah, sedangkan pemilih kelompok profil / sub-bagian settings melalui *Floating Panel* kiri bawah.
   - **Kelola Data Profil:** Form *Biodata* mendukung 2 slot gelar (`titlePrefix` & `titleSuffix`) dengan pratinjau langsung Hero, dropdown *Gender* & *Marital Status*, upload foto terkompresi, dan *signature pad*; 12 kelompok item dikelola lewat pop-up modal (`#studio-item-modal`) dengan *dirty-check* berbasis *baseline* serta auto-draft pemulihan darurat.
   - **Proteksi Bookmark:** Saat menyimpan atau menimpa Bookmark ketika form *Biodata* atau *Cover Letter* memiliki perubahan yang belum diklik Simpan, modal Bookmark menampilkan peringatan & opsi otomatis menyertakan perubahan form tersebut ke state aktif dan Bookmark.
   - **Settings:** Mengatur `itemsPerPage`, tema 4 warna (`accentColor`, `secondaryColor`, `tertiaryColor`, `quaternaryColor`, `colorMode`, `surfaceTone`), privasi `noindex`, dan tabel visibilitas 14 kolom Biodata dengan pola **Edit $\rightarrow$ Simpan / Batal** pada kartu Tema, Privasi, dan Visibilitas.
   - Setiap aksi Bookmark, Export, dan Import menampilkan animasi progres lingkaran berputar hingga status **Finish**, **Finish (Perlu Perhatian)**, atau **Failed**.

4. **Resume, Cover Letter & Ekspor PDF/DOCX**
   - Pengaturan bahasa terpisah (`resumeLang` dan `coverLetterLang`, ID/EN), 3 template Resume (*Clean Modern*, *Classic Formal ATS*, *Compact*), dan 2 template Cover Letter (*Formal Standard*, *Modern Clean*).
   - Preset isi surat ID/EN, variabel dinamis (`{{recipient}}`, `{{company}}`, `{{position}}`), pratinjau *real-time* (dengan toggle mobile), cetak A4 via `@media print`, dan ekspor `.docx` beserta gambar tanda tangan.

5. **Pemeliharaan & Daftar Perbaikan Terbuka (`bug.md`)**
   - Daftar temuan terbuka terkait template Shared Link, avatar pada Cover Letter, ekspor DOCX/Print PDF, kuota `localStorage`, SEO `studio.html`, dan dukungan offline dicatat terstruktur di `bug.md`.
