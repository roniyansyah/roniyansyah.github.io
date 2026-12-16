# Flow Fase Pengembangan

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

---

## Fase 1: Persiapan Struktur & Data inti (`profile.txt` & State Engine)

* **Tujuan:** Menyiapkan struktur folder statis, skema data JSON, dan mekanisme pemuatan data berprioritas.
* **Langkah Kerja:**
1. Buat struktur file:
* `index.html` (Halaman *My Profile* publik & responsif)
* `studio.html` (Halaman *Workspace*: Edit Profil, *Settings* 3 kolom, *Resume*, *Cover Letter*, *Backup/Restore*, *Share Link*)
* `style.css` (Styling responsif *mobile-first*, *template* dokumen, dan `@media print`)
* `app.js` (Logika *state*, *data loader*, *filter settings*, *shareable link*, *export* TXT/PDF/DOCX)
* `profile.txt` (Data awal bawaan berformat JSON)


2. Susun skema JSON di `profile.txt` yang mencakup `settings` (11 item biodata dengan flag `profileResume` dan `coverLetter`), `biodata`, `profile` (headline, summary, experiences, educations, portfolios, skills), dan `coverLetter`.
3. Bangun fungsi `loadState()` di `app.js` dengan urutan prioritas:
* Cek URL parameter `?data=` (dekompresi via `lz-string`).
* Jika tidak ada, cek `localStorage`.
* Jika kosong, ambil dari `fetch('./profile.txt')`.




* **Hasil Fase 1:** Aplikasi mampu membaca data dari `profile.txt` atau `localStorage` tanpa *error* konsol.

---

## Fase 2: Halaman `My Profile` Responsif (`index.html` & `style.css`)

* **Tujuan:** Menghadirkan tampilan profil/portofolio publik yang rapi di HP maupun desktop serta memfilter biodata sesuai *Settings*.
* **Langkah Kerja:**
1. Bangun *layout* `index.html` dengan bagian *Navbar*, *Hero*, *Biodata*, *Experience & Education*, *Portfolio Grid*, dan *Footer*.
2. Terapkan *mobile-first CSS* (Grid/Flexbox adaptif dan *media queries* untuk layar kecil, tablet, dan desktop).
3. Buat fungsi `getFilteredBiodata(target)` yang hanya mengembalikan item biodata dengan nilai `true` pada `target` (`'profileResume'` atau `'coverLetter'`).
4. Render *My Profile* menggunakan `getFilteredBiodata('profileResume')` dan tautan menuju `studio.html`.


* **Hasil Fase 2:** Halaman profil tampil responsif di HP dan otomatis menyembunyikan item biodata yang dinonaktifkan.

---

## Fase 3: Manajemen Data `.txt` & Shareable Link + Download `.txt`

* **Tujuan:** Mengaktifkan portabilitas data penuh melalui file `.txt` dan tautan berbagi lengkap dengan fitur unduh `.txt` bagi penerima tautan.
* **Langkah Kerja:**
1. Buat fungsi `exportTxt(data, filename)` menggunakan `Blob` (`text/plain;charset=utf-8`) dan unduhan otomatis.
2. Buat fungsi `importTxt(file)` menggunakan `FileReader` untuk memvalidasi dan menyimpan data ke `localStorage`.
3. Buat fungsi `generateShareLink(data)` menggunakan `LZString.compressToEncodedURIComponent()` ke parameter `?data=`.
4. Saat parameter `?data=` terdeteksi pada halaman mana pun, tampilkan *banner* notifikasi dengan tombol **"Download `.txt`"** dan **"Buka di Studio"**.


* **Hasil Fase 3:** Pengguna dapat mem-*backup* ke `.txt`, me-*restore* `.txt`, membuat *shareable link*, dan penerima link dapat langsung mengunduh file `.txt`-nya.

---

## Fase 4: Form Edit Profil & Tabel `Settings` 3 Kolom (`studio.html`)

* **Tujuan:** Memudahkan pengisian data pribadi/portofolio serta pengaturan visibilitas biodata secara terpusat.
* **Langkah Kerja:**
1. Bangun form *input* untuk 11 item biodata, ringkasan profil, *skills*, pengalaman kerja, pendidikan, dan daftar portofolio (tambah/hapus item secara dinamis).
2. Bangun tabel **Settings** 3 kolom:
* Kolom 1: Nama item biodata (11 item sesuai urutan).
* Kolom 2: *Checkbox* **Profile & Resume**.
* Kolom 3: *Checkbox* **Cover Letter**.


3. Hubungkan setiap perubahan form dan *checkbox* agar langsung memperbarui *state* dan `localStorage`.


* **Hasil Fase 4:** Seluruh perubahan data dan centang tabel *Settings* tersimpan dan memengaruhi tampilan profil secara langsung.

---

## Fase 5: Modul `Create Resume` & `Cover Letter` + Template Switching

* **Tujuan:** Menghasilkan pratinjau dokumen lamaran yang rapi dengan pilihan *template* dan mematuhi filter tabel *Settings*.
* **Langkah Kerja:**
1. Buat area pratinjau **Resume** dengan minimal 2–3 pilihan *template* CSS dan filter biodata `getFilteredBiodata('profileResume')`.
2. Buat form detail lamaran (*recipient*, *company*, *position*, *date*, *body*) serta area pratinjau **Cover Letter** dengan minimal 2 pilihan *template* dan filter biodata `getFilteredBiodata('coverLetter')`.
3. Atur CSS pratinjau agar tetap nyaman dilihat di layar HP tanpa merusak *layout* halaman.


* **Hasil Fase 5:** Pratinjau Resume dan Cover Letter dapat berganti *template* dan otomatis menyembunyikan item biodata yang tidak dicentang.

---

## Fase 6: Export PDF & DOCX

* **Tujuan:** Menyediakan unduhan dokumen siap kirim dalam format PDF dan DOCX.
* **Langkah Kerja:**
1. Tambahkan aturan CSS `@media print` untuk mencetak area aktif (Resume atau Cover Letter) dengan proporsi kertas A4 yang bersih tanpa elemen navigasi/tombol.
2. Integrasikan `docx.js` dan `FileSaver.js` via CDN untuk menyusun dokumen `.docx` dari data dan *settings* yang aktif.
3. Uji hasil ekspor PDF dan DOCX pada masing-masing *template* Resume dan Cover Letter.


* **Hasil Fase 6:** Pengguna dapat mengunduh Resume dan Cover Letter dalam bentuk file `.pdf` maupun `.docx`.

---

## Fase 7: Pengujian End-to-End & Deployment ke GitHub Pages

* **Tujuan:** Memastikan seluruh alur berjalan tanpa *bug* di lingkungan produksi statis GitHub Pages.
* **Langkah Kerja:**
1. Uji skenario lengkap: edit data $\rightarrow$ atur *Settings* $\rightarrow$ *backup* `.txt` $\rightarrow$ *clear localStorage* $\rightarrow$ *restore* `.txt` $\rightarrow$ *generate share link* $\rightarrow$ buka link di tab/perangkat lain $\rightarrow$ klik **Download `.txt**`.
2. Uji tampilan di berbagai ukuran layar (HP *portrait*, tablet, desktop).
3. *Upload* seluruh file ke repositori GitHub dan aktifkan **GitHub Pages** (`Settings` $\rightarrow$ `Pages` $\rightarrow$ pilih *branch* utama).


* **Hasil Fase 7:** Website aktif dan dapat diakses publik di GitHub Pages dengan seluruh fitur berjalan sesuai PRD.

---