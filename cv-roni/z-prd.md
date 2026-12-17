# Product Requirements Document (PRD)

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

**Versi:** 1.8 (Current Architecture)

**Platform Target:** Web Statis (*Client-Side Only*) — GitHub Pages, responsif Desktop & Mobile.

---

## 1. Tujuan & Ringkasan Produk

Aplikasi web berbasis **HTML, CSS, dan Vanilla JavaScript murni** tanpa *backend* maupun *build step* yang berfungsi ganda:

1. **Halaman Profil & Portofolio Publik (`index.html`):** Menampilkan profil pribadi yang responsif di HP dan laptop, dengan *Hero* berisi ringkasan bio & sorotan judul *Experience* dan *Project*, *Biodata* terfilter, 12 kelompok profil *collapsible* (termasuk *Publication* & *Book*), *Floating ToC*, *Modal Pagination*, *WhatsApp FAB*, serta data bersumber dari `#data=`/`?data=`, `localStorage`, atau `./profile.txt`.
2. **Workspace / Studio Pribadi (`studio.html`):** Ruang kerja untuk mengisi/mengedit **Biodata** & 12 bagian profil, mengunggah & mengompresi foto/tanda tangan lokal (atau menggambar tanda tangan pada *canvas pad*), mengatur visibilitas 16 item biodata serta tema 4 warna, menyusun **Resume** dan **Cover Letter** (ID/EN) berbasis *template* dengan ekspor **PDF & DOCX**, serta mengelola **Bookmark / Snapshot** (pop-up modal, maksimal 7 profil) dan **Backup / Restore `.txt` & Shareable Link** (pop-up modal).

---

## 2. Prioritas Sumber Data & Pelacakan Asal (*Data Precedence & Origin*)

Sistem memuat data secara berurutan sesuai prioritas berikut dan mencatat asal data (`meta.sourceOrigin`) secara spesifik:

1. **URL Hash/Query (`#data=` atau fallback `?data=`):** Memuat profil dari tautan berbagi terkompresi (`lz-string`) serta menampilkan banner opsi **Download .txt**, **Simpan ke Perangkat**, dan **Lihat Profil**.
2. **`localStorage` Browser:** Memuat data perangkat sekaligus menampilkan asal pastinya pada status Studio:
   * `Lokal — Berbasis ./profile.txt (Diedit)`
   * `Lokal — Import: <nama-file.txt>`
   * `Lokal — Bookmark: "<label>"`
3. **File `profile.txt`:** Jika `localStorage` kosong, sistem mengambil data bawaan dari `fetch('./profile.txt')` dan menampilkan sumber `Server (./profile.txt)`.

---

## 3. Spesifikasi Fitur Utama

### A. Pop-up Modal Bookmark, Backup/Restore `.txt` & Shareable Link (Top Bar Studio)

* **Bookmark / Snapshot Profil (Maksimal 7 Profil):**
  * Dibuka melalui tombol top bar Studio sebagai jendela pop-up modal lengkap dengan penghitung slot `0 / 7 Terpakai`.
  * Pengguna dapat **Simpan**, **Muat**, **Timpa**, dan **Hapus** snapshot lokal.
* **Backup / Restore `.txt` (Pop-up Modal):**
  * **Export File `.txt`:** Mengunduh `profile.txt` (mode Publik / GitHub, membuang field privat & Cover Letter) atau `profile-backup-full.txt` (mode Lengkap).
  * **Import File `.txt`:** Mengimpor file JSON `.txt` ke penyimpanan lokal browser dan otomatis menambahkannya ke daftar Bookmark (dengan peringatan bila slot `7/7` sudah penuh).
* **Live Shareable Link (`#data=`):**
  * URL berbagi selalu siap & otomatis diperbarui di kotak tautan tanpa perlu tombol *Generate*; pengguna cukup menekan **Copy URL Link** atau **Buka**.
* **Animasi Status Progres:**
  * Aksi Bookmark, Export `.txt`, dan Import `.txt` menampilkan animasi lingkaran berputar (*Memproses...*) lalu menampilkan status akhir **Finish**, **Finish (Perlu Perhatian)**, atau **Failed (Gagal / Error)**.
