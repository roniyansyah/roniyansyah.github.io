# Flow Fase Pengembangan

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

---

## Struktur File Inti (Vanilla HTML/CSS/JS)

* `index.html` — Halaman *My Profile* publik & responsif (Hero + Ringkasan Experience/Project, Biodata, 11 bagian tampil + Publication & Book).
* `studio.html` — Halaman *Workspace*: Edit 12 Kelompok Profil (*Biodata*, *Education*, *Experience*, *Skill*, *Achievement*, *Course & Training*, *Language*, *Organization*, *Project*, *Publication*, *Book*, *Interest*, *Social Media*), *Settings*, *Resume*, *Cover Letter*, serta pop-up modal **Bookmark / Snapshot** (maks. 7) & **Backup / Restore `.txt` & Shareable Link**.
* `app.js` — State engine, migrasi & normalisasi skema (`v1.8`), pelacakan sumber data (`sourceOrigin`), sanitasi URL, kompresi gambar Canvas, *auto-backup*, manajemen maksimal 7 *bookmarks*, ekspor publik vs lengkap, dan kompresi URL `#data=`.
* `script.js` — UI/DOM controller, Hero highlights, *scrollspy*, *modal pagination*, *signature pad*, animasi progres spinner (`Memproses...` $\rightarrow$ `Finish` / `Failed`), *live preview*, dan ekspor PDF/DOCX.
* `style.css` — Styling *mobile-first*, Hero highlight cards, tema 4 warna, pop-up modal Studio, indikator progres berputar, template dokumen Resume & Cover Letter, serta `@media print` A4.
* `profile.txt` — Data awal bawaan berformat JSON (`schemaVersion: "1.8"`).

---

## Fase Pengembangan & Pemeliharaan

1. **Data Engine & Pelacakan Sumber (`app.js` & `profile.txt`)**
   - Skema data JSON (`meta` + `sourceOrigin`, `settings`, `profile` 13 kelompok/12 tampil di profil, `coverLetter`).
   - *Data precedence*: `#data=` / `?data=` $\rightarrow$ `localStorage` $\rightarrow$ `./profile.txt`.
   - Indikator sumber akurat di Studio (`Server (./profile.txt)`, `Lokal — Berbasis ./profile.txt (Diedit)`, `Lokal — Import: <namafile>`, `Lokal — Bookmark: "<label>"`, `Tautan Berbagi`).
   - Auto-backup otomatis sebelum reset/import serta batas maksimal 7 bookmark lokal (termasuk auto-bookmark saat import `.txt`).

2. **Halaman Publik `My Profile` (`index.html` & `style.css`)**
   - *Hero* menampilkan `bio.summary` beserta kartu ringkasan judul terbaru **Experience** & **Project** yang dapat diklik ke bagian terkait (bagian `#sec-bio` terpisah ditiadakan).
   - Menampilkan **Biodata Terfilter** (termasuk multi-gelar depan/belakang terpilih) serta 12 kelompok profil (termasuk **Publication**, **Book**, progress bar **Skill 0–100%**, rincian kemampuan **Language**, dan logo berwarna **Social Media**), *Load More* ke *Modal Pagination*, *Floating ToC* + *Scrollspy*, dan *WhatsApp FAB*.

3. **Workspace `Studio` & Pop-up Modal (`studio.html` & `script.js`)**
   - Top bar Studio menyediakan akses pop-up modal **Bookmark / Snapshot (maks. 7)** dan **Backup / Restore `.txt` & Shareable Link**.
   - Backup/Restore disederhanakan menjadi **Export File `.txt`** (adaptif `profile.txt` publik atau `profile-backup-full.txt`) dan **Import File `.txt`** (langsung tersimpan lokal & menjadi bookmark), disertai tautan `#data=` yang selalu tersedia langsung dengan tombol **Copy URL Link**.
   - **Kelola Data Profil:** Form *Biodata* mendukung *Multi-Professional Title*, dropdown *Gender* & *Marital Status*, dan pasangan kolom rapi; 12 kelompok item dikelola lewat pop-up modal (`#studio-item-modal`) dengan *dirty-check* berbasis *baseline* agar perubahan yang dihapus kembali tidak memicu status draf palsu.
   - Setiap aksi Bookmark, Export, dan Import menampilkan animasi progres lingkaran berputar hingga status **Finish** atau **Failed**.

4. **Resume, Cover Letter & Ekspor PDF/DOCX**
   - Template Resume (*Clean Modern*, *Classic Formal ATS*, *Compact*) dan Cover Letter (*Formal Standard*, *Modern Clean*).
   - Preset isi surat, variabel dinamis (`{{recipient}}`, `{{company}}`, `{{position}}`), cetak A4 bersih via `@media print`, dan ekspor `.docx` beserta gambar tanda tangan.
