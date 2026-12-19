/**
 * script.js - UI / DOM Controller & Event Binder
 * Menghubungkan ProfileApp (app.js) dengan index.html dan studio.html
 */

(function (global) {
  "use strict";

  const APP = () => global.ProfileApp;

  const SECTION_ORDER = [
    "bio",
    "education",
    "experience",
    "skill",
    "achievement",
    "courseTraining",
    "scientificPublication",
    "book",
    "language",
    "organization",
    "project",
    "interest",
    "socialMedia"
  ];

  const PROFILE_SECTION_ORDER = SECTION_ORDER.filter((key) => key !== "bio");

  const PRINT_PREFS_STORAGE_KEY = "portable_profile_builder_print_prefs_v1";

  const DEFAULT_PRINT_FONTS = [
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

  const DEFAULT_PRINT_PREFS = {
    printIncludeImages: true,
    printIncludeUrls: true,
    printFontFamily: "plus-jakarta-sans",
    printFontSizes: {
      heading: 18,
      subHeading: 11.5,
      body: 9.5,
      subBody: 8.2
    },
    printMarginMm: 12,
    printBreakMode: "auto",
    printManualBreaks: {},
    printExcludedSections: {},
    printExcludedItems: {}
  };

  const profileUiState = {
    activeTocSection: "biodata",
    modalSectionKey: null,
    modalPage: 1,
    modalSearchQuery: "",
    modalTriggerEl: null,
    lightboxTriggerEl: null,
    printTriggerEl: null,
    printIncludeImages: true,
    printIncludeUrls: true,
    printFontFamily: "plus-jakarta-sans",
    printFontSizes: {
      heading: 18,
      subHeading: 11.5,
      body: 9.5,
      subBody: 8.2
    },
    printMarginMm: 12,
    printBreakMode: "auto",
    printManualBreaks: {},
    printExcludedSections: {},
    printExcludedItems: {},
    printMobileTab: "preview",
    printExpandedCustomSections: {},
    printPrefsLoaded: false,
    isGeneratingPdf: false,
    savedPrintTitle: null
  };

  const studioUiState = {
    activeTab: "edit",
    activeGroup: "bio",
    activeSettingsSection: "items",
    activeResumeSection: "toolbar",
    editingItemId: null,
    itemFilterQuery: "",
    resumeLang: null,
    coverLetterLang: null,
    resumeTemplate: null,
    coverLetterTemplate: null,
    mobileClPreview: false,
    coverLetterDraft: null,
    forceEditorRender: false,
    activeModal: null,
    modalTriggerEl: null,
    itemsPerPageEditMode: false,
    itemsPerPageDraft: 7,
    themeEditMode: false,
    themeDraft: null,
    privacyEditMode: false,
    privacyDraft: false,
    visibilityEditMode: false,
    visibilityDraft: null,
    dirty: {
      bio: false,
      item: false,
      coverLetter: false
    },
    baselines: {
      bio: null,
      item: null,
      coverLetter: null
    },
    draftBannerDismissedSession: false,
    renamingBookmarkId: null,
    pendingImport: null,
    savedPrintTitle: null
  };

  let scrollSpyBound = false;
  let tocFadeTimer = null;
  let toastTimer = null;
  let draftDebounceTimer = null;
  let lastRenderedSignature = "";
  let confirmResolveFn = null;
  let confirmTriggerEl = null;
  let confirmPrevOverflow = "";
  const vendorScriptPromises = new Map();

  // =========================================================================
  // UTILITAS UI, KEAMANAN TEKS & NOTIFIKASI
  // =========================================================================

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(url) {
    if (APP() && typeof APP().sanitizeUrl === "function") {
      return APP().sanitizeUrl(url);
    }
    return String(url || "").trim();
  }

  function getFallbackIconPaths(iconName) {
    switch (iconName) {
      case "printer":
        return '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>';
      case "download":
        return '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>';
      case "message-circle":
        return '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>';
      case "mail":
        return '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>';
      case "map-pin":
        return '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>';
      case "phone":
        return '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>';
      case "copy":
        return '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>';
      case "chevron-right":
        return '<path d="m9 18 6-6-6-6"/>';
      case "chevron-down":
        return '<path d="m6 9 6 6 6-6"/>';
      case "list":
        return '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>';
      case "arrow-up-right":
        return '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>';
      case "scissors":
        return '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>';
      case "corner-down-right":
        return '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>';
      case "maximize-2":
        return '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>';
      default:
        return '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>';
    }
  }

  function refreshIcons(rootEl = document) {
    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons({ root: rootEl });
      return;
    }
    const scope = rootEl && typeof rootEl.querySelectorAll === "function" ? rootEl : document;
    scope.querySelectorAll("i[data-lucide]").forEach((node) => {
      const iconName = node.getAttribute("data-lucide") || "";
      const cls = node.className || "ui-icon";
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("width", "18");
      svg.setAttribute("height", "18");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("class", cls);
      svg.innerHTML = getFallbackIconPaths(iconName);
      node.replaceWith(svg);
    });
  }

  function iconTag(iconName, className = "ui-icon") {
    const safeName = escapeHtml(iconName || "circle-dot");
    return `<i data-lucide="${safeName}" class="${escapeHtml(className)}" aria-hidden="true"></i>`;
  }

  function showToast(message, isError = false) {
    const toast = document.getElementById("app-toast");
    if (!toast) return;
    toast.textContent = String(message || "");
    toast.classList.toggle("is-error", Boolean(isError));
    toast.hidden = false;

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3600);
  }

  function delayMs(ms = 420) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function normalizeVendorScriptSrc(src) {
    return String(src || "").trim().replace(/^\.\//, "");
  }

  function ensureScriptLoaded(src) {
    const cleanSrc = String(src || "").trim();
    const key = normalizeVendorScriptSrc(cleanSrc);
    if (!key) {
      return Promise.reject(new Error("Empty vendor script path."));
    }
    if (vendorScriptPromises.has(key)) {
      return vendorScriptPromises.get(key);
    }

    const existing = Array.from(document.querySelectorAll("script[src]")).find((el) => {
      const attr = el.getAttribute("src") || "";
      return normalizeVendorScriptSrc(attr) === key;
    });

    if (existing && existing.dataset.vendorLoaded === "1") {
      const done = Promise.resolve(true);
      vendorScriptPromises.set(key, done);
      return done;
    }

    const promise = new Promise((resolve, reject) => {
      const scriptEl = existing || document.createElement("script");
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        vendorScriptPromises.delete(key);
        if (!existing && scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
        reject(new Error(`Timeout memuat library lokal: ${cleanSrc}`));
      }, 15000);

      const onLoad = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        scriptEl.dataset.vendorLoaded = "1";
        resolve(true);
      };
      const onError = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        vendorScriptPromises.delete(key);
        if (!existing && scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
        reject(new Error(`Gagal memuat library lokal: ${cleanSrc}`));
      };

      scriptEl.addEventListener("load", onLoad, { once: true });
      scriptEl.addEventListener("error", onError, { once: true });
      if (!existing) {
        scriptEl.src = cleanSrc;
        scriptEl.async = true;
        (document.head || document.documentElement).appendChild(scriptEl);
      }
    });

    vendorScriptPromises.set(key, promise);
    return promise;
  }

  async function ensurePdfExportLibs() {
    if (typeof global.html2canvas === "function" && global.jspdf && typeof global.jspdf.jsPDF === "function") {
      return true;
    }
    await Promise.all([
      ensureScriptLoaded("./vendor/html2canvas.min.js"),
      ensureScriptLoaded("./vendor/jspdf.umd.min.js")
    ]);
    if (typeof global.html2canvas !== "function" || !(global.jspdf && typeof global.jspdf.jsPDF === "function")) {
      throw new Error("Library PDF (html2canvas / jsPDF) belum siap.");
    }
    return true;
  }

  async function ensureDocxExportLibs() {
    if (global.docx && typeof global.saveAs === "function") {
      return true;
    }
    await Promise.all([
      ensureScriptLoaded("./vendor/docx.umd.js"),
      ensureScriptLoaded("./vendor/FileSaver.min.js")
    ]);
    if (!global.docx || typeof global.saveAs !== "function") {
      throw new Error("Library DOCX / FileSaver tidak tersedia.");
    }
    return true;
  }

  function clampItemsPerPageDraft(rawValue, fallback = 7) {
    if (APP() && typeof APP().normalizeItemsPerPage === "function") {
      const parsed = Number.parseInt(String(rawValue ?? "").trim(), 10);
      if (!Number.isFinite(parsed)) return APP().normalizeItemsPerPage(fallback);
      return APP().normalizeItemsPerPage(parsed);
    }
    const num = Number.parseInt(String(rawValue ?? "").trim(), 10);
    if (!Number.isFinite(num)) return Math.min(100, Math.max(1, Number.parseInt(String(fallback), 10) || 7));
    return Math.min(100, Math.max(1, num));
  }

  function setProcessStatus(boxId, status, message) {
    const box = document.getElementById(boxId);
    if (!box) return;

    box.classList.remove("is-processing", "is-finish", "is-failed", "is-warning");

    if (!status) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }

    box.hidden = false;
    if (status === "processing") {
      box.classList.add("is-processing");
      box.innerHTML = `
        <span class="process-spinner" aria-hidden="true"></span>
        <div class="process-status-text">
          <strong>Memproses...</strong>
          <span>${escapeHtml(message || "Mohon tunggu sebentar.")}</span>
        </div>
      `;
      return;
    }

    if (status === "finish") {
      box.classList.add("is-finish");
      box.innerHTML = `
        <span class="process-badge-icon" aria-hidden="true">${iconTag("check-circle-2", "ui-icon")}</span>
        <div class="process-status-text">
          <strong>Finish</strong>
          <span>${escapeHtml(message || "Proses berhasil diselesaikan.")}</span>
        </div>
      `;
      refreshIcons(box);
      return;
    }

    if (status === "warning") {
      box.classList.add("is-warning");
      box.innerHTML = `
        <span class="process-badge-icon" aria-hidden="true">${iconTag("alert-triangle", "ui-icon")}</span>
        <div class="process-status-text">
          <strong>Finish (Perlu Perhatian)</strong>
          <span>${escapeHtml(message || "")}</span>
        </div>
      `;
      refreshIcons(box);
      return;
    }

    box.classList.add("is-failed");
    box.innerHTML = `
      <span class="process-badge-icon" aria-hidden="true">${iconTag("x-circle", "ui-icon")}</span>
      <div class="process-status-text">
        <strong>Failed (Gagal / Error)</strong>
        <span>${escapeHtml(message || "Terjadi kesalahan saat memproses.")}</span>
      </div>
    `;
    refreshIcons(box);
  }

  async function runAnimatedProcess(boxId, processingText, busyEls, taskFn) {
    const controls = Array.isArray(busyEls) ? busyEls.filter(Boolean) : [];
    controls.forEach((el) => {
      if ("disabled" in el) el.disabled = true;
      el.classList.add("is-busy");
    });

    setProcessStatus(boxId, "processing", processingText);

    try {
      const [result] = await Promise.all([Promise.resolve().then(taskFn), delayMs(420)]);
      if (result && result.status === "failed") {
        setProcessStatus(boxId, "failed", result.message);
        return result;
      }
      if (result && result.status === "warning") {
        setProcessStatus(boxId, "warning", result.message);
        return result;
      }
      setProcessStatus(boxId, "finish", (result && result.message) || "Proses selesai.");
      return result;
    } catch (err) {
      setProcessStatus(boxId, "failed", err && err.message ? err.message : "Error tidak diketahui.");
      return { status: "failed", message: err && err.message ? err.message : "Error tidak diketahui." };
    } finally {
      controls.forEach((el) => {
        if ("disabled" in el) el.disabled = false;
        el.classList.remove("is-busy");
      });
    }
  }

  function getInitials(name) {
    const clean = String(name || "").trim();
    if (!clean) return "CV";
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function normalizeWhatsappNumber(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) return "62" + digits.slice(1);
    return digits;
  }

  function formatTimestamp(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr);
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function formatDocumentDate(isoDateStr, lang = "id") {
    const clean = String(isoDateStr || "").trim();
    if (!clean) return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!match) return clean;
    const monthsId = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    const monthsEn = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const year = parseInt(match[1], 10);
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    if (monthIdx < 0 || monthIdx > 11) return clean;
    if (lang === "en") {
      return `${monthsEn[monthIdx]} ${day}, ${year}`;
    }
    return `${day} ${monthsId[monthIdx]} ${year}`;
  }

  function applyPlaceholders(text, cl = {}) {
    return String(text || "")
      .replace(/\{\{\s*(?:company|institution)\s*\}\}/gi, String(cl.company || ""))
      .replace(/\{\{\s*(?:position|program|target)\s*\}\}/gi, String(cl.position || ""))
      .replace(/\{\{\s*recipient\s*\}\}/gi, String(cl.recipient || ""));
  }

  async function copyTextToClipboard(text) {
    const val = String(text || "").trim();
    if (!val) return false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(val);
        return true;
      } catch (_) {
        // Fallback below
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 29, g: 78, b: 216 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function darkenHex(hex, amount = 0.16) {
    const { r, g, b } = hexToRgb(hex);
    const factor = 1 - Math.min(0.85, Math.max(0, amount));
    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n * factor))).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function getContrastOnHex(hex) {
    const { r, g, b } = hexToRgb(hex);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma > 0.62 ? "#0f172a" : "#ffffff";
  }

  const SECTION_COLOR_TONE = {
    biodata: 1,
    bio: 1,
    education: 2,
    experience: 3,
    skill: 4,
    achievement: 2,
    courseTraining: 3,
    scientificPublication: 2,
    book: 1,
    language: 4,
    organization: 2,
    project: 1,
    interest: 4,
    socialMedia: 3
  };

  const SECTION_ICON_SUGGESTIONS = {
    bio: ["user", "id-card", "contact", "smile"],
    education: ["graduation-cap", "school", "book-open", "award"],
    experience: ["briefcase", "building-2", "laptop", "layers"],
    skill: ["wrench", "cpu", "code-2", "zap"],
    achievement: ["trophy", "medal", "star", "crown"],
    courseTraining: ["award", "badge-check", "book-open-check", "compass"],
    scientificPublication: ["scroll-text", "file-text", "newspaper", "microscope"],
    book: ["book-marked", "book", "book-open", "library"],
    language: ["languages", "globe", "message-square", "speech"],
    organization: ["users", "network", "handshake", "landmark"],
    project: ["folder-git-2", "rocket", "layout-grid", "terminal"],
    interest: ["sparkles", "heart", "camera", "music"],
    socialMedia: ["share-2", "at-sign", "link", "send"]
  };

  function getSectionToneClass(sectionKey) {
    const toneNum = SECTION_COLOR_TONE[sectionKey] || 1;
    return `section-tone-${toneNum}`;
  }

  function applyThemeToDocument(state) {
    if (!APP() || typeof APP().normalizeTheme !== "function") return;
    const theme = APP().normalizeTheme(state?.settings?.theme);
    const root = document.documentElement;
    if (!root) return;

    const isSingle = theme.colorMode === "single";
    const c1 = theme.accentColor || "#1d4ed8";
    const c2 = isSingle ? c1 : theme.secondaryColor || "#0f766e";
    const c3 = isSingle ? c1 : theme.tertiaryColor || "#6d28d9";
    const c4 = isSingle ? c1 : theme.quaternaryColor || "#b45309";

    const setPaletteVars = (prefix, hex, includeContrast = false) => {
      const { r, g, b } = hexToRgb(hex);
      root.style.setProperty(`--${prefix}`, hex);
      root.style.setProperty(`--${prefix}-soft`, `rgba(${r}, ${g}, ${b}, 0.1)`);
      root.style.setProperty(`--${prefix}-border`, `rgba(${r}, ${g}, ${b}, 0.28)`);
      if (includeContrast) {
        root.style.setProperty(`--${prefix}-hover`, darkenHex(hex, 0.17));
        root.style.setProperty(`--${prefix}-contrast`, getContrastOnHex(hex));
      }
    };

    setPaletteVars("accent", c1, true);
    setPaletteVars("accent-2", c2);
    setPaletteVars("accent-3", c3);
    setPaletteVars("accent-4", c4);

    const surfaceList = APP().THEME_SURFACE_PRESETS || [];
    const surface = surfaceList.find((s) => s.key === theme.surfaceTone) || surfaceList[0] || {
      bgPage: "#f6f7f9",
      bgSubtle: "#eef1f5",
      border: "#e2e7ef",
      borderStrong: "#cbd5e1",
      heroTone: "light"
    };

    root.style.setProperty("--bg-page", surface.bgPage);
    root.style.setProperty("--bg-subtle", surface.bgSubtle);
    root.style.setProperty("--border", surface.border);
    root.style.setProperty("--border-strong", surface.borderStrong);

    if (document.body) {
      document.body.setAttribute("data-hero-tone", surface.heroTone === "contrast" ? "contrast" : "light");
    }
  }

  function setStudioFeedback(message) {
    const el = document.getElementById("studio-feedback-text");
    if (el) el.textContent = message;

    const storageErr = APP() && typeof APP().getLastStorageError === "function"
      ? APP().getLastStorageError()
      : "";
    if (storageErr) {
      showToast(storageErr, true);
    }
  }

  function ensureLocalEditPermission(actionLabel = "mengubah data") {
    if (!APP() || APP().getSourceType() !== "url") return true;
    const ok = confirm(
      `Anda sedang melihat data dari Shared Link.\n\nApakah Anda ingin mengimpor data ini ke penyimpanan lokal perangkat sebelum ${actionLabel}?`
    );
    if (!ok) {
      showToast("Perubahan dibatalkan: data Shared Link belum diimpor ke perangkat.");
      return false;
    }
    APP().saveSharedStateToDevice();
    showToast("Data Shared Link diimpor ke penyimpanan lokal perangkat.");
    return true;
  }

  function applyPageMetaAndBrand(state) {
    const metaRobots = document.getElementById("meta-robots");
    if (metaRobots) {
      const shouldNoIndex = Boolean(state?.settings?.noindex);
      metaRobots.setAttribute("content", shouldNoIndex ? "noindex, nofollow" : "index, follow");
    }

    const bio = state?.profile?.bio?.data || {};
    const brandEl = document.getElementById("nav-brand");
    if (brandEl) {
      brandEl.textContent = bio.nickName || bio.fullName || "Profile.";
    }

    const bioName = String(bio.fullName || "").trim();
    if (bioName && bioName !== "Nama Lengkap Anda") {
      const pageType = document.body.getAttribute("data-page");
      document.title =
        pageType === "studio"
          ? `Studio — ${bioName}`
          : `${bioName} — Profile & Portfolio`;
    }
  }

  // =========================================================================
  // MOBILE HAMBURGER MENU TOGGLE + ESCAPE & CLICK OUTSIDE
  // =========================================================================

  function toggleMenu(forceState = null) {
    const menuToggle = document.getElementById("menu-toggle");
    const mobileMenu = document.getElementById("mobile-menu");
    if (!menuToggle || !mobileMenu) return;

    const isCurrentlyOpen = mobileMenu.classList.contains("show");
    const shouldOpen = typeof forceState === "boolean" ? forceState : !isCurrentlyOpen;

    menuToggle.classList.toggle("active", shouldOpen);
    menuToggle.setAttribute("aria-expanded", String(shouldOpen));
    mobileMenu.classList.toggle("show", shouldOpen);
    mobileMenu.setAttribute("aria-hidden", String(!shouldOpen));
  }

  global.toggleMenu = toggleMenu;

  document.addEventListener("click", (e) => {
    const mobileMenu = document.getElementById("mobile-menu");
    const menuToggle = document.getElementById("menu-toggle");
    if (!mobileMenu || !mobileMenu.classList.contains("show")) return;
    if (!mobileMenu.contains(e.target) && !(menuToggle && menuToggle.contains(e.target))) {
      toggleMenu(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const mobileMenu = document.getElementById("mobile-menu");
      if (mobileMenu && mobileMenu.classList.contains("show")) {
        toggleMenu(false);
      }
    }
  });

  // =========================================================================
  // BANNER SHAREABLE LINK (#data= / ?data=) & NOTIFIKASI FILE/UPDATE
  // =========================================================================

  function renderSharedLinkBanner() {
    const banner = document.getElementById("shared-link-banner");
    if (!banner || !APP()) return;

    const hasShared = APP().hasSharedUrlData();
    banner.hidden = !hasShared;
    if (!hasShared) return;

    const btnDownload = document.getElementById("btn-shared-download-txt");
    const btnSaveLocal = document.getElementById("btn-shared-save-local");
    const btnStudio = document.getElementById("btn-shared-open-studio");

    if (btnDownload && !btnDownload.dataset.bound) {
      btnDownload.dataset.bound = "1";
      btnDownload.addEventListener("click", () => {
        const current = APP().getState();
        const slug = (current.profile?.bio?.data?.fullName || "shared-profile")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        APP().exportTxt(current, `${slug || "shared-profile"}.txt`, { publicOnly: true });
        showToast("Public .txt file downloaded.");
      });
    }

    if (btnSaveLocal && !btnSaveLocal.dataset.bound) {
      btnSaveLocal.dataset.bound = "1";
      btnSaveLocal.addEventListener("click", () => {
        const saved = APP().saveSharedStateToDevice();
        if (saved) {
          showToast("Profile saved to this device.");
        }
      });
    }

    if (btnStudio) {
      const hashStr = String(global.location.hash || "");
      const searchStr = String(global.location.search || "");
      btnStudio.setAttribute(
        "href",
        hashStr.includes("data=") ? `studio.html${hashStr}` : `studio.html${searchStr}`
      );
    }
  }

  function renderNoticeBanner(loadResult = {}) {
    const banner = document.getElementById("profile-notice-banner");
    const textEl = document.getElementById("profile-notice-text");
    const actionsEl = document.getElementById("profile-notice-actions");
    if (!banner || !textEl || !actionsEl) return;

    const isStudio = document.body.getAttribute("data-page") === "studio";

    if (loadResult && loadResult.error) {
      banner.hidden = false;
      textEl.textContent = loadResult.error;
      actionsEl.innerHTML = isStudio
        ? `<button type="button" id="btn-notice-open-backup" class="btn-banner btn-banner-primary">Buka Import .txt</button>`
        : `
          <label class="btn-banner btn-banner-primary notice-file-btn">
            <span>Import .txt</span>
            <input type="file" id="notice-import-txt-input" accept=".txt,application/json" aria-label="Import profile .txt file" />
          </label>
          <a href="studio.html" class="btn-banner btn-banner-outline">Open Studio</a>
        `;
      const btnOpen = document.getElementById("btn-notice-open-backup");
      if (btnOpen) {
        btnOpen.addEventListener("click", () => openStudioModal("backup", btnOpen));
      }
      const noticeFileInput = document.getElementById("notice-import-txt-input");
      if (noticeFileInput) {
        noticeFileInput.addEventListener("change", async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file || !APP()) return;
          try {
            const res = await APP().importTxt(file);
            banner.hidden = true;
            showToast(
              isStudio
                ? `Profil dimuat dari ${res.fileName}.`
                : `Loaded profile from ${res.fileName}.`
            );
          } catch (err) {
            showToast(
              err.message || (isStudio ? "Gagal mengimpor file .txt." : "Failed to import .txt file."),
              true
            );
          } finally {
            noticeFileInput.value = "";
          }
        });
      }
      return;
    }

    if (APP() && APP().getSourceType() === "localStorage" && typeof APP().checkDefaultProfileUpdate === "function") {
      APP().checkDefaultProfileUpdate().then((res) => {
        if (!res || !res.hasUpdate) return;
        banner.hidden = false;
        const versionNote = res.remoteVersionLabel ? ` (${res.remoteVersionLabel})` : "";
        textEl.textContent = isStudio
          ? `Tersedia versi lebih baru di ./profile.txt${versionNote} dibanding data lokal browser Anda.`
          : `A newer update is available in ./profile.txt${versionNote} compared to your local data.`;
        actionsEl.innerHTML = isStudio
          ? `
            <button type="button" id="btn-load-remote-profile" class="btn-banner btn-banner-primary">Muat Versi Baru</button>
            <button type="button" id="btn-dismiss-remote-update" class="btn-banner btn-banner-outline">Abaikan Versi Ini</button>
          `
          : `
            <button type="button" id="btn-load-remote-profile" class="btn-banner btn-banner-primary">Load New Version</button>
            <button type="button" id="btn-dismiss-remote-update" class="btn-banner btn-banner-outline">Dismiss This Version</button>
          `;
        const btnLoad = document.getElementById("btn-load-remote-profile");
        if (btnLoad) {
          btnLoad.addEventListener("click", () => {
            studioUiState.editingItemId = null;
            studioUiState.coverLetterDraft = null;
            studioUiState.forceEditorRender = true;
            clearFormDirty(null, true);
            APP().saveAutoBackup("before-remote-update");
            APP().setState(res.remoteState, {
              persist: true,
              source: "profile.txt",
              sourceOrigin: res.remoteState?.meta?.sourceOrigin
            });
            banner.hidden = true;
            showToast(
              isStudio
                ? "Profil diperbarui dari ./profile.txt (cadangan sebelumnya disimpan)."
                : "Profile updated from ./profile.txt (previous backup saved)."
            );
          });
        }
        const btnDismiss = document.getElementById("btn-dismiss-remote-update");
        if (btnDismiss) {
          btnDismiss.addEventListener("click", () => {
            if (typeof APP().dismissServerVersion === "function") {
              APP().dismissServerVersion(res.remoteVersion);
            }
            banner.hidden = true;
            showToast(
              isStudio
                ? "Notifikasi pembaruan versi ini diabaikan."
                : "Update notification for this version dismissed."
            );
          });
        }
      }).catch(() => {});
    }
  }

  // =========================================================================
  // RENDERER HALAMAN MY PROFILE (index.html)
  // =========================================================================

  function renderHeroHighlightsMarkup(state) {
    const expItems = Array.isArray(state.profile?.experience?.items)
      ? state.profile.experience.items
      : [];
    const projItems = Array.isArray(state.profile?.project?.items)
      ? state.profile.project.items
      : [];

    if (!expItems.length && !projItems.length) return "";

    const buildGroupCard = (targetId, iconName, labelText, items, formatter) => {
      if (!items.length) return "";
      const preview = items.slice(0, 3);
      const extraCount = items.length - preview.length;
      return `
        <div class="hero-highlight-card">
          <div class="hero-highlight-head">
            <span class="hero-highlight-label">
              ${iconTag(iconName, "ui-icon")}
              <span>${escapeHtml(labelText)}</span>
            </span>
            <a href="#${escapeHtml(targetId)}" class="hero-highlight-count" data-hero-jump="#${escapeHtml(targetId)}">${items.length}</a>
          </div>
          <ul class="hero-highlight-list">
            ${preview
              .map(
                (it) => `
                  <li>
                    <a href="#${escapeHtml(targetId)}" class="hero-highlight-link" data-hero-jump="#${escapeHtml(targetId)}">
                      <span class="hero-highlight-title">${escapeHtml(formatter(it))}</span>
                    </a>
                  </li>
                `
              )
              .join("")}
            ${
              extraCount > 0
                ? `<li class="hero-highlight-more"><a href="#${escapeHtml(targetId)}" data-hero-jump="#${escapeHtml(targetId)}">+${extraCount} more →</a></li>`
                : ""
            }
          </ul>
        </div>
      `;
    };

    const expCard = buildGroupCard(
      "sec-experience",
      state.profile?.experience?.icon || "briefcase",
      "Experience",
      expItems,
      (e) => (e.company ? `${e.role || "Role"} — ${e.company}` : e.role || "Experience")
    );

    const projCard = buildGroupCard(
      "sec-project",
      state.profile?.project?.icon || "folder-git-2",
      "Project",
      projItems,
      (p) => (p.year ? `${p.title || "Project"} (${p.year})` : p.title || "Project")
    );

    return `${expCard}${projCard}`;
  }

  function renderProfileHero(state) {
    const bio = state.profile.bio.data || {};
    const visibleName = APP().formatDisplayNameForTarget("profileResume", state);
    const displayName = visibleName || bio.nickName || "Profile";
    const headline = bio.headline || "";
    const summary = String(bio.summary || "").trim();

    const brandEl = document.getElementById("nav-brand");
    const avatarImg = document.getElementById("hero-avatar-img");
    const initialsEl = document.getElementById("hero-initials");
    const nameEl = document.getElementById("hero-name");
    const headlineEl = document.getElementById("hero-headline");
    const summaryEl = document.getElementById("hero-summary");
    const footerEl = document.getElementById("footer-text");

    if (brandEl) brandEl.textContent = bio.nickName || bio.fullName || "Profile.";

    const showAvatarSetting = APP().isBiodataVisible("avatar", "profileResume", state);
    const safeAvatarUrl = showAvatarSetting ? sanitizeUrl(bio.avatar) : "";

    if (initialsEl) {
      initialsEl.textContent = getInitials(visibleName || bio.nickName || "Profile");
    }

    if (avatarImg && initialsEl) {
      avatarImg.onload = null;
      avatarImg.onerror = null;
      avatarImg.hidden = true;
      initialsEl.hidden = false;

      if (safeAvatarUrl) {
        avatarImg.onload = () => {
          avatarImg.hidden = false;
          initialsEl.hidden = true;
        };
        avatarImg.onerror = () => {
          avatarImg.removeAttribute("src");
          avatarImg.hidden = true;
          initialsEl.hidden = false;
        };
        avatarImg.alt = `Photo of ${displayName}`;
        avatarImg.src = safeAvatarUrl;
      } else {
        avatarImg.removeAttribute("src");
      }
    }

    if (nameEl) nameEl.textContent = displayName;
    if (headlineEl) {
      headlineEl.textContent = headline;
      headlineEl.style.display = headline ? "" : "none";
    }
    if (summaryEl) {
      summaryEl.textContent = summary;
      summaryEl.style.display = summary ? "" : "none";
    }

    const heroMetaEl = document.getElementById("hero-meta-strip");
    if (heroMetaEl) {
      const metaParts = [];
      const locationVal =
        (APP().isBiodataVisible("address", "profileResume", state) && bio.address) ||
        (APP().isBiodataVisible("cityOfBirth", "profileResume", state) && bio.cityOfBirth) ||
        "";
      if (locationVal) {
        metaParts.push(`<span class="hero-meta-item">${iconTag("map-pin", "ui-icon")}<span>${escapeHtml(locationVal)}</span></span>`);
      }

      const emailVal = APP().isBiodataVisible("email", "profileResume", state) ? bio.email : "";
      const safeMail = emailVal ? sanitizeUrl(`mailto:${emailVal}`) : "";
      if (safeMail) {
        metaParts.push(`<a class="hero-meta-link" href="${escapeHtml(safeMail)}">${iconTag("mail", "ui-icon")}<span>${escapeHtml(emailVal)}</span></a>`);
      }

      const socialItems = Array.isArray(state.profile?.socialMedia?.items)
        ? state.profile.socialMedia.items
        : [];
      const activeSocials = socialItems.filter(
        (soc) => soc && soc.enabled !== false && soc.visible !== false && soc.hidden !== true && Boolean(sanitizeUrl(soc.url))
      );
      const linkedinItem = activeSocials.find((soc) =>
        String(soc.platform || "").trim().toLowerCase().includes("linkedin")
      );
      const safeLinkedinUrl = linkedinItem ? sanitizeUrl(linkedinItem.url) : "";

      if (safeLinkedinUrl) {
        metaParts.push(
          `<a class="hero-meta-linkedin-btn" href="${escapeHtml(safeLinkedinUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Visit LinkedIn"><span class="hero-linkedin-icon" aria-hidden="true">${SOCIAL_PLATFORM_META.linkedin.svg}</span><span>Visit LinkedIn</span></a>`
        );
      } else {
        const githubItem = activeSocials.find((soc) =>
          String(soc.platform || "").trim().toLowerCase().includes("github")
        );
        const websiteItem = githubItem || activeSocials.find((soc) => {
          const plat = String(soc.platform || "").trim().toLowerCase();
          return plat.includes("web") || plat.includes("portfolio") || plat.includes("site") || plat.includes("blog");
        }) || activeSocials[0];
        const fallbackSocialUrl = websiteItem ? sanitizeUrl(websiteItem.url) : "";
        if (fallbackSocialUrl) {
          const isGh = Boolean(githubItem && websiteItem === githubItem);
          const metaIcon = isGh ? SOCIAL_PLATFORM_META.github.svg : SOCIAL_PLATFORM_META.website.svg;
          const btnLabel = isGh ? "Visit GitHub" : `Visit ${websiteItem.platform || "Website"}`;
          metaParts.push(
            `<a class="hero-meta-social-btn ${isGh ? "is-github" : ""}" href="${escapeHtml(fallbackSocialUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(btnLabel)}"><span class="hero-linkedin-icon" aria-hidden="true">${metaIcon}</span><span>${escapeHtml(btnLabel)}</span></a>`
          );
        }
      }

      if (metaParts.length) {
        heroMetaEl.innerHTML = metaParts.join('<span class="meta-sep" aria-hidden="true">·</span>');
        heroMetaEl.hidden = false;
      } else {
        heroMetaEl.innerHTML = "";
        heroMetaEl.hidden = true;
      }
    }

    const highlightsEl = document.getElementById("hero-highlights");
    if (highlightsEl) {
      const markup = renderHeroHighlightsMarkup(state);
      highlightsEl.innerHTML = markup;
      highlightsEl.hidden = !markup;
      if (markup) refreshIcons(highlightsEl);
    }

    if (footerEl) {
	  const year = new Date().getFullYear();
	  const owner = bio.fullName || "Portable Profile";

	  const line1 = document.createElement("span");
	  line1.textContent = `© ${year} ${owner}`;

	  const line2 = document.createElement("span");
	  line2.textContent = "Profile, Resume & Cover Letter";

	  footerEl.replaceChildren(line1, document.createElement("br"), line2);
	}
  }

  function renderWhatsAppFab(state) {
    const fab = document.getElementById("whatsapp-fab");
    if (!fab) return;

    const bio = state.profile.bio.data || {};
    const enabled = Boolean(bio.whatsappEnabled);
    const canFallbackPhone = APP().isBiodataVisible("phone", "profileResume", state);
    const rawNumber = String(bio.whatsappNumber || "").trim() || (canFallbackPhone ? bio.phone : "");
    const waNumber = normalizeWhatsappNumber(rawNumber);

    if (!enabled || !waNumber) {
      fab.hidden = true;
      return;
    }

    const msg = String(bio.whatsappMessage || "").trim();
    const waUrl = msg
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/${waNumber}`;

    fab.href = waUrl;
    fab.hidden = false;
  }

  function renderCopyButtonHtml(value, labelText) {
    const cleanVal = String(value || "").trim();
    if (!cleanVal) return "";
    return `
      <button
        type="button"
        class="copy-inline-btn"
        data-copy-value="${escapeHtml(cleanVal)}"
        data-copy-label="${escapeHtml(labelText)}"
        aria-label="Copy ${escapeHtml(labelText)}"
        title="Copy ${escapeHtml(labelText)}"
      >
        <i data-lucide="copy" class="ui-icon" aria-hidden="true"></i>
      </button>
    `;
  }

  const BIODATA_FIELD_ICONS = {
    fullName: "user",
    nickName: "smile",
    professionalTitle: "badge-check",
    cityOfBirth: "building-2",
    placeOfBirth: "landmark",
    dateOfBirth: "calendar",
    address: "map-pin",
    phone: "phone",
    gender: "users",
    religion: "book-open",
    maritalStatus: "heart",
    nationality: "globe",
    heightWeight: "ruler",
    email: "mail",
    lastEducation: "graduation-cap"
  };

  function getBiodataFieldIcon(key) {
    return BIODATA_FIELD_ICONS[key] || "info";
  }

  const PROFILE_BIODATA_PAIRS = [
    ["fullName", "gender"],
    ["cityOfBirth", "dateOfBirth"],
    ["nationality", "address"],
    ["phone", "email"]
  ];

  const PROFILE_BIODATA_EXTRA_ORDER = [
    "nickName",
    "placeOfBirth",
    "religion",
    "maritalStatus",
    "heightWeight"
  ];

  const PROFILE_BIODATA_EXCLUDED_KEYS = new Set([
    "avatar",
    "lastEducation",
    "professionalTitle"
  ]);

  function orderProfileBiodataItems(items) {
    const byKey = new Map();
    items.forEach((item) => {
      if (item && item.key) byKey.set(item.key, item);
    });

    const ordered = [];
    const usedKeys = new Set();

    PROFILE_BIODATA_PAIRS.forEach(([leftKey, rightKey]) => {
      const leftItem = byKey.get(leftKey) || null;
      const rightItem = byKey.get(rightKey) || null;
      if (leftItem && rightItem) {
        ordered.push({ item: leftItem, spanFull: false });
        ordered.push({ item: rightItem, spanFull: false });
        usedKeys.add(leftKey);
        usedKeys.add(rightKey);
      } else if (leftItem) {
        ordered.push({ item: leftItem, spanFull: true });
        usedKeys.add(leftKey);
      } else if (rightItem) {
        ordered.push({ item: rightItem, spanFull: true });
        usedKeys.add(rightKey);
      }
    });

    PROFILE_BIODATA_EXTRA_ORDER.forEach((key) => {
      if (usedKeys.has(key)) return;
      const item = byKey.get(key);
      if (item) {
        ordered.push({ item, spanFull: false });
        usedKeys.add(key);
      }
    });

    items.forEach((item) => {
      if (!item || usedKeys.has(item.key)) return;
      ordered.push({ item, spanFull: false });
      usedKeys.add(item.key);
    });

    return ordered;
  }

  function renderProfileBiodata(state) {
    const container = document.getElementById("profile-biodata");
    const sectionEl = document.getElementById("biodata-section");
    if (!container) return;

    const filtered = APP().getFilteredBiodata("profileResume", state).filter(
      (item) => item.value !== "" && !PROFILE_BIODATA_EXCLUDED_KEYS.has(item.key)
    );

    if (sectionEl) {
      sectionEl.style.display = filtered.length ? "" : "none";
    }

    if (!filtered.length) {
      container.innerHTML = "";
      return;
    }

    const arranged = orderProfileBiodataItems(filtered);

    container.innerHTML = arranged
      .map(({ item, spanFull }) => {
        const isCopyable = item.key === "email" || item.key === "phone";
        const copyLabel = item.key === "email" ? "Email" : "Phone number";
        const fieldIcon = getBiodataFieldIcon(item.key);
        return `
          <div class="biodata-card ${isCopyable ? "has-copy-action" : ""} ${spanFull ? "full-span" : ""}" data-bio-key="${escapeHtml(item.key)}">
            <span class="biodata-label-row">
              ${iconTag(fieldIcon, "biodata-icon")}
              <span class="biodata-label">${escapeHtml(item.label)}</span>
            </span>
            <div class="biodata-value-row">
              <span class="biodata-value">${escapeHtml(item.value)}</span>
              ${isCopyable ? renderCopyButtonHtml(item.value, copyLabel) : ""}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function getSkillLevelStep(levelText) {
    const val = String(levelText || "").trim().toLowerCase();
    if (!val) return 0;
    if (/expert|ahli|master|senior|utama|5\/5|4\/4/.test(val)) return 4;
    if (/advanced|mahir|lanjutan|proficient|kuat|4\/5|3\/4/.test(val)) return 3;
    if (/intermediate|menengah|madya|3\/5|2\/4/.test(val)) return 2;
    if (/beginner|dasar|pemula|basic|novice|1\/5|2\/5|1\/4/.test(val)) return 1;
    return 0;
  }

  function suggestSkillLevelFromPercent(pctVal) {
    const num = Number(pctVal);
    if (!Number.isFinite(num)) return "";
    if (num <= 25) return "Beginner";
    if (num <= 50) return "Intermediate";
    if (num <= 75) return "Advanced";
    return "Expert";
  }

  function parseOptionalPercent(raw) {
    if (raw === "" || raw === null || raw === undefined) return null;
    const num = Number(raw);
    if (!Number.isFinite(num)) return null;
    return Math.max(0, Math.min(100, Math.round(num)));
  }

  const LANGUAGE_SUBSKILL_FIELDS = [
    { key: "speaking", label: "Speaking / Conversation" },
    { key: "listening", label: "Listening" },
    { key: "reading", label: "Reading" },
    { key: "writing", label: "Writing" }
  ];

  function getLanguageSubSkillsList(lng) {
    if (!lng || typeof lng !== "object") return [];
    return LANGUAGE_SUBSKILL_FIELDS.map((f) => {
      const pct = parseOptionalPercent(lng[f.key]);
      return pct === null ? null : { key: f.key, label: f.label, pct };
    }).filter(Boolean);
  }

  function getLanguageLevelStep(profText) {
    const val = String(profText || "").trim().toLowerCase();
    if (!val) return 0;
    if (/native|ibu|c2|bilingual/.test(val)) return 5;
    if (/fluent|fasih|lancar|c1|full professional/.test(val)) return 4;
    if (/upper|advanced|mahir|b2|professional/.test(val)) return 3;
    if (/intermediate|menengah|b1|conversational/.test(val)) return 2;
    if (/basic|dasar|elementary|beginner|pemula|a1|a2/.test(val)) return 1;
    return 0;
  }

  function renderMeterBars(filled, total, labelText) {
    if (!filled || !total) return "";
    const spans = Array.from({ length: total }, (_, idx) =>
      `<span class="meter-seg ${idx < filled ? "is-filled" : ""}"></span>`
    ).join("");
    return `<span class="level-meter" aria-hidden="true" title="${escapeHtml(labelText || "")}">${spans}</span>`;
  }

  function renderScaleMeter10(pctVal, labelText = "", compact = false) {
    const score = parseOptionalPercent(pctVal);
    if (score === null) return "";
    const blocks = Array.from({ length: 10 }, (_, idx) => {
      const fillPct = Math.max(0, Math.min(100, (score - idx * 10) * 10));
      return `<span class="meter-block"><span class="meter-block-fill" style="width:${fillPct}%"></span></span>`;
    }).join("");
    return `<div class="meter-10 ${compact ? "is-compact" : ""}" role="progressbar" aria-label="${escapeHtml(labelText)} ${score}/100" aria-valuenow="${score}" aria-valuemin="0" aria-valuemax="100">${blocks}</div>`;
  }

  const SOCIAL_PLATFORM_META = {
    linkedin: {
      label: "LinkedIn",
      color: "#0A66C2",
      bg: "#EFF6FF",
      border: "#BFDBFE",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`
    },
    github: {
      label: "GitHub",
      color: "#181717",
      bg: "#F1F5F9",
      border: "#CBD5E1",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33s1.71.11 2.5.33c1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z"/></svg>`
    },
    instagram: {
      label: "Instagram",
      color: "#E4405F",
      bg: "#FFF1F2",
      border: "#FECDD3",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z"/></svg>`
    },
    pinterest: {
      label: "Pinterest",
      color: "#E60023",
      bg: "#FEF2F2",
      border: "#FECACA",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M9.04 21.54c.96.29 1.93.46 2.96.46a10 10 0 0 0 10-10A10 10 0 0 0 12 2 10 10 0 0 0 2 12c0 4.25 2.67 7.9 6.44 9.34-.09-.78-.18-2.07 0-2.96l1.15-4.94s-.29-.58-.29-1.5c0-1.38.86-2.41 1.84-2.41.86 0 1.26.63 1.26 1.44 0 .86-.57 2.09-.86 3.27-.17.98.52 1.84 1.52 1.84 1.78 0 3.16-1.9 3.16-4.58 0-2.4-1.72-4.04-4.19-4.04-2.82 0-4.48 2.1-4.48 4.31 0 .86.28 1.73.74 2.3.09.06.09.14.06.29l-.29 1.09c0 .17-.11.23-.28.11-1.28-.56-2.02-2.38-2.02-3.85 0-3.16 2.24-6.03 6.56-6.03 3.44 0 6.12 2.47 6.12 5.75 0 3.44-2.13 6.2-5.18 6.2-.97 0-1.92-.52-2.26-1.13l-.67 2.37c-.23.86-.86 2.01-1.29 2.7z"/></svg>`
    },
    youtube: {
      label: "YouTube",
      color: "#FF0000",
      bg: "#FEF2F2",
      border: "#FECACA",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`
    },
    whatsapp: {
      label: "WhatsApp",
      color: "#25D366",
      bg: "#ECFDF5",
      border: "#A7F3D0",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.81 14.08c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.37-5.16-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38h.58c.19 0 .44-.07.69.53.24.6.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.32-.13.62.18.3.79 1.3 1.7 2.11 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.22.58.35.07.13.07.75-.17 1.43z"/></svg>`
    },
    tiktok: {
      label: "TikTok",
      color: "#EE1D52",
      bg: "#FFF1F2",
      border: "#FECDD3",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#25F4EE" d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" transform="translate(-0.7,-0.4)"/><path fill="#111111" d="M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z"/></svg>`
    },
    facebook: {
      label: "Facebook",
      color: "#1877F2",
      bg: "#EFF6FF",
      border: "#BFDBFE",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z"/></svg>`
    },
    x: {
      label: "X",
      color: "#111111",
      bg: "#F1F5F9",
      border: "#CBD5E1",
      svg: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`
    },
    website: {
      label: "Website / Portfolio",
      color: "#2563EB",
      bg: "#EFF6FF",
      border: "#BFDBFE",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`
    }
  };

  function getSocialPlatformMeta(platformRaw) {
    const clean = String(platformRaw || "").trim().toLowerCase();
    if (!clean) return SOCIAL_PLATFORM_META.website;
    if (clean.includes("linkedin")) return SOCIAL_PLATFORM_META.linkedin;
    if (clean.includes("github")) return SOCIAL_PLATFORM_META.github;
    if (clean.includes("instagram") || clean === "ig") return SOCIAL_PLATFORM_META.instagram;
    if (clean.includes("pinterest")) return SOCIAL_PLATFORM_META.pinterest;
    if (clean.includes("youtube") || clean === "yt") return SOCIAL_PLATFORM_META.youtube;
    if (clean.includes("whatsapp") || clean === "wa") return SOCIAL_PLATFORM_META.whatsapp;
    if (clean.includes("tiktok")) return SOCIAL_PLATFORM_META.tiktok;
    if (clean.includes("facebook") || clean === "fb") return SOCIAL_PLATFORM_META.facebook;
    if (clean === "x" || clean.includes("twitter")) return SOCIAL_PLATFORM_META.x;
    if (clean.includes("web") || clean.includes("portfolio") || clean.includes("site") || clean.includes("blog")) {
      return SOCIAL_PLATFORM_META.website;
    }
    return {
      ...SOCIAL_PLATFORM_META.website,
      label: String(platformRaw || "Social")
    };
  }

  function renderSocialBrandBadge(platformRaw, sizeClass = "") {
    const meta = getSocialPlatformMeta(platformRaw);
    return `
      <span
        class="social-brand-badge ${escapeHtml(sizeClass)}"
        style="color:${escapeHtml(meta.color)};background:${escapeHtml(meta.bg)};border-color:${escapeHtml(meta.border)};"
        title="${escapeHtml(platformRaw || meta.label)}"
        aria-hidden="true"
      >
        ${meta.svg}
      </span>
    `;
  }

  function renderItemPhotoButtonHtml(rawUrl, altTitle, variantClass = "") {
    const safeUrl = sanitizeUrl(rawUrl);
    if (!safeUrl) return "";
    const caption = String(altTitle || "Profile Photo").trim();
    return `
      <button
        type="button"
        class="item-media-btn ${escapeHtml(variantClass)}"
        data-lightbox-src="${escapeHtml(safeUrl)}"
        data-lightbox-title="${escapeHtml(caption)}"
        aria-label="Enlarge photo ${escapeHtml(caption)}"
        title="Click to enlarge photo"
      >
        <img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(caption)}" loading="lazy" referrerpolicy="no-referrer" />
        <span class="item-media-zoom" aria-hidden="true">${iconTag("maximize-2", "ui-icon")}</span>
      </button>
    `;
  }

  function renderSectionItemsMarkup(sectionKey, items, state) {
    if (sectionKey === "bio") {
      const bioData = state.profile.bio.data || {};
      const summary = String(bioData.summary || "").trim();
      if (summary) {
        return `<p class="group-lead bio-narrative">${escapeHtml(summary)}</p>`;
      }
      return `<p class="empty-note">Bio summary has not been added in Studio yet.</p>`;
    }

    if (!items.length) {
      const title = APP().SECTION_META[sectionKey]?.title || sectionKey;
      return `<p class="empty-note">No items added under ${escapeHtml(title)} yet.</p>`;
    }

    if (sectionKey === "education") {
      return `<div class="timeline">${items
        .map((edu, idx) => {
          const isFormal = edu.type !== "informal";
          const period = [edu.entryYear, edu.graduationYear].filter(Boolean).join(" - ");
          return `
            <article class="timeline-item ${idx === 0 ? "is-featured" : ""}">
              <div class="item-header-row">
                <h3>${escapeHtml(edu.schoolOrCampus || "")}</h3>
                <span class="badge-type">${isFormal ? "Formal" : "Informal"}</span>
              </div>
              <div class="item-meta">
                ${isFormal && edu.department ? `<span>${escapeHtml(edu.department)}</span>` : ""}
                ${period ? `<span>${escapeHtml(period)}</span>` : ""}
                ${isFormal && edu.score ? `<span>Score/GPA: ${escapeHtml(edu.score)}</span>` : ""}
              </div>
              ${edu.note ? `<p class="item-desc">${escapeHtml(edu.note)}</p>` : ""}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "experience") {
      return `<div class="timeline">${items
        .map((exp, idx) => {
          const endLabel = exp.isCurrent ? "Present" : exp.endDate || "";
          const period = [exp.startDate, endLabel].filter(Boolean).join(" - ");
          return `
            <article class="timeline-item ${idx === 0 ? "is-featured" : ""}">
              <h3>${escapeHtml(exp.role || "")}</h3>
              <div class="item-meta">
                ${exp.company ? `<strong>${escapeHtml(exp.company)}</strong>` : ""}
                ${exp.employmentType ? `<span>${escapeHtml(exp.employmentType)}</span>` : ""}
                ${period ? `<span>${escapeHtml(period)}</span>` : ""}
                ${exp.location ? `<span>${escapeHtml(exp.location)}</span>` : ""}
              </div>
              ${exp.description ? `<p class="item-desc">${escapeHtml(exp.description)}</p>` : ""}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "skill") {
      return `<div class="skills-grid">${items
        .map((sk) => {
          const pct = parseOptionalPercent(sk.percentage);
          const metaText = [sk.category, sk.level].filter(Boolean).join(" • ");
          const steps = getSkillLevelStep(sk.level);
          const fallbackScore = steps ? steps * 25 : null;
          const meterScore = pct !== null ? pct : fallbackScore;
          return `
            <div class="skill-tag ${meterScore !== null ? "has-progress" : ""}">
              <div class="skill-top-row">
                <div class="skill-main">
                  <span class="skill-name">${escapeHtml(sk.name || "")}</span>
                  ${metaText ? `<small class="skill-meta">${escapeHtml(metaText)}</small>` : ""}
                </div>
                ${pct !== null ? `<span class="skill-pct-badge">${pct}/100</span>` : ""}
              </div>
              ${meterScore !== null ? renderScaleMeter10(meterScore, sk.name || "Skill", false) : ""}
            </div>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "achievement") {
      return `<div class="card-list">${items
        .map((ach) => {
          const credUrl = sanitizeUrl(ach.credentialId);
          const newsUrl = sanitizeUrl(ach.newsUrl);
          const photoHtml = renderItemPhotoButtonHtml(ach.image, ach.title || "Achievement", "list-card-media");
          return `
            <article class="list-card ${photoHtml ? "has-media" : ""}">
              <div class="list-card-content">
                <h3>${escapeHtml(ach.title || "")}</h3>
                <div class="item-meta">
                  ${ach.issuer ? `<span>${escapeHtml(ach.issuer)}</span>` : ""}
                  ${ach.year ? `<span>${escapeHtml(ach.year)}</span>` : ""}
                </div>
                ${ach.description ? `<p class="item-desc">${escapeHtml(ach.description)}</p>` : ""}
                <div class="item-links">
                  ${
                    ach.credentialId
                      ? credUrl
                        ? `<a href="${escapeHtml(credUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Credential / Verification</a>`
                        : `<span class="badge-muted">ID: ${escapeHtml(ach.credentialId)}</span>`
                      : ""
                  }
                  ${
                    newsUrl
                      ? `<a href="${escapeHtml(newsUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">News Coverage</a>`
                      : ""
                  }
                </div>
              </div>
              ${photoHtml}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "courseTraining") {
      return `<div class="card-list">${items
        .map((crs) => {
          const photoHtml = renderItemPhotoButtonHtml(crs.image, crs.title || "Training Certificate", "list-card-media");
          return `
            <article class="list-card ${photoHtml ? "has-media" : ""}">
              <div class="list-card-content">
                <h3>${escapeHtml(crs.title || "")}</h3>
                <div class="item-meta">
                  ${crs.organizer ? `<span>${escapeHtml(crs.organizer)}</span>` : ""}
                  ${crs.year ? `<span>${escapeHtml(crs.year)}</span>` : ""}
                  ${crs.credentialId ? `<span>ID: ${escapeHtml(crs.credentialId)}</span>` : ""}
                </div>
                ${crs.note ? `<p class="item-desc">${escapeHtml(crs.note)}</p>` : ""}
              </div>
              ${photoHtml}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "scientificPublication") {
      return `<div class="card-list">${items
        .map((pub) => {
          const safeDoi = sanitizeUrl(pub.doiOrUrl);
          const photoHtml = renderItemPhotoButtonHtml(
            pub.image,
            pub.title || "Scientific Publication",
            "list-card-media"
          );
          return `
            <article class="list-card ${photoHtml ? "has-media" : ""}">
              <div class="list-card-content">
                <div class="item-header-row">
                  <h3>${escapeHtml(pub.title || "")}</h3>
                  ${pub.publicationType ? `<span class="badge-type">${escapeHtml(pub.publicationType)}</span>` : ""}
                </div>
                <div class="item-meta">
                  ${pub.authors ? `<span>${escapeHtml(pub.authors)}</span>` : ""}
                  ${pub.journalOrConference ? `<strong>${escapeHtml(pub.journalOrConference)}</strong>` : ""}
                  ${pub.year ? `<span>${escapeHtml(pub.year)}</span>` : ""}
                </div>
                ${pub.abstractOrNote ? `<p class="item-desc">${escapeHtml(pub.abstractOrNote)}</p>` : ""}
                ${
                  pub.doiOrUrl
                    ? `<div class="item-links">${
                        safeDoi
                          ? `<a href="${escapeHtml(safeDoi)}" target="_blank" rel="noopener noreferrer" class="text-link">View Publication / DOI →</a>`
                          : `<span class="badge-muted">${escapeHtml(pub.doiOrUrl)}</span>`
                      }</div>`
                    : ""
                }
              </div>
              ${photoHtml}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "book") {
      return `<div class="card-list">${items
        .map((bk) => {
          const safeUrl = sanitizeUrl(bk.url);
          const photoHtml = renderItemPhotoButtonHtml(
            bk.image,
            bk.title || "Book Cover",
            "list-card-media book-cover-media"
          );
          return `
            <article class="list-card ${photoHtml ? "has-media" : ""}">
              <div class="list-card-content">
                <div class="item-header-row">
                  <h3>${escapeHtml(bk.title || "")}</h3>
                  ${bk.role ? `<span class="badge-type">${escapeHtml(bk.role)}</span>` : ""}
                </div>
                <div class="item-meta">
                  ${bk.publisher ? `<strong>${escapeHtml(bk.publisher)}</strong>` : ""}
                  ${bk.year ? `<span>${escapeHtml(bk.year)}</span>` : ""}
                  ${bk.isbn ? `<span>ISBN: ${escapeHtml(bk.isbn)}</span>` : ""}
                </div>
                ${bk.description ? `<p class="item-desc">${escapeHtml(bk.description)}</p>` : ""}
                ${
                  safeUrl
                    ? `<div class="item-links"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">View Book →</a></div>`
                    : ""
                }
              </div>
              ${photoHtml}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "language") {
      return `<div class="language-grid">${items
        .map((lng) => {
          const testInfo = [lng.testName, lng.testScore].filter(Boolean).join(": ");
          const steps = getLanguageLevelStep(lng.proficiency);
          const subSkills = getLanguageSubSkillsList(lng);
          const metaRowHtml =
            lng.proficiency || testInfo
              ? `
                <div class="lang-meta-row">
                  ${lng.proficiency ? `<span class="lang-prof-badge">${escapeHtml(lng.proficiency)}</span>` : ""}
                  ${testInfo ? `<span class="lang-test-pill">${escapeHtml(testInfo)}</span>` : ""}
                </div>
              `
              : "";
          const breakdownHtml = subSkills.length
            ? `
              <div class="lang-breakdown-grid">
                ${subSkills
                  .map(
                    (sub) => `
                      <div class="lang-sub-item">
                        <div class="lang-sub-head">
                          <span>${escapeHtml(sub.label)}</span>
                          <strong>${sub.pct}/100</strong>
                        </div>
                        ${renderScaleMeter10(sub.pct, sub.label, true)}
                      </div>
                    `
                  )
                  .join("")}
              </div>
            `
            : "";
          return `
            <div class="language-card">
              <div class="lang-top">
                <strong class="lang-name">${escapeHtml(lng.language || "")}</strong>
                ${steps ? renderMeterBars(steps, 5, lng.proficiency) : ""}
              </div>
              ${metaRowHtml}
              ${breakdownHtml}
            </div>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "organization") {
      return `<div class="timeline">${items
        .map((org, idx) => {
          const photoHtml = renderItemPhotoButtonHtml(
            org.image,
            org.organizationName || "Organization Photo",
            "timeline-media-thumb"
          );
          return `
            <article class="timeline-item ${idx === 0 ? "is-featured" : ""}">
              <h3>${escapeHtml(org.organizationName || "")}</h3>
              <div class="item-meta">
                ${org.role ? `<strong>${escapeHtml(org.role)}</strong>` : ""}
                ${org.period ? `<span>${escapeHtml(org.period)}</span>` : ""}
              </div>
              ${org.description ? `<p class="item-desc">${escapeHtml(org.description)}</p>` : ""}
              ${photoHtml}
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "project") {
      const techList = (t) =>
        Array.isArray(t)
          ? t
          : String(t || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

      return `<div class="projects-grid">${items
        .map((prj) => {
          const safeUrl = sanitizeUrl(prj.url);
          const techs = techList(prj.techStack);
          const photoHtml = renderItemPhotoButtonHtml(
            prj.image,
            prj.title || "Project Thumbnail",
            "project-media-thumb"
          );
          return `
            <article class="project-card">
              ${photoHtml}
              <h3>${escapeHtml(prj.title || "")}</h3>
              <div class="item-meta">
                ${prj.role ? `<span>${escapeHtml(prj.role)}</span>` : ""}
                ${prj.year ? `<span>${escapeHtml(prj.year)}</span>` : ""}
              </div>
              ${prj.description ? `<p class="item-desc">${escapeHtml(prj.description)}</p>` : ""}
              ${
                techs.length
                  ? `<div class="tech-pills">${techs.map((x) => `<span class="tech-pill">${escapeHtml(x)}</span>`).join("")}</div>`
                  : ""
              }
              ${
                safeUrl
                  ? `<div class="item-links"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">View Project →</a></div>`
                  : ""
              }
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "interest") {
      return `<div class="interests-list">${items
        .map((intr) => {
          const photoHtml = renderItemPhotoButtonHtml(
            intr.image,
            intr.name || "Interest Photo",
            "interest-media-thumb"
          );
          return `
            <div class="interest-chip ${photoHtml ? "has-media" : ""}">
              ${photoHtml}
              <div class="interest-chip-body">
                <strong>${escapeHtml(intr.name || "")}</strong>
                ${intr.note ? `<span>${escapeHtml(intr.note)}</span>` : ""}
              </div>
            </div>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "socialMedia") {
      return `<div class="social-grid">${items
        .map((soc) => {
          const safeUrl = sanitizeUrl(soc.url);
          const brandBadge = renderSocialBrandBadge(soc.platform);
          if (safeUrl) {
            return `
              <a class="social-card is-interactive" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">
                <div class="social-card-left">
                  ${brandBadge}
                  <div class="social-card-text">
                    <span class="social-platform">${escapeHtml(soc.platform || "")}</span>
                    <span class="social-handle">${escapeHtml(soc.username || "")}</span>
                    <span class="social-print-url">${escapeHtml(safeUrl)}</span>
                  </div>
                </div>
                ${iconTag("arrow-up-right", "ui-icon social-arrow")}
              </a>
            `;
          }
          return `
            <div class="social-card">
              <div class="social-card-left">
                ${brandBadge}
                <div class="social-card-text">
                  <span class="social-platform">${escapeHtml(soc.platform || "")}</span>
                  <span class="social-handle">${escapeHtml(soc.username || "")}</span>
                </div>
              </div>
            </div>
          `;
        })
        .join("")}</div>`;
    }

    return "";
  }

  function isSectionVisibleOnProfile(sectionKey, state) {
    if (sectionKey === "bio") return false;
    const items = Array.isArray(state.profile?.[sectionKey]?.items) ? state.profile[sectionKey].items : [];
    return items.length > 0;
  }

  function renderSingleSectionHtml(sectionKey, state, options = {}) {
    const sec = state.profile[sectionKey];
    const meta = APP().SECTION_META[sectionKey];
    if (!sec || !meta) return "";

    if (!isSectionVisibleOnProfile(sectionKey, state)) {
      return "";
    }

    const allItems = Array.isArray(sec.items) ? sec.items : [];
    const iconName = sec.icon || meta.icon;
    const title = meta.title;
    const itemsPerPage = APP().getItemsPerPage(state);
    const printAll = Boolean(options.printAll);

    const totalCount = allItems.length;
    const visibleItems = printAll ? allItems : allItems.slice(0, itemsPerPage);
    const hasMore = !printAll && allItems.length > itemsPerPage;

    const bodyHtml = renderSectionItemsMarkup(sectionKey, visibleItems, state);

    const countBadge = `<span class="section-count-badge">${totalCount}</span>`;

    const remainingCount = Math.max(0, allItems.length - visibleItems.length);
    const loadMoreBtnHtml = hasMore
      ? `
        <div class="section-load-more-bar">
          <button
            type="button"
            class="btn-load-more-modal"
            data-open-pagination-modal="${escapeHtml(sectionKey)}"
            title="View all ${allItems.length} items (${Math.ceil(allItems.length / itemsPerPage)} pages)"
          >
            <span>Load More</span>
            <span class="load-more-count-pill">+${remainingCount} &bull; ${allItems.length}</span>
            <i data-lucide="chevron-right" class="ui-icon" aria-hidden="true"></i>
          </button>
        </div>
      `
      : "";

    const toneClass = getSectionToneClass(sectionKey);

    return `
      <section
        id="sec-${escapeHtml(sectionKey)}"
        data-profile-section="${escapeHtml(sectionKey)}"
        class="section profile-group-section ${escapeHtml(toneClass)}"
      >
        <h2 class="section-title section-title-row">
          <span class="section-title-left">
            ${iconTag(iconName, "section-icon")}
            <span>${escapeHtml(title)}</span>
          </span>
          ${countBadge}
        </h2>
        <div class="section-body-full">
          ${bodyHtml}
          ${loadMoreBtnHtml}
        </div>
      </section>
    `;
  }

  function renderProfileSections(state, options = {}) {
    const container = document.getElementById("profile-sections-container");
    if (!container) return;

    const visibleSections = PROFILE_SECTION_ORDER.filter((key) => isSectionVisibleOnProfile(key, state));
    const navLabel = `Profile (${visibleSections.length})`;
    const desktopNavLink = document.getElementById("nav-profile-sections-link");
    const mobileNavLink = document.getElementById("mobile-nav-profile-link");
    if (desktopNavLink) desktopNavLink.textContent = navLabel;
    if (mobileNavLink) mobileNavLink.textContent = navLabel;

    const hasVisibleBio = APP().getFilteredBiodata("profileResume", state).some(
      (item) => item.value !== "" && !PROFILE_BIODATA_EXCLUDED_KEYS.has(item.key)
    );

    if (!visibleSections.length && !hasVisibleBio) {
      container.innerHTML = `
        <section class="profile-empty-state" aria-label="Empty Profile">
          <h2>No Profile Sections Visible Yet</h2>
          <p>Add details in Studio or import a saved profile <code>.txt</code> file to display your profile sections here.</p>
          <div class="profile-empty-actions">
            <a href="studio.html" class="btn-primary btn-sm-action">Open Studio</a>
            <label class="btn-secondary-action btn-sm-action notice-file-btn">
              <span>Import .txt</span>
              <input type="file" id="empty-state-import-txt-input" accept=".txt,application/json" aria-label="Import profile .txt file" />
            </label>
          </div>
        </section>
      `;
      const emptyInput = document.getElementById("empty-state-import-txt-input");
      if (emptyInput) {
        emptyInput.addEventListener("change", async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file || !APP()) return;
          try {
            const res = await APP().importTxt(file);
            showToast(`Loaded profile from ${res.fileName}.`);
          } catch (err) {
            showToast(err.message || "Failed to import .txt file.", true);
          } finally {
            emptyInput.value = "";
          }
        });
      }
      refreshIcons(container);
      return;
    }

    container.innerHTML = visibleSections.map((key) => renderSingleSectionHtml(key, state, options)).join("");
    refreshIcons(container);
  }

  // =========================================================================
  // MODAL PAGINATION UNTUK "LOAD MORE" + FOCUS TRAP
  // =========================================================================

  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(
      container.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);
  }

  function filterModalItems(items, query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      if (!item || typeof item !== "object") return false;
      return Object.keys(item).some((k) => {
        if (k === "id") return false;
        const val = item[k];
        if (Array.isArray(val)) {
          return val.join(" ").toLowerCase().includes(q);
        }
        return String(val || "").toLowerCase().includes(q);
      });
    });
  }

  function buildCompactPageList(currentPage, totalPages) {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("...");
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    if (end < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  }

  function openPaginationModal(sectionKey, page = 1, triggerEl = null) {
    const modal = document.getElementById("section-pagination-modal");
    if (!modal || !APP()) return;

    profileUiState.modalTriggerEl = triggerEl || document.activeElement;
    profileUiState.modalSectionKey = sectionKey;
    profileUiState.modalPage = Math.max(1, page);
    profileUiState.modalSearchQuery = "";

    const searchInput = document.getElementById("pg-modal-search-input");
    if (searchInput) searchInput.value = "";

    renderPaginationModalContent();

    modal.hidden = false;
    document.body.style.overflow = "hidden";

    const closeBtn = document.getElementById("pg-modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closePaginationModal() {
    const modal = document.getElementById("section-pagination-modal");
    if (!modal) return;
    modal.hidden = true;
    profileUiState.modalSectionKey = null;
    profileUiState.modalSearchQuery = "";
    document.body.style.overflow = "";

    const trigger = profileUiState.modalTriggerEl;
    profileUiState.modalTriggerEl = null;
    if (trigger && typeof trigger.focus === "function") {
      trigger.focus();
    }
  }

  function renderPaginationModalContent() {
    const sectionKey = profileUiState.modalSectionKey;
    if (!sectionKey) return;

    const state = APP().getState();
    const sec = state.profile[sectionKey];
    const meta = APP().SECTION_META[sectionKey];
    if (!sec || !meta) return;

    const allItems = Array.isArray(sec.items) ? sec.items : [];
    const filteredItems = filterModalItems(allItems, profileUiState.modalSearchQuery);
    const perPage = APP().getItemsPerPage(state);
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / perPage));
    const currentPage = Math.min(Math.max(1, profileUiState.modalPage), totalPages);
    profileUiState.modalPage = currentPage;

    const startIdx = (currentPage - 1) * perPage;
    const pageItems = filteredItems.slice(startIdx, startIdx + perPage);

    const iconEl = document.getElementById("pg-modal-icon");
    const titleEl = document.getElementById("pg-modal-title");
    const subEl = document.getElementById("pg-modal-subtitle");
    const bodyEl = document.getElementById("pg-modal-body");
    const footerEl = document.getElementById("pg-modal-footer");

    if (iconEl) iconEl.innerHTML = iconTag(sec.icon || meta.icon, "section-icon");
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) {
      const fromNum = filteredItems.length ? startIdx + 1 : 0;
      const toNum = Math.min(startIdx + perPage, filteredItems.length);
      const filterSuffix = profileUiState.modalSearchQuery.trim()
        ? ` (filtered from ${allItems.length} total)`
        : "";
      subEl.textContent = `Showing ${fromNum}–${toNum} of ${filteredItems.length} items${filterSuffix} • ${perPage}/page`;
    }

    if (bodyEl) {
      if (filteredItems.length === 0 && profileUiState.modalSearchQuery.trim()) {
        bodyEl.innerHTML = `<p class="empty-note">No items matched your search for "<strong>${escapeHtml(profileUiState.modalSearchQuery.trim())}</strong>".</p>`;
      } else {
        bodyEl.innerHTML = renderSectionItemsMarkup(sectionKey, pageItems, state);
      }
      bodyEl.scrollTop = 0;
    }

    if (footerEl) {
      const pageList = buildCompactPageList(currentPage, totalPages);
      const pagesHtml = pageList.map((entry) => {
        if (entry === "...") {
          return `<span class="pg-page-ellipsis" aria-hidden="true">…</span>`;
        }
        return `<button type="button" class="pg-page-btn ${entry === currentPage ? "is-active" : ""}" data-pg-goto="${entry}">${entry}</button>`;
      });

      footerEl.innerHTML = `
        <button type="button" class="pg-nav-btn" data-pg-goto="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>← Prev</button>
        <div class="pg-page-numbers">${pagesHtml.join("")}</div>
        <button type="button" class="pg-nav-btn" data-pg-goto="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}>Next →</button>
      `;
    }

    const modalCard = document.querySelector("#section-pagination-modal .pg-modal-card");
    if (modalCard) {
      modalCard.classList.remove("section-tone-1", "section-tone-2", "section-tone-3", "section-tone-4");
      modalCard.classList.add(getSectionToneClass(sectionKey));
    }
    refreshIcons(modalCard || document);
  }

  // =========================================================================
  // FLOATING ToC KECIL HILANG-TIMBUL (MOBILE) + SCROLLSPY
  // =========================================================================

  function wakeFloatingToc() {
    const tocAside = document.getElementById("floating-toc");
    if (!tocAside) return;

    tocAside.classList.remove("is-faded");
    tocAside.classList.add("is-active-scroll");

    if (tocFadeTimer) {
      clearTimeout(tocFadeTimer);
    }

    tocFadeTimer = setTimeout(() => {
      if (!tocAside.classList.contains("is-open")) {
        tocAside.classList.remove("is-active-scroll");
        tocAside.classList.add("is-faded");
      }
    }, 2400);
  }

  function getTocEntries(state) {
    const entries = [];

    const biodataItems = APP().getFilteredBiodata("profileResume", state);
    const hasVisibleBiodata = biodataItems.some((item) => item.value !== "" && item.key !== "avatar");
    if (hasVisibleBiodata) {
      entries.push({
        key: "biodata",
        href: "#biodata-section",
        label: "Biodata",
        icon: "id-card"
      });
    }

    PROFILE_SECTION_ORDER.forEach((key) => {
      if (!isSectionVisibleOnProfile(key, state)) return;
      const meta = APP().SECTION_META[key];
      const sec = state.profile[key];
      entries.push({
        key,
        href: `#sec-${key}`,
        label: meta.title,
        icon: sec?.icon || meta.icon
      });
    });

    return entries;
  }

  function syncFloatingTocActiveUi(activeKey, entries) {
    const activeEntry = Array.isArray(entries)
      ? entries.find((item) => item.key === activeKey) || entries[0]
      : null;

    document.querySelectorAll(".toc-link").forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("data-toc-target") === activeKey);
    });

    const mobileLabelEl = document.getElementById("toc-mobile-label");
    if (mobileLabelEl) {
      const matchingLink = document.querySelector(`.toc-link[data-toc-target="${activeKey}"]`);
      const labelText =
        activeEntry?.label ||
        matchingLink?.getAttribute("data-toc-label") ||
        "Sections";
      mobileLabelEl.textContent = labelText;
    }
  }

  function renderFloatingToc(state) {
    const listEl = document.getElementById("floating-toc-list");
    if (!listEl) return;

    const entries = getTocEntries(state);
    if (!entries.some((item) => item.key === profileUiState.activeTocSection)) {
      profileUiState.activeTocSection = entries[0]?.key || "biodata";
    }

    listEl.innerHTML = entries
      .map((entry) => {
        const isActive = profileUiState.activeTocSection === entry.key;
        const linkClass = `toc-link ${isActive ? "is-active" : ""}`.trim();
        return `
          <li>
            <a
              href="${escapeHtml(entry.href)}"
              class="${linkClass}"
              data-toc-target="${escapeHtml(entry.key)}"
              data-toc-label="${escapeHtml(entry.label)}"
            >
              ${iconTag(entry.icon, "toc-icon")}
              <span>${escapeHtml(entry.label)}</span>
            </a>
          </li>
        `;
      })
      .join("");

    syncFloatingTocActiveUi(profileUiState.activeTocSection, entries);
    refreshIcons(listEl);
  }

  function updateScrollSpyHighlight() {
    const targets = [];

    const biodataEl = document.getElementById("biodata-section");
    if (biodataEl && !biodataEl.hidden && biodataEl.style.display !== "none") {
      targets.push({ key: "biodata", el: biodataEl });
    }

    document.querySelectorAll("[data-profile-section]").forEach((sec) => {
      if (sec.hidden) return;
      const key = sec.getAttribute("data-profile-section");
      if (key) targets.push({ key, el: sec });
    });

    if (!targets.length) return;

    const scrollBottom = window.innerHeight + window.scrollY;
    const docHeight = document.documentElement.scrollHeight;
    let currentKey = targets[0].key;

    if (scrollBottom >= docHeight - 24) {
      currentKey = targets[targets.length - 1].key;
    } else {
      const offset = 150;
      targets.forEach((item) => {
        const rect = item.el.getBoundingClientRect();
        if (rect.top <= offset) {
          currentKey = item.key;
        }
      });
    }

    if (profileUiState.activeTocSection !== currentKey) {
      profileUiState.activeTocSection = currentKey;
      syncFloatingTocActiveUi(currentKey);
    }
  }

  function bindProfilePageEvents() {
    const container = document.getElementById("profile-sections-container");
    if (container && !container.dataset.bound) {
      container.dataset.bound = "1";
      container.addEventListener("click", (e) => {
        const modalBtn = e.target.closest("[data-open-pagination-modal]");
        if (modalBtn) {
          const secKey = modalBtn.getAttribute("data-open-pagination-modal");
          openPaginationModal(secKey, 1, modalBtn);
        }
      });
    }

    const modalSearchInput = document.getElementById("pg-modal-search-input");
    if (modalSearchInput && !modalSearchInput.dataset.bound) {
      modalSearchInput.dataset.bound = "1";
      modalSearchInput.addEventListener("input", () => {
        profileUiState.modalSearchQuery = modalSearchInput.value || "";
        profileUiState.modalPage = 1;
        renderPaginationModalContent();
      });
    }

    const modal = document.getElementById("section-pagination-modal");
    if (modal && !modal.dataset.bound) {
      modal.dataset.bound = "1";
      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest("#pg-modal-close")) {
          closePaginationModal();
          return;
        }
        const pageBtn = e.target.closest("[data-pg-goto]");
        if (pageBtn && !pageBtn.disabled) {
          const nextPage = parseInt(pageBtn.getAttribute("data-pg-goto"), 10);
          if (Number.isFinite(nextPage)) {
            profileUiState.modalPage = nextPage;
            renderPaginationModalContent();
          }
        }
      });

      document.addEventListener("keydown", (e) => {
        if (modal.hidden) return;
        if (e.key === "Escape") {
          closePaginationModal();
          return;
        }
        if (e.key === "Tab") {
          const focusables = getFocusableElements(modal);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });
    }

    const tocAside = document.getElementById("floating-toc");
    if (tocAside && !tocAside.dataset.bound) {
      tocAside.dataset.bound = "1";

      tocAside.addEventListener("pointerdown", wakeFloatingToc);

      const tocToggleBtn = document.getElementById("toc-mobile-toggle");
      const closeFloatingToc = () => {
        tocAside.classList.remove("is-open");
        if (tocToggleBtn) tocToggleBtn.setAttribute("aria-expanded", "false");
      };

      if (tocToggleBtn) {
        tocToggleBtn.addEventListener("click", () => {
          wakeFloatingToc();
          const isOpen = tocAside.classList.toggle("is-open");
          tocToggleBtn.setAttribute("aria-expanded", String(isOpen));
        });
      }

      tocAside.addEventListener("click", (e) => {
        const link = e.target.closest("[data-toc-target]");
        if (!link) return;

        e.preventDefault();
        const targetKey = link.getAttribute("data-toc-target");
        profileUiState.activeTocSection = targetKey;
        syncFloatingTocActiveUi(targetKey);

        closeFloatingToc();
        wakeFloatingToc();

        const targetEl =
          targetKey === "biodata"
            ? document.getElementById("biodata-section")
            : document.getElementById(`sec-${targetKey}`);
        if (targetEl && typeof targetEl.scrollIntoView === "function") {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });

      document.addEventListener("click", (e) => {
        if (!tocAside.classList.contains("is-open")) return;
        if (!tocAside.contains(e.target)) {
          closeFloatingToc();
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const pgModal = document.getElementById("section-pagination-modal");
        if (pgModal && !pgModal.hidden) return;
        if (tocAside.classList.contains("is-open")) {
          closeFloatingToc();
          if (tocToggleBtn) tocToggleBtn.focus();
        }
      });
    }

    if (!scrollSpyBound) {
      scrollSpyBound = true;
      global.addEventListener(
        "scroll",
        () => {
          updateScrollSpyHighlight();
          wakeFloatingToc();
        },
        { passive: true }
      );
      wakeFloatingToc();
    }

    const openImageLightbox = (src, caption, triggerEl = null) => {
      const lightbox = document.getElementById("image-lightbox-modal");
      const imgEl = document.getElementById("lightbox-img");
      const capEl = document.getElementById("lightbox-caption");
      const closeBtn = document.getElementById("lightbox-close");
      if (!lightbox || !imgEl) return;

      profileUiState.lightboxTriggerEl = triggerEl || document.activeElement;
      imgEl.src = src;
      imgEl.alt = caption || "Photo Preview";
      if (capEl) capEl.textContent = caption || "Photo Preview";
      lightbox.hidden = false;
      document.body.style.overflow = "hidden";
      if (closeBtn) closeBtn.focus();
    };

    const closeImageLightbox = () => {
      const lightbox = document.getElementById("image-lightbox-modal");
      const imgEl = document.getElementById("lightbox-img");
      if (!lightbox || lightbox.hidden) return;
      lightbox.hidden = true;
      if (imgEl) imgEl.removeAttribute("src");
      const pgModal = document.getElementById("section-pagination-modal");
      if (!pgModal || pgModal.hidden) {
        document.body.style.overflow = "";
      }
      const trigger = profileUiState.lightboxTriggerEl;
      profileUiState.lightboxTriggerEl = null;
      if (trigger && typeof trigger.focus === "function") {
        trigger.focus();
      }
    };

    const lightboxModal = document.getElementById("image-lightbox-modal");
    if (lightboxModal && !lightboxModal.dataset.bound) {
      lightboxModal.dataset.bound = "1";
      lightboxModal.addEventListener("click", (e) => {
        if (e.target === lightboxModal || e.target.closest("#lightbox-close")) {
          closeImageLightbox();
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !lightboxModal.hidden) {
          e.stopImmediatePropagation();
          closeImageLightbox();
        }
      });
    }

    const mainContent = document.getElementById("main-content");
    if (mainContent && !mainContent.dataset.copyBound) {
      mainContent.dataset.copyBound = "1";
      mainContent.addEventListener("click", async (e) => {
        const heroJump = e.target.closest("[data-hero-jump]");
        if (heroJump) {
          const targetSel = heroJump.getAttribute("data-hero-jump");
          const targetEl = targetSel ? document.querySelector(targetSel) : null;
          if (targetEl && typeof targetEl.scrollIntoView === "function") {
            e.preventDefault();
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          return;
        }
        const lightboxBtn = e.target.closest("[data-lightbox-src]");
        if (lightboxBtn) {
          e.preventDefault();
          openImageLightbox(
            lightboxBtn.getAttribute("data-lightbox-src") || "",
            lightboxBtn.getAttribute("data-lightbox-title") || "",
            lightboxBtn
          );
          return;
        }
        const copyBtn = e.target.closest("[data-copy-value]");
        if (!copyBtn) return;
        e.preventDefault();
        e.stopPropagation();
        const val = copyBtn.getAttribute("data-copy-value") || "";
        const label = copyBtn.getAttribute("data-copy-label") || "Text";
        const ok = await copyTextToClipboard(val);
        if (ok) {
          copyBtn.classList.add("is-copied");
          setTimeout(() => copyBtn.classList.remove("is-copied"), 1400);
          showToast(`${label} copied to clipboard.`);
        } else {
          showToast("Failed to copy text.", true);
        }
      });
    }

    if (modal && !modal.dataset.lightboxBound) {
      modal.dataset.lightboxBound = "1";
      modal.addEventListener("click", (e) => {
        const lightboxBtn = e.target.closest("[data-lightbox-src]");
        if (lightboxBtn) {
          e.preventDefault();
          openImageLightbox(
            lightboxBtn.getAttribute("data-lightbox-src") || "",
            lightboxBtn.getAttribute("data-lightbox-title") || "",
            lightboxBtn
          );
        }
      });
    }

    document.querySelectorAll("[data-nav-print-pdf]").forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", () => {
        toggleMenu(false);
        openProfilePrintPreviewModal(btn);
      });
    });

    const printModal = document.getElementById("profile-print-modal");
    if (printModal && !printModal.dataset.bound) {
      printModal.dataset.bound = "1";
      printModal.addEventListener("click", (e) => {
        if (
          e.target === printModal ||
          e.target.closest("#profile-print-modal-close") ||
          e.target.closest("#btn-print-modal-cancel")
        ) {
          closeProfilePrintPreviewModal();
          return;
        }
        const mobileTabBtn = e.target.closest(".print-mobile-tab-btn[data-print-mobile-tab]");
        if (mobileTabBtn) {
          const tabName = mobileTabBtn.getAttribute("data-print-mobile-tab");
          if (tabName) {
            setPrintMobileTab(tabName);
          }
          return;
        }
        const modeSegBtn = e.target.closest(".print-mode-seg-btn[data-print-break-mode]");
        if (modeSegBtn) {
          const modeVal = modeSegBtn.getAttribute("data-print-break-mode") === "custom" ? "custom" : "auto";
          if (profileUiState.printBreakMode !== modeVal) {
            profileUiState.printBreakMode = modeVal;
            savePrintPrefs();
            if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
          } else {
            renderCustomPrintPanel(APP()?.getState());
          }
          return;
        }
        if (e.target.closest("#btn-print-modal-execute")) {
          triggerPrintDialog();
          return;
        }
        if (e.target.closest("#btn-print-modal-download-pdf")) {
          downloadProfilePdfDirect();
          return;
        }
        const breakBtn = e.target.closest(".a4-section-break-btn[data-break-section], .print-custom-break-pill[data-custom-break]");
        if (breakBtn) {
          const secKey = breakBtn.getAttribute("data-break-section") || breakBtn.getAttribute("data-custom-break");
          if (secKey && APP()) {
            const nextBreak = !Boolean(profileUiState.printManualBreaks[secKey]);
            if (nextBreak) {
              profileUiState.printManualBreaks[secKey] = true;
            } else {
              delete profileUiState.printManualBreaks[secKey];
            }
            savePrintPrefs();
            const scrollEl = document.getElementById("profile-print-preview-scroll");
            const prevScrollTop = scrollEl ? scrollEl.scrollTop : 0;
            updateProfilePrintPreviewAndSubtitle(APP().getState());
            if (scrollEl) scrollEl.scrollTop = prevScrollTop;
          }
          return;
        }
        const expandBtn = e.target.closest(".print-custom-expand-btn[data-custom-expand]");
        if (expandBtn) {
          const secKey = expandBtn.getAttribute("data-custom-expand");
          if (secKey && APP()) {
            profileUiState.printExpandedCustomSections[secKey] = !Boolean(
              profileUiState.printExpandedCustomSections[secKey]
            );
            renderCustomPrintPanel(APP().getState());
          }
          return;
        }
        if (e.target.closest("#btn-print-custom-select-all") && APP()) {
          profileUiState.printExcludedSections = {};
          profileUiState.printExcludedItems = {};
          savePrintPrefs();
          updateProfilePrintPreviewAndSubtitle(APP().getState());
          return;
        }
        if (e.target.closest("#btn-print-custom-clear-all") && APP()) {
          const catalog = getCustomPrintCatalog(APP().getState());
          const excluded = {};
          catalog.forEach((sec) => {
            excluded[sec.key] = true;
          });
          profileUiState.printExcludedSections = excluded;
          savePrintPrefs();
          updateProfilePrintPreviewAndSubtitle(APP().getState());
          return;
        }
      });

      const customListEl = document.getElementById("print-custom-list");
      if (customListEl) {
        customListEl.addEventListener("change", (e) => {
          if (!APP()) return;
          const secCheck = e.target.closest("input[data-custom-sec-check]");
          if (secCheck) {
            const secKey = secCheck.getAttribute("data-custom-sec-check");
            if (secKey) {
              if (secCheck.checked) {
                delete profileUiState.printExcludedSections[secKey];
                delete profileUiState.printExcludedItems[secKey];
              } else {
                profileUiState.printExcludedSections[secKey] = true;
              }
              savePrintPrefs();
              updateProfilePrintPreviewAndSubtitle(APP().getState());
            }
            return;
          }
          const itemCheck = e.target.closest("input[data-custom-item-check]");
          if (itemCheck) {
            const secKey = itemCheck.getAttribute("data-sec-key");
            const itemId = itemCheck.getAttribute("data-item-id");
            if (secKey && itemId) {
              if (!profileUiState.printExcludedItems[secKey]) {
                profileUiState.printExcludedItems[secKey] = {};
              }
              if (itemCheck.checked) {
                delete profileUiState.printExcludedItems[secKey][itemId];
                delete profileUiState.printExcludedSections[secKey];
              } else {
                const catalogSec = getCustomPrintCatalog(APP().getState()).find((s) => s.key === secKey);
                if (profileUiState.printExcludedSections[secKey] && catalogSec) {
                  catalogSec.items.forEach((it) => {
                    if (it.id !== itemId) {
                      profileUiState.printExcludedItems[secKey][it.id] = true;
                    }
                  });
                }
                profileUiState.printExcludedItems[secKey][itemId] = true;
                if (catalogSec) {
                  const remaining = catalogSec.items.filter(
                    (it) => !profileUiState.printExcludedItems[secKey][it.id]
                  );
                  if (remaining.length === 0) {
                    profileUiState.printExcludedSections[secKey] = true;
                  }
                }
              }
              savePrintPrefs();
              updateProfilePrintPreviewAndSubtitle(APP().getState());
            }
          }
        });
      }

      const optFont = document.getElementById("print-opt-font");
      if (optFont) {
        optFont.addEventListener("change", () => {
          profileUiState.printFontFamily = resolveValidPrintFontId(optFont.value);
          savePrintPrefs();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
        });
      }

      const bindPrintNumberField = (elId, { min, max, fallback, isFloat, onApply }) => {
        const el = document.getElementById(elId);
        if (!el) return;
        const parseRaw = (raw) => (isFloat ? Number.parseFloat(raw) : Number.parseInt(raw, 10));
        el.addEventListener("input", () => {
          const val = parseRaw(el.value);
          if (Number.isFinite(val) && val >= min && val <= max) {
            onApply(val);
            savePrintPrefs();
            if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
          }
        });
        const commitValue = () => {
          let val = parseRaw(el.value);
          if (!Number.isFinite(val)) val = fallback;
          val = Math.min(max, Math.max(min, val));
          el.value = String(val);
          onApply(val);
          savePrintPrefs();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
        };
        el.addEventListener("change", commitValue);
        el.addEventListener("blur", commitValue);
      };

      bindPrintNumberField("print-opt-margin", {
        min: 4,
        max: 35,
        fallback: 12,
        isFloat: false,
        onApply: (v) => {
          profileUiState.printMarginMm = v;
        }
      });

      bindPrintNumberField("print-opt-fs-heading", {
        min: 10,
        max: 36,
        fallback: 18,
        isFloat: true,
        onApply: (v) => {
          profileUiState.printFontSizes.heading = v;
        }
      });

      bindPrintNumberField("print-opt-fs-subheading", {
        min: 8,
        max: 24,
        fallback: 11.5,
        isFloat: true,
        onApply: (v) => {
          profileUiState.printFontSizes.subHeading = v;
        }
      });

      bindPrintNumberField("print-opt-fs-body", {
        min: 7,
        max: 18,
        fallback: 9.5,
        isFloat: true,
        onApply: (v) => {
          profileUiState.printFontSizes.body = v;
        }
      });

      bindPrintNumberField("print-opt-fs-subbody", {
        min: 6,
        max: 15,
        fallback: 8.2,
        isFloat: true,
        onApply: (v) => {
          profileUiState.printFontSizes.subBody = v;
        }
      });

      const optImages = document.getElementById("print-opt-images");
      if (optImages) {
        optImages.addEventListener("change", () => {
          profileUiState.printIncludeImages = Boolean(optImages.checked);
          savePrintPrefs();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
        });
      }

      const optUrls = document.getElementById("print-opt-urls");
      if (optUrls) {
        optUrls.addEventListener("change", () => {
          profileUiState.printIncludeUrls = Boolean(optUrls.checked);
          savePrintPrefs();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
        });
      }

      const resetBreaksBtn = document.getElementById("btn-print-reset-breaks");
      if (resetBreaksBtn) {
        resetBreaksBtn.addEventListener("click", () => {
          profileUiState.printManualBreaks = {};
          savePrintPrefs();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
        });
      }

      const resetAllBtn = document.getElementById("btn-print-reset-all");
      if (resetAllBtn) {
        resetAllBtn.addEventListener("click", () => {
          resetPrintPrefs();
          syncPrintControlsFromState();
          if (APP()) updateProfilePrintPreviewAndSubtitle(APP().getState());
          showToast("Print settings reset to defaults.");
        });
      }

      if (!global.__pgA4PreviewResizeBound) {
        global.__pgA4PreviewResizeBound = true;
        let resizeRaf = 0;
        global.addEventListener("resize", () => {
          if (printModal.hidden) return;
          if (resizeRaf) cancelAnimationFrame(resizeRaf);
          resizeRaf = requestAnimationFrame(() => {
            resizeRaf = 0;
            fitA4PreviewPagesToViewport();
          });
        });
      }

      document.addEventListener("keydown", (e) => {
        if (printModal.hidden) return;
        if (e.key === "Escape") {
          e.stopImmediatePropagation();
          closeProfilePrintPreviewModal();
          return;
        }
        if (e.key === "Tab") {
          const focusables = getFocusableElements(printModal);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });
    }

    document.querySelectorAll("[data-nav-share-wa]").forEach((link) => {
      if (link.dataset.bound) return;
      link.dataset.bound = "1";
      link.addEventListener("click", () => {
        updateNavWhatsappShareLinks();
        toggleMenu(false);
      });
    });
  }

  const A4_PAGE_WIDTH_PX = 794;
  const A4_PAGE_HEIGHT_PX = 1123;
  const A4_MM_TO_PX = 3.7795275591;

  function getAvailablePrintFonts() {
    if (Array.isArray(global.LOCAL_PRINT_FONTS) && global.LOCAL_PRINT_FONTS.length) {
      return global.LOCAL_PRINT_FONTS;
    }
    return DEFAULT_PRINT_FONTS;
  }

  function resolveValidPrintFontId(candidateId) {
    const fonts = getAvailablePrintFonts();
    const matched = fonts.find((f) => f && f.id === candidateId);
    if (matched) return matched.id;
    return fonts[0]?.id || "plus-jakarta-sans";
  }

  function getPrintFontStack(fontKey) {
    const fonts = getAvailablePrintFonts();
    const found = fonts.find((f) => f && f.id === fontKey);
    return found ? found.family : fonts[0]?.family || DEFAULT_PRINT_FONTS[0].family;
  }

  function getPrintFontLabel(fontKey) {
    const fonts = getAvailablePrintFonts();
    const found = fonts.find((f) => f && f.id === fontKey);
    return found ? found.label : fonts[0]?.label || "Plus Jakarta Sans";
  }

  function populatePrintFontSelect() {
    const optFont = document.getElementById("print-opt-font");
    if (!optFont) return;
    const fonts = getAvailablePrintFonts();
    const currentId = resolveValidPrintFontId(profileUiState.printFontFamily);
    optFont.innerHTML = fonts
      .map((f) => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.label)}</option>`)
      .join("");
    optFont.value = currentId;
  }

  function loadPrintPrefs() {
    if (profileUiState.printPrefsLoaded) return;
    profileUiState.printPrefsLoaded = true;
    try {
      const raw = global.localStorage ? global.localStorage.getItem(PRINT_PREFS_STORAGE_KEY) : null;
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;

      if (typeof parsed.printIncludeImages === "boolean") {
        profileUiState.printIncludeImages = parsed.printIncludeImages;
      }
      if (typeof parsed.printIncludeUrls === "boolean") {
        profileUiState.printIncludeUrls = parsed.printIncludeUrls;
      }
      if (typeof parsed.printFontFamily === "string") {
        profileUiState.printFontFamily = resolveValidPrintFontId(parsed.printFontFamily);
      }
      if (Number.isFinite(Number(parsed.printMarginMm))) {
        profileUiState.printMarginMm = Math.min(35, Math.max(4, Math.round(Number(parsed.printMarginMm))));
      }
      if (parsed.printFontSizes && typeof parsed.printFontSizes === "object") {
        const fs = parsed.printFontSizes;
        if (Number.isFinite(Number(fs.heading))) {
          profileUiState.printFontSizes.heading = Math.min(36, Math.max(10, Number(fs.heading)));
        }
        if (Number.isFinite(Number(fs.subHeading))) {
          profileUiState.printFontSizes.subHeading = Math.min(24, Math.max(8, Number(fs.subHeading)));
        }
        if (Number.isFinite(Number(fs.body))) {
          profileUiState.printFontSizes.body = Math.min(18, Math.max(7, Number(fs.body)));
        }
        if (Number.isFinite(Number(fs.subBody))) {
          profileUiState.printFontSizes.subBody = Math.min(15, Math.max(6, Number(fs.subBody)));
        }
      }
      if (parsed.printBreakMode === "custom" || parsed.printBreakMode === "auto") {
        profileUiState.printBreakMode = parsed.printBreakMode;
      }
      if (parsed.printManualBreaks && typeof parsed.printManualBreaks === "object" && !Array.isArray(parsed.printManualBreaks)) {
        profileUiState.printManualBreaks = { ...parsed.printManualBreaks };
      }
      if (parsed.printExcludedSections && typeof parsed.printExcludedSections === "object" && !Array.isArray(parsed.printExcludedSections)) {
        profileUiState.printExcludedSections = { ...parsed.printExcludedSections };
      }
      if (parsed.printExcludedItems && typeof parsed.printExcludedItems === "object" && !Array.isArray(parsed.printExcludedItems)) {
        profileUiState.printExcludedItems = { ...parsed.printExcludedItems };
      }
    } catch (_) {
      // Ignore corrupted localStorage print preferences
    }
  }

  function savePrintPrefs() {
    try {
      if (!global.localStorage) return;
      const payload = {
        printIncludeImages: Boolean(profileUiState.printIncludeImages),
        printIncludeUrls: Boolean(profileUiState.printIncludeUrls),
        printFontFamily: resolveValidPrintFontId(profileUiState.printFontFamily),
        printFontSizes: { ...profileUiState.printFontSizes },
        printMarginMm: profileUiState.printMarginMm,
        printBreakMode: profileUiState.printBreakMode,
        printManualBreaks: { ...(profileUiState.printManualBreaks || {}) },
        printExcludedSections: { ...(profileUiState.printExcludedSections || {}) },
        printExcludedItems: { ...(profileUiState.printExcludedItems || {}) }
      };
      global.localStorage.setItem(PRINT_PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function resetPrintPrefs() {
    profileUiState.printIncludeImages = DEFAULT_PRINT_PREFS.printIncludeImages;
    profileUiState.printIncludeUrls = DEFAULT_PRINT_PREFS.printIncludeUrls;
    profileUiState.printFontFamily = resolveValidPrintFontId(DEFAULT_PRINT_PREFS.printFontFamily);
    profileUiState.printFontSizes = { ...DEFAULT_PRINT_PREFS.printFontSizes };
    profileUiState.printMarginMm = DEFAULT_PRINT_PREFS.printMarginMm;
    profileUiState.printBreakMode = DEFAULT_PRINT_PREFS.printBreakMode;
    profileUiState.printManualBreaks = {};
    profileUiState.printExcludedSections = {};
    profileUiState.printExcludedItems = {};
    profileUiState.printExpandedCustomSections = {};
    try {
      if (global.localStorage) {
        global.localStorage.removeItem(PRINT_PREFS_STORAGE_KEY);
      }
    } catch (_) {
      // Ignore
    }
  }

  function syncPrintControlsFromState() {
    populatePrintFontSelect();
    const optFont = document.getElementById("print-opt-font");
    const optMargin = document.getElementById("print-opt-margin");
    const optFsHeading = document.getElementById("print-opt-fs-heading");
    const optFsSubHeading = document.getElementById("print-opt-fs-subheading");
    const optFsBody = document.getElementById("print-opt-fs-body");
    const optFsSubBody = document.getElementById("print-opt-fs-subbody");
    const optImages = document.getElementById("print-opt-images");
    const optUrls = document.getElementById("print-opt-urls");

    profileUiState.printFontFamily = resolveValidPrintFontId(profileUiState.printFontFamily);
    if (optFont) optFont.value = profileUiState.printFontFamily;
    if (optMargin) optMargin.value = String(profileUiState.printMarginMm);
    if (optFsHeading) optFsHeading.value = String(profileUiState.printFontSizes.heading);
    if (optFsSubHeading) optFsSubHeading.value = String(profileUiState.printFontSizes.subHeading);
    if (optFsBody) optFsBody.value = String(profileUiState.printFontSizes.body);
    if (optFsSubBody) optFsSubBody.value = String(profileUiState.printFontSizes.subBody);
    if (optImages) optImages.checked = Boolean(profileUiState.printIncludeImages);
    if (optUrls) optUrls.checked = Boolean(profileUiState.printIncludeUrls);
  }

  function applyPrintTypographyVars(el) {
    if (!el) return;
    const fs = profileUiState.printFontSizes || {};
    el.style.setProperty("--print-font-family", getPrintFontStack(profileUiState.printFontFamily));
    el.style.setProperty("--print-fs-heading", `${Number(fs.heading) || 18}pt`);
    el.style.setProperty("--print-fs-subheading", `${Number(fs.subHeading) || 11.5}pt`);
    el.style.setProperty("--print-fs-body", `${Number(fs.body) || 9.5}pt`);
    el.style.setProperty("--print-fs-subbody", `${Number(fs.subBody) || 8.2}pt`);
  }

  function getPrintInlineStyleVars(marginMm) {
    const fs = profileUiState.printFontSizes || {};
    const fontStack = getPrintFontStack(profileUiState.printFontFamily);
    return `--print-font-family: ${fontStack}; --print-fs-heading: ${Number(fs.heading) || 18}pt; --print-fs-subheading: ${Number(fs.subHeading) || 11.5}pt; --print-fs-body: ${Number(fs.body) || 9.5}pt; --print-fs-subbody: ${Number(fs.subBody) || 8.2}pt; --a4-margin-mm: ${marginMm}mm;`;
  }

  function formatCustomPrintItemSummary(sectionKey, item) {
    if (!item || typeof item !== "object") return { title: "Item", meta: "" };
    if (sectionKey === "education") {
      return {
        title: item.schoolOrCampus || "Education",
        meta: [item.department, [item.entryYear, item.graduationYear].filter(Boolean).join(" - ")].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "experience") {
      const endLabel = item.isCurrent ? "Present" : item.endDate || "";
      return {
        title: item.role || "Work Experience",
        meta: [item.company, [item.startDate, endLabel].filter(Boolean).join(" - ")].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "skill") {
      const pct = parseOptionalPercent(item.percentage);
      return {
        title: item.name || "Skill",
        meta: [item.category, item.level, pct !== null ? `${pct}/100` : ""].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "achievement") {
      return {
        title: item.title || "Achievement",
        meta: [item.issuer, item.year].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "courseTraining") {
      return {
        title: item.title || "Course / Training",
        meta: [item.organizer, item.year].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "scientificPublication") {
      return {
        title: item.title || "Scientific Publication",
        meta: [item.journalOrConference, item.year].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "book") {
      return {
        title: item.title || "Book",
        meta: [item.publisher, item.year].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "language") {
      return {
        title: item.language || "Language",
        meta: [item.proficiency, item.testName].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "organization") {
      return {
        title: item.organizationName || "Organization",
        meta: [item.role, item.period].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "project") {
      return {
        title: item.title || "Project",
        meta: [item.role, item.year].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "interest") {
      return {
        title: item.name || "Interest",
        meta: item.note || ""
      };
    }
    if (sectionKey === "socialMedia") {
      return {
        title: item.platform || "Social Media",
        meta: item.username || item.url || ""
      };
    }
    return { title: item.title || item.name || "Item", meta: "" };
  }

  function getCustomPrintCatalog(state) {
    const catalog = [];

    const filteredBio = APP().getFilteredBiodata("profileResume", state).filter(
      (item) => item.value !== "" && !PROFILE_BIODATA_EXCLUDED_KEYS.has(item.key)
    );
    const arrangedBio = orderProfileBiodataItems(filteredBio);
    if (arrangedBio.length) {
      catalog.push({
        key: "biodata",
        title: "Biodata",
        icon: "id-card",
        toneClass: "section-tone-1",
        isGrid: true,
        items: arrangedBio.map(({ item, spanFull }) => ({
          id: item.key,
          title: item.label,
          meta: item.value,
          raw: { item, spanFull }
        }))
      });
    }

    PROFILE_SECTION_ORDER.filter((key) => isSectionVisibleOnProfile(key, state)).forEach((key) => {
      const sec = state.profile[key];
      const meta = APP().SECTION_META[key];
      if (!sec || !meta) return;
      const allItems = Array.isArray(sec.items) ? sec.items : [];
      if (!allItems.length) return;
      catalog.push({
        key,
        title: meta.title,
        icon: sec.icon || meta.icon,
        toneClass: getSectionToneClass(key),
        isGrid: ["skill", "language", "project", "interest", "socialMedia"].includes(key),
        items: allItems.map((it, idx) => {
          const summary = formatCustomPrintItemSummary(key, it);
          return {
            id: String(it?.id || idx),
            title: summary.title,
            meta: summary.meta,
            raw: it
          };
        })
      });
    });

    return catalog;
  }

  function setPrintMobileTab(tabName) {
    const safeTab = ["preview", "settings", "content"].includes(tabName) ? tabName : "preview";
    profileUiState.printMobileTab = safeTab;
    const modalCard = document.getElementById("profile-print-modal-card");
    if (modalCard) {
      modalCard.setAttribute("data-mobile-tab", safeTab);
    }
    document.querySelectorAll(".print-mobile-tab-btn[data-print-mobile-tab]").forEach((btn) => {
      const isAct = btn.getAttribute("data-print-mobile-tab") === safeTab;
      btn.classList.toggle("is-active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });
    if (safeTab === "preview") {
      fitA4PreviewPagesToViewport();
      requestAnimationFrame(fitA4PreviewPagesToViewport);
    }
  }

  function renderCustomPrintPanel(state) {
    const panelEl = document.getElementById("print-custom-panel");
    const autoHintEl = document.getElementById("print-auto-hint");
    const listEl = document.getElementById("print-custom-list");
    const summaryEl = document.getElementById("print-custom-summary");
    if (!panelEl || !listEl) return;

    const isCustomMode = profileUiState.printBreakMode === "custom";
    document.querySelectorAll(".print-mode-seg-btn[data-print-break-mode]").forEach((btn) => {
      const btnMode = btn.getAttribute("data-print-break-mode");
      btn.classList.toggle("is-active", btnMode === (isCustomMode ? "custom" : "auto"));
    });

    if (autoHintEl) autoHintEl.hidden = isCustomMode;
    panelEl.hidden = !isCustomMode;

    if (!isCustomMode || !state) return;

    const catalog = getCustomPrintCatalog(state);
    const excludedSecs = profileUiState.printExcludedSections || {};
    const excludedItems = profileUiState.printExcludedItems || {};
    const manualBreaks = profileUiState.printManualBreaks || {};
    const expanded = profileUiState.printExpandedCustomSections || {};

    let activeSecCount = 0;
    let activeItemCount = 0;
    let totalItemCount = 0;

    const secIndeterminateMap = {};

    listEl.innerHTML = catalog
      .map((sec, idx) => {
        totalItemCount += sec.items.length;
        const secExcluded = Boolean(excludedSecs[sec.key]);
        const secExcludedItemMap = excludedItems[sec.key] || {};
        const includedItems = secExcluded
          ? []
          : sec.items.filter((it) => !secExcludedItemMap[it.id]);

        const isChecked = !secExcluded && includedItems.length > 0;
        const isIndeterminate = !secExcluded && includedItems.length > 0 && includedItems.length < sec.items.length;
        secIndeterminateMap[sec.key] = isIndeterminate;

        if (isChecked) {
          activeSecCount += 1;
          activeItemCount += includedItems.length;
        }

        const isExpanded = Boolean(expanded[sec.key]);
        const isBreakActive = Boolean(manualBreaks[sec.key]);

        return `
          <div class="print-custom-sec-card ${isChecked ? "" : "is-excluded"} ${isExpanded ? "is-expanded" : ""}">
            <div class="print-custom-sec-row">
              <label class="print-custom-sec-label">
                <input
                  type="checkbox"
                  data-custom-sec-check="${escapeHtml(sec.key)}"
                  ${isChecked ? "checked" : ""}
                />
                <span class="print-custom-sec-name">${escapeHtml(sec.title)}</span>
              </label>
              <div class="print-custom-sec-tools">
                <span class="print-custom-count-pill">${includedItems.length}/${sec.items.length}</span>
                ${
                  idx > 0
                    ? `<button type="button" class="print-custom-break-pill ${isBreakActive ? "is-active" : ""}" data-custom-break="${escapeHtml(sec.key)}" title="Start this section on a new A4 page">New Page</button>`
                    : ""
                }
                <button
                  type="button"
                  class="print-custom-expand-btn"
                  data-custom-expand="${escapeHtml(sec.key)}"
                  aria-expanded="${isExpanded ? "true" : "false"}"
                  title="Show or hide item list"
                >
                  ${iconTag("chevron-down", "ui-icon")}
                </button>
              </div>
            </div>
            <div class="print-custom-items-list" ${isExpanded ? "" : "hidden"}>
              ${sec.items
                .map((it) => {
                  const itemChecked = !secExcluded && !secExcludedItemMap[it.id];
                  return `
                    <label class="print-custom-item-row">
                      <input
                        type="checkbox"
                        data-custom-item-check="1"
                        data-sec-key="${escapeHtml(sec.key)}"
                        data-item-id="${escapeHtml(it.id)}"
                        ${itemChecked ? "checked" : ""}
                      />
                      <span class="print-custom-item-text">
                        <span class="print-custom-item-title">${escapeHtml(it.title)}</span>
                        ${it.meta ? `<span class="print-custom-item-meta">${escapeHtml(it.meta)}</span>` : ""}
                      </span>
                    </label>
                  `;
                })
                .join("")}
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("input[data-custom-sec-check]").forEach((cb) => {
      const k = cb.getAttribute("data-custom-sec-check");
      if (k && secIndeterminateMap[k]) {
        cb.indeterminate = true;
      }
    });

    if (summaryEl) {
      summaryEl.textContent = `${activeSecCount}/${catalog.length} sections • ${activeItemCount}/${totalItemCount} items selected`;
    }

    refreshIcons(listEl);
  }

  function buildProfilePrintHeroHtml(state) {
    const bio = state?.profile?.bio?.data || {};
    const visibleName = APP().formatDisplayNameForTarget("profileResume", state);
    const displayName = visibleName || bio.nickName || "Profile";
    const headline = String(bio.headline || "").trim();
    const summary = String(bio.summary || "").trim();

    const showAvatarSetting = APP().isBiodataVisible("avatar", "profileResume", state);
    const safeAvatarUrl = showAvatarSetting ? sanitizeUrl(bio.avatar) : "";
    const initialsText = getInitials(visibleName || bio.nickName || "Profile");

    const avatarMarkup = `
      <div class="profile-frame print-profile-frame">
        ${
          safeAvatarUrl
            ? `<img class="avatar-img" src="${escapeHtml(safeAvatarUrl)}" alt="Photo of ${escapeHtml(displayName)}" referrerpolicy="no-referrer" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false;" /><div class="avatar-placeholder" hidden>${escapeHtml(initialsText)}</div>`
            : `<div class="avatar-placeholder">${escapeHtml(initialsText)}</div>`
        }
      </div>
    `;

    const metaParts = [];
    const locationVal =
      (APP().isBiodataVisible("address", "profileResume", state) && bio.address) ||
      (APP().isBiodataVisible("cityOfBirth", "profileResume", state) && bio.cityOfBirth) ||
      "";
    if (locationVal) {
      metaParts.push(`<span class="hero-meta-item">${iconTag("map-pin", "ui-icon")}<span>${escapeHtml(locationVal)}</span></span>`);
    }
    const emailVal = APP().isBiodataVisible("email", "profileResume", state) ? bio.email : "";
    if (emailVal) {
      metaParts.push(`<span class="hero-meta-item">${iconTag("mail", "ui-icon")}<span>${escapeHtml(emailVal)}</span></span>`);
    }

    return `
      <header class="hero-section print-hero-section">
        <div class="hero-container">
          ${avatarMarkup}
          <div class="hero-text">
            <h1>${escapeHtml(displayName)}</h1>
            ${headline ? `<p class="subtitle">${escapeHtml(headline)}</p>` : ""}
            ${summary ? `<p class="summary">${escapeHtml(summary)}</p>` : ""}
            ${
              metaParts.length
                ? `<div class="hero-meta-strip">${metaParts.join('<span class="meta-sep" aria-hidden="true">·</span>')}</div>`
                : ""
            }
          </div>
        </div>
      </header>
    `;
  }

  function buildProfilePrintSectionDescriptors(state) {
    const descriptors = [];
    const isCustom = profileUiState.printBreakMode === "custom";
    const excludedSecs = profileUiState.printExcludedSections || {};
    const excludedItems = profileUiState.printExcludedItems || {};
    const catalog = getCustomPrintCatalog(state);
    let totalItems = 0;

    catalog.forEach((sec) => {
      if (isCustom && excludedSecs[sec.key]) return;
      const secExclMap = isCustom ? excludedItems[sec.key] || {} : {};
      const activeEntries = sec.items.filter((it) => !secExclMap[it.id]);
      if (!activeEntries.length) return;

      if (sec.key === "biodata") {
        const bioBodyMarkup = `<div class="biodata-grid">${activeEntries
          .map(({ raw }) => {
            const { item, spanFull } = raw;
            const fieldIcon = getBiodataFieldIcon(item.key);
            return `
              <div class="biodata-card ${spanFull ? "full-span" : ""}">
                <span class="biodata-label-row">
                  ${iconTag(fieldIcon, "biodata-icon")}
                  <span class="biodata-label">${escapeHtml(item.label)}</span>
                </span>
                <div class="biodata-value-row">
                  <span class="biodata-value">${escapeHtml(item.value)}</span>
                </div>
              </div>
            `;
          })
          .join("")}</div>`;

        descriptors.push({
          key: sec.key,
          title: sec.title,
          icon: sec.icon,
          toneClass: sec.toneClass,
          count: activeEntries.length,
          isGrid: true,
          bodyMarkup: bioBodyMarkup
        });
        return;
      }

      totalItems += activeEntries.length;
      const bodyMarkup = renderSectionItemsMarkup(
        sec.key,
        activeEntries.map((e) => e.raw),
        state
      );

      descriptors.push({
        key: sec.key,
        title: sec.title,
        icon: sec.icon,
        toneClass: sec.toneClass,
        count: activeEntries.length,
        isGrid: sec.isGrid,
        bodyMarkup
      });
    });

    return { descriptors, totalItems };
  }

  function renderPrintSectionBlockHtml(block, options = {}) {
    const forPreview = Boolean(options.forPreview);
    const showBreakBtn = forPreview && !block.isContinuation && block.secIndex > 0;
    const breakBtnHtml = showBreakBtn
      ? `
        <button
          type="button"
          class="a4-section-break-btn ${block.currentlyBreaking ? "is-active" : ""}"
          data-break-section="${escapeHtml(block.key)}"
          title="${
            block.currentlyBreaking
              ? "Click to cancel page break before this section"
              : "Click to start this section on a new A4 page"
          }"
        >
          ${iconTag(block.currentlyBreaking ? "scissors" : "corner-down-right", "ui-icon")}
          <span>${block.currentlyBreaking ? "New Page ✓" : "Start New Page"}</span>
        </button>
      `
      : "";

    const contBadge = block.isContinuation ? `<span class="a4-cont-pill">Continued</span>` : "";

    return `
      <section
        data-print-section="${escapeHtml(block.key)}"
        class="section profile-group-section ${escapeHtml(block.toneClass)}"
      >
        <h2 class="section-title section-title-row">
          <span class="section-title-left">
            ${iconTag(block.icon, "section-icon")}
            <span>${escapeHtml(block.title)}</span>
          </span>
          <span class="section-title-right-tools">
            ${contBadge}
            ${breakBtnHtml}
            <span class="section-count-badge">${block.count}</span>
          </span>
        </h2>
        <div class="section-body-full">
          <div class="${escapeHtml(block.containerClass)}">${block.rowsHtml}</div>
        </div>
      </section>
    `;
  }

  function splitOversizedPrintRow(childEl, containerEl, maxRowHeightPx) {
    const initialHeight = Math.ceil(childEl.getBoundingClientRect().height);
    if (initialHeight <= maxRowHeightPx) {
      return [{ height: initialHeight, html: childEl.outerHTML, isOversized: false }];
    }

    const descEl = childEl.querySelector(".item-desc");
    const fullText = descEl ? String(descEl.textContent || "").trim() : "";
    if (!descEl || fullText.length < 40) {
      const flagged = childEl.cloneNode(true);
      flagged.classList.add("is-oversized-print-row");
      return [{ height: initialHeight, html: flagged.outerHTML, isOversized: true }];
    }

    const words = fullText.split(/\s+/).filter(Boolean);
    if (words.length < 6) {
      const flagged = childEl.cloneNode(true);
      flagged.classList.add("is-oversized-print-row");
      return [{ height: initialHeight, html: flagged.outerHTML, isOversized: true }];
    }

    const measureClone = childEl.cloneNode(true);
    containerEl.appendChild(measureClone);

    const results = [];
    let wordStart = 0;
    let partIndex = 0;

    while (wordStart < words.length) {
      if (partIndex > 0) {
        measureClone.querySelectorAll(".item-media-btn, .item-links").forEach((el) => el.remove());
        const heading = measureClone.querySelector("h3");
        if (heading && !heading.querySelector(".a4-cont-pill")) {
          const badge = document.createElement("span");
          badge.className = "a4-cont-pill";
          badge.style.marginLeft = "6px";
          badge.textContent = "(cont.)";
          heading.appendChild(badge);
        }
      }

      const cloneDesc = measureClone.querySelector(".item-desc");
      if (!cloneDesc) break;

      let lo = 1;
      let hi = words.length - wordStart;
      let bestFit = 1;

      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        cloneDesc.textContent = words.slice(wordStart, wordStart + mid).join(" ");
        const h = Math.ceil(measureClone.getBoundingClientRect().height);
        if (h <= maxRowHeightPx) {
          bestFit = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }

      cloneDesc.textContent = words.slice(wordStart, wordStart + bestFit).join(" ");
      const finalH = Math.ceil(measureClone.getBoundingClientRect().height);
      const isOver = finalH > maxRowHeightPx;
      measureClone.classList.toggle("is-oversized-print-row", isOver);

      results.push({
        height: finalH,
        html: measureClone.outerHTML,
        isOversized: isOver
      });

      wordStart += bestFit;
      partIndex += 1;

      if (partIndex > 25) break;
    }

    measureClone.remove();
    return results.length ? results : [{ height: initialHeight, html: childEl.outerHTML, isOversized: true }];
  }

  function paginateProfileToA4(state) {
    const marginMm = Math.min(35, Math.max(4, Number(profileUiState.printMarginMm) || 12));
    const manualBreaks = profileUiState.printManualBreaks || {};

    const marginPx = marginMm * A4_MM_TO_PX;
    const printableWidthPx = Math.max(320, Math.round(A4_PAGE_WIDTH_PX - marginPx * 2));
    const printableHeightPx = Math.max(460, Math.round(A4_PAGE_HEIGHT_PX - marginPx * 2 - 28));

    const heroHtml = buildProfilePrintHeroHtml(state);
    const { descriptors, totalItems } = buildProfilePrintSectionDescriptors(state);

    const sandbox = document.createElement("div");
    sandbox.className = "a4-measure-sandbox print-sheet-surface";
    if (!profileUiState.printIncludeImages) sandbox.classList.add("is-hide-images");
    if (!profileUiState.printIncludeUrls) sandbox.classList.add("is-hide-urls");
    applyPrintTypographyVars(sandbox);
    sandbox.style.width = `${printableWidthPx}px`;

    sandbox.innerHTML = `
      ${heroHtml}
      ${descriptors
        .map(
          (d) => `
          <section class="section profile-group-section ${escapeHtml(d.toneClass)} print-measure-sec" data-measure-key="${escapeHtml(d.key)}">
            <h2 class="section-title section-title-row">
              <span class="section-title-left">
                ${iconTag(d.icon, "section-icon")}
                <span>${escapeHtml(d.title)}</span>
              </span>
              <span class="section-title-right-tools">
                <span class="section-count-badge">${d.count}</span>
              </span>
            </h2>
            <div class="section-body-full">${d.bodyMarkup}</div>
          </section>
        `
        )
        .join("")}
    `;

    document.body.appendChild(sandbox);
    refreshIcons(sandbox);

    let heroTotalHeight = 140;
    const heroEl = sandbox.querySelector(".print-hero-section");
    if (heroEl) {
      const heroRect = heroEl.getBoundingClientRect();
      const heroMb = parseFloat(getComputedStyle(heroEl).marginBottom) || 0;
      heroTotalHeight = Math.ceil(heroRect.height + heroMb);
    }

    const measuredSections = [];
    sandbox.querySelectorAll(".print-measure-sec").forEach((secEl, idx) => {
      const d = descriptors[idx];
      if (!d) return;
      const titleEl = secEl.querySelector(".section-title");
      const containerEl = secEl.querySelector(".section-body-full > div");
      if (!containerEl) return;

      const secStyle = getComputedStyle(secEl);
      const secTop = (parseFloat(secStyle.paddingTop) || 0) + (parseFloat(secStyle.borderTopWidth) || 0);
      const secBottom = (parseFloat(secStyle.marginBottom) || 0) + (parseFloat(secStyle.paddingBottom) || 0);
      let titleTotal = 26;
      if (titleEl) {
        const tStyle = getComputedStyle(titleEl);
        titleTotal = titleEl.getBoundingClientRect().height + (parseFloat(tStyle.marginBottom) || 0);
      }
      const chromeHeight = Math.ceil(secTop + titleTotal + secBottom + 2);
      const maxRowHeightPx = Math.max(200, printableHeightPx - chromeHeight);

      const cStyle = getComputedStyle(containerEl);
      const rowGap = parseFloat(cStyle.rowGap || cStyle.gap) || 0;
      const children = Array.from(containerEl.children);
      const rows = [];

      if (d.isGrid) {
        let pendingLeft = null;
        children.forEach((child) => {
          if (child.classList.contains("full-span")) {
            if (pendingLeft) {
              const hLeft = Math.ceil(pendingLeft.getBoundingClientRect().height);
              rows.push({
                height: hLeft,
                html: pendingLeft.outerHTML,
                isOversized: hLeft > maxRowHeightPx
              });
              pendingLeft = null;
            }
            const hSpan = Math.ceil(child.getBoundingClientRect().height);
            rows.push({
              height: hSpan,
              html: child.outerHTML,
              isOversized: hSpan > maxRowHeightPx
            });
            return;
          }
          if (!pendingLeft) {
            pendingLeft = child;
          } else {
            const h = Math.ceil(
              Math.max(
                pendingLeft.getBoundingClientRect().height,
                child.getBoundingClientRect().height
              )
            );
            rows.push({
              height: h,
              html: pendingLeft.outerHTML + child.outerHTML,
              isOversized: h > maxRowHeightPx
            });
            pendingLeft = null;
          }
        });
        if (pendingLeft) {
          const hLeft = Math.ceil(pendingLeft.getBoundingClientRect().height);
          rows.push({
            height: hLeft,
            html: pendingLeft.outerHTML,
            isOversized: hLeft > maxRowHeightPx
          });
        }
      } else {
        children.forEach((child) => {
          const splitParts = splitOversizedPrintRow(child, containerEl, maxRowHeightPx);
          splitParts.forEach((part) => rows.push(part));
        });
      }

      measuredSections.push({
        key: d.key,
        title: d.title,
        icon: d.icon,
        toneClass: d.toneClass,
        count: d.count,
        containerClass: containerEl.className,
        chromeHeight,
        rowGap,
        rows
      });
    });

    sandbox.remove();

    const pages = [];
    const startNewPage = () => {
      const p = { pageNum: pages.length + 1, blocks: [], usedHeight: 0, hasOversized: false };
      pages.push(p);
      return p;
    };

    let currentPage = startNewPage();
    currentPage.blocks.push({ kind: "hero", html: heroHtml });
    currentPage.usedHeight += heroTotalHeight;

    if (!measuredSections.length) {
      currentPage.blocks.push({
        kind: "empty",
        html: '<p class="empty-note">No sections or items selected for printing. Select items in Custom mode or switch to Auto mode.</p>'
      });
    }

    measuredSections.forEach((sec, secIndex) => {
      if (!sec.rows.length) return;
      const wantsBreak = secIndex > 0 && Boolean(manualBreaks[sec.key]);

      if (wantsBreak && currentPage.blocks.length > 0) {
        currentPage = startNewPage();
      }

      let rowCursor = 0;
      let isContinuation = false;

      while (rowCursor < sec.rows.length) {
        const minNeed = sec.chromeHeight + sec.rows[rowCursor].height;
        if (currentPage.usedHeight > 0 && currentPage.usedHeight + minNeed > printableHeightPx) {
          currentPage = startNewPage();
        }

        const chunkRows = [];
        let chunkHeight = sec.chromeHeight;

        while (rowCursor < sec.rows.length) {
          const row = sec.rows[rowCursor];
          const addedH = row.height + (chunkRows.length > 0 ? sec.rowGap : 0);
          if (chunkRows.length === 0 || currentPage.usedHeight + chunkHeight + addedH <= printableHeightPx) {
            chunkRows.push(row);
            if (row.isOversized) currentPage.hasOversized = true;
            chunkHeight += addedH;
            rowCursor += 1;
          } else {
            break;
          }
        }

        currentPage.blocks.push({
          kind: "section",
          key: sec.key,
          title: sec.title,
          icon: sec.icon,
          toneClass: sec.toneClass,
          count: sec.count,
          containerClass: sec.containerClass,
          rowsHtml: chunkRows.map((r) => r.html).join(""),
          isContinuation,
          secIndex,
          currentlyBreaking: wantsBreak
        });

        currentPage.usedHeight += chunkHeight;
        isContinuation = true;

        if (rowCursor < sec.rows.length) {
          currentPage = startNewPage();
        }
      }
    });

    return {
      pages,
      marginMm,
      sectionCount: measuredSections.length,
      totalItems
    };
  }

  function fitA4PreviewPagesToViewport() {
    const scrollEl = document.getElementById("profile-print-preview-scroll");
    const previewEl = document.getElementById("profile-print-preview-sheet");
    if (!scrollEl || !previewEl) return;

    const cs = getComputedStyle(scrollEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const availW = scrollEl.clientWidth - padX - 4;
    if (availW <= 40) return;

    const viewScale = Math.min(1, availW / A4_PAGE_WIDTH_PX);
    const scaledW = Math.round(A4_PAGE_WIDTH_PX * viewScale);
    const scaledH = Math.round(A4_PAGE_HEIGHT_PX * viewScale);

    previewEl.querySelectorAll(".a4-page-viewport").forEach((vp) => {
      const sheet = vp.querySelector(".a4-page-sheet");
      if (!sheet) return;
      const isOversizedSheet = sheet.classList.contains("has-oversized-block");
      if (viewScale < 0.995) {
        const sheetH = isOversizedSheet ? Math.max(A4_PAGE_HEIGHT_PX, sheet.scrollHeight || A4_PAGE_HEIGHT_PX) : A4_PAGE_HEIGHT_PX;
        vp.style.width = `${scaledW}px`;
        vp.style.height = `${Math.round(sheetH * viewScale)}px`;
        sheet.style.transform = `scale(${viewScale})`;
        sheet.style.transformOrigin = "top left";
      } else {
        vp.style.width = "";
        vp.style.height = isOversizedSheet ? "auto" : "";
        sheet.style.transform = "";
        sheet.style.transformOrigin = "";
      }
    });

    previewEl.querySelectorAll(".a4-page-badge-row").forEach((row) => {
      row.style.maxWidth = `${scaledW}px`;
    });
  }

  function syncPrintSheetOptionClasses() {
    const hideImages = !profileUiState.printIncludeImages;
    const hideUrls = !profileUiState.printIncludeUrls;

    const printOnlyEl = document.getElementById("profile-print-sheet");
    if (printOnlyEl) {
      printOnlyEl.classList.toggle("is-hide-images", hideImages);
      printOnlyEl.classList.toggle("is-hide-urls", hideUrls);
      applyPrintTypographyVars(printOnlyEl);
    }

    const previewEl = document.getElementById("profile-print-preview-sheet");
    if (previewEl) {
      previewEl.querySelectorAll(".a4-page-sheet").forEach((sheet) => {
        sheet.classList.toggle("is-hide-images", hideImages);
        sheet.classList.toggle("is-hide-urls", hideUrls);
        applyPrintTypographyVars(sheet);
      });
    }
  }

  function renderProfilePrintTargets(state) {
    const previewEl = document.getElementById("profile-print-preview-sheet");
    const printOnlyEl = document.getElementById("profile-print-sheet");
    renderCustomPrintPanel(state);

    const paginated = paginateProfileToA4(state);
    const totalPages = paginated.pages.length;
    const fontLabel = getPrintFontLabel(profileUiState.printFontFamily);
    const inlineVars = getPrintInlineStyleVars(paginated.marginMm);
    const flagClasses = [
      "print-sheet-surface",
      !profileUiState.printIncludeImages ? "is-hide-images" : "",
      !profileUiState.printIncludeUrls ? "is-hide-urls" : ""
    ]
      .filter(Boolean)
      .join(" ");

    if (previewEl) {
      previewEl.innerHTML = paginated.pages
        .map((page) => {
          const blocksHtml = page.blocks
            .map((blk) =>
              blk.kind === "hero" || blk.kind === "empty"
                ? blk.html
                : renderPrintSectionBlockHtml(blk, { forPreview: true })
            )
            .join("");
          const oversizedClass = page.hasOversized ? "has-oversized-block" : "";
          return `
            <div class="a4-page-wrapper">
              <div class="a4-page-badge-row">
                <span class="a4-page-label">Page ${page.pageNum} of ${totalPages}</span>
                <span class="a4-page-meta">A4 • ${escapeHtml(fontLabel)} • Body ${profileUiState.printFontSizes.body}pt • Margin ${paginated.marginMm} mm</span>
              </div>
              <div class="a4-page-viewport ${oversizedClass}">
                <div class="a4-page-sheet ${flagClasses} ${oversizedClass}" style="${escapeHtml(inlineVars)}">
                  <div class="a4-sheet-inner">${blocksHtml}</div>
                  <div class="a4-page-footer-num">Page ${page.pageNum} / ${totalPages}</div>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
      refreshIcons(previewEl);
    }

    if (printOnlyEl) {
      printOnlyEl.innerHTML = paginated.pages
        .map((page) => {
          const blocksHtml = page.blocks
            .map((blk) =>
              blk.kind === "hero" || blk.kind === "empty"
                ? blk.html
                : renderPrintSectionBlockHtml(blk, { forPreview: false })
            )
            .join("");
          return `<div class="a4-print-page" style="--a4-margin-mm: ${paginated.marginMm}mm;">${blocksHtml}</div>`;
        })
        .join("");
      refreshIcons(printOnlyEl);
    }

    const resetBtn = document.getElementById("btn-print-reset-breaks");
    if (resetBtn) {
      resetBtn.hidden = Object.keys(profileUiState.printManualBreaks).length === 0;
    }

    syncPrintSheetOptionClasses();
    fitA4PreviewPagesToViewport();
    return paginated;
  }

  function updateProfilePrintPreviewAndSubtitle(state) {
    const result = renderProfilePrintTargets(state);
    const subtitleEl = document.getElementById("profile-print-modal-subtitle");
    if (subtitleEl) {
      const fontLabel = getPrintFontLabel(profileUiState.printFontFamily);
      subtitleEl.textContent = `${result.pages.length} A4 page(s) • ${result.sectionCount} section(s) • ${result.totalItems} item(s) • ${fontLabel}`;
    }
    const mobileTabLabel = document.getElementById("print-mobile-tab-preview-label");
    if (mobileTabLabel) {
      mobileTabLabel.textContent = `A4 Preview (${result.pages.length})`;
    }
    return result;
  }

  function openProfilePrintPreviewModal(triggerEl = null) {
    if (!APP()) return;
    loadPrintPrefs();
    const printModal = document.getElementById("profile-print-modal");
    if (!printModal) {
      triggerPrintDialog();
      return;
    }

    profileUiState.printTriggerEl = triggerEl || document.activeElement;
    syncPrintControlsFromState();

    printModal.hidden = false;
    document.body.style.overflow = "hidden";
    setPrintMobileTab("preview");
    refreshIcons(printModal);

    updateProfilePrintPreviewAndSubtitle(APP().getState());
    ensurePdfExportLibs().catch(() => {});

    const scrollEl = document.getElementById("profile-print-preview-scroll");
    if (scrollEl) scrollEl.scrollTop = 0;

    requestAnimationFrame(() => {
      fitA4PreviewPagesToViewport();
    });

    const downloadBtn = document.getElementById("btn-print-modal-download-pdf") || document.getElementById("btn-print-modal-execute");
    if (downloadBtn) downloadBtn.focus();
  }

  function closeProfilePrintPreviewModal() {
    const printModal = document.getElementById("profile-print-modal");
    if (!printModal || printModal.hidden) return;
    printModal.hidden = true;
    const pgModal = document.getElementById("section-pagination-modal");
    const lightbox = document.getElementById("image-lightbox-modal");
    if ((!pgModal || pgModal.hidden) && (!lightbox || lightbox.hidden)) {
      document.body.style.overflow = "";
    }
    const trigger = profileUiState.printTriggerEl;
    profileUiState.printTriggerEl = null;
    if (trigger && typeof trigger.focus === "function") {
      trigger.focus();
    }
  }

  async function downloadProfilePdfDirect() {
    if (!APP() || profileUiState.isGeneratingPdf) return;

    const downloadBtn = document.getElementById("btn-print-modal-download-pdf");
    const printBtn = document.getElementById("btn-print-modal-execute");
    const origDownloadHtml = downloadBtn ? downloadBtn.innerHTML : "";

    profileUiState.isGeneratingPdf = true;
    if (downloadBtn) {
      downloadBtn.disabled = true;
      downloadBtn.innerHTML = `<span>Generating PDF...</span>`;
    }
    if (printBtn) printBtn.disabled = true;

    let captureStage = null;
    try {
      await ensurePdfExportLibs();
      const h2c = global.html2canvas;
      const jsPdfLib = global.jspdf && global.jspdf.jsPDF;
      if (typeof h2c !== "function" || typeof jsPdfLib !== "function") {
        throw new Error("PDF export libraries failed to load. Please use Browser Print instead.");
      }

      const state = APP().getState();
      renderProfilePrintTargets(state);

      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, delayMs(1500)]);
      }

      const previewEl = document.getElementById("profile-print-preview-sheet");
      const sourceSheets = previewEl ? Array.from(previewEl.querySelectorAll(".a4-page-sheet")) : [];
      if (!sourceSheets.length) {
        throw new Error("No A4 pages available to export.");
      }

      captureStage = document.createElement("div");
      captureStage.className = "a4-capture-stage";
      document.body.appendChild(captureStage);

      const JsPDFCtor = jsPdfLib;
      const pdf = new JsPDFCtor({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      const pdfPageW = 210;
      const pdfPageH = 297;
      let pdfPageCount = 0;

      for (let i = 0; i < sourceSheets.length; i += 1) {
        const clonedSheet = sourceSheets[i].cloneNode(true);
        clonedSheet.style.transform = "none";
        clonedSheet.style.transformOrigin = "top left";
        clonedSheet.style.margin = "0";
        clonedSheet.querySelectorAll(".a4-section-break-btn").forEach((el) => el.remove());

        captureStage.innerHTML = "";
        captureStage.appendChild(clonedSheet);

        let canvas;
        try {
          canvas = await h2c(clonedSheet, {
            scale: 2,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#ffffff",
            imageTimeout: 4500,
            logging: false
          });
        } catch (_) {
          // Retry after removing external non-data images if CORS blocks canvas export
          clonedSheet.querySelectorAll("img").forEach((img) => {
            const src = img.getAttribute("src") || "";
            if (!src.startsWith("data:") && !src.startsWith("blob:")) {
              img.hidden = true;
              if (img.nextElementSibling && img.nextElementSibling.classList.contains("avatar-placeholder")) {
                img.nextElementSibling.hidden = false;
              }
            }
          });
          canvas = await h2c(clonedSheet, {
            scale: 2,
            useCORS: false,
            allowTaint: false,
            backgroundColor: "#ffffff",
            logging: false
          });
        }

        let imgData;
        try {
          imgData = canvas.toDataURL("image/jpeg", 0.95);
        } catch (_) {
          // Fallback if external image tainted canvas
          clonedSheet.querySelectorAll("img").forEach((img) => {
            const src = img.getAttribute("src") || "";
            if (!src.startsWith("data:") && !src.startsWith("blob:")) {
              img.remove();
            }
          });
          canvas = await h2c(clonedSheet, {
            scale: 2,
            useCORS: false,
            allowTaint: false,
            backgroundColor: "#ffffff",
            logging: false
          });
          imgData = canvas.toDataURL("image/jpeg", 0.95);
        }

        const renderedImgH = (canvas.height * pdfPageW) / canvas.width;
        let heightLeft = renderedImgH;
        let yOffset = 0;

        while (heightLeft > 1) {
          if (pdfPageCount > 0) {
            pdf.addPage("a4", "portrait");
          }
          pdf.addImage(imgData, "JPEG", 0, yOffset, pdfPageW, renderedImgH, undefined, "FAST");
          pdfPageCount += 1;
          heightLeft -= pdfPageH;
          yOffset -= pdfPageH;
        }
      }

      const bio = state?.profile?.bio?.data || {};
      const displayName = APP().formatDisplayNameForTarget("profileResume", state) || bio.nickName || "profile";
      const fileSlug = displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      pdf.save(`${fileSlug || "profile"}-a4.pdf`);
      showToast("A4 PDF downloaded successfully.");
    } catch (err) {
      console.error("[ProfileApp] PDF download error:", err);
      showToast(err && err.message ? err.message : "Failed to generate A4 PDF.", true);
    } finally {
      if (captureStage && captureStage.parentNode) {
        captureStage.parentNode.removeChild(captureStage);
      }
      profileUiState.isGeneratingPdf = false;
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = origDownloadHtml;
        refreshIcons(downloadBtn);
      }
      if (printBtn) printBtn.disabled = false;
    }
  }

  function prepareDocumentForPrint() {
    if (!APP()) return;
    loadPrintPrefs();
    const state = APP().getState();
    const bio = state?.profile?.bio?.data || {};
    const pageType = document.body.getAttribute("data-page");

    if (pageType === "studio" || document.getElementById("studio-app")) {
      if (studioUiState.savedPrintTitle === null) {
        studioUiState.savedPrintTitle = document.title;
      }
      const cl = getActiveCoverLetterDraft(state);
      const resumeModal = document.getElementById("resume-print-modal");
      const isResumeModalOpen = resumeModal && !resumeModal.hidden;
      const printingResume = studioUiState.activeTab === "resume" || isResumeModalOpen;

      if (!printingResume && studioUiState.activeTab === "cover-letter") {
        document.body.classList.remove("is-printing-resume");
        document.body.classList.add("is-printing-cover-letter");
        const senderName = APP().formatDisplayNameForTarget("coverLetter", state) || bio.nickName || "Applicant";
        const company = String(cl.company || "").trim();
        document.title = company ? `Cover Letter - ${company} - ${senderName}` : `Cover Letter - ${senderName}`;
        if (global.CoverLetterStudio && typeof global.CoverLetterStudio.preparePrint === "function") {
          global.CoverLetterStudio.preparePrint(state);
        }
      } else {
        document.body.classList.remove("is-printing-cover-letter");
        document.body.classList.add("is-printing-resume");
        const personName = APP().formatDisplayNameForTarget("profileResume", state) || bio.nickName || "Resume";
        document.title = `Resume - ${personName}`;
        if (global.ResumeStudio && typeof global.ResumeStudio.preparePrint === "function") {
          global.ResumeStudio.preparePrint(state);
        }
      }
      return;
    }

    if (profileUiState.savedPrintTitle === null) {
      profileUiState.savedPrintTitle = document.title;
    }
    const displayName = APP().formatDisplayNameForTarget("profileResume", state) || bio.nickName || "Profile";
    document.title = `${displayName} — Profile & Portfolio`;

    let pageStyleEl = document.getElementById("dynamic-profile-print-page-style");
    if (!pageStyleEl) {
      pageStyleEl = document.createElement("style");
      pageStyleEl.id = "dynamic-profile-print-page-style";
      document.head.appendChild(pageStyleEl);
    }
    const marginMm = Math.min(35, Math.max(4, Number(profileUiState.printMarginMm) || 12));
    pageStyleEl.textContent = `@media print { @page { size: A4; margin: 0; } .a4-print-page { padding: ${marginMm}mm; box-sizing: border-box; } }`;

    renderProfilePrintTargets(state);
  }

  function restoreDocumentAfterPrint() {
    if (!APP()) return;
    const pageType = document.body.getAttribute("data-page");

    if (pageType === "studio" || document.getElementById("studio-app")) {
      document.body.classList.remove("is-printing-resume", "is-printing-cover-letter");
      const resumePageStyleEl = document.getElementById("dynamic-resume-print-page-style");
      if (resumePageStyleEl) {
        resumePageStyleEl.textContent = "";
      }
      const clPageStyleEl = document.getElementById("dynamic-cl-print-page-style");
      if (clPageStyleEl) {
        clPageStyleEl.textContent = "";
      }
      if (studioUiState.savedPrintTitle !== null) {
        document.title = studioUiState.savedPrintTitle;
        studioUiState.savedPrintTitle = null;
      }
      return;
    }

    const pageStyleEl = document.getElementById("dynamic-profile-print-page-style");
    if (pageStyleEl) {
      pageStyleEl.textContent = "";
    }

    if (profileUiState.savedPrintTitle !== null) {
      document.title = profileUiState.savedPrintTitle;
      profileUiState.savedPrintTitle = null;
    }
  }

  function ensurePrintLifecycleBound() {
    if (global.__pgPrintLifecycleBound) return;
    global.__pgPrintLifecycleBound = true;
    global.addEventListener("beforeprint", prepareDocumentForPrint);
    global.addEventListener("afterprint", restoreDocumentAfterPrint);
    if (typeof global.matchMedia === "function") {
      const mql = global.matchMedia("print");
      const handleMediaPrint = (e) => {
        if (e.matches) {
          prepareDocumentForPrint();
        } else {
          restoreDocumentAfterPrint();
        }
      };
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", handleMediaPrint);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(handleMediaPrint);
      }
    }
  }

  function triggerPrintDialog() {
    ensurePrintLifecycleBound();
    prepareDocumentForPrint();
    global.print();
  }

  function updateNavWhatsappShareLinks(state) {
    const currentUrl = global.location.href;
    const curState = state || APP()?.getState();
    const bio = curState?.profile?.bio?.data || {};
    const personName = APP()?.formatDisplayNameForTarget("profileResume", curState) || bio.nickName || "Profile";
    const shareText = `${personName} — ${bio.headline || "Portable Profile & Portfolio"}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${currentUrl}`)}`;

    document.querySelectorAll("[data-nav-share-wa]").forEach((el) => {
      el.setAttribute("href", waUrl);
    });
  }

  function renderIndexPage(state) {
    loadPrintPrefs();
    populatePrintFontSelect();
    ensurePrintLifecycleBound();
    bindProfilePageEvents();
    applyPageMetaAndBrand(state);
    renderSharedLinkBanner();
    renderProfileHero(state);
    updateNavWhatsappShareLinks(state);
    renderWhatsAppFab(state);
    renderProfileBiodata(state);
    renderProfileSections(state);
    renderFloatingToc(state);
    updateScrollSpyHighlight();
    refreshIcons();
  }

  // =========================================================================
  // CONTROLLER & RENDERER STUDIO (studio.html)
  // =========================================================================

  function syncCoverLetterDraftFromForm() {
    const formEl = document.getElementById("cover-letter-form");
    if (!formEl) return null;
    if (
      global.CoverLetterStudio &&
      typeof global.CoverLetterStudio.extractPayloadFromForm === "function"
    ) {
      studioUiState.coverLetterDraft = global.CoverLetterStudio.extractPayloadFromForm(formEl);
      return studioUiState.coverLetterDraft;
    }
    const purposeChecked = formEl.querySelector('input[name="purpose"]:checked');
    const expChecked = formEl.querySelector('input[name="experienceLevel"]:checked');
    studioUiState.coverLetterDraft = {
      purpose: purposeChecked && purposeChecked.value === "academic" ? "academic" : "work",
      experienceLevel:
        expChecked && expChecked.value === "fresh-graduate" ? "fresh-graduate" : "experienced",
      recipient: formEl.recipient ? formEl.recipient.value : "",
      company: formEl.company ? formEl.company.value : "",
      companyAddress: formEl.companyAddress ? formEl.companyAddress.value : "",
      position: formEl.position ? formEl.position.value : "",
      letterCity: formEl.letterCity ? formEl.letterCity.value : "",
      date: formEl.date ? formEl.date.value : "",
      attachment: formEl.attachment ? formEl.attachment.value : "",
      includeBiodataBlock: formEl.includeBiodataBlock ? formEl.includeBiodataBlock.checked : true,
      includeSignature: formEl.includeSignature ? formEl.includeSignature.checked : true,
      body: formEl.body ? formEl.body.value : ""
    };
    return studioUiState.coverLetterDraft;
  }

  function getActiveCoverLetterDraft(state) {
    if (studioUiState.coverLetterDraft) {
      return { ...(state.coverLetter || {}), ...studioUiState.coverLetterDraft };
    }
    return { ...(state.coverLetter || {}) };
  }

  function getStudioModalId(modalType) {
    if (modalType === "bookmark") return "studio-bookmark-modal";
    if (modalType === "item") return "studio-item-modal";
    return "studio-backup-modal";
  }

  function closeConfirmDialog(accepted = false) {
    const modal = document.getElementById("studio-confirm-modal");
    if (modal) modal.hidden = true;

    const resolver = confirmResolveFn;
    confirmResolveFn = null;

    if (studioUiState.activeModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = confirmPrevOverflow || "";
    }
    confirmPrevOverflow = "";

    const trigger = confirmTriggerEl;
    confirmTriggerEl = null;
    if (trigger && typeof trigger.focus === "function" && document.body.contains(trigger)) {
      trigger.focus();
    }

    if (typeof resolver === "function") {
      resolver(Boolean(accepted));
    }
  }

  function openConfirmDialog({
    title = "Konfirmasi Hapus",
    message = "Apakah Anda yakin ingin melanjutkan tindakan ini?",
    targetLabel = "",
    confirmLabel = "Ya, Hapus",
    cancelLabel = "Batal",
    isDanger = true,
    triggerEl = null
  } = {}) {
    const modal = document.getElementById("studio-confirm-modal");
    if (!modal) {
      return Promise.resolve(false);
    }

    if (typeof confirmResolveFn === "function") {
      closeConfirmDialog(false);
    }

    const titleEl = document.getElementById("confirm-modal-title");
    const msgEl = document.getElementById("confirm-modal-message");
    const targetEl = document.getElementById("confirm-modal-target");
    const cancelBtn = document.getElementById("btn-confirm-cancel");
    const acceptBtn = document.getElementById("btn-confirm-accept");

    if (titleEl) titleEl.textContent = String(title || "Konfirmasi");
    if (msgEl) msgEl.textContent = String(message || "");
    if (targetEl) {
      const cleanTarget = String(targetLabel || "").trim();
      targetEl.textContent = cleanTarget;
      targetEl.hidden = !cleanTarget;
    }
    if (cancelBtn) cancelBtn.textContent = String(cancelLabel || "Batal");
    if (acceptBtn) {
      acceptBtn.textContent = String(confirmLabel || "Ya, Lanjutkan");
      acceptBtn.classList.toggle("btn-danger-solid", Boolean(isDanger));
      acceptBtn.classList.toggle("btn-primary", !isDanger);
    }

    confirmPrevOverflow = document.body.style.overflow || "";
    confirmTriggerEl = triggerEl || document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    refreshIcons(modal);

    if (cancelBtn && typeof cancelBtn.focus === "function") {
      cancelBtn.focus();
    }

    return new Promise((resolve) => {
      confirmResolveFn = resolve;
    });
  }

  function hideActiveStudioModalNow(restoreFocus = true) {
    if (!studioUiState.activeModal) return;
    const modalType = studioUiState.activeModal;
    const modal = document.getElementById(getStudioModalId(modalType));
    if (modal) modal.hidden = true;

    if (modalType === "item") {
      studioUiState.editingItemId = null;
      studioUiState.baselines.item = null;
      studioUiState.dirty.item = false;
      const bodyEl = document.getElementById("studio-item-modal-body");
      if (bodyEl) bodyEl.innerHTML = "";
      updateDirtyIndicators();
    } else if (modalType === "bookmark") {
      studioUiState.renamingBookmarkId = null;
    } else if (modalType === "backup") {
      studioUiState.pendingImport = null;
      const importInput = document.getElementById("input-import-txt");
      if (importInput) importInput.value = "";
      renderImportPreviewCard();
    }

    studioUiState.activeModal = null;
    document.body.style.overflow = "";

    const trigger = studioUiState.modalTriggerEl;
    studioUiState.modalTriggerEl = null;
    if (restoreFocus && trigger && typeof trigger.focus === "function") {
      trigger.focus();
    }
  }

  function openStudioModal(modalType, triggerEl = null) {
    const modalId = getStudioModalId(modalType);
    const modal = document.getElementById(modalId);
    if (!modal || !APP()) return;

    toggleMenu(false);

    if (studioUiState.activeModal && studioUiState.activeModal !== modalType) {
      hideActiveStudioModalNow(false);
    }

    studioUiState.activeModal = modalType;
    studioUiState.modalTriggerEl = triggerEl || document.activeElement;

    const state = APP().getState();
    if (modalType === "bookmark") {
      studioUiState.renamingBookmarkId = null;
      setProcessStatus("bm-process-status", null);
      renderStudioBookmarksList();
      renderStorageQuotaMeters();
    } else if (modalType === "backup") {
      studioUiState.pendingImport = null;
      setProcessStatus("backup-process-status", null);
      renderImportPreviewCard();
      renderStorageQuotaMeters();
      renderPrivacyHint(state);
      refreshLiveShareLink(state);
    }

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    refreshIcons(modal);

    if (modalType === "item") {
      const firstInput = modal.querySelector(
        '#studio-item-modal-body input:not([type="hidden"]):not([type="file"]), #studio-item-modal-body select, #studio-item-modal-body textarea'
      );
      if (firstInput && typeof firstInput.focus === "function") {
        firstInput.focus();
      } else {
        const closeBtn = modal.querySelector("[data-close-studio-modal]");
        if (closeBtn) closeBtn.focus();
      }
      return;
    }

    const closeBtn = modal.querySelector("[data-close-studio-modal]");
    if (closeBtn) closeBtn.focus();
  }

  async function closeStudioModal(restoreFocus = true, forceDiscard = false) {
    if (!studioUiState.activeModal) return false;
    const modalType = studioUiState.activeModal;

    if (modalType === "item" && !forceDiscard) {
      const ok = await confirmDiscardUnsavedChanges(["item"], "menutup jendela pop-up item");
      if (!ok) {
        return false;
      }
    }

    hideActiveStudioModalNow(restoreFocus);
    return true;
  }

  function openStudioItemModal(item = null, triggerEl = null) {
    const state = APP() ? APP().getState() : null;
    const bodyEl = document.getElementById("studio-item-modal-body");
    const titleEl = document.getElementById("item-modal-title");
    const subtitleEl = document.getElementById("item-modal-subtitle");
    const iconSlot = document.getElementById("item-modal-icon-slot");
    if (!state || !bodyEl) return;

    const groupKey = studioUiState.activeGroup;
    if (groupKey === "bio") return;
    const sec = state.profile[groupKey] || {};
    const meta = APP().SECTION_META[groupKey] || { title: groupKey, icon: "layers" };
    const currentIcon = sec.icon || meta.icon;
    const isEditing = Boolean(item && item.id);

    studioUiState.editingItemId = isEditing ? item.id : null;
    if (titleEl) {
      titleEl.textContent = isEditing ? `Edit Item ${meta.title}` : `Tambah Item ${meta.title}`;
    }
    if (subtitleEl) {
      subtitleEl.textContent = isEditing
        ? `Perbarui rincian item pada kelompok ${meta.title}, lalu klik Simpan Perubahan Item.`
        : `Isi rincian item baru untuk kelompok ${meta.title}, lalu klik simpan.`;
    }
    if (iconSlot) {
      iconSlot.innerHTML = iconTag(currentIcon);
    }

    bodyEl.innerHTML = renderItemFormHtml(groupKey, item);
    openStudioModal("item", triggerEl);
    captureFormBaseline("item");
    updateDirtyIndicators();
  }

  function refreshLiveShareLink(stateObj = null) {
    const shareOutput = document.getElementById("share-link-output");
    const shareMeta = document.getElementById("share-link-meta");
    const openLinkBtn = document.getElementById("btn-open-share-link");
    const copyBtn = document.getElementById("btn-copy-share-link");
    if (!shareOutput || !APP()) return;

    try {
      const state = stateObj || APP().getState();
      const shareModeSelect = document.getElementById("share-privacy-mode");
      const stripBase64El = document.getElementById("share-strip-base64");
      const publicOnly = shareModeSelect ? shareModeSelect.value === "public" : true;
      const stripBase64Images = stripBase64El ? stripBase64El.checked : true;

      const result = APP().generateShareLink(state, "index.html", {
        publicOnly,
        stripBase64Images,
        useHash: true
      });

      shareOutput.value = result.url;
      if (openLinkBtn) {
        openLinkBtn.href = result.url;
        openLinkBtn.classList.remove("is-disabled");
      }
      if (copyBtn) copyBtn.disabled = false;

      if (shareMeta) {
        const modeTag = publicOnly ? "Mode Publik" : "Mode Lengkap (Privat)";
        const lenNote = `${modeTag} • Panjang URL: ${result.length} karakter • Kompresi lokal siap offline`;
        const warnNote = result.isLong
          ? ` • Peringatan: melebihi ${result.maxRecommendedLength} karakter, sebagian aplikasi pesan bisa memotong URL panjang (gunakan Export File .txt jika perlu).`
          : " • Ukuran aman dibagikan.";
        shareMeta.textContent = lenNote + warnNote;
      }
    } catch (err) {
      shareOutput.value = "";
      shareOutput.placeholder = err.message || "Gagal menyiapkan Shareable Link.";
      if (shareMeta) shareMeta.textContent = err.message || "";
      if (openLinkBtn) openLinkBtn.removeAttribute("href");
      if (copyBtn) copyBtn.disabled = true;
    }
  }

  function hasAnyDirtyForm() {
    return Boolean(
      studioUiState.dirty.bio ||
        studioUiState.dirty.item ||
        studioUiState.dirty.coverLetter
    );
  }

  function hasAnyUnsavedSettingsEdit() {
    return Boolean(
      studioUiState.itemsPerPageEditMode ||
        studioUiState.themeEditMode ||
        studioUiState.privacyEditMode ||
        studioUiState.visibilityEditMode
    );
  }

  function updateBioTitleLivePreview() {
    const previewEl = document.getElementById("bio-fullname-title-preview");
    const fullNameInput = document.querySelector('#studio-bio-form input[name="fullName"]');
    const prefixInput = document.querySelector('#studio-bio-form input[name="titlePrefix"]');
    const suffixInput = document.querySelector('#studio-bio-form input[name="titleSuffix"]');
    if (!previewEl || !APP()) return;
    const fullName = fullNameInput ? fullNameInput.value : "";
    const titlePrefix = prefixInput ? prefixInput.value : "";
    const titleSuffix = suffixInput ? suffixInput.value : "";
    const formatted =
      typeof APP().formatFullNameWithTitle === "function"
        ? APP().formatFullNameWithTitle({
            fullName: fullName || "Nama Lengkap",
            titlePrefix,
            titleSuffix
          })
        : fullName || "Nama Lengkap";
    previewEl.textContent = formatted || "Nama Lengkap";
  }

  function collectFormDraftData(formEl) {
    if (!formEl) return {};
    const data = {};
    Array.from(formEl.elements || []).forEach((el) => {
      if (!el || !el.name) return;
      if (el.type === "file") return;
      if (el.type === "checkbox") {
        data[el.name] = Boolean(el.checked);
      } else if (el.type === "radio") {
        if (el.checked) data[el.name] = el.value;
      } else {
        data[el.name] = el.value;
      }
    });
    return data;
  }

  function getScopeFormElement(scope) {
    if (scope === "bio") return document.getElementById("studio-bio-form");
    if (scope === "item") {
      return (
        document.getElementById("studio-edit-item-form") ||
        document.getElementById("studio-add-item-form")
      );
    }
    if (scope === "coverLetter") return document.getElementById("cover-letter-form");
    return null;
  }

  function collectFormSnapshotString(scope) {
    const formEl = getScopeFormElement(scope);
    if (!formEl) return null;
    const data = collectFormDraftData(formEl);
    if (scope === "item") {
      const langToggle = document.getElementById("lang-subskills-toggle");
      if (langToggle) {
        data.__langSubSkillsEnabled = Boolean(langToggle.checked);
      }
    }
    return JSON.stringify(data);
  }

  function captureFormBaseline(scope) {
    if (!scope || !Object.prototype.hasOwnProperty.call(studioUiState.baselines, scope)) return;
    studioUiState.baselines[scope] = collectFormSnapshotString(scope);
    studioUiState.dirty[scope] = false;
  }

  function evaluateFormDirty(scope) {
    if (!scope || !Object.prototype.hasOwnProperty.call(studioUiState.dirty, scope)) return false;
    const currentSnap = collectFormSnapshotString(scope);
    const baselineSnap = studioUiState.baselines[scope];
    if (baselineSnap !== null && currentSnap !== null && currentSnap === baselineSnap) {
      if (studioUiState.dirty[scope]) {
        clearFormDirty(scope, true);
      } else {
        updateDirtyIndicators();
      }
      return false;
    }
    markFormDirty(scope);
    return true;
  }

  function persistActiveDraftNow(preferredScope = null) {
    if (!APP() || typeof APP().saveFormDraft !== "function") return;
    const scope =
      preferredScope ||
      (studioUiState.dirty.bio
        ? "bio"
        : studioUiState.dirty.item
          ? "item"
          : studioUiState.dirty.coverLetter
            ? "coverLetter"
            : null);
    if (!scope || !studioUiState.dirty[scope]) return;

    if (scope === "bio") {
      const formEl = document.getElementById("studio-bio-form");
      if (!formEl) return;
      const data = collectFormDraftData(formEl);
      APP().saveFormDraft({
        formType: "bio",
        groupKey: "bio",
        editingItemId: "",
        label: "Biodata",
        data
      });
      return;
    }

    if (scope === "item") {
      const formEl =
        document.getElementById("studio-edit-item-form") ||
        document.getElementById("studio-add-item-form");
      if (!formEl) return;
      const groupKey = studioUiState.activeGroup;
      const groupTitle = APP().SECTION_META[groupKey]?.title || groupKey;
      const data = collectFormDraftData(formEl);
      const langToggle = document.getElementById("lang-subskills-toggle");
      if (langToggle) data.__langSubSkillsEnabled = Boolean(langToggle.checked);
      APP().saveFormDraft({
        formType: "item",
        groupKey,
        editingItemId: formEl.getAttribute("data-editing-id") || "",
        label: formEl.id === "studio-edit-item-form" ? `Edit ${groupTitle}` : `Tambah ${groupTitle}`,
        data
      });
      return;
    }

    if (scope === "coverLetter") {
      const formEl = document.getElementById("cover-letter-form");
      if (!formEl) return;
      APP().saveFormDraft({
        formType: "coverLetter",
        groupKey: "coverLetter",
        editingItemId: "",
        label: "Cover Letter",
        data: collectFormDraftData(formEl)
      });
    }
  }

  function updateDirtyIndicators() {
    const anyDirty = hasAnyDirtyForm();
    const saveBadge = document.getElementById("studio-save-state-badge");
    if (saveBadge) {
      saveBadge.classList.toggle("is-dirty", anyDirty);
      saveBadge.classList.toggle("is-saved", !anyDirty);
      if (anyDirty) {
        saveBadge.innerHTML = `${iconTag("alert-circle", "ui-icon")}<span>Belum Disimpan</span>`;
        saveBadge.title =
          "Ada perubahan pada form yang belum diklik Simpan. Klik tombol Simpan di form agar masuk ke penyimpanan aktif browser.";
      } else {
        saveBadge.innerHTML = `${iconTag("check-circle-2", "ui-icon")}<span>Tersimpan di Browser</span>`;
        saveBadge.title =
          "Ruang kerja aktif tersimpan di browser ini. Gunakan Bookmark untuk versi terpisah atau Export .txt untuk cadangan file/GitHub.";
      }
      refreshIcons(saveBadge);
    }

    const bioPill = document.getElementById("studio-bio-dirty-pill");
    if (bioPill) bioPill.hidden = !studioUiState.dirty.bio;

    const itemPill = document.getElementById("studio-item-dirty-pill");
    if (itemPill) itemPill.hidden = !studioUiState.dirty.item;

    const clPill = document.getElementById("studio-cl-dirty-pill");
    if (clPill) clPill.hidden = !studioUiState.dirty.coverLetter;

    const bioSubmit = document.querySelector('#studio-bio-form button[type="submit"]');
    if (bioSubmit) bioSubmit.classList.toggle("has-unsaved-changes", studioUiState.dirty.bio);

    const itemSubmit = document.querySelector(
      '#studio-add-item-form button[type="submit"], #studio-edit-item-form button[type="submit"]'
    );
    if (itemSubmit) itemSubmit.classList.toggle("has-unsaved-changes", studioUiState.dirty.item);

    const clSubmit = document.querySelector('#cover-letter-form button[type="submit"]');
    if (clSubmit) clSubmit.classList.toggle("has-unsaved-changes", studioUiState.dirty.coverLetter);
  }

  function markFormDirty(scope) {
    if (!scope || !Object.prototype.hasOwnProperty.call(studioUiState.dirty, scope)) return;
    studioUiState.dirty[scope] = true;
    studioUiState.draftBannerDismissedSession = true;
    const recoveryBanner = document.getElementById("studio-draft-recovery-banner");
    if (recoveryBanner) recoveryBanner.hidden = true;
    updateDirtyIndicators();

    if (draftDebounceTimer) clearTimeout(draftDebounceTimer);
    draftDebounceTimer = setTimeout(() => {
      persistActiveDraftNow(scope);
    }, 850);
  }

  function clearFormDirty(scope = null, clearStoredDraft = true) {
    if (scope === null) {
      studioUiState.dirty.bio = false;
      studioUiState.dirty.item = false;
      studioUiState.dirty.coverLetter = false;
    } else if (Object.prototype.hasOwnProperty.call(studioUiState.dirty, scope)) {
      studioUiState.dirty[scope] = false;
    }

    if (draftDebounceTimer) {
      clearTimeout(draftDebounceTimer);
      draftDebounceTimer = null;
    }

    if (clearStoredDraft && APP() && typeof APP().clearFormDraft === "function") {
      if (scope === null || !hasAnyDirtyForm()) {
        APP().clearFormDraft();
        studioUiState.draftBannerDismissedSession = false;
      }
    }

    updateDirtyIndicators();
    renderDraftRecoveryBanner();
  }

  async function confirmDiscardUnsavedChanges(scopes = ["bio", "item"], actionDesc = "berpindah kelompok") {
    const scopeList = Array.isArray(scopes) ? scopes : [scopes];
    const hasDirty = scopeList.some((s) => Boolean(studioUiState.dirty[s]));
    if (!hasDirty) return true;

    const ok = await openConfirmDialog({
      title: "Perubahan Belum Disimpan",
      message: `Perubahan pada form saat ini belum diklik Simpan dan akan hilang jika Anda ${actionDesc}. Lanjutkan tanpa menyimpan?`,
      confirmLabel: "Ya, Lanjutkan",
      cancelLabel: "Kembali ke Form",
      isDanger: true
    });
    if (!ok) return false;
    scopeList.forEach((s) => clearFormDirty(s, true));
    return true;
  }

  function renderDraftRecoveryBanner() {
    const banner = document.getElementById("studio-draft-recovery-banner");
    const textEl = document.getElementById("studio-draft-recovery-text");
    if (!banner || !textEl || !APP() || typeof APP().getFormDraft !== "function") return;

    const draft = APP().getFormDraft();
    if (!draft || hasAnyDirtyForm() || studioUiState.draftBannerDismissedSession) {
      banner.hidden = true;
      return;
    }

    const timeNote = draft.savedAt ? ` (${formatTimestamp(draft.savedAt)})` : "";
    textEl.innerHTML = `Ditemukan draf <strong>${escapeHtml(draft.label || "perubahan")}</strong> yang belum sempat diklik Simpan${escapeHtml(timeNote)}. Pulihkan ke form agar ketikan Anda tidak hilang?`;
    banner.hidden = false;
    refreshIcons(banner);
  }

  function applyFormDataObject(formEl, dataObj) {
    if (!formEl || !dataObj || typeof dataObj !== "object") return;
    Array.from(formEl.elements || []).forEach((el) => {
      if (!el || !el.name || !Object.prototype.hasOwnProperty.call(dataObj, el.name)) return;
      if (el.type === "file") return;
      if (el.type === "checkbox") {
        el.checked = Boolean(dataObj[el.name]);
      } else if (el.type === "radio") {
        el.checked = String(el.value) === String(dataObj[el.name]);
      } else {
        el.value = dataObj[el.name] !== undefined && dataObj[el.name] !== null ? String(dataObj[el.name]) : "";
      }
    });
  }

  function applyRecoveredDraft() {
    if (!APP() || typeof APP().getFormDraft !== "function") return;
    const draft = APP().getFormDraft();
    if (!draft) {
      renderDraftRecoveryBanner();
      return;
    }

    studioUiState.draftBannerDismissedSession = true;
    const state = APP().getState();

    if (draft.formType === "coverLetter") {
      setActiveStudioTab("cover-letter");
      const clForm = document.getElementById("cover-letter-form");
      if (clForm) {
        applyFormDataObject(clForm, draft.data);
        syncCoverLetterDraftFromForm();
        if (
          global.CoverLetterStudio &&
          typeof global.CoverLetterStudio.renderFormAndPreview === "function"
        ) {
          global.CoverLetterStudio.renderFormAndPreview(state, true);
        }
        markFormDirty("coverLetter");
      }
    } else if (draft.formType === "bio") {
      setActiveStudioTab("edit");
      studioUiState.activeGroup = "bio";
      studioUiState.editingItemId = null;
      studioUiState.forceEditorRender = true;
      renderStudioGroupTabs(state);
      renderStudioGroupEditor(state);

      const bioForm = document.getElementById("studio-bio-form");
      if (bioForm) {
        applyFormDataObject(bioForm, draft.data);
        updateBioTitleLivePreview();
        const avThumb = document.getElementById("bio-avatar-thumb");
        const safeAv = sanitizeUrl(draft.data.avatar);
        if (avThumb) {
          if (safeAv) {
            avThumb.src = safeAv;
            avThumb.hidden = false;
          } else {
            avThumb.removeAttribute("src");
            avThumb.hidden = true;
          }
        }
        const sigThumb = document.getElementById("bio-signature-thumb");
        const safeSig = sanitizeUrl(draft.data.signature);
        if (sigThumb) {
          if (safeSig) {
            sigThumb.src = safeSig;
            sigThumb.hidden = false;
          } else {
            sigThumb.removeAttribute("src");
            sigThumb.hidden = true;
          }
        }
        markFormDirty("bio");
      }
    } else {
      const targetGroup = SECTION_ORDER.includes(draft.groupKey) ? draft.groupKey : "experience";
      setActiveStudioTab("edit");
      studioUiState.activeGroup = targetGroup;
      const items = Array.isArray(state.profile?.[targetGroup]?.items) ? state.profile[targetGroup].items : [];
      const editingTarget = draft.editingItemId
        ? items.find((it) => String(it.id) === String(draft.editingItemId)) || null
        : null;
      studioUiState.forceEditorRender = true;
      renderStudioGroupTabs(state);
      renderStudioGroupEditor(state);
      openStudioItemModal(editingTarget);

      const itemForm =
        document.getElementById("studio-edit-item-form") ||
        document.getElementById("studio-add-item-form");
      if (itemForm) {
        applyFormDataObject(itemForm, draft.data);
        const mediaThumb = itemForm.querySelector(".media-thumb-item");
        const safeImg = sanitizeUrl(draft.data.image);
        if (mediaThumb) {
          if (safeImg) {
            mediaThumb.src = safeImg;
            mediaThumb.hidden = false;
          } else {
            mediaThumb.removeAttribute("src");
            mediaThumb.hidden = true;
          }
        }
        const eduTypeSel = document.getElementById("edu-type-select");
        if (eduTypeSel) {
          const isInformal = eduTypeSel.value === "informal";
          document.querySelectorAll("[data-formal-only]").forEach((el) => {
            el.style.display = isInformal ? "none" : "";
          });
        }
        const skillRange = itemForm.querySelector("[data-skill-range]");
        const skillNum = itemForm.querySelector('input[name="percentage"]');
        if (skillRange && skillNum) {
          const pct = parseOptionalPercent(skillNum.value);
          skillRange.value = pct !== null ? String(pct) : "0";
        }
        const langToggle = document.getElementById("lang-subskills-toggle");
        const langBox = document.getElementById("lang-subskills-box");
        if (langToggle && langBox) {
          const hasSub =
            Boolean(draft.data.__langSubSkillsEnabled) ||
            LANGUAGE_SUBSKILL_FIELDS.some((f) => parseOptionalPercent(draft.data[f.key]) !== null);
          langToggle.checked = hasSub;
          langBox.hidden = !hasSub;
          LANGUAGE_SUBSKILL_FIELDS.forEach((f) => {
            const rng = itemForm.querySelector(`[data-lang-range="${f.key}"]`);
            const num = itemForm.querySelector(`input[name="${f.key}"]`);
            if (rng && num) {
              const p = parseOptionalPercent(num.value);
              rng.value = p !== null ? String(p) : "0";
            }
          });
        }
        const socialPreview = document.getElementById("social-modal-brand-preview");
        const platSel = itemForm.querySelector('select[name="platform"]');
        if (socialPreview && platSel) {
          socialPreview.innerHTML = renderSocialBrandBadge(platSel.value);
        }
        markFormDirty("item");
      }
    }

    setStudioFeedback(`Draf ${draft.label} dipulihkan ke form. Klik tombol Simpan untuk menyimpan permanen.`);
    showToast("Draf dipulihkan ke form. Jangan lupa klik tombol Simpan.");
  }

  function renderStudioStatusBar(state) {
    const statusBarEl = document.getElementById("studio-status-bar");
    const hideStatusBar =
      studioUiState.activeTab === "resume" || studioUiState.activeTab === "cover-letter";
    if (statusBarEl) {
      statusBarEl.hidden = hideStatusBar;
      if (hideStatusBar) {
        statusBarEl.classList.remove("is-stuck", "is-mobile-expanded");
        const stToggleBtn = document.getElementById("btn-status-bar-toggle");
        const stToggleLabel = document.getElementById("btn-status-bar-toggle-label");
        if (stToggleBtn) stToggleBtn.setAttribute("aria-expanded", "false");
        if (stToggleLabel) stToggleLabel.textContent = "Detail";
      }
    }
    if (hideStatusBar) {
      updateDirtyIndicators();
      renderDraftRecoveryBanner();
      return;
    }

    const badge = document.getElementById("studio-source-badge");
    const undoBtn = document.getElementById("btn-undo-autobackup");
    const metricsEl = document.getElementById("studio-summary-metrics");
    const syncBmBtn = document.getElementById("btn-sync-active-bookmark");
    const syncBmLabel = document.getElementById("btn-sync-bookmark-label");
    if (!badge || !APP()) return;

    const srcInfo =
      typeof APP().getSourceDescription === "function"
        ? APP().getSourceDescription(state)
        : { label: APP().getSourceType(), originKind: "default", detail: "" };

    badge.textContent = `Sumber: ${srcInfo.label}`;
    badge.title = srcInfo.detail || "";
    badge.setAttribute("data-origin-kind", srcInfo.originKind || "default");

    const detailBox = document.getElementById("studio-source-detail-box");
    const detailTitle = document.getElementById("studio-source-detail-title");
    const detailDesc = document.getElementById("studio-source-detail-desc");
    if (detailBox && detailTitle && detailDesc) {
      detailTitle.textContent = `Sumber: ${srcInfo.label}`;
      detailDesc.textContent = srcInfo.detail || "";
      detailBox.hidden = false;
    }

    if (syncBmBtn && typeof APP().getActiveEditableBookmark === "function") {
      const editableBm = APP().getActiveEditableBookmark(state);
      if (editableBm) {
        syncBmBtn.hidden = false;
        syncBmBtn.setAttribute("data-sync-bm-id", editableBm.id);
        if (syncBmLabel) {
          syncBmLabel.textContent = `Perbarui Bookmark: ${editableBm.label}`;
        }
      } else {
        syncBmBtn.hidden = true;
        syncBmBtn.removeAttribute("data-sync-bm-id");
      }
    }

    if (metricsEl) {
      const totalItems = PROFILE_SECTION_ORDER.reduce((sum, key) => {
        const arr = state?.profile?.[key]?.items;
        return sum + (Array.isArray(arr) ? arr.length : 0);
      }, 0);
      if (studioUiState.activeTab === "resume") {
        metricsEl.textContent =
          global.ResumeStudio && typeof global.ResumeStudio.getStatusMetricsText === "function"
            ? global.ResumeStudio.getStatusMetricsText(state, totalItems)
            : `Resume • ${totalItems} Item`;
      } else if (studioUiState.activeTab === "cover-letter") {
        metricsEl.textContent =
          global.CoverLetterStudio && typeof global.CoverLetterStudio.getStatusMetricsText === "function"
            ? global.CoverLetterStudio.getStatusMetricsText(state)
            : "Cover Letter";
      } else {
        metricsEl.textContent = `Biodata + ${PROFILE_SECTION_ORDER.length} Bagian • ${totalItems} Item`;
      }
    }

    if (undoBtn && typeof APP().getAutoBackup === "function") {
      const backup = APP().getAutoBackup();
      undoBtn.hidden = !backup;
    }

    if (state && state.meta && state.meta.updatedAt) {
      const statusEl = document.getElementById("studio-feedback-text");
      if (statusEl && statusEl.textContent === "Siap digunakan.") {
        statusEl.textContent = `Diperbarui: ${formatTimestamp(state.meta.updatedAt)}`;
      }
    }

    updateDirtyIndicators();
    renderDraftRecoveryBanner();
  }

  function renderThemeLivePreview(theme) {
    const previewEl = document.getElementById("studio-theme-live-preview");
    if (!previewEl || !theme) return;
    const isSingle = theme.colorMode === "single";
    const c1 = theme.accentColor || "#1d4ed8";
    const c2 = isSingle ? c1 : theme.secondaryColor || "#0f766e";
    const c3 = isSingle ? c1 : theme.tertiaryColor || "#6d28d9";
    const c4 = isSingle ? c1 : theme.quaternaryColor || "#b45309";

    const items = [
      { label: "Utama & Book", hex: c1 },
      { label: "Karier & Publication", hex: c2 },
      { label: "Experience & Course", hex: c3 },
      { label: "Skill & Interest", hex: c4 }
    ];

    previewEl.innerHTML = items
      .map(
        (it) => `
          <div class="theme-live-chip" style="--swatch:${escapeHtml(it.hex)};">
            <span class="theme-live-dot" style="background:${escapeHtml(it.hex)};"></span>
            <span class="theme-live-label">${escapeHtml(it.label)}</span>
            <span class="theme-live-hex">${escapeHtml(it.hex)}</span>
          </div>
        `
      )
      .join("");
  }

  function syncThemeInputsFromThemeObj(theme) {
    const colorModeSelect = document.getElementById("studio-theme-color-mode");
    if (colorModeSelect) {
      colorModeSelect.value = theme.colorMode;
    }
    const surfaceSelect = document.getElementById("studio-theme-surface-tone");
    if (surfaceSelect) {
      surfaceSelect.value = theme.surfaceTone;
    }

    const slotMap = [
      ["studio-theme-slot-1", "studio-theme-hex-input-1", theme.accentColor],
      ["studio-theme-slot-2", "studio-theme-hex-input-2", theme.secondaryColor],
      ["studio-theme-slot-3", "studio-theme-hex-input-3", theme.tertiaryColor],
      ["studio-theme-slot-4", "studio-theme-hex-input-4", theme.quaternaryColor]
    ];
    slotMap.forEach(([colorId, hexInputId, val]) => {
      const inp = document.getElementById(colorId);
      if (inp && document.activeElement !== inp) {
        inp.value = val;
      }
      const hexInp = document.getElementById(hexInputId);
      if (hexInp && document.activeElement !== hexInp) {
        hexInp.value = val;
      }
    });

    document.querySelectorAll("[data-multi-color-slot]").forEach((el) => {
      el.classList.toggle("is-dimmed", theme.colorMode === "single");
    });
    renderThemeLivePreview(theme);
  }

  function normalizeEditableHexColor(rawVal) {
    const raw = String(rawVal || "").trim().toLowerCase();
    const prefixed = raw.startsWith("#") ? raw : `#${raw}`;
    if (/^#[0-9a-f]{6}$/i.test(prefixed)) return prefixed;
    if (/^#[0-9a-f]{3}$/i.test(prefixed)) {
      return `#${prefixed[1]}${prefixed[1]}${prefixed[2]}${prefixed[2]}${prefixed[3]}${prefixed[3]}`;
    }
    return null;
  }

  function renderStudioSettingsTable(state) {
    const isEditingItems = Boolean(studioUiState.itemsPerPageEditMode);
    const savedItemsPerPage = APP().getItemsPerPage(state);
    const activeItemsPerPage = isEditingItems
      ? clampItemsPerPageDraft(studioUiState.itemsPerPageDraft, savedItemsPerPage)
      : savedItemsPerPage;
    if (!isEditingItems) {
      studioUiState.itemsPerPageDraft = savedItemsPerPage;
    }

    const itemsCard = document.getElementById("settings-sec-items");
    if (itemsCard) {
      itemsCard.classList.toggle("is-locked", !isEditingItems);
      itemsCard.classList.toggle("is-editing", isEditingItems);
    }
    const perPageInput = document.getElementById("studio-items-per-page");
    if (perPageInput) {
      if (document.activeElement !== perPageInput) {
        perPageInput.value = activeItemsPerPage;
      }
      perPageInput.disabled = !isEditingItems;
    }
    const itemsStatusPill = document.getElementById("studio-items-status-pill");
    if (itemsStatusPill) {
      itemsStatusPill.textContent = `${activeItemsPerPage} Item / Halaman`;
    }
    const btnEditItems = document.getElementById("btn-edit-items");
    const btnSaveItems = document.getElementById("btn-save-items");
    const btnCancelItems = document.getElementById("btn-cancel-items");
    const itemsDirtyPill = document.getElementById("studio-items-dirty-pill");
    if (btnEditItems) btnEditItems.hidden = isEditingItems;
    if (btnSaveItems) btnSaveItems.hidden = !isEditingItems;
    if (btnCancelItems) btnCancelItems.hidden = !isEditingItems;
    if (itemsDirtyPill) itemsDirtyPill.hidden = !isEditingItems;

    const legacyLang = state?.settings?.documentLang === "en" ? "en" : "id";
    const resumeLang =
      state?.settings?.resumeLang === "en" || state?.settings?.resumeLang === "id"
        ? state.settings.resumeLang
        : legacyLang;
    const coverLetterLang =
      state?.settings?.coverLetterLang === "en" || state?.settings?.coverLetterLang === "id"
        ? state.settings.coverLetterLang
        : legacyLang;

    if (APP().getSourceType() !== "url") {
      studioUiState.resumeLang = resumeLang;
      studioUiState.coverLetterLang = coverLetterLang;
    }

    const resumeLangSelect = document.getElementById("resume-lang-select");
    if (resumeLangSelect && document.activeElement !== resumeLangSelect) {
      resumeLangSelect.value =
        APP().getSourceType() === "url" ? studioUiState.resumeLang || resumeLang : resumeLang;
    }

    const clLangSelect = document.getElementById("cover-letter-lang-select");
    if (clLangSelect && document.activeElement !== clLangSelect) {
      clLangSelect.value =
        APP().getSourceType() === "url" ? studioUiState.coverLetterLang || coverLetterLang : coverLetterLang;
    }

    const savedResumeTmpl = state?.settings?.resumeTemplate || "clean-modern";
    const resumeTmpl =
      APP().getSourceType() === "url"
        ? studioUiState.resumeTemplate || savedResumeTmpl
        : savedResumeTmpl;
    if (APP().getSourceType() !== "url") {
      studioUiState.resumeTemplate = savedResumeTmpl;
    }
    const resumeSelect = document.getElementById("resume-template-select");
    if (resumeSelect && document.activeElement !== resumeSelect) {
      resumeSelect.value = resumeTmpl;
    }

    const savedClTmpl = state?.settings?.coverLetterTemplate || "formal-standard";
    const clTmpl =
      APP().getSourceType() === "url"
        ? studioUiState.coverLetterTemplate || savedClTmpl
        : savedClTmpl;
    if (APP().getSourceType() !== "url") {
      studioUiState.coverLetterTemplate = savedClTmpl;
    }
    const clSelect = document.getElementById("cover-letter-template-select");
    if (clSelect && document.activeElement !== clSelect) {
      clSelect.value = clTmpl;
    }

    // 1. Kartu Privasi Mesin Pencari (Edit & Save Mode)
    const isEditingPrivacy = Boolean(studioUiState.privacyEditMode);
    const activeNoindex = isEditingPrivacy
      ? Boolean(studioUiState.privacyDraft)
      : Boolean(state?.settings?.noindex);

    const privacyCard = document.getElementById("studio-privacy-card");
    if (privacyCard) {
      privacyCard.classList.toggle("is-locked", !isEditingPrivacy);
      privacyCard.classList.toggle("is-editing", isEditingPrivacy);
    }
    const noindexChk = document.getElementById("studio-noindex-toggle");
    if (noindexChk) {
      if (document.activeElement !== noindexChk) {
        noindexChk.checked = activeNoindex;
      }
      noindexChk.disabled = !isEditingPrivacy;
    }
    const privacyStatusPill = document.getElementById("studio-privacy-status-pill");
    if (privacyStatusPill) {
      privacyStatusPill.textContent = activeNoindex ? "Disembunyikan (noindex)" : "Terindex Publik";
      privacyStatusPill.classList.toggle("is-private", activeNoindex);
      privacyStatusPill.classList.toggle("is-public", !activeNoindex);
    }
    const btnEditPrivacy = document.getElementById("btn-edit-privacy");
    const btnSavePrivacy = document.getElementById("btn-save-privacy");
    const btnCancelPrivacy = document.getElementById("btn-cancel-privacy");
    const privacyDirtyPill = document.getElementById("studio-privacy-dirty-pill");
    if (btnEditPrivacy) btnEditPrivacy.hidden = isEditingPrivacy;
    if (btnSavePrivacy) btnSavePrivacy.hidden = !isEditingPrivacy;
    if (btnCancelPrivacy) btnCancelPrivacy.hidden = !isEditingPrivacy;
    if (privacyDirtyPill) privacyDirtyPill.hidden = !isEditingPrivacy;

    // 2. Kartu Tema, Palet 4 Warna & Nuansa (Edit & Save Mode)
    const isEditingTheme = Boolean(studioUiState.themeEditMode);
    const theme = APP().normalizeTheme(
      isEditingTheme && studioUiState.themeDraft ? studioUiState.themeDraft : state?.settings?.theme
    );

    const themeCard = document.getElementById("studio-theme-card");
    if (themeCard) {
      themeCard.classList.toggle("is-locked", !isEditingTheme);
      themeCard.classList.toggle("is-editing", isEditingTheme);
    }
    const btnEditTheme = document.getElementById("btn-edit-theme");
    const btnSaveTheme = document.getElementById("btn-save-theme");
    const btnCancelTheme = document.getElementById("btn-cancel-theme");
    const btnResetTheme = document.getElementById("btn-reset-theme");
    const themeDirtyPill = document.getElementById("studio-theme-dirty-pill");
    if (btnEditTheme) btnEditTheme.hidden = isEditingTheme;
    if (btnSaveTheme) btnSaveTheme.hidden = !isEditingTheme;
    if (btnCancelTheme) btnCancelTheme.hidden = !isEditingTheme;
    if (btnResetTheme) btnResetTheme.hidden = !isEditingTheme;
    if (themeDirtyPill) themeDirtyPill.hidden = !isEditingTheme;

    const palettesContainer = document.getElementById("studio-theme-palettes");
    if (palettesContainer) {
      const palettes = APP().THEME_PALETTE_PRESETS || [];
      palettesContainer.innerHTML = palettes
        .map((preset) => {
          const isActive = theme.palettePreset === preset.key;
          const dots =
            preset.colorMode === "single"
              ? [preset.accentColor]
              : [preset.accentColor, preset.secondaryColor, preset.tertiaryColor, preset.quaternaryColor];
          return `
            <button
              type="button"
              class="theme-palette-btn ${isActive ? "is-active" : ""}"
              data-theme-palette="${escapeHtml(preset.key)}"
              title="${escapeHtml(preset.label)}"
              ${isEditingTheme ? "" : "disabled"}
            >
              <span class="theme-palette-dots" aria-hidden="true">
                ${dots.map((hex) => `<span class="theme-palette-dot" style="background:${escapeHtml(hex)};"></span>`).join("")}
              </span>
              <span class="theme-palette-name">${escapeHtml(preset.label)}</span>
            </button>
          `;
        })
        .join("");
    }

    const colorModeSelect = document.getElementById("studio-theme-color-mode");
    if (colorModeSelect) colorModeSelect.disabled = !isEditingTheme;
    const surfaceSelect = document.getElementById("studio-theme-surface-tone");
    if (surfaceSelect) surfaceSelect.disabled = !isEditingTheme;
    document.querySelectorAll("[data-theme-slot], [data-theme-hex-slot]").forEach((el) => {
      el.disabled = !isEditingTheme;
    });
    syncThemeInputsFromThemeObj(theme);

    // 3. Kartu Tabel Visibilitas Kolom Biodata (Edit & Save Mode)
    const isEditingVis = Boolean(studioUiState.visibilityEditMode);
    const visCard = document.getElementById("studio-visibility-card");
    if (visCard) {
      visCard.classList.toggle("is-locked", !isEditingVis);
      visCard.classList.toggle("is-editing", isEditingVis);
    }
    const btnEditVis = document.getElementById("btn-edit-visibility");
    const btnSaveVis = document.getElementById("btn-save-visibility");
    const btnCancelVis = document.getElementById("btn-cancel-visibility");
    const visDirtyPill = document.getElementById("studio-visibility-dirty-pill");
    if (btnEditVis) btnEditVis.hidden = isEditingVis;
    if (btnSaveVis) btnSaveVis.hidden = !isEditingVis;
    if (btnCancelVis) btnCancelVis.hidden = !isEditingVis;
    if (visDirtyPill) visDirtyPill.hidden = !isEditingVis;

    const tbody = document.getElementById("settings-biodata-tbody");
    if (!tbody || (document.activeElement && tbody.contains(document.activeElement))) return;

    const rows =
      isEditingVis && Array.isArray(studioUiState.visibilityDraft)
        ? studioUiState.visibilityDraft
        : state.settings?.biodataVisibility || [];
    tbody.innerHTML = rows
      .map(
        (row) => `
          <tr>
            <td>${escapeHtml(row.label)}</td>
            <td class="col-center">
              <input
                type="checkbox"
                data-vis-key="${escapeHtml(row.key)}"
                data-vis-target="profileResume"
                ${row.profileResume ? "checked" : ""}
                ${isEditingVis ? "" : "disabled"}
              />
            </td>
            <td class="col-center">
              <input
                type="checkbox"
                data-vis-key="${escapeHtml(row.key)}"
                data-vis-target="coverLetter"
                ${row.coverLetter ? "checked" : ""}
                ${isEditingVis ? "" : "disabled"}
              />
            </td>
          </tr>
        `
      )
      .join("");
  }

  function getGroupItemCountLabel(sectionKey, state) {
    if (sectionKey === "bio") return "Utama";
    const count = Array.isArray(state.profile?.[sectionKey]?.items)
      ? state.profile[sectionKey].items.length
      : 0;
    return `${count}`;
  }

  const STUDIO_TAB_META = {
    edit: { label: "Kelola Data Profil", icon: "layers" },
    settings: { label: "Visibilitas, Privasi & Tema", icon: "sliders-horizontal" },
    resume: { label: "Resume", icon: "file-text" },
    "cover-letter": { label: "Cover Letter", icon: "mail-check" }
  };

  const STUDIO_SETTINGS_SECTIONS = [
    { key: "items", targetId: "settings-sec-items", label: "Jumlah Item", icon: "list-ordered" },
    { key: "theme", targetId: "studio-theme-card", label: "Tema & Palet Warna", icon: "palette" },
    { key: "privacy", targetId: "studio-privacy-card", label: "Privasi Mesin Pencari", icon: "shield-check" },
    { key: "visibility", targetId: "studio-visibility-card", label: "Visibilitas Kolom Biodata", icon: "eye" }
  ];

  function getStudioResumeSections(state) {
    if (global.ResumeStudio && typeof global.ResumeStudio.getSectionsForNav === "function") {
      return global.ResumeStudio.getSectionsForNav(state);
    }
    return [];
  }

  function syncStickyStatusBarState() {
    const rbMobileSwitchEl = document.getElementById("rb-mobile-switch");
    if (rbMobileSwitchEl) {
      if (studioUiState.activeTab !== "resume") {
        rbMobileSwitchEl.classList.remove("is-stuck");
      } else {
        const rbRect = rbMobileSwitchEl.getBoundingClientRect();
        rbMobileSwitchEl.classList.toggle("is-stuck", rbRect.top <= 72 && global.scrollY > 12);
      }
    }
    const clMobileSwitchEl = document.getElementById("cl-mobile-switch");
    if (clMobileSwitchEl) {
      if (studioUiState.activeTab !== "cover-letter") {
        clMobileSwitchEl.classList.remove("is-stuck");
      } else {
        const clRect = clMobileSwitchEl.getBoundingClientRect();
        clMobileSwitchEl.classList.toggle("is-stuck", clRect.top <= 72 && global.scrollY > 12);
      }
    }
    const statusBarEl = document.getElementById("studio-status-bar");
    if (!statusBarEl) return;
    if (
      statusBarEl.hidden ||
      studioUiState.activeTab === "resume" ||
      studioUiState.activeTab === "cover-letter"
    ) {
      statusBarEl.classList.remove("is-stuck");
      return;
    }
    const rect = statusBarEl.getBoundingClientRect();
    statusBarEl.classList.toggle("is-stuck", rect.top <= 72 && global.scrollY > 12);
  }

  function closeFloatingStudioPopovers(exceptPanelId = null) {
    ["studio-floating-groups", "studio-floating-tabs"].forEach((id) => {
      if (id === exceptPanelId) return;
      const aside = document.getElementById(id);
      if (!aside) return;
      aside.classList.remove("is-open");
      const toggle = aside.querySelector(".toc-mobile-btn");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function renderStudioFloatingTabs() {
    const floatingTabs = document.getElementById("studio-floating-tabs");
    if (!floatingTabs) return;

    const meta = STUDIO_TAB_META[studioUiState.activeTab] || STUDIO_TAB_META.edit;
    const toggleBtn = document.getElementById("studio-floating-tabs-toggle");

    if (toggleBtn) {
      toggleBtn.setAttribute("aria-label", `Mode Kerja Studio: ${meta.label}`);
      toggleBtn.setAttribute("title", `Mode Kerja Studio: ${meta.label}`);
      toggleBtn.innerHTML = `${iconTag(meta.icon, "ui-icon")}<span id="studio-floating-tab-label">${escapeHtml(meta.label)}</span>`;
      refreshIcons(toggleBtn);
    }

    floatingTabs.querySelectorAll("[data-studio-tab]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-studio-tab") === studioUiState.activeTab;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", String(isMatch));
    });
  }

  function syncSettingsNavHighlight(activeKey) {
    const secMeta =
      STUDIO_SETTINGS_SECTIONS.find((s) => s.key === activeKey) || STUDIO_SETTINGS_SECTIONS[0];
    studioUiState.activeSettingsSection = secMeta.key;

    if (studioUiState.activeTab !== "settings") return;

    const toggleBtn = document.getElementById("studio-floating-groups-toggle");
    if (toggleBtn) {
      toggleBtn.innerHTML = `${iconTag(secMeta.icon, "ui-icon")}<span id="studio-floating-group-label">${escapeHtml(secMeta.label)}</span>`;
      refreshIcons(toggleBtn);
    }

    const floatingList = document.getElementById("studio-floating-groups-list");
    if (floatingList) {
      floatingList.querySelectorAll("[data-settings-section]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-settings-section") === secMeta.key);
      });
    }
  }

  function syncResumeNavHighlight(activeKey, state) {
    const sections = getStudioResumeSections(state || (APP() ? APP().getState() : null));
    const secMeta = sections.find((s) => s.key === activeKey) || sections[0];
    if (!secMeta) return;
    studioUiState.activeResumeSection = secMeta.key;

    if (studioUiState.activeTab !== "resume") return;

    const toggleBtn = document.getElementById("studio-floating-groups-toggle");
    if (toggleBtn) {
      toggleBtn.innerHTML = `${iconTag(secMeta.icon, "ui-icon")}<span id="studio-floating-group-label">${escapeHtml(secMeta.label)}</span>`;
      refreshIcons(toggleBtn);
    }

    const floatingList = document.getElementById("studio-floating-groups-list");
    if (floatingList) {
      floatingList.querySelectorAll("[data-resume-nav-section]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-resume-nav-section") === secMeta.key);
      });
    }
  }

  function renderStudioLeftFloatingPanel(state) {
    const floatingGroups = document.getElementById("studio-floating-groups");
    const floatingList = document.getElementById("studio-floating-groups-list");
    const toggleBtn = document.getElementById("studio-floating-groups-toggle");
    const tab = studioUiState.activeTab;

    if (!floatingGroups || !floatingList) return;

    if (tab === "edit") {
      floatingGroups.hidden = false;
      floatingGroups.setAttribute("aria-label", "Pilih Kelompok Profil");

      const activeMeta = APP().SECTION_META[studioUiState.activeGroup];
      const activeIcon = state?.profile?.[studioUiState.activeGroup]?.icon || activeMeta?.icon || "list";
      const activeTitle = activeMeta?.title || studioUiState.activeGroup;

      if (toggleBtn) {
        toggleBtn.setAttribute("title", "Pilih Kelompok Profil");
        toggleBtn.innerHTML = `${iconTag(activeIcon, "ui-icon")}<span id="studio-floating-group-label">${escapeHtml(activeTitle)}</span>`;
        refreshIcons(toggleBtn);
      }

      floatingList.setAttribute("aria-label", "Daftar Kelompok Profil");
      floatingList.innerHTML = SECTION_ORDER.map((key) => {
        const meta = APP().SECTION_META[key];
        const secIcon = state?.profile?.[key]?.icon || meta.icon;
        const isActive = studioUiState.activeGroup === key;
        const countLabel =
          key === "bio" ? "Utama" : getGroupItemCountLabel(key, state);
        return `
          <li>
            <button
              type="button"
              class="toc-link studio-floating-link ${isActive ? "is-active" : ""}"
              data-group-tab="${escapeHtml(key)}"
            >
              ${iconTag(secIcon, "toc-icon")}
              <span class="studio-floating-text">${escapeHtml(meta.title)}</span>
              <span class="studio-floating-count ${key === "bio" ? "is-bio-tag" : ""}">${escapeHtml(countLabel)}</span>
            </button>
          </li>
        `;
      }).join("");
      refreshIcons(floatingList);
      return;
    }

    if (tab === "settings") {
      floatingGroups.hidden = false;
      floatingGroups.setAttribute("aria-label", "Navigasi Visibilitas, Privasi & Tema");

      const activeSec =
        STUDIO_SETTINGS_SECTIONS.find((s) => s.key === studioUiState.activeSettingsSection) ||
        STUDIO_SETTINGS_SECTIONS[0];

      if (toggleBtn) {
        toggleBtn.setAttribute("title", "Pilih Bagian Pengaturan");
        toggleBtn.innerHTML = `${iconTag(activeSec.icon, "ui-icon")}<span id="studio-floating-group-label">${escapeHtml(activeSec.label)}</span>`;
        refreshIcons(toggleBtn);
      }

      floatingList.setAttribute("aria-label", "Daftar Bagian Pengaturan");
      floatingList.innerHTML = STUDIO_SETTINGS_SECTIONS.map((sec) => {
        const isActive = sec.key === activeSec.key;
        return `
          <li>
            <button
              type="button"
              class="toc-link studio-floating-link ${isActive ? "is-active" : ""}"
              data-settings-section="${escapeHtml(sec.key)}"
            >
              ${iconTag(sec.icon, "toc-icon")}
              <span class="studio-floating-text">${escapeHtml(sec.label)}</span>
            </button>
          </li>
        `;
      }).join("");
      refreshIcons(floatingList);
      return;
    }

    if (tab === "resume") {
      floatingGroups.hidden = true;
      floatingGroups.classList.remove("is-open");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
      return;
    }

    if (tab === "cover-letter") {
      floatingGroups.hidden = true;
      floatingGroups.classList.remove("is-open");
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", "false");
      return;
    }

    floatingGroups.hidden = true;
  }

  function renderStudioGroupTabs(state) {
    const bannerEl = document.getElementById("studio-active-group-banner");
    const activeMeta = APP().SECTION_META[studioUiState.activeGroup];

    renderStudioLeftFloatingPanel(state);

    if (bannerEl) {
      const perPage = APP().getItemsPerPage(state);
      const countText =
        studioUiState.activeGroup === "bio"
          ? "Ringkasan Hero, Biodata & Kontak Utama"
          : `${getGroupItemCountLabel(studioUiState.activeGroup, state)} item tersimpan • ${perPage}/halaman`;
      bannerEl.innerHTML = `
        <span>Sedang mengedit: <strong>${escapeHtml(activeMeta?.title || studioUiState.activeGroup)}</strong></span>
        <span class="active-banner-sub">${escapeHtml(countText)}</span>
      `;
    }

    renderStudioFloatingTabs();
  }

  function getItemTitlePreview(sectionKey, item) {
    switch (sectionKey) {
      case "education":
        return `${item.schoolOrCampus || "Pendidikan"} (${item.type === "informal" ? "Informal" : "Formal"})`;
      case "experience":
        return `${item.role || "Posisi"} — ${item.company || "Perusahaan"}`;
      case "skill":
        return item.name || "Skill";
      case "achievement":
        return item.title || "Prestasi";
      case "courseTraining":
        return item.title || "Kursus / Pelatihan";
      case "scientificPublication":
        return `${item.title || "Publication"}${item.year ? ` (${item.year})` : ""}`;
      case "book":
        return `${item.title || "Book"}${item.year ? ` (${item.year})` : ""}`;
      case "language":
        return `${item.language || "Bahasa"}${item.proficiency ? ` (${item.proficiency})` : ""}`;
      case "organization":
        return `${item.organizationName || "Organisasi"}${item.role ? ` — ${item.role}` : ""}`;
      case "project":
        return item.title || "Proyek";
      case "interest":
        return item.name || "Minat";
      case "socialMedia":
        return `${item.platform || "Sosmed"}: ${item.username || item.url || ""}`;
      default:
        return item.id || "Item";
    }
  }

  function renderItemFormHtml(groupKey, item = null) {
    const isEditing = Boolean(item && item.id);
    const formId = isEditing ? "studio-edit-item-form" : "studio-add-item-form";
    const submitLabel = isEditing ? "Simpan Perubahan Item" : `Simpan ${APP().SECTION_META[groupKey]?.title || "Item"}`;
    const cancelBtnHtml = `<button type="button" id="btn-cancel-edit-item" class="btn-secondary-action">Batal</button>`;

    const val = (k, fallback = "") => escapeHtml(item && item[k] !== undefined && item[k] !== null ? item[k] : fallback);
    const techVal = () => {
      if (!item || !item.techStack) return "";
      return escapeHtml(Array.isArray(item.techStack) ? item.techStack.join(", ") : String(item.techStack));
    };

    const renderItemImageInputCardHtml = (imageValue, labelText, placeholderText = "./assets/foto.jpg atau https://...") => {
      const safeThumb = sanitizeUrl(imageValue);
      return `
        <div class="full-span media-input-card">
          <label>
            ${escapeHtml(labelText)}
            <input type="text" name="image" value="${escapeHtml(imageValue || "")}" placeholder="${escapeHtml(placeholderText)}" />
          </label>
          <div class="media-upload-row">
            <img class="media-thumb-item" src="${escapeHtml(safeThumb)}" alt="Preview Foto" referrerpolicy="no-referrer" ${safeThumb ? "" : "hidden"} />
            <label class="btn-mini file-upload-label">
              <span>Upload Foto (Auto-Compress)</span>
              <input type="file" data-item-image-file="1" accept="image/png,image/jpeg,image/webp" hidden />
            </label>
            <button type="button" class="btn-mini" data-clear-item-image="1">Hapus Foto</button>
          </div>
        </div>
      `;
    };

    switch (groupKey) {
      case "education": {
        const eduType = item && item.type === "informal" ? "informal" : "formal";
        const hideFormal = eduType === "informal" ? 'style="display:none"' : "";
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Type
              <select name="type" id="edu-type-select">
                <option value="formal" ${eduType === "formal" ? "selected" : ""}>Formal</option>
                <option value="informal" ${eduType === "informal" ? "selected" : ""}>Informal</option>
              </select>
            </label>
            <label>Name of School / Campus <input type="text" name="schoolOrCampus" value="${val("schoolOrCampus")}" required /></label>
            <label data-formal-only="1" ${hideFormal}>Department <input type="text" name="department" value="${val("department")}" /></label>
            <label>Entry Year <input type="text" name="entryYear" value="${val("entryYear")}" placeholder="misal: 2018" /></label>
            <label>Graduation Year <input type="text" name="graduationYear" value="${val("graduationYear")}" placeholder="misal: 2022 atau Present" /></label>
            <label data-formal-only="1" ${hideFormal}>Score <input type="text" name="score" value="${val("score")}" placeholder="misal: 3.80 / 4.00" /></label>
            <label class="full-span">Note <textarea name="note" rows="2">${val("note")}</textarea></label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      }
      case "experience":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Role / Job Title <input type="text" name="role" value="${val("role")}" required /></label>
            <label>Company <input type="text" name="company" value="${val("company")}" required /></label>
            <label>Employment Type <input type="text" name="employmentType" value="${val("employmentType")}" placeholder="Full-time / Contract" /></label>
            <label>Location <input type="text" name="location" value="${val("location")}" /></label>
            <label>Start Date <input type="text" name="startDate" value="${val("startDate")}" placeholder="2022-01" /></label>
            <label>End Date <input type="text" name="endDate" value="${val("endDate")}" placeholder="2024-12 atau Present" /></label>
            <label class="checkbox-inline full-span"><input type="checkbox" name="isCurrent" ${item && item.isCurrent ? "checked" : ""} /> Masih aktif bekerja (Current)</label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "skill": {
        const curLevel = item && item.level ? String(item.level).trim() : "";
        const skillLevels = ["Beginner", "Intermediate", "Advanced", "Expert"];
        const hasCustomSkillLevel = curLevel && !skillLevels.includes(curLevel);
        const pctVal = parseOptionalPercent(item ? item.percentage : "");
        const sliderVal = pctVal !== null ? pctVal : 0;
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Skill Name <input type="text" name="name" value="${val("name")}" required /></label>
            <label>Category <input type="text" name="category" value="${val("category")}" placeholder="Hard Skill / Soft Skill" /></label>
            <div class="full-span sub-form-box skill-scale-box">
              <h4>Skala Kemahiran (0–100, Opsional)</h4>
              <div class="slider-score-row">
                <input type="range" min="0" max="100" step="1" data-skill-range="1" value="${sliderVal}" aria-label="Slider Skala Skill 0-100" />
                <div class="slider-num-wrap">
                  <input type="number" name="percentage" min="0" max="100" step="1" data-skill-number="1" value="${pctVal !== null ? pctVal : ""}" placeholder="0-100" aria-label="Angka Skala Skill" />
                  <span class="slider-pct-unit">/ 100</span>
                </div>
                <button type="button" class="btn-mini" data-clear-skill-pct="1">Kosongkan</button>
              </div>
              <p class="setting-hint" style="margin:6px 0 0;">Menggeser skala 0–100 akan mengisi saran Label Level di bawah secara otomatis, namun Anda tetap bebas mengganti Label Level secara manual tanpa terikat.</p>
            </div>
            <label class="full-span">Label Level
              <select name="level">
                <option value="">-- Tidak Ditampilkan --</option>
                ${skillLevels
                  .map(
                    (lvl) => `<option value="${escapeHtml(lvl)}" ${curLevel === lvl ? "selected" : ""}>${escapeHtml(lvl)}</option>`
                  )
                  .join("")}
                ${hasCustomSkillLevel ? `<option value="${escapeHtml(curLevel)}" selected>${escapeHtml(curLevel)} (Custom)</option>` : ""}
              </select>
            </label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      }
      case "achievement":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Title <input type="text" name="title" value="${val("title")}" required /></label>
            <label>Issuer <input type="text" name="issuer" value="${val("issuer")}" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" /></label>
            <label>Credential ID / URL Verifikasi <input type="text" name="credentialId" value="${val("credentialId")}" placeholder="Nomor surat atau URL verifikasi" /></label>
            <label class="full-span">News URL <input type="text" name="newsUrl" value="${val("newsUrl")}" placeholder="https://..." /></label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Foto Sertifikat / Dokumentasi Penghargaan (Path Repo ./assets/cert.jpg, URL, atau Upload Foto Lokal)",
              "./assets/certificate.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "courseTraining":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Course / Training Title <input type="text" name="title" value="${val("title")}" required /></label>
            <label>Organizer <input type="text" name="organizer" value="${val("organizer")}" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" /></label>
            <label>Credential ID <input type="text" name="credentialId" value="${val("credentialId")}" /></label>
            <label class="full-span">Note <textarea name="note" rows="2">${val("note")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Foto Sertifikat Pelatihan (Path Repo ./assets/course.jpg, URL, atau Upload Foto Lokal)",
              "./assets/course-cert.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "scientificPublication":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label class="full-span">Publication Title <input type="text" name="title" value="${val("title")}" required placeholder="Judul artikel ilmiah / prosiding" /></label>
            <label>Authors <input type="text" name="authors" value="${val("authors")}" placeholder="Nama Penulis 1, Penulis 2" /></label>
            <label>Journal / Conference <input type="text" name="journalOrConference" value="${val("journalOrConference")}" placeholder="IEEE / Jurnal Nasional Sinta 2" /></label>
            <label>Publication Type <input type="text" name="publicationType" value="${val("publicationType")}" placeholder="Journal Article / Conference Paper" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" placeholder="2024" /></label>
            <label class="full-span">DOI / URL Publikasi <input type="text" name="doiOrUrl" value="${val("doiOrUrl")}" placeholder="https://doi.org/... atau nomor DOI" /></label>
            <label class="full-span">Abstract / Highlight Note <textarea name="abstractOrNote" rows="2">${val("abstractOrNote")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Foto Halaman Publikasi / Dokumentasi Riset (Path Repo, URL, atau Upload Foto Lokal)",
              "./assets/publication-thumb.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "book":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label class="full-span">Book Title <input type="text" name="title" value="${val("title")}" required placeholder="Judul buku yang ditulis" /></label>
            <label>Role <input type="text" name="role" value="${val("role")}" placeholder="Author / Co-Author / Editor" /></label>
            <label>Publisher <input type="text" name="publisher" value="${val("publisher")}" placeholder="Nama Penerbit" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" placeholder="2024" /></label>
            <label>ISBN <input type="text" name="isbn" value="${val("isbn")}" placeholder="978-602-..." /></label>
            <label class="full-span">Book URL / Katalog <input type="text" name="url" value="${val("url")}" placeholder="https://..." /></label>
            <label class="full-span">Description / Synopsis <textarea name="description" rows="2">${val("description")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Sampul Buku / Book Cover (Path Repo ./assets/book-cover.jpg, URL, atau Upload Foto Lokal)",
              "./assets/book-cover.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "language": {
        const curProf = item && item.proficiency ? String(item.proficiency).trim() : "";
        const profLevels = [
          "Elementary (A1-A2)",
          "Intermediate (B1)",
          "Upper-Intermediate (B2)",
          "Fluent (C1)",
          "Native / Bilingual (C2)"
        ];
        const hasCustomProf = curProf && !profLevels.includes(curProf);
        const hasSubSkills = getLanguageSubSkillsList(item).length > 0;
        const subInputsHtml = LANGUAGE_SUBSKILL_FIELDS.map((f) => {
          const p = parseOptionalPercent(item ? item[f.key] : "");
          return `
            <div class="lang-sub-control">
              <label for="lang-num-${f.key}">${escapeHtml(f.label)}</label>
              <div class="slider-score-row is-compact">
                <input type="range" min="0" max="100" step="1" data-lang-range="${f.key}" value="${p !== null ? p : 0}" aria-label="Slider ${escapeHtml(f.label)}" />
                <div class="slider-num-wrap">
                  <input id="lang-num-${f.key}" type="number" name="${f.key}" min="0" max="100" step="1" data-lang-number="${f.key}" value="${p !== null ? p : ""}" placeholder="0-100" />
                  <span class="slider-pct-unit">/ 100</span>
                </div>
              </div>
            </div>
          `;
        }).join("");
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Language <input type="text" name="language" value="${val("language")}" required placeholder="misal: English, Japanese" /></label>
            <label>Proficiency Level
              <select name="proficiency">
                <option value="">-- Tidak Ditampilkan --</option>
                ${profLevels
                  .map(
                    (lvl) => `<option value="${escapeHtml(lvl)}" ${curProf === lvl ? "selected" : ""}>${escapeHtml(lvl)}</option>`
                  )
                  .join("")}
                ${hasCustomProf ? `<option value="${escapeHtml(curProf)}" selected>${escapeHtml(curProf)} (Custom)</option>` : ""}
              </select>
            </label>
            <label>Language Test <input type="text" name="testName" value="${val("testName")}" placeholder="TOEFL ITP / IELTS / JLPT" /></label>
            <label>Test Score <input type="text" name="testScore" value="${val("testScore")}" placeholder="misal: 565, 7.5, atau N2" /></label>
            <div class="full-span sub-form-box lang-subskills-card">
              <label class="checkbox-inline">
                <input type="checkbox" id="lang-subskills-toggle" ${hasSubSkills ? "checked" : ""} />
                <span>Tambahkan Rincian Kemampuan Bahasa (Skala 0–100, Opsional)</span>
              </label>
              <div id="lang-subskills-box" class="lang-subskills-grid" ${hasSubSkills ? "" : "hidden"}>
                ${subInputsHtml}
              </div>
            </div>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      }
      case "organization":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Organization Name <input type="text" name="organizationName" value="${val("organizationName")}" required /></label>
            <label>Role / Position <input type="text" name="role" value="${val("role")}" /></label>
            <label>Period <input type="text" name="period" value="${val("period")}" placeholder="misal: 2019 - 2021" /></label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Foto Dokumentasi Kegiatan (Path Repo ./assets/org.jpg, URL, atau Upload Foto Lokal)",
              "./assets/org-activity.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "project":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Project Title <input type="text" name="title" value="${val("title")}" required /></label>
            <label>Role <input type="text" name="role" value="${val("role")}" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" /></label>
            <label>URL / Demo <input type="text" name="url" value="${val("url")}" placeholder="https://..." /></label>
            <label class="full-span">Tech Stack (pisahkan dengan koma) <input type="text" name="techStack" value="${techVal()}" placeholder="HTML, CSS, JS" /></label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Thumbnail / Pratinjau Proyek (Path Repo ./assets/project.jpg, URL, atau Upload Foto Lokal)",
              "./assets/project-preview.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "interest":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Interest <input type="text" name="name" value="${val("name")}" required /></label>
            <label>Note <input type="text" name="note" value="${val("note")}" /></label>
            ${renderItemImageInputCardHtml(
              item && item.image ? item.image : "",
              "Foto Karya / Aktivitas Minat (Path Repo ./assets/interest.jpg, URL, atau Upload Foto Lokal)",
              "./assets/interest-photo.jpg atau https://..."
            )}
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "socialMedia": {
        const platforms = [
          "LinkedIn",
          "GitHub",
          "Instagram",
          "Pinterest",
          "YouTube",
          "WhatsApp",
          "TikTok",
          "Facebook",
          "X",
          "Website / Portfolio"
        ];
        const curPlat = item && item.platform ? String(item.platform).trim() : "LinkedIn";
        const hasCustomPlat = curPlat && !platforms.includes(curPlat);
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Platform
              <div class="social-select-row">
                <span id="social-modal-brand-preview">${renderSocialBrandBadge(curPlat)}</span>
                <select name="platform">
                  ${platforms.map((p) => `<option value="${escapeHtml(p)}" ${curPlat === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
                  ${hasCustomPlat ? `<option value="${escapeHtml(curPlat)}" selected>${escapeHtml(curPlat)} (Custom)</option>` : ""}
                </select>
              </div>
            </label>
            <label>Username / Handle <input type="text" name="username" value="${val("username")}" placeholder="@username" /></label>
            <label class="full-span">URL <input type="text" name="url" value="${val("url")}" placeholder="https://..." /></label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      }
      default:
        return "";
    }
  }

  function bindSignaturePadCanvas() {
    const canvas = document.getElementById("bio-signature-canvas");
    if (!canvas || canvas.dataset.bound) return;
    canvas.dataset.bound = "1";

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";

    let drawing = false;
    let hasStroke = false;

    const getPos = (evt) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (evt.clientX - rect.left) * scaleX,
        y: (evt.clientY - rect.top) * scaleY
      };
    };

    canvas.addEventListener("pointerdown", (e) => {
      drawing = true;
      hasStroke = true;
      canvas.setPointerCapture(e.pointerId);
      const pos = getPos(e);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!drawing) return;
      const pos = getPos(e);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    });

    const stopDraw = () => {
      drawing = false;
    };
    canvas.addEventListener("pointerup", stopDraw);
    canvas.addEventListener("pointercancel", stopDraw);

    const clearBtn = document.getElementById("btn-sig-pad-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasStroke = false;
      });
    }

    const applyBtn = document.getElementById("btn-sig-pad-apply");
    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        if (!hasStroke) {
          showToast("Silakan gambar tanda tangan terlebih dahulu.", true);
          return;
        }
        const dataUrl = canvas.toDataURL("image/png");
        const inputEl = document.querySelector('#studio-bio-form input[name="signature"]');
        if (inputEl) inputEl.value = dataUrl;
        const previewEl = document.getElementById("bio-signature-thumb");
        if (previewEl) {
          previewEl.src = dataUrl;
          previewEl.hidden = false;
        }
        const padBox = document.getElementById("bio-signature-pad-box");
        if (padBox) padBox.hidden = true;
        markFormDirty("bio");
        showToast("Tanda tangan diterapkan. Klik 'Simpan Biodata' untuk menyimpan.");
      });
    }
  }

  function renderStudioItemsListMarkup(groupKey, items, itemsPerPage, filterQuery) {
    const q = String(filterQuery || "").trim().toLowerCase();
    const entries = items
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (!q) return true;
        return Object.keys(item || {}).some((k) => {
          if (k === "id" || k === "image") return false;
          const v = item[k];
          if (Array.isArray(v)) return v.join(" ").toLowerCase().includes(q);
          return String(v || "").toLowerCase().includes(q);
        });
      });

    if (!items.length) {
      return `<p class="empty-note">Belum ada item pada bagian ini. Klik tombol <strong>+ Tambah Item</strong> di atas untuk menambahkan.</p>`;
    }

    if (!entries.length) {
      return `<p class="empty-note">Tidak ada item yang cocok dengan pencarian "${escapeHtml(filterQuery)}".</p>`;
    }

    const isFiltered = Boolean(q);
    return entries
      .map(({ item, origIdx }) => {
        let extraMetaHtml = "";
        if (groupKey === "skill") {
          const pct = parseOptionalPercent(item.percentage);
          const meterHtml = renderMeterBars(getSkillLevelStep(item.level), 4, item.level);
          extraMetaHtml = `${pct !== null ? `<span class="studio-pct-pill">${pct}/100</span>` : ""}${meterHtml}`;
        } else if (groupKey === "language") {
          const meterHtml = renderMeterBars(getLanguageLevelStep(item.proficiency), 5, item.proficiency);
          const subCount = getLanguageSubSkillsList(item).length;
          extraMetaHtml = `${meterHtml}${subCount ? `<span class="studio-sub-pill">${subCount} aspek</span>` : ""}`;
        } else if (groupKey === "socialMedia") {
          extraMetaHtml = "";
        }

        const socialLogoHtml =
          groupKey === "socialMedia" ? renderSocialBrandBadge(item.platform, "is-sm") : "";
        const safeItemThumb = sanitizeUrl(item.image);
        const itemThumbHtml = safeItemThumb
          ? `<img class="studio-item-thumb" src="${escapeHtml(safeItemThumb)}" alt="" referrerpolicy="no-referrer" />`
          : "";
        const cutoffHtml =
          !isFiltered && items.length > itemsPerPage && origIdx === itemsPerPage
            ? `<div class="studio-pagination-cutoff"><span>Batas Halaman 1 Profil (${itemsPerPage} item) — item di bawah masuk modal Load More</span></div>`
            : "";

        return `
          ${cutoffHtml}
          <div class="studio-item-row" data-item-id="${escapeHtml(item.id)}">
            <div class="studio-item-info">
              <span class="item-order-num">#${origIdx + 1}</span>
              ${socialLogoHtml}
              ${itemThumbHtml}
              <strong>${escapeHtml(getItemTitlePreview(groupKey, item))}</strong>
              ${extraMetaHtml}
            </div>
            <div class="studio-item-actions">
              <button type="button" class="btn-mini" data-edit-item-id="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="btn-mini" data-move-dir="up" data-item-id="${escapeHtml(item.id)}" ${isFiltered || origIdx === 0 ? "disabled" : ""} title="${isFiltered ? "Kosongkan filter untuk menggeser urutan" : "Geser ke atas"}">↑</button>
              <button type="button" class="btn-mini" data-move-dir="down" data-item-id="${escapeHtml(item.id)}" ${isFiltered || origIdx === items.length - 1 ? "disabled" : ""} title="${isFiltered ? "Kosongkan filter untuk menggeser urutan" : "Geser ke bawah"}">↓</button>
              <button type="button" class="btn-mini btn-danger" data-delete-item-id="${escapeHtml(item.id)}">Hapus</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderStudioGroupEditor(state) {
    const editorContainer = document.getElementById("studio-group-editor");
    if (!editorContainer) return;

    const activeEl = document.activeElement;
    if (
      !studioUiState.forceEditorRender &&
      (studioUiState.dirty.bio ||
        studioUiState.dirty.item ||
        (activeEl &&
          editorContainer.contains(activeEl) &&
          (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")))
    ) {
      return;
    }
    studioUiState.forceEditorRender = false;

    const groupKey = studioUiState.activeGroup;
    const sec = state.profile[groupKey];
    const meta = APP().SECTION_META[groupKey];
    const currentIcon = sec.icon || meta.icon;
    const quickIcons = SECTION_ICON_SUGGESTIONS[groupKey] || [];

    const quickPicksHtml = quickIcons.length
      ? `
        <div class="icon-quick-picks" aria-label="Pilihan ikon cepat">
          ${quickIcons
            .map(
              (ic) => `
                <button
                  type="button"
                  class="icon-pick-btn ${currentIcon === ic ? "is-active" : ""}"
                  data-pick-icon="${escapeHtml(ic)}"
                  title="Pakai ikon ${escapeHtml(ic)}"
                >
                  ${iconTag(ic)}
                  <span>${escapeHtml(ic)}</span>
                </button>
              `
            )
            .join("")}
        </div>
      `
      : "";

    const iconControlHtml = `
      <div class="field-row icon-setting-row">
        <div class="icon-input-wrap">
          <label>
            <span>Icon Kelompok (${escapeHtml(meta.title)})</span>
            <input type="text" id="studio-section-icon-input" value="${escapeHtml(currentIcon)}" placeholder="misal: user, briefcase, trophy" />
          </label>
          <div class="icon-preview-box">
            <span>Preview:</span>
            ${iconTag(currentIcon)}
          </div>
        </div>
        ${quickPicksHtml}
      </div>
    `;

    if (groupKey === "bio") {
      const b = sec.data || {};
      const safeAvatarThumb = sanitizeUrl(b.avatar);
      const safeSigThumb = sanitizeUrl(b.signature);
      const titleSlots =
        typeof APP().getBioTitleSlots === "function"
          ? APP().getBioTitleSlots(b)
          : { prefix: String(b.titlePrefix || "").trim(), suffix: String(b.titleSuffix || "").trim() };
      const curGender = String(b.gender || "").trim();
      const genderOpts = ["Laki-laki", "Wanita"];
      const hasCustomGender = curGender && !genderOpts.includes(curGender);
      const curMarital = String(b.maritalStatus || "").trim();
      const maritalOpts = ["Belum Menikah", "Menikah", "Cerai Hidup", "Cerai Mati"];
      const hasCustomMarital = curMarital && !maritalOpts.includes(curMarital);

      editorContainer.innerHTML = `
        <div class="editor-panel-header">
          <h3>${iconTag(currentIcon)} <span>Edit Biodata &amp; Kontak Utama</span></h3>
        </div>
        ${iconControlHtml}
        <form id="studio-bio-form" class="studio-form-grid">
          <div class="full-span media-input-card">
            <label>
              Profile Photo / Avatar (Path Repo ./assets/avatar.jpg, URL, atau Upload Foto Lokal)
              <input type="text" name="avatar" value="${escapeHtml(b.avatar)}" placeholder="./assets/avatar.jpg atau https://..." />
            </label>
            <div class="media-upload-row">
              <img id="bio-avatar-thumb" class="media-thumb-avatar" src="${escapeHtml(safeAvatarThumb)}" alt="Preview Avatar" ${safeAvatarThumb ? "" : "hidden"} />
              <label class="btn-mini file-upload-label">
                <span>Upload Foto (Auto-Compress)</span>
                <input type="file" id="bio-avatar-file-input" accept="image/png,image/jpeg,image/webp" hidden />
              </label>
              <button type="button" id="btn-clear-avatar" class="btn-mini">Hapus Foto</button>
            </div>
          </div>

          <label>Full Name <input type="text" name="fullName" value="${escapeHtml(b.fullName)}" /></label>
          <label>Nick Name <input type="text" name="nickName" value="${escapeHtml(b.nickName)}" /></label>

          <div class="full-span sub-form-box bio-titles-box">
            <div class="bio-titles-head">
              <div>
                <h4>Gelar / Professional Title (Hero &amp; Header Dokumen)</h4>
                <p class="setting-hint" style="margin:2px 0 0;">Isi gelar depan (Prefix) dan/atau gelar belakang (Suffix). Jika terisi, gelar otomatis ditampilkan bersama nama pada Hero Profil.</p>
              </div>
            </div>
            <div class="studio-form-grid">
              <label>Gelar Depan / Prefix (Opsional)
                <input type="text" name="titlePrefix" value="${escapeHtml(titleSlots.prefix)}" placeholder="misal: Dr., Ir., Prof." />
              </label>
              <label>Gelar Belakang / Suffix (Opsional)
                <input type="text" name="titleSuffix" value="${escapeHtml(titleSlots.suffix)}" placeholder="misal: S.Kom., M.T." />
              </label>
            </div>
            <div class="bio-title-preview">
              <span class="bio-title-preview-label">Pratinjau Nama di Hero:</span>
              <strong id="bio-fullname-title-preview">${escapeHtml(b.fullName || "Nama Lengkap")}</strong>
            </div>
          </div>

          <label class="full-span">Headline (Hero) <input type="text" name="headline" value="${escapeHtml(b.headline)}" /></label>
          <label class="full-span">Summary / Bio Singkat (Ditampilkan di Hero Profil) <textarea name="summary" rows="3">${escapeHtml(b.summary)}</textarea></label>

          <label>City of Birth <input type="text" name="cityOfBirth" value="${escapeHtml(b.cityOfBirth)}" /></label>
          <label>Place of Birth <input type="text" name="placeOfBirth" value="${escapeHtml(b.placeOfBirth)}" /></label>

          <label>Date of Birth <input type="date" name="dateOfBirth" value="${escapeHtml(b.dateOfBirth)}" /></label>
          <label>Gender (Opsional)
            <select name="gender">
              <option value="">-- Tidak Dipilih --</option>
              ${genderOpts.map((g) => `<option value="${g}" ${curGender === g ? "selected" : ""}>${g}</option>`).join("")}
              ${hasCustomGender ? `<option value="${escapeHtml(curGender)}" selected>${escapeHtml(curGender)} (Custom)</option>` : ""}
            </select>
          </label>

          <label>Religion <input type="text" name="religion" value="${escapeHtml(b.religion)}" /></label>
          <label>Marital Status (Opsional)
            <select name="maritalStatus">
              <option value="">-- Tidak Dipilih --</option>
              ${maritalOpts.map((m) => `<option value="${m}" ${curMarital === m ? "selected" : ""}>${m}</option>`).join("")}
              ${hasCustomMarital ? `<option value="${escapeHtml(curMarital)}" selected>${escapeHtml(curMarital)} (Custom)</option>` : ""}
            </select>
          </label>

          <label class="full-span">Nationality <input type="text" name="nationality" value="${escapeHtml(b.nationality)}" /></label>

          <label>Phone <input type="text" name="phone" value="${escapeHtml(b.phone)}" /></label>
          <label>Email <input type="email" name="email" value="${escapeHtml(b.email)}" /></label>

          <label>Height (cm) <input type="number" step="any" name="heightCm" value="${escapeHtml(b.heightCm)}" placeholder="cm" /></label>
          <label>Weight (kg) <input type="number" step="any" name="weightKg" value="${escapeHtml(b.weightKg)}" placeholder="kg" /></label>

          <label class="full-span">Address <input type="text" name="address" value="${escapeHtml(b.address)}" /></label>

          <div class="full-span sub-form-box">
            <h4>WhatsApp Floating Action Button</h4>
            <div class="studio-form-grid">
              <label class="checkbox-inline full-span">
                <input type="checkbox" name="whatsappEnabled" ${b.whatsappEnabled ? "checked" : ""} />
                Tampilkan Tombol WhatsApp Melayang di Halaman Profil
              </label>
              <label>Nomor WhatsApp (Format Internasional, misal: 6281234567890)
                <input type="text" name="whatsappNumber" value="${escapeHtml(b.whatsappNumber)}" placeholder="6281234567890" />
              </label>
              <label>Pesan Sapaan Awal (Opsional)
                <input type="text" name="whatsappMessage" value="${escapeHtml(b.whatsappMessage)}" placeholder="Halo, saya ingin terhubung..." />
              </label>
            </div>
          </div>

          <div class="full-span media-input-card">
            <label>
              Signature (URL / Path Repo / Upload Gambar / Pad Tanda Tangan — khusus Cover Letter)
              <input type="text" name="signature" value="${escapeHtml(b.signature)}" placeholder="./assets/signature.png atau URL gambar" />
            </label>
            <div class="media-upload-row">
              <img id="bio-signature-thumb" class="media-thumb-signature" src="${escapeHtml(safeSigThumb)}" alt="Preview Tanda Tangan" ${safeSigThumb ? "" : "hidden"} />
              <label class="btn-mini file-upload-label">
                <span>Upload Tanda Tangan</span>
                <input type="file" id="bio-signature-file-input" accept="image/png,image/jpeg,image/webp" hidden />
              </label>
              <button type="button" id="btn-toggle-sig-pad" class="btn-mini">Gambar Tanda Tangan</button>
              <button type="button" id="btn-clear-signature" class="btn-mini">Hapus</button>
            </div>
            <div id="bio-signature-pad-box" class="sig-pad-box" hidden>
              <p class="setting-hint" style="margin-bottom:6px;">Gambar tanda tangan Anda pada kotak di bawah ini:</p>
              <canvas id="bio-signature-canvas" width="360" height="120" class="sig-pad-canvas"></canvas>
              <div class="form-actions" style="margin-top:8px;">
                <button type="button" id="btn-sig-pad-apply" class="btn-mini">Pakai Tanda Tangan</button>
                <button type="button" id="btn-sig-pad-clear" class="btn-mini">Ulangi</button>
              </div>
            </div>
          </div>

          <div class="full-span form-actions">
            <button type="submit" class="btn-primary">Simpan Biodata</button>
            <span id="studio-bio-dirty-pill" class="save-dirty-pill" ${studioUiState.dirty.bio ? "" : "hidden"}>Ada perubahan belum disimpan</span>
          </div>
        </form>
      `;
      updateBioTitleLivePreview();
      bindSignaturePadCanvas();
      captureFormBaseline("bio");
      updateDirtyIndicators();
      refreshIcons(editorContainer);
      return;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
    const itemsPerPage = APP().getItemsPerPage(state);

    const listHtml = renderStudioItemsListMarkup(
      groupKey,
      items,
      itemsPerPage,
      studioUiState.itemFilterQuery
    );

    const sortableGroups = ["experience", "education", "scientificPublication", "book"];
    const sortBtnHtml =
      sortableGroups.includes(groupKey) && items.length > 1
        ? `<button type="button" id="btn-sort-group-items" class="btn-mini">Urutkan Terbaru ↓</button>`
        : "";

    const filterRowHtml =
      items.length > 4
        ? `
          <div class="studio-filter-row">
            <input
              type="search"
              id="studio-item-filter-input"
              value="${escapeHtml(studioUiState.itemFilterQuery)}"
              placeholder="Filter cepat item ${escapeHtml(meta.title)}..."
              aria-label="Filter item ${escapeHtml(meta.title)}"
            />
            ${
              studioUiState.itemFilterQuery
                ? `<button type="button" id="btn-clear-item-filter" class="btn-mini">Reset Filter</button>`
                : ""
            }
          </div>
        `
        : "";

    editorContainer.innerHTML = `
      <div class="editor-panel-header editor-panel-header-row">
        <h3>${iconTag(currentIcon)} <span>Kelola ${escapeHtml(meta.title)}</span></h3>
        <div class="editor-panel-header-actions">
          ${sortBtnHtml}
          <button type="button" id="btn-open-add-item-modal" class="btn-primary btn-sm-action">
            ${iconTag("plus", "ui-icon")}
            <span>Tambah ${escapeHtml(meta.title)}</span>
          </button>
        </div>
      </div>
      ${iconControlHtml}
      ${filterRowHtml}
      <div id="studio-items-list-container" class="studio-items-list">${listHtml}</div>
    `;
    updateDirtyIndicators();
    refreshIcons(editorContainer);
  }

  function extractBioPayloadFromForm(formEl) {
    const fd = new FormData(formEl);
    const titlePrefix = String(fd.get("titlePrefix") || "").trim();
    const titleSuffix = String(fd.get("titleSuffix") || "").trim();
    const titles = [];
    if (titlePrefix) {
      titles.push({ id: "ttl-prefix", title: titlePrefix, position: "prefix", visible: true });
    }
    if (titleSuffix) {
      titles.push({ id: "ttl-suffix", title: titleSuffix, position: "suffix", visible: true });
    }
    const legacyTitle = [titlePrefix, titleSuffix].filter(Boolean).join(", ");
    const legacyPos = titlePrefix && !titleSuffix ? "prefix" : "suffix";

    return {
      avatar: fd.get("avatar") || "",
      fullName: fd.get("fullName") || "",
      nickName: fd.get("nickName") || "",
      titlePrefix,
      titleSuffix,
      professionalTitles: titles,
      professionalTitle: legacyTitle,
      titlePosition: legacyPos,
      headline: fd.get("headline") || "",
      summary: fd.get("summary") || "",
      cityOfBirth: fd.get("cityOfBirth") || "",
      placeOfBirth: fd.get("placeOfBirth") || "",
      dateOfBirth: fd.get("dateOfBirth") || "",
      gender: fd.get("gender") || "",
      religion: fd.get("religion") || "",
      maritalStatus: fd.get("maritalStatus") || "",
      nationality: fd.get("nationality") || "",
      heightCm: fd.get("heightCm") || "",
      weightKg: fd.get("weightKg") || "",
      phone: fd.get("phone") || "",
      email: fd.get("email") || "",
      address: fd.get("address") || "",
      whatsappEnabled: fd.get("whatsappEnabled") === "on",
      whatsappNumber: fd.get("whatsappNumber") || "",
      whatsappMessage: fd.get("whatsappMessage") || "",
      signature: fd.get("signature") || ""
    };
  }

  function extractCoverLetterPayloadFromForm(formEl) {
    if (
      global.CoverLetterStudio &&
      typeof global.CoverLetterStudio.extractPayloadFromForm === "function"
    ) {
      return global.CoverLetterStudio.extractPayloadFromForm(formEl);
    }
    const fd = new FormData(formEl);
    return {
      purpose: fd.get("purpose") === "academic" ? "academic" : "work",
      experienceLevel: fd.get("experienceLevel") === "fresh-graduate" ? "fresh-graduate" : "experienced",
      recipient: fd.get("recipient") || "",
      company: fd.get("company") || "",
      companyAddress: fd.get("companyAddress") || "",
      position: fd.get("position") || "",
      date: fd.get("date") || "",
      includeSignature: fd.get("includeSignature") === "on",
      body: fd.get("body") || ""
    };
  }

  function getDirtyBookmarkFormLabels() {
    const labels = [];
    if (studioUiState.dirty.bio && document.getElementById("studio-bio-form")) {
      labels.push("Biodata");
    }
    if (studioUiState.dirty.coverLetter && document.getElementById("cover-letter-form")) {
      labels.push("Cover Letter");
    }
    return labels;
  }

  function renderBookmarkUnsavedWarning() {
    const banner = document.getElementById("bm-unsaved-warning");
    const textEl = document.getElementById("bm-unsaved-warning-text");
    const chk = document.getElementById("bm-include-unsaved");
    if (!banner || !textEl) return;

    const labels = getDirtyBookmarkFormLabels();
    if (!labels.length) {
      banner.hidden = true;
      textEl.textContent = "";
      return;
    }

    if (chk && banner.hidden) {
      chk.checked = true;
    }
    textEl.innerHTML = `Terdeteksi perubahan form yang belum diklik Simpan pada <strong>${escapeHtml(labels.join(" & "))}</strong>.`;
    banner.hidden = false;
    refreshIcons(banner);
  }

  function commitUnsavedFormsBeforeBookmark() {
    const chk = document.getElementById("bm-include-unsaved");
    if (chk && !chk.checked) return [];

    const committed = [];
    const bioForm = document.getElementById("studio-bio-form");
    if (studioUiState.dirty.bio && bioForm) {
      const bioPayload = extractBioPayloadFromForm(bioForm);
      clearFormDirty("bio", true);
      studioUiState.forceEditorRender = true;
      APP().updateBio(bioPayload);
      committed.push("Biodata");
    }

    const clForm = document.getElementById("cover-letter-form");
    if (studioUiState.dirty.coverLetter && clForm) {
      const clPayload = extractCoverLetterPayloadFromForm(clForm);
      studioUiState.coverLetterDraft = null;
      clearFormDirty("coverLetter", true);
      APP().updateCoverLetter(clPayload);
      captureFormBaseline("coverLetter");
      committed.push("Cover Letter");
    }

    if (committed.length) {
      renderBookmarkUnsavedWarning();
    }
    return committed;
  }

  function formatStorageBytes(bytes) {
    const val = Number(bytes) || 0;
    if (val < 1024) return `${val} B`;
    if (val < 1024 * 1024) return `${(val / 1024).toFixed(1)} KB`;
    return `${(val / (1024 * 1024)).toFixed(2)} MB`;
  }

  function renderStorageQuotaMeters() {
    if (!APP() || typeof APP().getStorageUsageStats !== "function") return;
    const stats = APP().getStorageUsageStats();
    const fillClass =
      stats.level === "danger" ? "is-danger" : stats.level === "warn" ? "is-warn" : "";

    let noteHtml = "";
    if (stats.level === "danger") {
      noteHtml = `<p class="storage-quota-note is-danger">Kapasitas penyimpanan lokal hampir penuh (${stats.percent}%). Hapus bookmark lama atau ganti foto Base64 dengan URL gambar eksternal agar penyimpanan tidak gagal.</p>`;
    } else if (stats.level === "warn" || stats.base64Count > 0) {
      const b64Info =
        stats.base64Count > 0
          ? `${stats.base64Count} salinan gambar Base64 terdeteksi di penyimpanan lokal (workspace/bookmark/auto-backup). `
          : "";
      noteHtml = `<p class="storage-quota-note">${escapeHtml(b64Info)}${
        stats.level === "warn"
          ? "Pemakaian mendekati batas ~5 MB browser."
          : "Batas aman ~5 MB; hapus slot bookmark lama jika kuota menipis."
      }</p>`;
    }

    const html = `
      <div class="storage-quota-header">
        <span class="storage-quota-title">Kapasitas Penyimpanan Browser</span>
        <span class="storage-quota-value">${escapeHtml(formatStorageBytes(stats.totalUsedBytes))} / ~5 MB (${stats.percent}%)</span>
      </div>
      <div class="storage-quota-bar" role="progressbar" aria-valuenow="${Math.round(stats.percent)}" aria-valuemin="0" aria-valuemax="100">
        <div class="storage-quota-fill ${fillClass}" style="width: ${Math.max(2, stats.percent)}%;"></div>
      </div>
      <div class="storage-quota-breakdown">
        <span>Workspace Aktif: <strong>${escapeHtml(formatStorageBytes(stats.activeBytes))}</strong></span>
        <span>Bookmark (${stats.bookmarkCount} slot): <strong>${escapeHtml(formatStorageBytes(stats.bookmarksBytes))}</strong></span>
        <span>Auto-Backup: <strong>${escapeHtml(formatStorageBytes(stats.autoBackupBytes))}</strong></span>
        <span>Draf/Cetak: <strong>${escapeHtml(formatStorageBytes(stats.formDraftBytes + stats.printPrefsBytes))}</strong></span>
        ${
          stats.hasAutoBackup
            ? `<button type="button" class="btn-mini" data-clear-autobackup title="Hapus cadangan undo sementara untuk menghemat ruang">Bersihkan Auto-Backup</button>`
            : ""
        }
      </div>
      ${noteHtml}
    `;

    ["bm-storage-meter", "backup-storage-meter"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    });
  }

  function isBookmarkMatchingActiveOrigin(bm, stateObj) {
    if (!bm || !stateObj || APP().getSourceType() === "url") return false;
    const origin = stateObj.meta?.sourceOrigin;
    if (!origin || origin.kind !== "bookmark") return false;
    if (origin.bookmarkId) return origin.bookmarkId === bm.id;
    return Boolean(origin.label && origin.label === bm.label);
  }

  function renderStudioBookmarksList() {
    const listEl = document.getElementById("studio-bookmarks-list");
    const slotCounterEl = document.getElementById("bm-slot-counter");
    const navCountEl = document.getElementById("nav-bookmark-count");
    const mobileCountEl = document.getElementById("mobile-bookmark-count");

    renderBookmarkUnsavedWarning();
    renderStorageQuotaMeters();

    if (!APP() || typeof APP().getBookmarks !== "function") return;

    const bookmarks = APP().getBookmarks();
    const activeState = APP().getState();
    const maxBm = APP().MAX_BOOKMARKS || 7;
    const isFull = bookmarks.length >= maxBm;

    if (navCountEl) {
      navCountEl.textContent = `${bookmarks.length}/${maxBm}`;
      navCountEl.classList.toggle("is-full", isFull);
    }
    if (mobileCountEl) {
      mobileCountEl.textContent = `${bookmarks.length}/${maxBm}`;
    }
    if (slotCounterEl) {
      slotCounterEl.textContent = `${bookmarks.length} / ${maxBm} Slot`;
      slotCounterEl.classList.toggle("is-full", isFull);
    }

    if (!listEl) return;

    if (!bookmarks.length) {
      listEl.innerHTML = `<p class="empty-note">Belum ada slot Bookmark Profil tersimpan (0/${maxBm}).</p>`;
      return;
    }

    listEl.innerHTML = bookmarks
      .map((bm) => {
        const isActive = isBookmarkMatchingActiveOrigin(bm, activeState);
        const isRenaming = studioUiState.renamingBookmarkId === bm.id;

        const metaHtml = isRenaming
          ? `
            <div class="bookmark-rename-row">
              <input
                type="text"
                class="bookmark-rename-input"
                data-rename-input="${escapeHtml(bm.id)}"
                value="${escapeHtml(bm.label)}"
                aria-label="Nama baru Bookmark"
              />
              <button type="button" class="btn-mini btn-primary" data-save-rename-bookmark="${escapeHtml(bm.id)}">Simpan</button>
              <button type="button" class="btn-mini" data-cancel-rename-bookmark="${escapeHtml(bm.id)}">Batal</button>
            </div>
          `
          : `
            <div class="bookmark-meta">
              <div class="bookmark-title-line">
                <strong>${escapeHtml(bm.label)}</strong>
                ${isActive ? `<span class="bookmark-active-badge">Aktif</span>` : ""}
                <span class="bookmark-origin-pill">${escapeHtml(bm.origin || "Bookmark")}</span>
              </div>
              <small>${escapeHtml(formatTimestamp(bm.savedAt))}</small>
            </div>
          `;

        return `
          <div class="bookmark-item-row ${isActive ? "is-active" : ""}" data-bookmark-id="${escapeHtml(bm.id)}">
            ${metaHtml}
            ${
              isRenaming
                ? ""
                : `<div class="bookmark-actions">
                    <button type="button" class="btn-mini" data-apply-bookmark="${escapeHtml(bm.id)}" title="Muat isi Bookmark ini ke Workspace Aktif">Muat</button>
                    <button type="button" class="btn-mini" data-replace-bookmark="${escapeHtml(bm.id)}" title="Timpa isi slot Bookmark ini dengan data Workspace Aktif">Timpa</button>
                    <button type="button" class="btn-mini" data-rename-bookmark="${escapeHtml(bm.id)}" title="Ubah nama Bookmark tanpa mengubah isinya">Ubah Nama</button>
                    <button type="button" class="btn-mini btn-danger" data-delete-bookmark="${escapeHtml(bm.id)}" title="Hapus slot Bookmark ini (Workspace Aktif tetap aman)">Hapus</button>
                  </div>`
            }
          </div>
        `;
      })
      .join("");
  }

  function renderExportPrivacyHint(state) {
    const modeSelect = document.getElementById("export-privacy-mode");
    const warnEl = document.getElementById("export-privacy-warning");
    if (!warnEl || !state) return;

    const isPublic = modeSelect ? modeSelect.value === "public" : true;
    const bio = state.profile?.bio?.data || {};
    const exposed = [
      bio.phone ? "nomor telepon" : "",
      bio.address ? "alamat" : "",
      bio.dateOfBirth ? "tanggal lahir" : "",
      bio.email ? "email" : ""
    ].filter(Boolean);

    warnEl.classList.toggle("is-danger-alert", !isPublic);
    if (isPublic) {
      warnEl.textContent =
        "Mode Backup Publik (profile.txt): biodata tersembunyi dan draf Cover Letter otomatis dibuang sehingga aman untuk GitHub Pages.";
    } else {
      warnEl.textContent = `Mode Backup Lengkap Pribadi (profile-backup-full.txt): menyertakan seluruh data pribadi${
        exposed.length ? ` (${exposed.join(", ")})` : ""
      }, field tersembunyi, dan draf Cover Letter. Hanya memengaruhi File Backup .txt, bukan Shareable Link.`;
    }
  }

  function renderSharePrivacyHint(state) {
    const shareSelect = document.getElementById("share-privacy-mode");
    const warnEl = document.getElementById("share-privacy-warning");
    if (!warnEl || !state) return;

    const isPublic = shareSelect ? shareSelect.value === "public" : true;
    const bio = state.profile?.bio?.data || {};
    const exposed = [
      bio.phone ? "nomor telepon" : "",
      bio.address ? "alamat" : "",
      bio.dateOfBirth ? "tanggal lahir" : "",
      bio.email ? "email" : ""
    ].filter(Boolean);

    warnEl.classList.toggle("is-danger-alert", !isPublic);
    if (isPublic) {
      warnEl.textContent =
        "Shareable Link Publik aktif: biodata tersembunyi & Cover Letter dibuang sehingga aman dibagikan lewat WhatsApp/LinkedIn/email.";
    } else {
      warnEl.textContent = `PERHATIAN PRIVASI: Shareable Link ini disetel ke Mode Lengkap dan menyertakan biodata privat${
        exposed.length ? ` (${exposed.join(", ")})` : ""
      } serta Cover Letter di dalam URL. Kirim hanya ke pihak terpercaya.`;
    }
  }

  function renderPrivacyHint(state) {
    renderExportPrivacyHint(state);
    renderSharePrivacyHint(state);
  }

  function renderImportPreviewCard() {
    const cardEl = document.getElementById("import-preview-card");
    const titleEl = document.getElementById("import-preview-title");
    const sizeEl = document.getElementById("import-preview-filesize");
    const bodyEl = document.getElementById("import-preview-body");
    const bmCheckEl = document.getElementById("import-save-bookmark-check");
    const bmLabelEl = document.getElementById("import-save-bookmark-label");
    if (!cardEl || !bodyEl) return;

    const pending = studioUiState.pendingImport;
    if (!pending) {
      cardEl.hidden = true;
      bodyEl.innerHTML = "";
      return;
    }

    const s = pending.summary || {};
    if (titleEl) {
      titleEl.textContent = `Pratinjau Restore: ${pending.fileName}`;
    }
    if (sizeEl) {
      sizeEl.textContent = formatStorageBytes(pending.fileSize);
    }

    const bookmarks = APP() && typeof APP().getBookmarks === "function" ? APP().getBookmarks() : [];
    const maxBm = (APP() && APP().MAX_BOOKMARKS) || 7;
    const isBmFull = bookmarks.length >= maxBm;
    if (bmCheckEl) {
      bmCheckEl.checked = !isBmFull;
      bmCheckEl.disabled = isBmFull;
    }
    if (bmLabelEl) {
      bmLabelEl.textContent = isBmFull
        ? `Slot Bookmark Profil penuh (${bookmarks.length}/${maxBm}) — Restore tetap masuk ke Workspace Aktif`
        : `Juga simpan ke slot Bookmark Profil (${bookmarks.length}/${maxBm} terpakai)`;
    }

    const sectionSummary = PROFILE_SECTION_ORDER.map((key) => {
      const count = (s.sectionCounts && s.sectionCounts[key]) || 0;
      if (!count) return "";
      const meta = APP().SECTION_META[key] || { title: key };
      return `${meta.title}: ${count}`;
    })
      .filter(Boolean)
      .join(" • ");

    bodyEl.innerHTML = `
      <div><strong>${escapeHtml(s.fullName || "Tanpa Nama")}</strong>${
        s.headline ? ` — ${escapeHtml(s.headline)}` : ""
      }</div>
      <div class="import-preview-meta-row">
        <span class="import-preview-pill">Total ${s.totalItems || 0} item profil</span>
        <span class="import-preview-pill ${s.hasCoverLetter ? "is-priv" : ""}">${
          s.hasCoverLetter ? "Berisi Cover Letter" : "Tanpa Cover Letter (Publik)"
        }</span>
        <span class="import-preview-pill">${s.base64Count || 0} gambar Base64</span>
        ${
          s.updatedAt
            ? `<span class="import-preview-pill">Diperbarui: ${escapeHtml(formatTimestamp(s.updatedAt))}</span>`
            : ""
        }
      </div>
      ${
        sectionSummary
          ? `<div style="font-size:0.78rem; color: var(--text-muted);">${escapeHtml(sectionSummary)}</div>`
          : ""
      }
    `;

    cardEl.hidden = false;
    refreshIcons(cardEl);
  }

  // Resume builder engine, A4 pagination & PDF/DOCX export live in public/resume.js (window.ResumeStudio)
  // Cover Letter engine, contextual presets/templates & A4 PDF/DOCX export live in public/cover-letter.js (window.CoverLetterStudio)

  async function fetchImageBytesForDocx(imgUrl) {
    const safeUrl = sanitizeUrl(imgUrl);
    if (!safeUrl) return null;
    try {
      const res = await fetch(safeUrl);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      return new Uint8Array(buf);
    } catch (_) {
      return null;
    }
  }

  function convertImageElementToPngBytes(imgEl, maxWidth = 76, maxHeight = 76) {
    return new Promise((resolve) => {
      try {
        const natW = imgEl.naturalWidth || maxWidth;
        const natH = imgEl.naturalHeight || maxHeight;
        const scale = Math.min(1, maxWidth / natW, maxHeight / natH);
        const targetW = Math.max(18, Math.round(natW * scale));
        const targetH = Math.max(18, Math.round(natH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(64, Math.round(targetW * 2));
        canvas.height = Math.max(64, Math.round(targetH * 2));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
        if (typeof canvas.toBlob === "function") {
          canvas.toBlob(
            async (blob) => {
              if (!blob) {
                resolve(null);
                return;
              }
              const buf = await blob.arrayBuffer();
              resolve({ bytes: new Uint8Array(buf), width: targetW, height: targetH });
            },
            "image/png",
            0.95
          );
        } else {
          const dataUrl = canvas.toDataURL("image/png");
          const b64 = dataUrl.split(",")[1] || "";
          const bin = atob(b64);
          const arr = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
          resolve({ bytes: arr, width: targetW, height: targetH });
        }
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function fetchPngImageForDocx(imgUrl, maxWidth = 76, maxHeight = 76) {
    const safeUrl = sanitizeUrl(imgUrl);
    if (!safeUrl) return null;

    const loadImg = (src, useCors) =>
      new Promise((resolve) => {
        const img = new Image();
        if (useCors) img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    let imgEl = await loadImg(safeUrl, !safeUrl.startsWith("data:"));
    if (imgEl) {
      const converted = await convertImageElementToPngBytes(imgEl, maxWidth, maxHeight);
      if (converted && converted.bytes && converted.bytes.length) return converted;
    }

    const rawBytes = await fetchImageBytesForDocx(safeUrl);
    if (!rawBytes || !rawBytes.length) return null;
    try {
      const blobUrl = URL.createObjectURL(new Blob([rawBytes]));
      imgEl = await loadImg(blobUrl, false);
      const converted = imgEl ? await convertImageElementToPngBytes(imgEl, maxWidth, maxHeight) : null;
      URL.revokeObjectURL(blobUrl);
      if (converted && converted.bytes && converted.bytes.length) return converted;
    } catch (_) {
      // Fallback
    }
    return { bytes: rawBytes, width: maxWidth, height: maxWidth };
  }

  function setActiveStudioTab(tabName) {
    const prevTab = studioUiState.activeTab;
    studioUiState.activeTab = tabName;
    document.querySelectorAll("[data-studio-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-studio-panel") !== tabName;
    });
    closeFloatingStudioPopovers();
    const state = APP() ? APP().getState() : null;
    renderStudioLeftFloatingPanel(state);
    renderStudioFloatingTabs();
    renderStudioStatusBar(state);
    if (tabName === "resume" && global.ResumeStudio && typeof global.ResumeStudio.onTabActivated === "function") {
      global.ResumeStudio.onTabActivated(state);
    } else if (
      tabName === "cover-letter" &&
      global.CoverLetterStudio &&
      typeof global.CoverLetterStudio.onTabActivated === "function"
    ) {
      global.CoverLetterStudio.onTabActivated(state);
    }
    if (prevTab !== tabName && global.scrollY > 180) {
      global.scrollTo({ top: 0, behavior: "auto" });
    }
    syncStickyStatusBarState();

    if (prevTab !== tabName && (hasAnyDirtyForm() || hasAnyUnsavedSettingsEdit())) {
      showToast("Catatan: ada perubahan yang belum diklik Simpan.");
    }
  }

  function insertTextAtCursor(textarea, snippet) {
    if (!textarea) return;
    const start = typeof textarea.selectionStart === "number" ? textarea.selectionStart : textarea.value.length;
    const end = typeof textarea.selectionEnd === "number" ? textarea.selectionEnd : textarea.value.length;
    textarea.value = textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    textarea.focus();
    const nextCursor = start + snippet.length;
    textarea.setSelectionRange(nextCursor, nextCursor);
  }

  function bindStudioModalEvents() {
    const bmModal = document.getElementById("studio-bookmark-modal");
    const backupModal = document.getElementById("studio-backup-modal");
    const itemModal = document.getElementById("studio-item-modal");

    document.querySelectorAll("[data-open-modal]").forEach((btn) => {
      if (btn.dataset.modalTriggerBound) return;
      btn.dataset.modalTriggerBound = "1";
      btn.addEventListener("click", () => {
        openStudioModal(btn.getAttribute("data-open-modal"), btn);
      });
    });

    [bmModal, backupModal].forEach((modalEl) => {
      if (!modalEl || modalEl.dataset.bound) return;
      modalEl.dataset.bound = "1";

      modalEl.addEventListener("click", async (e) => {
        if (e.target === modalEl || e.target.closest("[data-close-studio-modal]")) {
          closeStudioModal(true);
          return;
        }

        if (e.target.closest("#btn-save-bookmark")) {
          if (!ensureLocalEditPermission("menyimpan bookmark")) return;
          const btnSave = document.getElementById("btn-save-bookmark");
          const inputEl = document.getElementById("bookmark-label-input");
          const labelVal = inputEl ? inputEl.value : "";

          await runAnimatedProcess(
            "bm-process-status",
            "Menyimpan snapshot profil ke Bookmark lokal...",
            [btnSave],
            () => {
              const committedForms = commitUnsavedFormsBeforeBookmark();
              const res = APP().saveBookmark(labelVal);
              if (!res || !res.ok) {
                return {
                  status: "failed",
                  message: (res && res.error) || "Gagal menyimpan bookmark."
                };
              }
              if (inputEl) inputEl.value = "";
              renderStudioBookmarksList();
              const committedNote = committedForms.length
                ? ` (menyertakan perubahan form ${committedForms.join(" & ")})`
                : "";
              setStudioFeedback(`Bookmark "${res.entry.label}" tersimpan di perangkat ini${committedNote}.`);
              return {
                status: "finish",
                message: `Bookmark "${res.entry.label}" berhasil disimpan${committedNote}.`
              };
            }
          );
          return;
        }

        const applyBmBtn = e.target.closest("[data-apply-bookmark]");
        if (applyBmBtn) {
          if (!ensureLocalEditPermission("memuat bookmark")) return;
          const bmId = applyBmBtn.getAttribute("data-apply-bookmark");
          studioUiState.editingItemId = null;
          studioUiState.coverLetterDraft = null;
          studioUiState.forceEditorRender = true;
          clearFormDirty(null, true);
          await runAnimatedProcess(
            "bm-process-status",
            "Memuat isi Bookmark ke Workspace Aktif...",
            [applyBmBtn],
            () => {
              const ok = APP().applyBookmark(bmId);
              if (!ok) {
                return { status: "failed", message: "Slot Bookmark tidak ditemukan." };
              }
              setStudioFeedback("Isi Bookmark berhasil dimuat ke Workspace Aktif.");
              return { status: "finish", message: "Slot Bookmark berhasil dimuat ke Workspace Aktif." };
            }
          );
          return;
        }

        const replaceBmBtn = e.target.closest("[data-replace-bookmark]");
        if (replaceBmBtn) {
          if (!ensureLocalEditPermission("menimpa Bookmark")) return;
          const bmId = replaceBmBtn.getAttribute("data-replace-bookmark");
          const inputEl = document.getElementById("bookmark-label-input");
          const customLabel = inputEl ? inputEl.value.trim() : "";

          await runAnimatedProcess(
            "bm-process-status",
            "Menimpa slot Bookmark dengan data Workspace Aktif...",
            [replaceBmBtn],
            () => {
              const committedForms = commitUnsavedFormsBeforeBookmark();
              const res = APP().replaceBookmark(bmId, customLabel);
              if (!res || !res.ok) {
                return {
                  status: "failed",
                  message: (res && res.error) || "Gagal menimpa slot Bookmark."
                };
              }
              if (inputEl) inputEl.value = "";
              renderStudioBookmarksList();
              const committedNote = committedForms.length
                ? ` (menyertakan perubahan form ${committedForms.join(" & ")})`
                : "";
              setStudioFeedback(`Slot Bookmark "${res.entry.label}" diperbarui dari Workspace Aktif${committedNote}.`);
              return {
                status: "finish",
                message: `Slot Bookmark "${res.entry.label}" berhasil ditimpa${committedNote}.`
              };
            }
          );
          return;
        }

        if (e.target.closest("[data-clear-autobackup]")) {
          const btnClear = e.target.closest("[data-clear-autobackup]");
          const ok = await openConfirmDialog({
            title: "Bersihkan Auto-Backup",
            message: "Cadangan sementara untuk tombol 'Undo Backup Terakhir' akan dihapus guna mengosongkan kapasitas browser.",
            confirmLabel: "Ya, Bersihkan",
            cancelLabel: "Batal",
            isDanger: true,
            triggerEl: btnClear
          });
          if (!ok) return;
          APP().clearAutoBackup();
          renderStorageQuotaMeters();
          renderStudioStatusBar(APP().getState());
          showToast("Auto-backup sementara dibersihkan.");
          return;
        }

        const renameBmBtn = e.target.closest("[data-rename-bookmark]");
        if (renameBmBtn) {
          const bmId = renameBmBtn.getAttribute("data-rename-bookmark");
          studioUiState.renamingBookmarkId = bmId;
          renderStudioBookmarksList();
          const renameInput = document.querySelector(`[data-rename-input="${bmId}"]`);
          if (renameInput && typeof renameInput.focus === "function") {
            renameInput.focus();
            renameInput.select();
          }
          return;
        }

        const cancelRenameBtn = e.target.closest("[data-cancel-rename-bookmark]");
        if (cancelRenameBtn) {
          studioUiState.renamingBookmarkId = null;
          renderStudioBookmarksList();
          return;
        }

        const saveRenameBtn = e.target.closest("[data-save-rename-bookmark]");
        if (saveRenameBtn) {
          const bmId = saveRenameBtn.getAttribute("data-save-rename-bookmark");
          const renameInput = document.querySelector(`[data-rename-input="${bmId}"]`);
          const nextLabel = renameInput ? renameInput.value : "";
          const res = APP().renameBookmark(bmId, nextLabel);
          if (!res || !res.ok) {
            setProcessStatus("bm-process-status", "failed", (res && res.error) || "Gagal mengubah nama Bookmark.");
            return;
          }
          studioUiState.renamingBookmarkId = null;
          renderStudioBookmarksList();
          renderStudioStatusBar(APP().getState());
          setProcessStatus("bm-process-status", "finish", `Nama Bookmark diubah menjadi "${res.entry.label}".`);
          setStudioFeedback(`Nama Bookmark diperbarui menjadi "${res.entry.label}".`);
          return;
        }

        const delBmBtn = e.target.closest("[data-delete-bookmark]");
        if (delBmBtn) {
          const bmId = delBmBtn.getAttribute("data-delete-bookmark");
          const bmEntry = (APP().getBookmarks() || []).find((b) => b.id === bmId);
          const ok = await openConfirmDialog({
            title: "Hapus Slot Bookmark",
            message: "Slot Bookmark ini akan dihapus dari browser. Data yang sedang aktif di Workspace Aktif tetap dipertahankan.",
            targetLabel: bmEntry ? bmEntry.label : "",
            confirmLabel: "Ya, Hapus Bookmark",
            cancelLabel: "Batal",
            isDanger: true,
            triggerEl: delBmBtn
          });
          if (!ok) return;
          if (studioUiState.renamingBookmarkId === bmId) {
            studioUiState.renamingBookmarkId = null;
          }
          APP().deleteBookmark(bmId);
          renderStudioStatusBar(APP().getState());
          renderStudioBookmarksList();
          setProcessStatus("bm-process-status", "finish", "Slot Bookmark dihapus. Workspace Aktif tetap aman di browser.");
          setStudioFeedback("Slot Bookmark dihapus dari browser.");
          return;
        }

        if (e.target.closest("#btn-export-txt")) {
          const btnExport = document.getElementById("btn-export-txt");
          const modeSelect = document.getElementById("export-privacy-mode");
          const publicOnly = modeSelect ? modeSelect.value === "public" : true;
          const filename = publicOnly ? "profile.txt" : "profile-backup-full.txt";

          await runAnimatedProcess(
            "backup-process-status",
            `Membuat file Backup ${filename}...`,
            [btnExport],
            () => {
              const res = APP().exportTxt(APP().getState(), filename, { publicOnly });
              if (!res || !res.ok) {
                return { status: "failed", message: `Gagal membuat Backup ${filename}.` };
              }
              const desc = publicOnly
                ? `Backup Publik ${filename} berhasil diunduh (siap unggah ke server/GitHub).`
                : `Backup Lengkap Pribadi ${filename} berhasil diunduh.`;
              setStudioFeedback(desc);
              return { status: "finish", message: desc };
            }
          );
          return;
        }

        if (e.target.closest("#btn-cancel-import-txt")) {
          studioUiState.pendingImport = null;
          const importInput = document.getElementById("input-import-txt");
          if (importInput) importInput.value = "";
          renderImportPreviewCard();
          setProcessStatus("backup-process-status", null);
          return;
        }

        if (e.target.closest("#btn-confirm-import-txt")) {
          const pending = studioUiState.pendingImport;
          if (!pending) return;
          const btnConfirm = document.getElementById("btn-confirm-import-txt");
          const bmCheck = document.getElementById("import-save-bookmark-check");
          const saveAsBookmark = bmCheck ? bmCheck.checked && !bmCheck.disabled : false;

          await runAnimatedProcess(
            "backup-process-status",
            `Melakukan Restore ${pending.fileName} ke Workspace Aktif...`,
            [btnConfirm],
            () => {
              studioUiState.editingItemId = null;
              studioUiState.coverLetterDraft = null;
              studioUiState.forceEditorRender = true;
              clearFormDirty(null, true);

              const result = APP().commitImportedProfileState(pending.parsedState, pending.fileName, {
                saveAsBookmark
              });
              studioUiState.pendingImport = null;
              const importInput = document.getElementById("input-import-txt");
              if (importInput) importInput.value = "";
              renderImportPreviewCard();
              renderStudioBookmarksList();
              renderStorageQuotaMeters();
              refreshLiveShareLink(result.state);

              if (result.bookmarkResult && result.bookmarkResult.ok) {
                const msg = `File ${pending.fileName} di-Restore ke Workspace Aktif dan ditambahkan ke Bookmark Profil.`;
                setStudioFeedback(msg);
                return { status: "finish", message: msg };
              }
              if (result.bookmarkResult && result.bookmarkResult.code === "MAX_BOOKMARKS") {
                const msg = `File ${pending.fileName} di-Restore ke Workspace Aktif, tetapi slot Bookmark Profil penuh (${APP().MAX_BOOKMARKS}/${APP().MAX_BOOKMARKS}).`;
                setStudioFeedback(`Restore dari ${pending.fileName} selesai (slot Bookmark penuh).`);
                return { status: "warning", message: msg };
              }
              const msg = `File ${pending.fileName} berhasil di-Restore ke Workspace Aktif.`;
              setStudioFeedback(msg);
              return { status: "finish", message: msg };
            }
          );
          return;
        }

        if (e.target.closest("#btn-copy-share-link")) {
          const shareOutput = document.getElementById("share-link-output");
          const copyBtn = document.getElementById("btn-copy-share-link");
          const urlVal = shareOutput ? shareOutput.value.trim() : "";

          if (!urlVal) {
            setProcessStatus("backup-process-status", "failed", "Shareable Link belum tersedia.");
            return;
          }

          if (shareOutput) shareOutput.select();
          const ok = await copyTextToClipboard(urlVal);
          if (ok) {
            setProcessStatus("backup-process-status", "finish", "URL Shareable Link berhasil disalin ke clipboard.");
            setStudioFeedback("URL Shareable Link disalin ke clipboard.");
            if (copyBtn) {
              copyBtn.classList.add("is-copied");
              setTimeout(() => copyBtn.classList.remove("is-copied"), 1400);
            }
          } else {
            setProcessStatus("backup-process-status", "failed", "Gagal menyalin URL ke clipboard. Salin manual dari kotak tautan.");
          }
        }
      });

      if (modalEl === bmModal) {
        modalEl.addEventListener("keydown", (e) => {
          const renameInput = e.target && e.target.closest && e.target.closest(".bookmark-rename-input");
          if (!renameInput) return;
          const bmId = renameInput.getAttribute("data-rename-input");
          if (e.key === "Enter") {
            e.preventDefault();
            const res = APP().renameBookmark(bmId, renameInput.value);
            if (!res || !res.ok) {
              setProcessStatus("bm-process-status", "failed", (res && res.error) || "Gagal mengubah nama bookmark.");
              return;
            }
            studioUiState.renamingBookmarkId = null;
            renderStudioBookmarksList();
            renderStudioStatusBar(APP().getState());
            setProcessStatus("bm-process-status", "finish", `Nama bookmark diubah menjadi "${res.entry.label}".`);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            studioUiState.renamingBookmarkId = null;
            renderStudioBookmarksList();
          }
        });
      }
    });

    if (itemModal && !itemModal.dataset.bound) {
      itemModal.dataset.bound = "1";

      itemModal.addEventListener("click", async (e) => {
        if (e.target === itemModal || e.target.closest("[data-close-studio-modal]") || e.target.closest("#btn-cancel-edit-item")) {
          await closeStudioModal(true);
          return;
        }

        const clearImgBtn = e.target.closest("[data-clear-item-image]");
        if (clearImgBtn) {
          const ok = await openConfirmDialog({
            title: "Hapus Foto Item",
            message: "Foto pada item ini akan dikosongkan. Perubahan permanen diterapkan saat Anda klik simpan item.",
            confirmLabel: "Ya, Hapus Foto",
            cancelLabel: "Batal",
            isDanger: true,
            triggerEl: clearImgBtn
          });
          if (!ok) return;
          const card = clearImgBtn.closest(".media-input-card");
          const inp = card ? card.querySelector('input[name="image"]') : null;
          const thumb = card ? card.querySelector(".media-thumb-item") : null;
          if (inp) inp.value = "";
          if (thumb) {
            thumb.removeAttribute("src");
            thumb.hidden = true;
          }
          evaluateFormDirty("item");
          showToast("Foto dikosongkan. Klik simpan item untuk menerapkan.");
          return;
        }

        if (e.target.closest("[data-clear-skill-pct]")) {
          const formEl = itemModal.querySelector("form");
          if (formEl) {
            const numInp = formEl.querySelector('input[name="percentage"]');
            const rngInp = formEl.querySelector("[data-skill-range]");
            if (numInp) numInp.value = "";
            if (rngInp) rngInp.value = "0";
            evaluateFormDirty("item");
          }
        }
      });

      itemModal.addEventListener("input", (e) => {
        const target = e.target;
        if (!target) return;
        const formEl = target.closest("form");
        if (!formEl) return;

        if (target.name === "image") {
          const card = target.closest(".media-input-card");
          const thumb = card ? card.querySelector(".media-thumb-item") : null;
          const safeUrl = sanitizeUrl(target.value);
          if (thumb) {
            if (safeUrl) {
              thumb.src = safeUrl;
              thumb.hidden = false;
            } else {
              thumb.removeAttribute("src");
              thumb.hidden = true;
            }
          }
          evaluateFormDirty("item");
          return;
        }

        if (target.hasAttribute("data-skill-range")) {
          const pct = parseOptionalPercent(target.value);
          const numInp = formEl.querySelector('input[name="percentage"]');
          const lvlSel = formEl.querySelector('select[name="level"]');
          if (numInp && pct !== null) numInp.value = String(pct);
          if (lvlSel && pct !== null) {
            const suggested = suggestSkillLevelFromPercent(pct);
            if (suggested) lvlSel.value = suggested;
          }
          evaluateFormDirty("item");
          return;
        }

        if (target.hasAttribute("data-skill-number")) {
          const rngInp = formEl.querySelector("[data-skill-range]");
          const lvlSel = formEl.querySelector('select[name="level"]');
          const raw = String(target.value || "").trim();
          if (raw === "") {
            if (rngInp) rngInp.value = "0";
          } else {
            const pct = parseOptionalPercent(raw);
            if (pct !== null) {
              if (rngInp) rngInp.value = String(pct);
              if (lvlSel) {
                const suggested = suggestSkillLevelFromPercent(pct);
                if (suggested) lvlSel.value = suggested;
              }
            }
          }
          evaluateFormDirty("item");
          return;
        }

        const langRangeKey = target.getAttribute("data-lang-range");
        if (langRangeKey) {
          const numInp = formEl.querySelector(`input[name="${langRangeKey}"]`);
          const pct = parseOptionalPercent(target.value);
          if (numInp && pct !== null) numInp.value = String(pct);
          evaluateFormDirty("item");
          return;
        }

        const langNumKey = target.getAttribute("data-lang-number");
        if (langNumKey) {
          const rngInp = formEl.querySelector(`[data-lang-range="${langNumKey}"]`);
          const pct = parseOptionalPercent(target.value);
          if (rngInp) rngInp.value = pct !== null ? String(pct) : "0";
          evaluateFormDirty("item");
          return;
        }

        evaluateFormDirty("item");
      });

      itemModal.addEventListener("change", async (e) => {
        const target = e.target;
        if (!target) return;
        const formEl = target.closest("form");

        if (target.hasAttribute("data-item-image-file")) {
          const file = target.files && target.files[0];
          if (!file) return;
          const card = target.closest(".media-input-card");
          try {
            const dataUrl = await APP().compressImageFileToDataUrl(file, { maxSize: 720, quality: 0.82 });
            const inp = card ? card.querySelector('input[name="image"]') : null;
            const thumb = card ? card.querySelector(".media-thumb-item") : null;
            if (inp) inp.value = dataUrl;
            if (thumb) {
              thumb.src = dataUrl;
              thumb.hidden = false;
            }
            evaluateFormDirty("item");
            showToast("Foto dikompresi & siap disimpan. Klik simpan item.");
          } catch (err) {
            showToast(err.message, true);
          } finally {
            target.value = "";
          }
          return;
        }

        if (target.id === "edu-type-select") {
          const isInformal = target.value === "informal";
          itemModal.querySelectorAll("[data-formal-only]").forEach((el) => {
            el.style.display = isInformal ? "none" : "";
          });
          evaluateFormDirty("item");
          return;
        }

        if (target.id === "lang-subskills-toggle") {
          const box = document.getElementById("lang-subskills-box");
          if (box) box.hidden = !target.checked;
          evaluateFormDirty("item");
          return;
        }

        if (target.name === "platform" && formEl) {
          const preview = document.getElementById("social-modal-brand-preview");
          if (preview) {
            preview.innerHTML = renderSocialBrandBadge(target.value);
          }
          evaluateFormDirty("item");
          return;
        }

        if (target.hasAttribute("data-skill-number")) {
          const raw = String(target.value || "").trim();
          if (raw !== "") {
            const pct = parseOptionalPercent(raw);
            if (pct !== null) target.value = String(pct);
          }
        }

        if (target.hasAttribute("data-lang-number")) {
          const raw = String(target.value || "").trim();
          if (raw !== "") {
            const pct = parseOptionalPercent(raw);
            if (pct !== null) target.value = String(pct);
          }
        }

        if (formEl) {
          evaluateFormDirty("item");
        }
      });

      itemModal.addEventListener("submit", (e) => {
        const formEl = e.target;
        if (!formEl || (formEl.id !== "studio-add-item-form" && formEl.id !== "studio-edit-item-form")) return;
        e.preventDefault();
        const isEditForm = formEl.id === "studio-edit-item-form";
        if (!ensureLocalEditPermission(isEditForm ? "mengedit item" : "menambah item")) return;

        const fd = new FormData(formEl);
        const groupKey = studioUiState.activeGroup;
        const payload = {};
        fd.forEach((val, key) => {
          payload[key] = typeof val === "string" ? val.trim() : val;
        });

        if (groupKey === "experience") {
          payload.isCurrent = fd.get("isCurrent") === "on";
        }
        if (groupKey === "skill") {
          const pct = parseOptionalPercent(payload.percentage);
          payload.percentage = pct !== null ? pct : "";
        }
        if (groupKey === "language") {
          const langToggle = document.getElementById("lang-subskills-toggle");
          const enabled = langToggle ? langToggle.checked : false;
          LANGUAGE_SUBSKILL_FIELDS.forEach((f) => {
            if (!enabled) {
              payload[f.key] = "";
            } else {
              const p = parseOptionalPercent(payload[f.key]);
              payload[f.key] = p !== null ? p : "";
            }
          });
        }
        if (groupKey === "project" && typeof payload.techStack === "string") {
          payload.techStack = payload.techStack
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }

        const itemId = isEditForm ? formEl.getAttribute("data-editing-id") : "";
        clearFormDirty("item", true);
        studioUiState.forceEditorRender = true;
        if (document.activeElement && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }
        closeStudioModal(true, true);

        if (isEditForm) {
          APP().updateSectionItem(groupKey, itemId, payload);
          setStudioFeedback("Perubahan item tersimpan di ruang kerja aktif browser.");
          showToast("Perubahan item berhasil disimpan.");
        } else {
          APP().addSectionItem(groupKey, payload);
          setStudioFeedback("Item baru ditambahkan dan tersimpan di ruang kerja aktif browser.");
          showToast("Item baru berhasil ditambahkan.");
        }
      });
    }

    if (backupModal && !backupModal.dataset.changeBound) {
      backupModal.dataset.changeBound = "1";
      backupModal.addEventListener("change", async (e) => {
        if (e.target && e.target.id === "export-privacy-mode") {
          renderExportPrivacyHint(APP().getState());
          return;
        }

        if (e.target && (e.target.id === "share-privacy-mode" || e.target.id === "share-strip-base64")) {
          const curState = APP().getState();
          renderSharePrivacyHint(curState);
          refreshLiveShareLink(curState);
          return;
        }

        if (e.target && e.target.id === "input-import-txt") {
          const file = e.target.files && e.target.files[0];
          if (!file) return;

          setProcessStatus("backup-process-status", "processing", `Memeriksa isi file ${file.name}...`);
          try {
            const inspected = await APP().inspectTxtFile(file);
            studioUiState.pendingImport = inspected;
            renderImportPreviewCard();
            setProcessStatus(
              "backup-process-status",
              "finish",
              `File ${file.name} siap. Periksa pratinjau di atas lalu klik "Konfirmasi & Restore ke Workspace Aktif".`
            );
          } catch (err) {
            studioUiState.pendingImport = null;
            renderImportPreviewCard();
            setProcessStatus("backup-process-status", "failed", err.message || "Gagal membaca file .txt.");
          } finally {
            e.target.value = "";
          }
        }
      });
    }

    const confirmModal = document.getElementById("studio-confirm-modal");
    if (confirmModal && !confirmModal.dataset.bound) {
      confirmModal.dataset.bound = "1";
      confirmModal.addEventListener("click", (e) => {
        if (
          e.target === confirmModal ||
          e.target.closest("#confirm-modal-close") ||
          e.target.closest("#btn-confirm-cancel")
        ) {
          closeConfirmDialog(false);
          return;
        }
        if (e.target.closest("#btn-confirm-accept")) {
          closeConfirmDialog(true);
        }
      });
    }

    if (!document.body.dataset.studioModalKeyBound) {
      document.body.dataset.studioModalKeyBound = "1";
      document.addEventListener("keydown", (e) => {
        const confirmEl = document.getElementById("studio-confirm-modal");
        if (confirmEl && !confirmEl.hidden) {
          if (e.key === "Escape") {
            e.stopImmediatePropagation();
            closeConfirmDialog(false);
            return;
          }
          if (e.key === "Tab") {
            const focusables = getFocusableElements(confirmEl);
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
          return;
        }

        if (!studioUiState.activeModal) return;
        const activeModalEl = document.getElementById(getStudioModalId(studioUiState.activeModal));
        if (!activeModalEl || activeModalEl.hidden) return;

        if (e.key === "Escape") {
          e.stopImmediatePropagation();
          if (studioUiState.activeModal === "bookmark" && studioUiState.renamingBookmarkId) {
            studioUiState.renamingBookmarkId = null;
            renderStudioBookmarksList();
            return;
          }
          closeStudioModal(true);
          return;
        }
        if (e.key === "Tab") {
          const focusables = getFocusableElements(activeModalEl);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });
    }
  }

  function bindStudioFloatingPanels() {
    const floatingGroups = document.getElementById("studio-floating-groups");
    const floatingTabs = document.getElementById("studio-floating-tabs");

    if (floatingGroups && !floatingGroups.dataset.bound) {
      floatingGroups.dataset.bound = "1";
      const groupsToggle = document.getElementById("studio-floating-groups-toggle");

      if (groupsToggle) {
        groupsToggle.addEventListener("click", () => {
          const nextOpen = !floatingGroups.classList.contains("is-open");
          closeFloatingStudioPopovers("studio-floating-groups");
          floatingGroups.classList.toggle("is-open", nextOpen);
          groupsToggle.setAttribute("aria-expanded", String(nextOpen));
        });
      }

      floatingGroups.addEventListener("click", async (e) => {
        const settingsBtn = e.target.closest("[data-settings-section]");
        if (settingsBtn) {
          const secKey = settingsBtn.getAttribute("data-settings-section");
          const secMeta =
            STUDIO_SETTINGS_SECTIONS.find((s) => s.key === secKey) || STUDIO_SETTINGS_SECTIONS[0];
          closeFloatingStudioPopovers();
          syncSettingsNavHighlight(secMeta.key);
          const targetEl = document.getElementById(secMeta.targetId);
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
            targetEl.classList.add("is-jump-highlight");
            global.setTimeout(() => {
              targetEl.classList.remove("is-jump-highlight");
            }, 1200);
          }
          return;
        }

        const resumeBtn = e.target.closest("[data-resume-nav-section]");
        if (resumeBtn) {
          const secKey = resumeBtn.getAttribute("data-resume-nav-section");
          const currentState = APP() ? APP().getState() : null;
          const sections = getStudioResumeSections(currentState);
          const secMeta = sections.find((s) => s.key === secKey) || sections[0];
          closeFloatingStudioPopovers();
          if (secMeta) {
            syncResumeNavHighlight(secMeta.key, currentState);
            const targetEl = secMeta.targetSelector ? document.querySelector(secMeta.targetSelector) : null;
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
              targetEl.classList.add("is-jump-highlight");
              global.setTimeout(() => {
                targetEl.classList.remove("is-jump-highlight");
              }, 1200);
            }
          }
          return;
        }

        const groupBtn = e.target.closest("[data-group-tab]");
        if (!groupBtn) return;
        const nextGroup = groupBtn.getAttribute("data-group-tab");
        if (nextGroup !== studioUiState.activeGroup) {
          const ok = await confirmDiscardUnsavedChanges(["bio", "item"], "berpindah kelompok profil");
          if (!ok) return;
        }
        closeFloatingStudioPopovers();
        studioUiState.activeGroup = nextGroup;
        studioUiState.editingItemId = null;
        studioUiState.itemFilterQuery = "";
        studioUiState.forceEditorRender = true;
        renderStudioGroupTabs(APP().getState());
        renderStudioGroupEditor(APP().getState());
      });
    }

    if (floatingTabs && !floatingTabs.dataset.bound) {
      floatingTabs.dataset.bound = "1";
      const tabsToggle = document.getElementById("studio-floating-tabs-toggle");

      if (tabsToggle) {
        tabsToggle.addEventListener("click", () => {
          const nextOpen = !floatingTabs.classList.contains("is-open");
          closeFloatingStudioPopovers("studio-floating-tabs");
          floatingTabs.classList.toggle("is-open", nextOpen);
          tabsToggle.setAttribute("aria-expanded", String(nextOpen));
        });
      }

      floatingTabs.addEventListener("click", (e) => {
        const tabBtn = e.target.closest("[data-studio-tab]");
        if (!tabBtn) return;
        setActiveStudioTab(tabBtn.getAttribute("data-studio-tab"));
      });
    }

    if (!document.body.dataset.studioFloatingDocBound) {
      document.body.dataset.studioFloatingDocBound = "1";
      document.addEventListener("click", (e) => {
        const fg = document.getElementById("studio-floating-groups");
        const ft = document.getElementById("studio-floating-tabs");
        if (fg && fg.classList.contains("is-open") && !fg.contains(e.target)) {
          fg.classList.remove("is-open");
          const t = document.getElementById("studio-floating-groups-toggle");
          if (t) t.setAttribute("aria-expanded", "false");
        }
        if (ft && ft.classList.contains("is-open") && !ft.contains(e.target)) {
          ft.classList.remove("is-open");
          const t = document.getElementById("studio-floating-tabs-toggle");
          if (t) t.setAttribute("aria-expanded", "false");
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const confirmEl = document.getElementById("studio-confirm-modal");
        if ((confirmEl && !confirmEl.hidden) || studioUiState.activeModal) return;
        closeFloatingStudioPopovers();
      });

      let settingsScrollRaf = null;
      syncStickyStatusBarState();

      global.addEventListener(
        "scroll",
        () => {
          if (settingsScrollRaf) return;
          settingsScrollRaf = global.requestAnimationFrame(() => {
            settingsScrollRaf = null;
            syncStickyStatusBarState();
            const thresholdY = 195;

            if (studioUiState.activeTab === "settings") {
              let currentKey = STUDIO_SETTINGS_SECTIONS[0].key;
              for (const sec of STUDIO_SETTINGS_SECTIONS) {
                const el = document.getElementById(sec.targetId);
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (rect.top <= thresholdY) {
                  currentKey = sec.key;
                }
              }
              if (currentKey !== studioUiState.activeSettingsSection) {
                syncSettingsNavHighlight(currentKey);
              }
              return;
            }

            if (studioUiState.activeTab === "resume" || studioUiState.activeTab === "cover-letter") {
              return;
            }
          });
        },
        { passive: true }
      );
    }
  }

  function bindStudioEvents() {
    bindStudioModalEvents();
    bindStudioFloatingPanels();

    const studioRoot = document.getElementById("studio-app");
    if (!studioRoot || studioRoot.dataset.bound) return;
    studioRoot.dataset.bound = "1";

    if (!global.__pgStudioBeforeUnloadBound) {
      global.__pgStudioBeforeUnloadBound = true;
      global.addEventListener("beforeunload", (e) => {
        if (!hasAnyDirtyForm()) return;
        persistActiveDraftNow();
        e.preventDefault();
        e.returnValue = "";
      });
    }

    studioRoot.addEventListener("click", async (e) => {
      const statusToggleBtn = e.target.closest("#btn-status-bar-toggle");
      if (statusToggleBtn) {
        const statusBarEl = document.getElementById("studio-status-bar");
        const labelEl = document.getElementById("btn-status-bar-toggle-label");
        if (statusBarEl) {
          const expanded = statusBarEl.classList.toggle("is-mobile-expanded");
          statusToggleBtn.setAttribute("aria-expanded", String(expanded));
          statusToggleBtn.setAttribute(
            "aria-label",
            expanded ? "Sembunyikan detail status" : "Tampilkan detail status"
          );
          if (labelEl) {
            labelEl.textContent = expanded ? "Tutup" : "Detail";
          }
        }
        return;
      }

      if (e.target.closest("#btn-restore-form-draft")) {
        applyRecoveredDraft();
        return;
      }

      if (e.target.closest("#btn-dismiss-form-draft")) {
        const ok = await openConfirmDialog({
          title: "Abaikan Draf Sementara",
          message: "Draf pemulihan form yang belum disimpan akan dihapus permanen. Lanjutkan?",
          confirmLabel: "Ya, Abaikan Draf",
          cancelLabel: "Batal",
          isDanger: true,
          triggerEl: e.target.closest("#btn-dismiss-form-draft")
        });
        if (!ok) return;
        if (APP() && typeof APP().clearFormDraft === "function") {
          APP().clearFormDraft();
        }
        studioUiState.draftBannerDismissedSession = false;
        renderDraftRecoveryBanner();
        showToast("Draf sementara diabaikan.");
        return;
      }

      const syncBmBtn = e.target.closest("#btn-sync-active-bookmark");
      if (syncBmBtn) {
        if (!ensureLocalEditPermission("memperbarui bookmark")) return;
        const bmId = syncBmBtn.getAttribute("data-sync-bm-id");
        const editableBm = APP().getActiveEditableBookmark();
        const targetId = bmId || (editableBm && editableBm.id);
        if (!targetId) return;
        const res = APP().replaceBookmark(targetId, editableBm ? editableBm.label : "");
        if (res && res.ok) {
          renderStudioBookmarksList();
          setStudioFeedback(`Bookmark "${res.entry.label}" diperbarui dengan data terbaru.`);
          showToast(`Bookmark "${res.entry.label}" berhasil diperbarui.`);
        } else {
          showToast((res && res.error) || "Gagal memperbarui bookmark.", true);
        }
        return;
      }

      const pickIconBtn = e.target.closest("[data-pick-icon]");
      if (pickIconBtn) {
        if (!ensureLocalEditPermission("mengubah ikon kelompok")) return;
        const iconName = pickIconBtn.getAttribute("data-pick-icon");
        studioUiState.forceEditorRender = true;
        APP().updateSectionIcon(studioUiState.activeGroup, iconName);
        setStudioFeedback(`Ikon "${iconName}" diterapkan.`);
        return;
      }

      if (e.target.closest("#btn-clear-item-filter")) {
        studioUiState.itemFilterQuery = "";
        studioUiState.forceEditorRender = true;
        renderStudioGroupEditor(APP().getState());
        return;
      }

      const tabBtn = e.target.closest("[data-studio-tab]");
      if (tabBtn) {
        setActiveStudioTab(tabBtn.getAttribute("data-studio-tab"));
        return;
      }

      if (e.target.closest("#btn-open-add-item-modal")) {
        openStudioItemModal(null, e.target.closest("#btn-open-add-item-modal"));
        return;
      }

      if (e.target.closest("#btn-clear-avatar")) {
        const ok = await openConfirmDialog({
          title: "Hapus Foto Profil",
          message: "Foto profil / avatar akan dikosongkan. Perubahan permanen berlaku setelah Anda klik 'Simpan Biodata'.",
          confirmLabel: "Ya, Hapus Foto",
          cancelLabel: "Batal",
          isDanger: true,
          triggerEl: e.target.closest("#btn-clear-avatar")
        });
        if (!ok) return;
        const inp = document.querySelector('#studio-bio-form input[name="avatar"]');
        const thumb = document.getElementById("bio-avatar-thumb");
        if (inp) inp.value = "";
        if (thumb) {
          thumb.removeAttribute("src");
          thumb.hidden = true;
        }
        evaluateFormDirty("bio");
        showToast("Foto dikosongkan. Klik 'Simpan Biodata' untuk menerapkan.");
        return;
      }

      if (e.target.closest("#btn-clear-signature")) {
        const ok = await openConfirmDialog({
          title: "Hapus Tanda Tangan",
          message: "Gambar tanda tangan pada Biodata akan dikosongkan. Perubahan permanen berlaku setelah klik 'Simpan Biodata'.",
          confirmLabel: "Ya, Hapus",
          cancelLabel: "Batal",
          isDanger: true,
          triggerEl: e.target.closest("#btn-clear-signature")
        });
        if (!ok) return;
        const inp = document.querySelector('#studio-bio-form input[name="signature"]');
        const thumb = document.getElementById("bio-signature-thumb");
        if (inp) inp.value = "";
        if (thumb) {
          thumb.removeAttribute("src");
          thumb.hidden = true;
        }
        evaluateFormDirty("bio");
        showToast("Tanda tangan dikosongkan. Klik 'Simpan Biodata' untuk menerapkan.");
        return;
      }

      if (e.target.closest("#btn-toggle-sig-pad")) {
        const padBox = document.getElementById("bio-signature-pad-box");
        if (padBox) {
          padBox.hidden = !padBox.hidden;
          bindSignaturePadCanvas();
        }
        return;
      }

      if (e.target.closest("#btn-sort-group-items")) {
        if (!ensureLocalEditPermission("mengurutkan item")) return;
        studioUiState.forceEditorRender = true;
        APP().sortSectionItemsByYear(studioUiState.activeGroup);
        setStudioFeedback("Item diurutkan dari yang terbaru.");
        return;
      }

      if (e.target.closest("#btn-undo-autobackup")) {
        studioUiState.coverLetterDraft = null;
        studioUiState.forceEditorRender = true;
        clearFormDirty(null, true);
        const restored = APP().restoreAutoBackup();
        if (restored) {
          setStudioFeedback("Auto-backup terakhir berhasil dipulihkan.");
          showToast("Data dipulihkan dari auto-backup.");
        }
        return;
      }

      if (e.target.closest("#btn-studio-reset-profile")) {
        const ok = await openConfirmDialog({
          title: "Muat Ulang dari Server (profile.txt)",
          message:
            "Auto-backup data lokal akan dibuat otomatis sebelum muat ulang. Hapus perubahan lokal di browser dan muat ulang data langsung dari server (./profile.txt)?",
          confirmLabel: "Ya, Muat Ulang",
          cancelLabel: "Batal",
          isDanger: true,
          triggerEl: e.target.closest("#btn-studio-reset-profile")
        });
        if (!ok) return;
        studioUiState.editingItemId = null;
        studioUiState.itemFilterQuery = "";
        studioUiState.coverLetterDraft = null;
        studioUiState.itemsPerPageEditMode = false;
        studioUiState.themeEditMode = false;
        studioUiState.themeDraft = null;
        studioUiState.privacyEditMode = false;
        studioUiState.visibilityEditMode = false;
        studioUiState.visibilityDraft = null;
        studioUiState.forceEditorRender = true;
        clearFormDirty(null, true);
        const result = await APP().resetToDefaultProfileTxt();
        setStudioFeedback("Data lokal dihapus; profil dimuat ulang langsung dari server ./profile.txt (auto-backup tersedia).");
        showToast("Data dimuat ulang dari server ./profile.txt.");
        renderStudioPage(result.state);
        return;
      }

      const editBtn = e.target.closest("[data-edit-item-id]");
      if (editBtn) {
        const editId = editBtn.getAttribute("data-edit-item-id");
        const state = APP().getState();
        const items = Array.isArray(state.profile?.[studioUiState.activeGroup]?.items)
          ? state.profile[studioUiState.activeGroup].items
          : [];
        const targetItem = items.find((it) => String(it.id) === String(editId)) || null;
        if (targetItem) {
          openStudioItemModal(targetItem, editBtn);
        }
        return;
      }

      const moveBtn = e.target.closest("[data-move-dir]");
      if (moveBtn) {
        if (!ensureLocalEditPermission("menggeser urutan item")) return;
        const dir = moveBtn.getAttribute("data-move-dir");
        const id = moveBtn.getAttribute("data-item-id");
        studioUiState.forceEditorRender = true;
        APP().moveSectionItem(studioUiState.activeGroup, id, dir);
        setStudioFeedback("Urutan item diperbarui.");
        return;
      }

      // Edit & Save Tema, Palet 4 Warna & Nuansa
      if (e.target.closest("#btn-edit-theme")) {
        if (!ensureLocalEditPermission("mengedit tema & warna")) return;
        studioUiState.themeEditMode = true;
        studioUiState.themeDraft = APP().normalizeTheme(APP().getState()?.settings?.theme);
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("studio-theme-card"));
        return;
      }

      if (e.target.closest("#btn-cancel-theme")) {
        studioUiState.themeEditMode = false;
        studioUiState.themeDraft = null;
        const curState = APP().getState();
        applyThemeToDocument(curState);
        renderStudioSettingsTable(curState);
        refreshIcons(document.getElementById("studio-theme-card"));
        showToast("Perubahan tema dibatalkan.");
        return;
      }

      if (e.target.closest("#btn-save-theme")) {
        if (!ensureLocalEditPermission("menyimpan tema & warna")) return;
        const savedTheme = APP().normalizeTheme(studioUiState.themeDraft || APP().getState()?.settings?.theme);
        studioUiState.themeEditMode = false;
        studioUiState.themeDraft = null;
        APP().updateThemeSettings(savedTheme);
        setStudioFeedback("Tema, palet 4 warna & nuansa halaman berhasil disimpan.");
        showToast("Pengaturan tema disimpan.");
        return;
      }

      const paletteBtn = e.target.closest("[data-theme-palette]");
      if (paletteBtn) {
        if (!studioUiState.themeEditMode) return;
        const paletteKey = paletteBtn.getAttribute("data-theme-palette");
        const found = (APP().THEME_PALETTE_PRESETS || []).find((p) => p.key === paletteKey);
        if (found) {
          studioUiState.themeDraft = APP().normalizeTheme({
            ...(studioUiState.themeDraft || APP().getState()?.settings?.theme || {}),
            palettePreset: found.key,
            colorMode: found.colorMode,
            accentColor: found.accentColor,
            secondaryColor: found.secondaryColor,
            tertiaryColor: found.tertiaryColor,
            quaternaryColor: found.quaternaryColor
          });
          applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
          renderStudioSettingsTable(APP().getState());
          showToast(`Pratinjau palet "${found.label}". Klik 'Simpan Tema' untuk menyimpan.`);
        }
        return;
      }

      if (e.target.closest("#btn-reset-theme")) {
        if (!studioUiState.themeEditMode) return;
        studioUiState.themeDraft = APP().normalizeTheme({
          accentPreset: "cobalt",
          palettePreset: "harmony",
          colorMode: "multi",
          accentColor: "#1d4ed8",
          secondaryColor: "#0f766e",
          tertiaryColor: "#6d28d9",
          quaternaryColor: "#b45309",
          surfaceTone: "cool"
        });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        renderStudioSettingsTable(APP().getState());
        showToast("Tema dikembalikan ke default di mode edit. Klik 'Simpan Tema' untuk menerapkan.");
        return;
      }

      // Edit & Save Jumlah Item per Halaman
      if (e.target.closest("#btn-edit-items")) {
        if (!ensureLocalEditPermission("mengedit jumlah item")) return;
        studioUiState.itemsPerPageEditMode = true;
        studioUiState.itemsPerPageDraft = APP().getItemsPerPage(APP().getState());
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("settings-sec-items"));
        const inp = document.getElementById("studio-items-per-page");
        if (inp) inp.focus();
        return;
      }

      if (e.target.closest("#btn-cancel-items")) {
        studioUiState.itemsPerPageEditMode = false;
        studioUiState.itemsPerPageDraft = APP().getItemsPerPage(APP().getState());
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("settings-sec-items"));
        showToast("Perubahan jumlah item dibatalkan.");
        return;
      }

      if (e.target.closest("#btn-save-items")) {
        if (!ensureLocalEditPermission("menyimpan jumlah item")) return;
        const inp = document.getElementById("studio-items-per-page");
        const rawVal = inp ? inp.value : studioUiState.itemsPerPageDraft;
        const nextVal = clampItemsPerPageDraft(rawVal, APP().getItemsPerPage(APP().getState()));
        studioUiState.itemsPerPageEditMode = false;
        studioUiState.itemsPerPageDraft = nextVal;
        APP().updateItemsPerPage(nextVal);
        setStudioFeedback(`Jumlah item per halaman disimpan (${nextVal} item).`);
        showToast("Pengaturan jumlah item disimpan.");
        return;
      }

      // Edit & Save Privasi Mesin Pencari
      if (e.target.closest("#btn-edit-privacy")) {
        if (!ensureLocalEditPermission("mengedit privasi mesin pencari")) return;
        studioUiState.privacyEditMode = true;
        studioUiState.privacyDraft = Boolean(APP().getState()?.settings?.noindex);
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("studio-privacy-card"));
        return;
      }

      if (e.target.closest("#btn-cancel-privacy")) {
        studioUiState.privacyEditMode = false;
        studioUiState.privacyDraft = Boolean(APP().getState()?.settings?.noindex);
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("studio-privacy-card"));
        showToast("Perubahan privasi dibatalkan.");
        return;
      }

      if (e.target.closest("#btn-save-privacy")) {
        if (!ensureLocalEditPermission("menyimpan privasi mesin pencari")) return;
        const val = Boolean(studioUiState.privacyDraft);
        studioUiState.privacyEditMode = false;
        APP().updateOwnerSettings({ noindex: val });
        setStudioFeedback("Pengaturan privasi mesin pencari disimpan.");
        showToast("Pengaturan privasi disimpan.");
        return;
      }

      if (e.target.closest("#btn-cl-open-visibility")) {
        setActiveStudioTab("settings");
        syncSettingsNavHighlight("visibility");
        const visCard = document.getElementById("studio-visibility-card");
        if (visCard) {
          visCard.scrollIntoView({ behavior: "smooth", block: "start" });
          visCard.classList.add("is-jump-highlight");
          global.setTimeout(() => {
            visCard.classList.remove("is-jump-highlight");
          }, 1200);
        }
        return;
      }

      // Edit & Save Visibilitas Kolom Biodata
      if (e.target.closest("#btn-edit-visibility")) {
        if (!ensureLocalEditPermission("mengedit visibilitas biodata")) return;
        const rows = APP().getState()?.settings?.biodataVisibility || [];
        studioUiState.visibilityEditMode = true;
        studioUiState.visibilityDraft = rows.map((r) => ({ ...r }));
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("studio-visibility-card"));
        return;
      }

      if (e.target.closest("#btn-cancel-visibility")) {
        studioUiState.visibilityEditMode = false;
        studioUiState.visibilityDraft = null;
        renderStudioSettingsTable(APP().getState());
        refreshIcons(document.getElementById("studio-visibility-card"));
        showToast("Perubahan visibilitas biodata dibatalkan.");
        return;
      }

      if (e.target.closest("#btn-save-visibility")) {
        if (!ensureLocalEditPermission("menyimpan visibilitas biodata")) return;
        const draftRows = Array.isArray(studioUiState.visibilityDraft)
          ? studioUiState.visibilityDraft.map((r) => ({ ...r }))
          : [];
        studioUiState.visibilityEditMode = false;
        studioUiState.visibilityDraft = null;
        APP().updateAllBiodataVisibility(draftRows);
        setStudioFeedback("Visibilitas kolom biodata berhasil disimpan.");
        showToast("Visibilitas biodata disimpan.");
        return;
      }

      const delBtn = e.target.closest("[data-delete-item-id]");
      if (delBtn) {
        if (!ensureLocalEditPermission("menghapus item")) return;
        const id = delBtn.getAttribute("data-delete-item-id");
        const curState = APP().getState();
        const groupKey = studioUiState.activeGroup;
        const items = Array.isArray(curState.profile?.[groupKey]?.items) ? curState.profile[groupKey].items : [];
        const targetItem = items.find((it) => String(it.id) === String(id));
        const itemLabel = targetItem ? getItemTitlePreview(groupKey, targetItem) : "";
        const ok = await openConfirmDialog({
          title: `Hapus Item ${APP().SECTION_META[groupKey]?.title || ""}`.trim(),
          message: "Item ini akan dihapus dari daftar profil aktif Anda.",
          targetLabel: itemLabel,
          confirmLabel: "Ya, Hapus Item",
          cancelLabel: "Batal",
          isDanger: true,
          triggerEl: delBtn
        });
        if (!ok) return;
        if (String(studioUiState.editingItemId) === String(id)) {
          studioUiState.editingItemId = null;
        }
        studioUiState.forceEditorRender = true;
        APP().removeSectionItem(groupKey, id);
        setStudioFeedback("Item dihapus.");
      }
    });

    // Pratinjau Cover Letter real-time + simpan draft lokal + sync warna & hex
    studioRoot.addEventListener("input", (e) => {
      if (e.target && e.target.id === "studio-item-filter-input") {
        studioUiState.itemFilterQuery = e.target.value || "";
        const listEl = document.getElementById("studio-items-list-container");
        if (listEl) {
          const state = APP().getState();
          const groupKey = studioUiState.activeGroup;
          const items = Array.isArray(state.profile?.[groupKey]?.items) ? state.profile[groupKey].items : [];
          listEl.innerHTML = renderStudioItemsListMarkup(
            groupKey,
            items,
            APP().getItemsPerPage(state),
            studioUiState.itemFilterQuery
          );
          refreshIcons(listEl);
        }
        return;
      }
      if (e.target && e.target.name === "image") {
        const card = e.target.closest(".media-input-card");
        const thumb = card ? card.querySelector(".media-thumb-item") : null;
        const safeUrl = sanitizeUrl(e.target.value);
        if (thumb) {
          if (safeUrl) {
            thumb.src = safeUrl;
            thumb.hidden = false;
          } else {
            thumb.removeAttribute("src");
            thumb.hidden = true;
          }
        }
        markFormDirty("item");
        return;
      }
      if (e.target && (e.target.name === "avatar" || e.target.name === "signature") && e.target.closest("#studio-bio-form")) {
        const thumbId = e.target.name === "avatar" ? "bio-avatar-thumb" : "bio-signature-thumb";
        const thumb = document.getElementById(thumbId);
        const safeUrl = sanitizeUrl(e.target.value);
        if (thumb) {
          if (safeUrl) {
            thumb.src = safeUrl;
            thumb.hidden = false;
          } else {
            thumb.removeAttribute("src");
            thumb.hidden = true;
          }
        }
        evaluateFormDirty("bio");
        return;
      }
      if (e.target && e.target.closest("#studio-bio-form")) {
        if (e.target.name === "fullName" || e.target.name === "titlePrefix" || e.target.name === "titleSuffix") {
          updateBioTitleLivePreview();
        }
        evaluateFormDirty("bio");
        return;
      }

      const slotName = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-slot") : "";
      if (slotName && studioUiState.themeEditMode) {
        const slotIdx = e.target.id.replace("studio-theme-slot-", "");
        const hexInput = document.getElementById(`studio-theme-hex-input-${slotIdx}`);
        if (hexInput) hexInput.value = e.target.value;

        const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
        const patch = { palettePreset: "custom", [slotName]: e.target.value };
        if (slotName === "accentColor") patch.accentPreset = "custom";
        studioUiState.themeDraft = APP().normalizeTheme({ ...baseTheme, ...patch });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        renderThemeLivePreview(studioUiState.themeDraft);
        return;
      }

      const hexSlotName = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-hex-slot") : "";
      if (hexSlotName && studioUiState.themeEditMode) {
        const normalizedHex = normalizeEditableHexColor(e.target.value);
        if (normalizedHex) {
          const slotIdx = e.target.id.replace("studio-theme-hex-input-", "");
          const colorInput = document.getElementById(`studio-theme-slot-${slotIdx}`);
          if (colorInput) colorInput.value = normalizedHex;

          const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
          const patch = { palettePreset: "custom", [hexSlotName]: normalizedHex };
          if (hexSlotName === "accentColor") patch.accentPreset = "custom";
          studioUiState.themeDraft = APP().normalizeTheme({ ...baseTheme, ...patch });
          applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
          renderThemeLivePreview(studioUiState.themeDraft);
        }
        return;
      }

      if (e.target && e.target.id === "studio-items-per-page") {
        if (!studioUiState.itemsPerPageEditMode) return;
        const nextDraft = clampItemsPerPageDraft(e.target.value, studioUiState.itemsPerPageDraft);
        studioUiState.itemsPerPageDraft = nextDraft;
        const pill = document.getElementById("studio-items-status-pill");
        if (pill) pill.textContent = `${nextDraft} Item / Halaman`;
        return;
      }

      if (e.target && e.target.closest("#cover-letter-form")) {
        syncCoverLetterDraftFromForm();
        evaluateFormDirty("coverLetter");
      }
    });

    studioRoot.addEventListener("change", async (e) => {
      if (e.target && e.target.id === "bio-avatar-file-input") {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await APP().compressImageFileToDataUrl(file, { maxSize: 360, quality: 0.82 });
          const inp = document.querySelector('#studio-bio-form input[name="avatar"]');
          const thumb = document.getElementById("bio-avatar-thumb");
          if (inp) inp.value = dataUrl;
          if (thumb) {
            thumb.src = dataUrl;
            thumb.hidden = false;
          }
          evaluateFormDirty("bio");
          showToast("Foto dikompresi & siap disimpan. Klik 'Simpan Biodata'.");
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
        return;
      }

      if (e.target && e.target.id === "bio-signature-file-input") {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const dataUrl = await APP().compressImageFileToDataUrl(file, { maxSize: 420, quality: 0.85 });
          const inp = document.querySelector('#studio-bio-form input[name="signature"]');
          const thumb = document.getElementById("bio-signature-thumb");
          if (inp) inp.value = dataUrl;
          if (thumb) {
            thumb.src = dataUrl;
            thumb.hidden = false;
          }
          evaluateFormDirty("bio");
          showToast("Tanda tangan dikompresi & siap disimpan. Klik 'Simpan Biodata'.");
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
        return;
      }

      if (e.target && e.target.closest("#studio-bio-form")) {
        if (e.target.name === "fullName" || e.target.name === "titlePrefix" || e.target.name === "titleSuffix") {
          updateBioTitleLivePreview();
        }
        evaluateFormDirty("bio");
      }

      if (e.target && e.target.id === "studio-items-per-page") {
        if (!studioUiState.itemsPerPageEditMode) {
          e.target.value = APP().getItemsPerPage(APP().getState());
          return;
        }
        const clamped = clampItemsPerPageDraft(e.target.value, studioUiState.itemsPerPageDraft);
        studioUiState.itemsPerPageDraft = clamped;
        e.target.value = String(clamped);
        const pill = document.getElementById("studio-items-status-pill");
        if (pill) pill.textContent = `${clamped} Item / Halaman`;
        return;
      }

      if (e.target && e.target.id === "studio-theme-color-mode") {
        if (!studioUiState.themeEditMode) return;
        const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
        studioUiState.themeDraft = APP().normalizeTheme({
          ...baseTheme,
          colorMode: e.target.value === "single" ? "single" : "multi"
        });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        renderStudioSettingsTable(APP().getState());
        return;
      }

      const changedSlot = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-slot") : "";
      if (changedSlot) {
        if (!studioUiState.themeEditMode) return;
        const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
        const patch = { palettePreset: "custom", [changedSlot]: e.target.value };
        if (changedSlot === "accentColor") patch.accentPreset = "custom";
        studioUiState.themeDraft = APP().normalizeTheme({ ...baseTheme, ...patch });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        syncThemeInputsFromThemeObj(studioUiState.themeDraft);
        return;
      }

      const changedHexSlot = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-hex-slot") : "";
      if (changedHexSlot) {
        if (!studioUiState.themeEditMode) return;
        const normalizedHex = normalizeEditableHexColor(e.target.value);
        const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
        if (!normalizedHex) {
          e.target.value = baseTheme[changedHexSlot] || "#1d4ed8";
          showToast("Format kode hex tidak valid (gunakan format #RRGGBB).", true);
          return;
        }
        e.target.value = normalizedHex;
        const patch = { palettePreset: "custom", [changedHexSlot]: normalizedHex };
        if (changedHexSlot === "accentColor") patch.accentPreset = "custom";
        studioUiState.themeDraft = APP().normalizeTheme({ ...baseTheme, ...patch });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        syncThemeInputsFromThemeObj(studioUiState.themeDraft);
        return;
      }

      if (e.target && e.target.id === "studio-theme-surface-tone") {
        if (!studioUiState.themeEditMode) return;
        const baseTheme = studioUiState.themeDraft || APP().getState()?.settings?.theme || {};
        studioUiState.themeDraft = APP().normalizeTheme({
          ...baseTheme,
          surfaceTone: e.target.value
        });
        applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
        renderStudioSettingsTable(APP().getState());
        return;
      }

      if (e.target && e.target.id === "studio-noindex-toggle") {
        if (!studioUiState.privacyEditMode) {
          e.target.checked = Boolean(APP().getState()?.settings?.noindex);
          return;
        }
        studioUiState.privacyDraft = Boolean(e.target.checked);
        const privacyStatusPill = document.getElementById("studio-privacy-status-pill");
        if (privacyStatusPill) {
          privacyStatusPill.textContent = studioUiState.privacyDraft
            ? "Disembunyikan (noindex)"
            : "Terindex Publik";
          privacyStatusPill.classList.toggle("is-private", studioUiState.privacyDraft);
          privacyStatusPill.classList.toggle("is-public", !studioUiState.privacyDraft);
        }
        return;
      }

      const visCheckbox = e.target.closest("[data-vis-key]");
      if (visCheckbox) {
        if (!studioUiState.visibilityEditMode || !Array.isArray(studioUiState.visibilityDraft)) {
          visCheckbox.checked = !visCheckbox.checked;
          return;
        }
        const key = visCheckbox.getAttribute("data-vis-key");
        const target = visCheckbox.getAttribute("data-vis-target");
        studioUiState.visibilityDraft = studioUiState.visibilityDraft.map((row) =>
          row.key === key ? { ...row, [target]: Boolean(visCheckbox.checked) } : row
        );
        return;
      }

      if (e.target && e.target.id === "studio-section-icon-input") {
        if (!ensureLocalEditPermission("mengubah ikon bagian")) return;
        studioUiState.forceEditorRender = true;
        APP().updateSectionIcon(studioUiState.activeGroup, e.target.value);
        setStudioFeedback("Ikon kelompok diperbarui.");
        return;
      }

      if (e.target && e.target.id === "edu-type-select") {
        const isInformal = e.target.value === "informal";
        document.querySelectorAll("[data-formal-only]").forEach((el) => {
          el.style.display = isInformal ? "none" : "";
        });
      }

      if (e.target && e.target.id === "export-privacy-mode") {
        renderExportPrivacyHint(APP().getState());
      }
    });

    studioRoot.addEventListener("submit", (e) => {
      if (e.target && e.target.id === "studio-bio-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Bio")) return;
        const bioPayload = extractBioPayloadFromForm(e.target);
        clearFormDirty("bio", true);
        studioUiState.forceEditorRender = true;
        APP().updateBio(bioPayload);
        setStudioFeedback("Biodata & pengaturan WhatsApp tersimpan di ruang kerja aktif browser.");
        showToast("Biodata berhasil disimpan.");
        return;
      }

      if (e.target && e.target.id === "cover-letter-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Cover Letter")) return;
        const clPayload = extractCoverLetterPayloadFromForm(e.target);
        studioUiState.coverLetterDraft = null;
        clearFormDirty("coverLetter", true);
        if (
          global.CoverLetterStudio &&
          typeof global.CoverLetterStudio.clearPendingLangPrompt === "function"
        ) {
          global.CoverLetterStudio.clearPendingLangPrompt();
        }
        APP().updateCoverLetter(clPayload);
        captureFormBaseline("coverLetter");
        setStudioFeedback("Cover Letter tersimpan di ruang kerja aktif browser.");
        showToast("Cover Letter berhasil disimpan.");
      }
    });
  }

  function renderStudioPage(state) {
    ensurePrintLifecycleBound();
    bindStudioEvents();
    applyPageMetaAndBrand(state);
    renderSharedLinkBanner();
    renderStudioStatusBar(state);
    renderStudioSettingsTable(state);
    renderStudioGroupTabs(state);
    renderStudioGroupEditor(state);
    renderStudioBookmarksList();
    renderPrivacyHint(state);
    refreshLiveShareLink(state);
    if (global.ResumeStudio && typeof global.ResumeStudio.renderIfActive === "function") {
      global.ResumeStudio.renderIfActive(state);
    }
    if (global.CoverLetterStudio && typeof global.CoverLetterStudio.renderIfActive === "function") {
      global.CoverLetterStudio.renderIfActive(state);
    }
    refreshIcons(document);
  }

  global.StudioShared = {
    APP,
    escapeHtml,
    sanitizeUrl,
    refreshIcons,
    iconTag,
    showToast,
    delayMs,
    parseOptionalPercent,
    getLanguageSubSkillsList,
    getAvailablePrintFonts,
    resolveValidPrintFontId,
    getPrintFontStack,
    getPrintFontLabel,
    formatDocumentDate,
    applyPlaceholders,
    insertTextAtCursor,
    evaluateFormDirty,
    captureFormBaseline,
    setStudioFeedback,
    getFocusableElements,
    triggerPrintDialog,
    fetchPngImageForDocx,
    ensureScriptLoaded,
    ensurePdfExportLibs,
    ensureDocxExportLibs,
    clampItemsPerPageDraft,
    renderStudioStatusBar,
    renderStudioLeftFloatingPanel,
    getActiveTab: () => studioUiState.activeTab,
    getUiResumeLang: () => studioUiState.resumeLang,
    setUiResumeLang: (lang) => {
      studioUiState.resumeLang = lang;
    },
    getUiResumeTemplate: () => studioUiState.resumeTemplate,
    setUiResumeTemplate: (tmpl) => {
      studioUiState.resumeTemplate = tmpl;
    },
    getUiCoverLetterLang: () => studioUiState.coverLetterLang,
    setUiCoverLetterLang: (lang) => {
      studioUiState.coverLetterLang = lang;
    },
    getUiCoverLetterTemplate: () => studioUiState.coverLetterTemplate,
    setUiCoverLetterTemplate: (tmpl) => {
      studioUiState.coverLetterTemplate = tmpl;
    },
    isCoverLetterDirty: () => Boolean(studioUiState.dirty.coverLetter),
    getCoverLetterDraft: () => studioUiState.coverLetterDraft,
    setCoverLetterDraft: (d) => {
      studioUiState.coverLetterDraft = d;
    },
    syncCoverLetterDraftFromForm,
    getMobileClPreview: () => Boolean(studioUiState.mobileClPreview),
    setMobileClPreview: (v) => {
      studioUiState.mobileClPreview = Boolean(v);
    }
  };

  // =========================================================================
  // INITIALIZATION
  // =========================================================================

  function renderByPage(state, loadResult = null) {
    const sig = JSON.stringify({
      updatedAt: state?.meta?.updatedAt,
      source: APP() ? APP().getSourceType() : "",
      sourceOrigin: state?.meta?.sourceOrigin,
      noindex: state?.settings?.noindex,
      lang: state?.settings?.documentLang,
      resumeLang: state?.settings?.resumeLang,
      coverLetterLang: state?.settings?.coverLetterLang,
      resumeTemplate: state?.settings?.resumeTemplate,
      coverLetterTemplate: state?.settings?.coverLetterTemplate,
      theme: state?.settings?.theme
    });
    if (sig === lastRenderedSignature && !loadResult) {
      return;
    }
    lastRenderedSignature = sig;
    if (studioUiState.themeEditMode && studioUiState.themeDraft) {
      applyThemeToDocument({ settings: { theme: studioUiState.themeDraft } });
    } else {
      applyThemeToDocument(state);
    }

    const pageType = document.body.getAttribute("data-page");
    if (pageType === "studio" || document.getElementById("studio-app")) {
      renderStudioPage(state);
    } else {
      renderIndexPage(state);
    }

    if (loadResult) {
      renderNoticeBanner(loadResult);
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    if (!APP()) {
      console.error("[ScriptUI] ProfileApp (app.js) was not found.");
      return;
    }

    APP().subscribe((nextState) => {
      renderByPage(nextState);
    });

    const loadResult = await APP().loadState({ silent: true });
    renderByPage(loadResult.state, loadResult);
  });
})(window);