* **Proteksi Perubahan Belum Disimpan & Pemulihan Draf (*Unsaved Guard & Auto-Draft*):**
  * Status bar Studio menampilkan badge hidup **Tersimpan di Browser** vs **Belum Disimpan**, plus penanda langsung pada form **Biodata**, **Pop-up Modal Item**, dan **Cover Letter** berbasis perbandingan *baseline* awal (jika ketikan dihapus kembali seperti semula, status otomatis kembali tersimpan).
  * Jika form sedang diubah dan belum diklik Simpan, Studio memberi konfirmasi saat *refresh*/tutup tab (`beforeunload`), menutup pop-up modal item, atau pindah kelompok profil, sekaligus menyimpan draf darurat sementara agar dapat dipulihkan jika halaman ter-refresh.
  * Saat data berasal dari Bookmark dan diedit, muncul tombol cepat **Perbarui Bookmark: [Nama]** untuk menyinkronkan ruang kerja aktif ke slot Bookmark terkait dalam 1 klik.
* **Biodata & Pop-up Modal Kelola Item:**
  * **Biodata:** Mendukung *Multi-Professional Title* (banyak gelar depan/Prefix & belakang/Suffix dengan centang tampil/sembunyi), dropdown opsional *Gender* & *Marital Status*, serta tata letak sejajar (`Nationality`–`Last Education`, `Phone`–`Email`, `Height`–`Weight`).
  * **Kelola 12 Kelompok Array:** Penambahan (`+ Tambah ...`) maupun penyuntingan (`Edit`) dilakukan lewat jendela pop-up modal khusus (`#studio-item-modal`) agar daftar Studio bersih.
  * **Skill & Language:** *Skill* mendukung slider/angka `0–100` dengan pengisian saran label otomatis yang tetap bebas diubah manual; *Language* mempertahankan skor tes teks bebas (TOEFL/IELTS/JLPT) serta opsi centang 4 rincian kemampuan bahasa (`Speaking / Conversation`, `Listening`, `Reading`, `Writing`) skala `0–100`.
  * **Social Media:** Menampilkan logo/ikon platform berwarna (LinkedIn, GitHub, Instagram, Pinterest, YouTube, WhatsApp, TikTok, Facebook, X, Website/Portfolio) baik di Studio maupun halaman Profil.

### B. Global Visibility Settings, Tema & Bahasa Dokumen

* **Tabel 3 Kolom (16 Item Biodata):** `Profile Photo / Avatar`, `Full Name`, `Nick Name`, `Professional Title`, `City of Birth`, `Place of Birth`, `Date of Birth`, `Address`, `Phone`, `Gender`, `Religion`, `Marital Status`, `Nationality`, `Height / Weight`, `Email`, `Last Education`.
* **Tema 4 Warna & Pengaturan Tambahan:** Kustomisasi `primaryColor`, `secondaryColor`, `tertiaryColor`, `quaternaryColor`, `heroTone`, `itemsPerPage`, `documentLang` (`id`/`en`), `showOwnerTools`, dan `noindex`.

### C. Fitur 1: My Profile (`index.html` — Responsif)

* **Hero + Experience/Project Highlights:** Avatar, Nama + Multi-Gelar terfilter, *Headline*, *Bio Summary*, kontak cepat, serta kartu sorotan berisi hingga 3 judul terbaru *Experience* & *Project* yang melompat langsung ke bagian terkait (tanpa mengulang bagian `#sec-bio`).
* **Biodata Terfilter & 12 Kelompok Profil:** `Education`, `Experience`, `Skill` (progress bar `0–100%`), `Achievement`, `Course & Training`, `Language` (plus mini bar rincian 4 kemampuan bahasa bila diisi), `Organization`, `Project`, `Publication`, `Book`, `Interest`, `Social Media` (logo platform berwarna).

### D. Fitur 2 & 3: Create Resume & Cover Letter (`studio.html`)

* **Resume:** 3 template (*Clean Modern*, *Classic Formal ATS*, *Compact*) dengan ekspor **PDF (A4)** dan **DOCX**.
* **Cover Letter:** Form & pratinjau real-time, 2 template (*Formal Standard*, *Modern Clean*), preset draf ID/EN, variabel dinamis, tanda tangan, serta ekspor **PDF (A4)** dan **DOCX**.
