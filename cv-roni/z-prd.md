# Product Requirements Document (PRD)

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

**Versi:** 1.2 (Final Architecture)

**Platform Target:** Web Statis (*Client-Side Only*) — GitHub Pages, responsif Desktop & Mobile.

---

## 1. Tujuan & Ringkasan Produk

Aplikasi web berbasis **HTML, CSS, dan JavaScript murni** yang berfungsi ganda:

1. **Halaman Profil & Portofolio Publik (`index.html`):** Menampilkan profil pribadi yang responsif di HP dan laptop, dengan data yang bersumber dari `profile.txt`, `localStorage`, atau URL *shareable link*.
2. **Workspace / Studio Pribadi (`studio.html`):** Ruang kerja untuk mengisi/mengedit data profil, mengatur visibilitas biodata lewat tabel 3 kolom, menyusun **Resume** dan **Cover Letter** berbasis *template* dengan ekspor **PDF & DOCX**, serta melakukan **Backup/Restore `.txt**` dan berbagi tautan.

---

## 2. Prioritas Sumber Data (*Data Precedence*)

Sistem memuat data secara berurutan sesuai prioritas berikut:

1. **URL Parameter (`?data=`):** Jika dibuka melalui *shareable link* yang terkompresi (`lz-string`), data didekompresi dan dimuat ke tampilan aktif serta memunculkan opsi **Unduh `.txt**` dan **Buka di Studio**.
2. **`localStorage` Browser:** Jika tidak ada `?data=`, memuat data hasil edit/restore pengguna di perangkat tersebut.
3. **File `profile.txt`:** Jika `localStorage` kosong, sistem mengambil data bawaan menggunakan `fetch('./profile.txt')` di repositori GitHub Pages.

---

## 3. Spesifikasi Fitur Utama

### A. Manajemen Data: Backup/Restore `.txt` & Shareable Link

* **Backup `.txt`:** Mengunduh seluruh *state* aplikasi (profil, portofolio, pengalaman, pendidikan, *settings*, dan draf *cover letter*) menjadi file `.txt` berformat JSON yang rapi.
* **Restore `.txt`:** Mengunggah file `.txt`, memvalidasi struktur JSON, menyimpan ke `localStorage`, dan memperbarui tampilan secara langsung.
* **Shareable Link + Instant Download `.txt`:**
* Tombol **Generate Shareable Link** mengompresi data JSON menjadi parameter URL (`?data=...`).
* Saat siapa pun membuka URL dengan `?data=...`, tampil *banner* notifikasi dengan tombol **"Download `.txt`"** agar penerima tautan bisa langsung mengunduh file `.txt`-nya sebagai cadangan atau *template* pribadi.



### B. Global Visibility Settings (Tabel 3 Kolom)

Tabel pengaturan yang mengontrol tampilan biodata secara seragam di **My Profile**, **Resume**, dan **Cover Letter**:

* **Kolom 1 (Biodata Item):** `Full Name`, `Date of Birth`, `Address`, `Phone`, `Gender`, `Religion`, `Marital Status`, `Nationality`, `Height/Weight`, `Email`, `Last Education`.
* **Kolom 2 (Profile & Resume):** *Checkbox* aktif/nonaktif untuk tampilan profil web dan dokumen Resume.
* **Kolom 3 (Cover Letter):** *Checkbox* aktif/nonaktif untuk bagian data pelamar pada surat lamaran.

*(Aturan: Jika sebuah item tidak dicentang, item tersebut tidak dirender pada fitur terkait).*

### C. Fitur 1: My Profile (`index.html` — Responsif)

* **Layout Mobile-First:** Nyaman diakses di layar HP maupun desktop menggunakan CSS Grid/Flexbox dan *breakpoint* responsif.
* **Bagian Halaman:**
* *Header / Navbar* dengan navigasi ringkas dan akses ke Studio.
* *Hero Section* (Nama, *Headline*, ringkasan singkat, tombol aksi).
* *Biodata Card* (otomatis terfilter sesuai pengaturan kolom *Profile & Resume*).
* *Experience & Education* serta *Portfolio Showcase* (daftar proyek, deskripsi, tautan).
* *Footer* dengan informasi pemilik dan pintasan terkait data.



### D. Fitur 2: Create Resume (`studio.html`)

* **Pemilihan Template:** Minimal 2–3 pilihan *template* tata letak (misalnya *Clean Modern*, *Classic Formal*, *Compact*).
* **Sinkronisasi Otomatis:** Mengambil data dari profil aktif dan menyaring biodata sesuai kolom *Resume* pada tabel *Settings*.
* **Ekspor Dokumen:**
* **PDF:** Cetak terformat ukuran A4 (`window.print()` + CSS `@media print`).
* **DOCX:** Menghasilkan file `.docx` menggunakan *library* CDN (`docx.js` + `FileSaver.js`).



### E. Fitur 3: Cover Letter (`studio.html`)

* **Form Lamaran Dinamis:** Input nama penerima/HRD, nama perusahaan, alamat perusahaan, posisi yang dilamar, tanggal, dan isi surat.
* **Pemilihan Template:** Minimal 2 pilihan *template* surat lamaran.
* **Sinkronisasi Otomatis:** Data pengirim menyesuaikan *Settings* pada kolom *Cover Letter*.
* **Ekspor Dokumen:** Mendukung unduhan **PDF** dan **DOCX**.

---

## 4. Kriteria Penerimaan (*Acceptance Criteria*)

* Website dapat di-*host* tanpa *backend* di GitHub Pages dan memuat `profile.txt` sebagai tampilan awal.
* Tampilan `index.html` tidak pecah atau *overflow* horizontal yang mengganggu di layar HP.
* Mengubah centang pada tabel *Settings* 3 kolom langsung menyembunyikan/menampilkan item terkait di *My Profile*, *Resume*, dan *Cover Letter*.
* File hasil *Backup `.txt*` dapat di-*restore* kembali ke browser lain dengan hasil identik.
* Membuka *Shareable Link* (`?data=...`) menampilkan profil yang dibagikan dan menyediakan tombol **Download `.txt**`.

---
