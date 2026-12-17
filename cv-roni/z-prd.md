# Product Requirements Document (PRD)

**Nama Proyek:** Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)

**Versi:** 1.8 (Current Architecture)

**Platform Target:** Web Statis (*Client-Side Only*) — GitHub Pages, responsif Desktop & Mobile.

---

## 1. Tujuan & Ringkasan Produk

Aplikasi web berbasis **HTML, CSS, dan Vanilla JavaScript murni** tanpa *backend* maupun *build step* yang berfungsi ganda:

1. **Halaman Profil & Portofolio Publik (`index.html`):** Menampilkan profil pribadi yang responsif di HP dan laptop, dengan *Hero* berisi ringkasan bio & sorotan judul *Experience* dan *Project*, *Biodata* terfilter (dari 14 kolom visibilitas), 12 kelompok profil tampil otomatis bila terisi (*Education*, *Experience*, *Skill*, *Achievement*, *Course & Training*, *Publication*, *Book*, *Language*, *Organization*, *Project*, *Interest*, *Social Media*), *Floating ToC*, *Modal Pagination* berfitur pencarian, *Lightbox* foto, *WhatsApp FAB*, Print PDF, dan Share WhatsApp.
2. **Workspace / Studio Pribadi (`studio.html`):** Ruang kerja untuk mengisi/mengedit **Biodata** & 12 bagian profil, mengunggah & mengompresi foto/tanda tangan lokal (atau menggambar tanda tangan pada *canvas pad*), mengatur visibilitas 14 kolom biodata, privasi mesin pencari (`noindex`), dan tema 4 warna, menyusun **Resume** dan **Cover Letter** (ID/EN terpisah) berbasis *template* dengan ekspor **PDF & DOCX**, serta mengelola **Bookmark / Snapshot** (pop-up modal, maksimal 7 profil) dan **Backup / Restore `.txt` & Shareable Link** (pop-up modal).

---

## 2. Prioritas Sumber Data & Pelacakan Asal (*Data Precedence & Origin*)

Sistem memuat data secara berurutan sesuai prioritas berikut dan mencatat asal data (`meta.sourceOrigin`) secara spesifik:

1. **URL Hash/Query (`#data=` atau fallback `?data=`):** Memuat profil dari tautan berbagi terkompresi (`lz-string`) serta menampilkan banner opsi **Download .txt**, **Simpan ke Perangkat**, **Lihat Profil** / **Buka di Studio**.
2. **`localStorage` Browser:** Memuat data perangkat sekaligus menampilkan asal pastinya pada status Studio:
   * `Lokal — Berbasis ./profile.txt (Diedit)`
   * `Lokal — Import: <nama-file.txt>`
   * `Lokal — Bookmark: "<label>"`
   * `Lokal — Disimpan dari Shared Link`
3. **File `./profile.txt` (+ `./waktunya.txt`):** Jika `localStorage` kosong, sistem mengambil data bawaan dari `fetch('./profile.txt')` dan mengecek penanda versi opsional `./waktunya.txt` serta *content hash* JSON, lalu menampilkan sumber `Server (./profile.txt)`.
   * Deteksi pembaruan `./profile.txt` membandingkan `serverVersion` (kombinasi isi `./waktunya.txt` / `meta.updatedAt` dan *content hash* ter-normalisasi) sehingga akurat lintas zona waktu dan kebal terhadap perbedaan jam sistem perangkat, dilengkapi opsi untuk mengabaikan versi tertentu.

---

## 3. Spesifikasi Fitur Utama

### A. Pop-up Modal Bookmark, Backup/Restore `.txt` & Shareable Link (Top Bar Studio)

* **Bookmark / Snapshot Profil (Maksimal 7 Profil):**
  * Dibuka melalui tombol top bar Studio sebagai jendela pop-up modal lengkap dengan penghitung slot `0 / 7 Terpakai`.
  * Pengguna dapat **Simpan**, **Muat**, **Timpa**, dan **Hapus** snapshot lokal.
  * **Proteksi Perubahan Belum Disimpan pada Bookmark:** Jika form *Biodata* atau *Cover Letter* memiliki ketikan yang belum diklik Simpan saat modal Bookmark dibuka, pengguna mendapat peringatan dan opsi otomatis (aktif secara default) untuk menyimpan & menyertakan perubahan form tersebut ke state aktif dan slot Bookmark.
* **Backup / Restore `.txt` (Pop-up Modal):**
  * **Export File `.txt`:** Mengunduh `profile.txt` (mode Publik / GitHub, membuang field privat & Cover Letter) atau `profile-backup-full.txt` (mode Lengkap).
  * **Import File `.txt`:** Mengimpor file JSON `.txt` ke penyimpanan lokal browser dan otomatis menambahkannya ke daftar Bookmark (dengan peringatan bila slot `7/7` sudah penuh).
* **Live Shareable Link (`#data=`):**
  * URL berbagi selalu siap & otomatis diperbarui di kotak tautan tanpa perlu tombol *Generate*; pengguna cukup menekan **Copy URL Link** atau **Buka**, dengan opsi membuang gambar Base64 agar URL tetap ringkas.
* **Animasi Status Progres:**
  * Aksi Bookmark, Export `.txt`, dan Import `.txt` menampilkan animasi lingkaran berputar (*Memproses...*) lalu menampilkan status akhir **Finish**, **Finish (Perlu Perhatian)**, atau **Failed (Gagal / Error)**.
