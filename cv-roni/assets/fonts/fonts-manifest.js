/**
 * fonts-manifest.js
 * Daftar font lokal di folder ./assets/fonts/ (serta fallback sistem).
 * Tambahkan file font (.woff2/.ttf) ke ./assets/fonts/, daftarkan @font-face di ./assets/fonts/fonts.css,
 * lalu tambahkan entri baru di array LOCAL_PRINT_FONTS di bawah ini agar muncul otomatis di dropdown cetak PDF.
 */
(function (global) {
  "use strict";

  global.LOCAL_PRINT_FONTS = [
    {
      id: "plus-jakarta-sans",
      label: "Plus Jakarta Sans (Local)",
      family: '"Plus Jakarta Sans", Arial, Helvetica, sans-serif'
    },
    {
      id: "inter",
      label: "Inter (Local)",
      family: '"Inter", Arial, Helvetica, sans-serif'
    },
    {
      id: "roboto",
      label: "Roboto (Local)",
      family: '"Roboto", Arial, Helvetica, sans-serif'
    },
    {
      id: "lora",
      label: "Lora Serif (Local)",
      family: '"Lora", Georgia, "Times New Roman", serif'
    },
    {
      id: "arial",
      label: "Arial (System)",
      family: "Arial, Helvetica, sans-serif"
    },
    {
      id: "calibri",
      label: "Calibri (System)",
      family: 'Calibri, "Carlito", "Segoe UI", Arial, sans-serif'
    },
    {
      id: "times",
      label: "Times New Roman (System)",
      family: '"Times New Roman", Times, serif'
    }
  ];
})(window);