* **Proteksi Perubahan Belum Disimpan & Pemulihan Draf (*Unsaved Guard & Auto-Draft*):**
  * Status bar Studio menampilkan badge hidup **Tersimpan di Browser** vs **Belum Disimpan**, plus penanda langsung pada form **Biodata**, **Pop-up Modal Item**, dan **Cover Letter** berbasis perbandingan *baseline* awal (jika ketikan dihapus kembali seperti semula, status otomatis kembali tersimpan).
  * Jika form sedang diubah dan belum diklik Simpan, Studio memberi konfirmasi saat *refresh*/tutup tab (`beforeunload`), menutup pop-up modal item, atau pindah kelompok profil, sekaligus menyimpan draf darurat sementara agar dapat dipulihkan jika halaman ter-refresh.
  * Saat data berasal dari Bookmark dan diedit, muncul tombol cepat **Perbarui Bookmark: [Nama]** untuk menyinkronkan ruang kerja aktif ke slot Bookmark terkait dalam 1 klik.
* **Biodata & Pop-up Modal Kelola Item:**
  * **Biodata:** Mendukung 2 slot gelar profesional (`titlePrefix` sebagai gelar depan dan `titleSuffix` sebagai gelar belakang) dengan pratinjau langsung Hero, dropdown opsional *Gender* & *Marital Status*, serta tata letak kolom rapi.
  * **Kelola 12 Kelompok Array:** Penambahan (`+ Tambah ...`) maupun penyuntingan (`Edit`) dilakukan lewat jendela pop-up modal khusus (`#studio-item-modal`) agar daftar Studio bersih, dilengkapi filter cepat dan pengurutan tahun terbaru pada bagian kronologis.
  * **Skill & Language:** *Skill* mendukung slider/angka `0–100` dengan pengisian saran label otomatis yang tetap bebas diubah manual; *Language* mempertahankan skor tes teks bebas (TOEFL/IELTS/JLPT) serta opsi centang 4 rincian kemampuan bahasa (`Speaking / Conversation`, `Listening`, `Reading`, `Writing`) skala `0–100`.
  * **Social Media:** Menampilkan logo/ikon platform berwarna (LinkedIn, GitHub, Instagram, Pinterest, YouTube, WhatsApp, TikTok, Facebook, X, Website/Portfolio) baik di Studio maupun halaman Profil.
  * **Validasi URL Aman (`sanitizeUrl`):** Menerima `http:`, `https:`, `mailto:`, `tel:`, path lokal relatif/tunggal (`./`, `../`, `/`, `assets/`, `images/`), serta `data:image/*` untuk media; memblokir `javascript:`, `vbscript:`, dan `//`; serta otomatis menambahkan `https://` pada domain valid tanpa protokol (tanpa mengganggu ID kredensial atau DOI numerik).

### B. Global Visibility Settings, Tema & Privasi

* **Tabel 3 Kolom (14 Item Biodata):** `Profile Photo / Avatar`, `Full Name`, `Nick Name`, `City of Birth`, `Place of Birth`, `Date of Birth`, `Address`, `Phone`, `Gender`, `Religion`, `Marital Status`, `Nationality`, `Height / Weight (cm / kg)`, `Email`.
* **Tema 4 Warna & Nuansa (`settings.theme`):** Kustomisasi `accentColor` (Warna 1 Utama), `secondaryColor` (Warna 2), `tertiaryColor` (Warna 3), `quaternaryColor` (Warna 4), `colorMode` (`multi` 4 warna atau `single` monokrom), `palettePreset`, dan `surfaceTone` (`cool`, `warm`, `mint`, `mist`, `contrast` yang mengatur `heroTone` terang/gelap).
* **Pengaturan Tambahan:** `itemsPerPage` (default 7), `noindex` (meta robots pada `index.html`), `resumeLang` (`id`/`en`), `coverLetterLang` (`id`/`en`), `resumeTemplate`, dan `coverLetterTemplate`. Kartu Tema, Privasi, dan Visibilitas menggunakan mode **Edit $\rightarrow$ Simpan / Batal**.

### C. Fitur 1: My Profile (`index.html` — Responsif)

* **Hero + Experience/Project Highlights:** Avatar, Nama + Gelar Depan/Belakang terfilter, *Headline*, *Bio Summary*, meta strip lokasi/email/LinkedIn, serta kartu sorotan berisi hingga 3 judul terbaru *Experience* & *Project* yang melompat langsung ke bagian terkait (tanpa mengulang bagian `#sec-bio`).
* **Biodata Terfilter & 12 Kelompok Profil:** `Education`, `Experience`, `Skill` (skala 10-segmen `0–100`), `Achievement`, `Course & Training`, `Publication`, `Book`, `Language` (plus mini bar rincian 4 kemampuan bahasa bila diisi), `Organization`, `Project`, `Interest`, `Social Media` (logo platform berwarna). Bagian yang kosong otomatis disembunyikan.

### D. Fitur 2 & 3: Create Resume & Cover Letter (`studio.html`)

* **Resume:** 3 template (*Clean Modern*, *Classic Formal ATS*, *Compact*), bahasa ID/EN independen, dengan ekspor **PDF (A4)** dan **DOCX**.
* **Cover Letter:** Form & pratinjau real-time, 2 template (*Formal Standard*, *Modern Clean*), bahasa ID/EN independen, preset draf ID/EN, variabel dinamis (`{{recipient}}`, `{{company}}`, `{{position}}`), tanda tangan, serta ekspor **PDF (A4)** dan **DOCX**.

---

## 4. Rencana Perbaikan Lanjutan

Daftar bug dan peningkatan yang belum dikerjakan (termasuk sinkronisasi template saat *Shared Link*, visibilitas avatar pada *Cover Letter*, kualitas ekspor DOCX/Print PDF, manajemen kuota `localStorage`, dan SEO `studio.html`) dicatat pada `bug.md`.
