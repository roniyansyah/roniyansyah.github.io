/**
 * app.js - State & Data Engine
 * Mengelola state aplikasi, data precedence (#data= / ?data= -> localStorage -> ./profile.txt),
 * pelacakan asal sumber data (sourceOrigin), deteksi pembaruan server berbasis ./waktunya.txt + content hash,
 * Bookmark/Snapshot lokal (maks. 7), Auto-backup sebelum Reset/Import,
 * Ekspor Publik vs Lengkap, Kompresi Gambar Lokal (Canvas), dan Shareable Link.
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "portable_profile_builder_state_v1";
  const BOOKMARKS_STORAGE_KEY = "portable_profile_builder_bookmarks_v1";
  const AUTO_BACKUP_STORAGE_KEY = "portable_profile_builder_autobackup_v1";
  const FORM_DRAFT_STORAGE_KEY = "portable_profile_builder_form_draft_v1";
  const LAST_SERVER_VERSION_KEY = "portable_profile_builder_server_ver_v1";
  const DISMISSED_SERVER_VERSION_KEY = "portable_profile_builder_dismissed_ver_v1";
  const DEFAULT_PROFILE_URL = "./profile.txt";
  const DEFAULT_VERSION_URL = "./waktunya.txt";
  const DEFAULT_ITEMS_PER_PAGE = 7;
  const MAX_BOOKMARKS = 7;
  const MAX_RESUME_PRESETS = 8;
  const MAX_URL_LENGTH_WARN = 2000;

  const SECTION_META = {
    bio: { title: "Biodata", icon: "user" },
    education: { title: "Education", icon: "graduation-cap" },
    experience: { title: "Experience", icon: "briefcase" },
    skill: { title: "Skill", icon: "wrench" },
    achievement: { title: "Achievement", icon: "trophy" },
    courseTraining: { title: "Course & Training", icon: "award" },
    scientificPublication: { title: "Publication", icon: "scroll-text" },
    book: { title: "Book", icon: "book-marked" },
    language: { title: "Language", icon: "languages" },
    organization: { title: "Organization", icon: "users" },
    project: { title: "Project", icon: "folder-git-2" },
    interest: { title: "Interest", icon: "sparkles" },
    socialMedia: { title: "Social Media", icon: "share-2" }
  };

  const DEFAULT_BIODATA_VISIBILITY = [
    { key: "avatar", label: "Profile Photo / Avatar", profileResume: true, coverLetter: false },
    { key: "fullName", label: "Full Name", profileResume: true, coverLetter: true },
    { key: "nickName", label: "Nick Name", profileResume: false, coverLetter: false },
    { key: "cityOfBirth", label: "City of Birth", profileResume: true, coverLetter: true },
    { key: "placeOfBirth", label: "Place of Birth", profileResume: false, coverLetter: false },
    { key: "dateOfBirth", label: "Date of Birth", profileResume: true, coverLetter: true },
    { key: "address", label: "Address", profileResume: true, coverLetter: true },
    { key: "phone", label: "Phone", profileResume: true, coverLetter: true },
    { key: "gender", label: "Gender", profileResume: true, coverLetter: false },
    { key: "religion", label: "Religion", profileResume: false, coverLetter: false },
    { key: "maritalStatus", label: "Marital Status", profileResume: false, coverLetter: false },
    { key: "nationality", label: "Nationality", profileResume: true, coverLetter: true },
    { key: "heightWeight", label: "Height / Weight (cm / kg)", profileResume: false, coverLetter: false },
    { key: "email", label: "Email", profileResume: true, coverLetter: true }
  ];

  const LEGACY_REMOVED_BIODATA_VIS_KEYS = new Set(["professionalTitle", "lastEducation"]);

  const SENSITIVE_BIO_KEYS = [
    "fullName",
    "nickName",
    "cityOfBirth",
    "placeOfBirth",
    "dateOfBirth",
    "address",
    "phone",
    "gender",
    "religion",
    "maritalStatus",
    "nationality",
    "heightCm",
    "weightKg",
    "email",
    "lastEducation"
  ];

  const THEME_ACCENT_PRESETS = [
    { key: "cobalt", label: "Cobalt Blue", color: "#1d4ed8" },
    { key: "teal", label: "Emerald Teal", color: "#0f766e" },
    { key: "indigo", label: "Deep Indigo", color: "#6d28d9" },
    { key: "copper", label: "Amber Copper", color: "#b45309" },
    { key: "crimson", label: "Crimson Rose", color: "#be123c" },
    { key: "slate", label: "Charcoal Slate", color: "#334155" }
  ];

  const THEME_PALETTE_PRESETS = [
    {
      key: "harmony",
      label: "Harmoni 4 Warna",
      colorMode: "multi",
      accentColor: "#1d4ed8",
      secondaryColor: "#0f766e",
      tertiaryColor: "#6d28d9",
      quaternaryColor: "#b45309"
    },
    {
      key: "oceanic",
      label: "Samudra & Zamrud",
      colorMode: "multi",
      accentColor: "#0369a1",
      secondaryColor: "#059669",
      tertiaryColor: "#4338ca",
      quaternaryColor: "#d97706"
    },
    {
      key: "warmth",
      label: "Terracotta & Sage",
      colorMode: "multi",
      accentColor: "#b45309",
      secondaryColor: "#0f766e",
      tertiaryColor: "#be123c",
      quaternaryColor: "#334155"
    },
    {
      key: "botanical",
      label: "Botanical & Plum",
      colorMode: "multi",
      accentColor: "#15803d",
      secondaryColor: "#0e7490",
      tertiaryColor: "#7c3aed",
      quaternaryColor: "#c2410c"
    },
    {
      key: "mono",
      label: "Monokrom 1 Warna",
      colorMode: "single",
      accentColor: "#1d4ed8",
      secondaryColor: "#1d4ed8",
      tertiaryColor: "#1d4ed8",
      quaternaryColor: "#1d4ed8"
    }
  ];

  const THEME_SURFACE_PRESETS = [
    {
      key: "cool",
      label: "Cool Slate (Default)",
      bgPage: "#f6f7f9",
      bgSubtle: "#eef1f5",
      border: "#e2e7ef",
      borderStrong: "#cbd5e1",
      heroTone: "light"
    },
    {
      key: "warm",
      label: "Warm Paper",
      bgPage: "#faf7f2",
      bgSubtle: "#f2ece1",
      border: "#e7dfd3",
      borderStrong: "#d2c6b4",
      heroTone: "light"
    },
    {
      key: "mint",
      label: "Soft Mint",
      bgPage: "#f2f7f5",
      bgSubtle: "#e5efeb",
      border: "#d7e5df",
      borderStrong: "#b8cfc6",
      heroTone: "light"
    },
    {
      key: "mist",
      label: "Cool Mist",
      bgPage: "#f4f6fb",
      bgSubtle: "#e9edf7",
      border: "#dde3f0",
      borderStrong: "#c5cde3",
      heroTone: "light"
    },
    {
      key: "contrast",
      label: "Slate + Dark Hero",
      bgPage: "#f6f7f9",
      bgSubtle: "#eef1f5",
      border: "#e2e7ef",
      borderStrong: "#cbd5e1",
      heroTone: "contrast"
    }
  ];

  function sanitizeHexColor(value, fallback = "#1d4ed8") {
    const raw = String(value || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
      return (
        "#" +
        raw[1] +
        raw[1] +
        raw[2] +
        raw[2] +
        raw[3] +
        raw[3]
      ).toLowerCase();
    }
    return fallback;
  }

  function normalizeTheme(rawTheme) {
    const src = rawTheme && typeof rawTheme === "object" ? rawTheme : {};
    const validSurface = THEME_SURFACE_PRESETS.some((p) => p.key === src.surfaceTone)
      ? src.surfaceTone
      : "cool";
    const matchedPalette = THEME_PALETTE_PRESETS.find((p) => p.key === src.palettePreset);
    const matchedAccent = THEME_ACCENT_PRESETS.find((p) => p.key === src.accentPreset);

    const accentColor = sanitizeHexColor(
      src.accentColor,
      matchedPalette ? matchedPalette.accentColor : matchedAccent ? matchedAccent.color : "#1d4ed8"
    );
    const secondaryColor = sanitizeHexColor(
      src.secondaryColor,
      matchedPalette ? matchedPalette.secondaryColor : "#0f766e"
    );
    const tertiaryColor = sanitizeHexColor(
      src.tertiaryColor,
      matchedPalette ? matchedPalette.tertiaryColor : "#6d28d9"
    );
    const quaternaryColor = sanitizeHexColor(
      src.quaternaryColor,
      matchedPalette ? matchedPalette.quaternaryColor : "#b45309"
    );

    const colorMode = src.colorMode === "single" ? "single" : "multi";

    const matchingAccentByColor = THEME_ACCENT_PRESETS.find((p) => p.color === accentColor);
    const accentPreset = matchingAccentByColor
      ? matchingAccentByColor.key
      : matchedAccent && matchedAccent.color === accentColor
        ? matchedAccent.key
        : "custom";

    const matchingPaletteByColors = THEME_PALETTE_PRESETS.find((p) => {
      if (p.colorMode !== colorMode) return false;
      if (colorMode === "single") return p.accentColor === accentColor;
      return (
        p.accentColor === accentColor &&
        p.secondaryColor === secondaryColor &&
        p.tertiaryColor === tertiaryColor &&
        p.quaternaryColor === quaternaryColor
      );
    });
    const palettePreset = matchingPaletteByColors ? matchingPaletteByColors.key : "custom";

    return {
      accentPreset,
      palettePreset,
      colorMode,
      accentColor,
      secondaryColor,
      tertiaryColor,
      quaternaryColor,
      surfaceTone: validSurface
    };
  }

  function sanitizeResumePresetConfig(rawCfg) {
    if (!rawCfg || typeof rawCfg !== "object" || Array.isArray(rawCfg)) return null;
    const out = {};
    if (Array.isArray(rawCfg.sectionOrder)) {
      out.sectionOrder = rawCfg.sectionOrder.map((k) => String(k || "").trim()).filter(Boolean).slice(0, 24);
    }
    if (rawCfg.enabledSections && typeof rawCfg.enabledSections === "object" && !Array.isArray(rawCfg.enabledSections)) {
      const enabled = {};
      Object.entries(rawCfg.enabledSections).forEach(([k, v]) => {
        if (typeof v === "boolean") enabled[String(k).slice(0, 40)] = v;
      });
      out.enabledSections = enabled;
    }
    if (rawCfg.itemOrderBySection && typeof rawCfg.itemOrderBySection === "object" && !Array.isArray(rawCfg.itemOrderBySection)) {
      const orderMap = {};
      Object.entries(rawCfg.itemOrderBySection).forEach(([sec, ids]) => {
        if (Array.isArray(ids)) {
          orderMap[String(sec).slice(0, 40)] = ids.map((id) => String(id || "").slice(0, 80)).filter(Boolean);
        }
      });
      out.itemOrderBySection = orderMap;
    }
    if (rawCfg.hiddenItemsBySection && typeof rawCfg.hiddenItemsBySection === "object" && !Array.isArray(rawCfg.hiddenItemsBySection)) {
      const hiddenMap = {};
      Object.entries(rawCfg.hiddenItemsBySection).forEach(([sec, mp]) => {
        if (mp && typeof mp === "object" && !Array.isArray(mp)) {
          const clean = {};
          Object.entries(mp).forEach(([id, flag]) => {
            if (flag) clean[String(id).slice(0, 80)] = true;
          });
          if (Object.keys(clean).length) hiddenMap[String(sec).slice(0, 40)] = clean;
        }
      });
      out.hiddenItemsBySection = hiddenMap;
    }
    if (rawCfg.pageBreakBefore && typeof rawCfg.pageBreakBefore === "object" && !Array.isArray(rawCfg.pageBreakBefore)) {
      const breaks = {};
      Object.entries(rawCfg.pageBreakBefore).forEach(([k, v]) => {
        if (v) breaks[String(k).slice(0, 40)] = true;
      });
      out.pageBreakBefore = breaks;
    }
    if (rawCfg.breakMode === "custom" || rawCfg.breakMode === "auto") {
      out.breakMode = rawCfg.breakMode;
    }
    ["fonts", "fontSizes", "photo", "page", "design", "qr"].forEach((groupKey) => {
      const val = rawCfg[groupKey];
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const cleanObj = {};
        Object.entries(val).forEach(([k, v]) => {
          if (typeof v === "string") {
            const s = v.trim();
            if (!isBase64DataUrl(s)) cleanObj[String(k).slice(0, 32)] = s.slice(0, 180);
          } else if (typeof v === "number" || typeof v === "boolean") {
            cleanObj[String(k).slice(0, 32)] = v;
          }
        });
        out[groupKey] = cleanObj;
      }
    });
    return out;
  }

  function normalizeResumePresets(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seenIds = new Set();
    const out = [];
    for (let i = 0; i < rawList.length && out.length < MAX_RESUME_PRESETS; i += 1) {
      const item = rawList[i];
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const id = String(item.id || "").trim().slice(0, 48);
      const name = String(item.name || "").trim().slice(0, 48);
      const cleanConfig = sanitizeResumePresetConfig(item.config);
      if (!id || !name || !cleanConfig || seenIds.has(id)) continue;
      seenIds.add(id);
      out.push({
        id,
        name,
        savedAt: String(item.savedAt || "").slice(0, 40),
        config: cleanConfig
      });
    }
    return out;
  }

  function normalizeSourceOrigin(rawOrigin) {
    if (!rawOrigin || typeof rawOrigin !== "object") {
      return {
        kind: "default",
        bookmarkId: "",
        fileName: "",
        label: "",
        serverUpdatedAt: "",
        serverVersion: "",
        serverVersionLabel: "",
        serverContentHash: "",
        editedLocally: false
      };
    }
    const validKinds = [
      "profile.txt",
      "import",
      "bookmark",
      "url",
      "url-saved",
      "default"
    ];
    const kind = validKinds.includes(rawOrigin.kind) ? rawOrigin.kind : "default";
    return {
      kind,
      bookmarkId: String(rawOrigin.bookmarkId || "").trim(),
      fileName: String(rawOrigin.fileName || "").trim(),
      label: String(rawOrigin.label || "").trim(),
      serverUpdatedAt: String(rawOrigin.serverUpdatedAt || "").trim(),
      serverVersion: String(rawOrigin.serverVersion || "").trim(),
      serverVersionLabel: String(rawOrigin.serverVersionLabel || "").trim(),
      serverContentHash: String(rawOrigin.serverContentHash || "").trim(),
      editedLocally: Boolean(rawOrigin.editedLocally)
    };
  }

  function createDefaultState() {
    return {
      meta: {
        schemaVersion: "1.8",
        updatedAt: new Date().toISOString(),
        sourceOrigin: normalizeSourceOrigin(null)
      },
      settings: {
        itemsPerPage: DEFAULT_ITEMS_PER_PAGE,
        noindex: false,
        documentLang: "id",
        resumeLang: "id",
        coverLetterLang: "id",
        resumeTemplate: "clean-modern",
        coverLetterTemplate: "formal-standard",
        theme: {
          accentPreset: "cobalt",
          palettePreset: "harmony",
          colorMode: "multi",
          accentColor: "#1d4ed8",
          secondaryColor: "#0f766e",
          tertiaryColor: "#6d28d9",
          quaternaryColor: "#b45309",
          surfaceTone: "cool"
        },
        biodataVisibility: DEFAULT_BIODATA_VISIBILITY.map((item) => ({ ...item }))
      },
      profile: {
        bio: {
          icon: SECTION_META.bio.icon,
          data: {
            avatar: "",
            fullName: "Nama Lengkap Anda",
            nickName: "Panggilan",
            titlePrefix: "",
            titleSuffix: "",
            professionalTitle: "",
            titlePosition: "suffix",
            professionalTitles: [],
            headline: "Frontend Web Developer & UI Enthusiast",
            summary: "",
            cityOfBirth: "",
            placeOfBirth: "",
            dateOfBirth: "",
            gender: "",
            religion: "",
            maritalStatus: "",
            nationality: "Indonesia",
            heightCm: "",
            weightKg: "",
            phone: "",
            email: "",
            address: "",
            lastEducation: "",
            whatsappEnabled: false,
            whatsappNumber: "",
            whatsappMessage: "",
            signature: ""
          }
        },
        education: { icon: SECTION_META.education.icon, items: [] },
        experience: { icon: SECTION_META.experience.icon, items: [] },
        skill: { icon: SECTION_META.skill.icon, items: [] },
        achievement: { icon: SECTION_META.achievement.icon, items: [] },
        courseTraining: { icon: SECTION_META.courseTraining.icon, items: [] },
        scientificPublication: { icon: SECTION_META.scientificPublication.icon, items: [] },
        book: { icon: SECTION_META.book.icon, items: [] },
        language: { icon: SECTION_META.language.icon, items: [] },
        organization: { icon: SECTION_META.organization.icon, items: [] },
        project: { icon: SECTION_META.project.icon, items: [] },
        interest: { icon: SECTION_META.interest.icon, items: [] },
        socialMedia: { icon: SECTION_META.socialMedia.icon, items: [] }
      },
      coverLetter: {
        purpose: "work",
        experienceLevel: "experienced",
        recipient: "",
        company: "",
        companyAddress: "",
        position: "",
        letterCity: "",
        date: new Date().toISOString().slice(0, 10),
        attachment: "1 (satu) berkas",
        includeBiodataBlock: true,
        includeSignature: true,
        body: ""
      }
    };
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function generateId(prefix = "item") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function computeStringHash(str) {
    const text = String(str || "");
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function computeProfileContentHash(stateObj) {
    const normalized = normalizeState(stateObj);
    const settingsForHash = { ...normalized.settings };
    delete settingsForHash.resumePresets;
    return computeStringHash(
      JSON.stringify({
        settings: settingsForHash,
        profile: normalized.profile,
        coverLetter: normalized.coverLetter
      })
    );
  }

  /**
   * Memvalidasi URL aman dan menormalkan domain tanpa protokol (mis. github.com/user -> https://github.com/user).
   * Menjaga path lokal (./, ../, /, assets/, images/), memblokir skema berbahaya (javascript:, vbscript:, //),
   * serta tidak mengubah kode ID atau DOI numerik murni (mis. CERT-2020-001 atau 10.1000/jwe.2025.001) menjadi tautan.
   */
  function sanitizeUrl(url) {
    const raw = String(url || "")
      .replace(/[\u0000-\u001F\u007F]+/g, "")
      .trim();
    if (!raw) return "";

    const compactProtocolCheck = raw.replace(/\s+/g, "").toLowerCase();
    if (
      compactProtocolCheck.startsWith("javascript:") ||
      compactProtocolCheck.startsWith("vbscript:")
    ) {
      return "";
    }

    // Izinkan path lokal relatif/tunggal (tolak protocol-relative //domain)
    if (/^(?:\.{1,2}\/|\/(?!\/)|assets\/|images\/)/i.test(raw)) {
      return raw;
    }

    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(compactProtocolCheck)) {
      return raw.replace(/\s+/g, "");
    }

    if (raw.startsWith("//")) {
      return "";
    }

    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
      try {
        const parsed = new URL(raw);
        if (["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) {
          return raw;
        }
      } catch (_) {
        return "";
      }
      return "";
    }

    // Normalisasi domain tanpa protokol (mis. github.com/user, www.linkedin.com/in/abc, doi.org/10.1000/x)
    if (!/\s/.test(raw) && /^(?:localhost|(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,})(?:[:/?#].*)?$/i.test(raw)) {
      try {
        const candidate = `https://${raw}`;
        const parsed = new URL(candidate);
        if (parsed.protocol === "https:" && parsed.hostname) {
          return candidate;
        }
      } catch (_) {
        return "";
      }
    }

    return "";
  }

  function isBase64DataUrl(val) {
    return typeof val === "string" && /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(val.trim());
  }

  function compressImageFileToDataUrl(file, { maxSize = 420, quality = 0.82, mimeType = "image/webp" } = {}) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith("image/")) {
        reject(new Error("File yang dipilih harus berupa gambar (JPG, PNG, WebP)."));
        return;
      }

      if (file.type === "image/svg+xml") {
        reject(new Error("Demi keamanan, gunakan gambar raster (PNG, JPG, WebP), bukan SVG."));
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File gambar tidak dapat diproses."));
        img.onload = () => {
          let targetW = img.width || maxSize;
          let targetH = img.height || maxSize;
          if (targetW > maxSize || targetH > maxSize) {
            if (targetW >= targetH) {
              targetH = Math.round((targetH / targetW) * maxSize);
              targetW = maxSize;
            } else {
              targetW = Math.round((targetW / targetH) * maxSize);
              targetH = maxSize;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, targetW);
          canvas.height = Math.max(1, targetH);
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(reader.result || ""));
            return;
          }

          const outputMime = file.type === "image/png" ? "image/png" : mimeType;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          try {
            let resultUrl = canvas.toDataURL(outputMime, quality);
            if (!resultUrl.startsWith("data:image/")) {
              resultUrl = canvas.toDataURL("image/jpeg", quality);
            }
            resolve(resultUrl);
          } catch (_) {
            resolve(canvas.toDataURL("image/jpeg", quality));
          }
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }

  function normalizeItemsPerPage(rawValue) {
    const num = parseInt(rawValue, 10);
    if (!Number.isFinite(num) || num < 1) return DEFAULT_ITEMS_PER_PAGE;
    return Math.min(num, 100);
  }

  function getItemsPerPage(state = currentState) {
    return normalizeItemsPerPage(state?.settings?.itemsPerPage);
  }

  function migrateState(raw) {
    if (!raw || typeof raw !== "object") return raw;
    const cloned = deepClone(raw);
    cloned.meta = cloned.meta && typeof cloned.meta === "object" ? cloned.meta : {};
    cloned.meta.schemaVersion = cloned.meta.schemaVersion || "1.5";
    return cloned;
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== "object") return base;

    const migrated = migrateState(raw);
    const docLang = migrated.settings?.documentLang === "en" ? "en" : "id";
    const resumeLang =
      migrated.settings?.resumeLang === "en" || migrated.settings?.resumeLang === "id"
        ? migrated.settings.resumeLang
        : docLang;
    const coverLetterLang =
      migrated.settings?.coverLetterLang === "en" || migrated.settings?.coverLetterLang === "id"
        ? migrated.settings.coverLetterLang
        : docLang;
    const validResumeTpl = ["clean-modern", "classic-formal", "compact"].includes(
      migrated.settings?.resumeTemplate
    )
      ? migrated.settings.resumeTemplate
      : "clean-modern";
    const isRegisteredClTmpl =
      typeof global.CoverLetterStudio?.hasTemplate === "function" &&
      global.CoverLetterStudio.hasTemplate(migrated.settings?.coverLetterTemplate);
    const validClTpl =
      ["formal-standard", "modern-clean", "academic-classic", "executive-minimal"].includes(
        migrated.settings?.coverLetterTemplate
      ) || isRegisteredClTmpl
        ? migrated.settings.coverLetterTemplate
        : "formal-standard";

    const rawCoverLetter =
      migrated.coverLetter && typeof migrated.coverLetter === "object" ? migrated.coverLetter : {};
    const clPurpose = rawCoverLetter.purpose === "academic" ? "academic" : "work";
    const clExperience =
      rawCoverLetter.experienceLevel === "fresh-graduate" ? "fresh-graduate" : "experienced";

    const merged = {
      meta: {
        schemaVersion: "1.8",
        updatedAt: migrated.meta?.updatedAt || new Date().toISOString(),
        sourceOrigin: normalizeSourceOrigin(migrated.meta?.sourceOrigin)
      },
      settings: {
        itemsPerPage: normalizeItemsPerPage(migrated.settings?.itemsPerPage),
        noindex:
          typeof migrated.settings?.noindex === "boolean"
            ? migrated.settings.noindex
            : base.settings.noindex,
        documentLang: docLang,
        resumeLang,
        coverLetterLang,
        resumeTemplate: validResumeTpl,
        coverLetterTemplate: validClTpl,
        theme: normalizeTheme(migrated.settings?.theme),
        biodataVisibility: [],
        resumePresets: normalizeResumePresets(migrated.settings?.resumePresets)
      },
      profile: {},
      coverLetter: {
        ...base.coverLetter,
        ...rawCoverLetter,
        purpose: clPurpose,
        experienceLevel: clExperience,
        letterCity: String(rawCoverLetter.letterCity || ""),
        attachment:
          rawCoverLetter.attachment !== undefined
            ? String(rawCoverLetter.attachment || "")
            : base.coverLetter.attachment,
        includeBiodataBlock: rawCoverLetter.includeBiodataBlock !== false
      }
    };

    const rawVisList = Array.isArray(migrated.settings?.biodataVisibility)
      ? migrated.settings.biodataVisibility
      : [];
    const rawVisMap = new Map(
      rawVisList.filter((x) => x && x.key).map((x) => [String(x.key), x])
    );
    const defaultKeysSet = new Set(DEFAULT_BIODATA_VISIBILITY.map((d) => d.key));

    merged.settings.biodataVisibility = DEFAULT_BIODATA_VISIBILITY.map((defItem) => {
      const found = rawVisMap.get(defItem.key);
      return {
        key: defItem.key,
        label: found?.label || defItem.label,
        profileResume:
          typeof found?.profileResume === "boolean" ? found.profileResume : defItem.profileResume,
        coverLetter:
          typeof found?.coverLetter === "boolean" ? found.coverLetter : defItem.coverLetter
      };
    });

    const seenExtraKeys = new Set();
    rawVisList.forEach((extra) => {
      if (extra && extra.key) {
        const keyStr = String(extra.key);
        if (
          !defaultKeysSet.has(keyStr) &&
          !LEGACY_REMOVED_BIODATA_VIS_KEYS.has(keyStr) &&
          !seenExtraKeys.has(keyStr)
        ) {
          seenExtraKeys.add(keyStr);
          merged.settings.biodataVisibility.push({
            key: keyStr,
            label: String(extra.label || keyStr),
            profileResume: Boolean(extra.profileResume),
            coverLetter: Boolean(extra.coverLetter)
          });
        }
      }
    });

    const rawProfile =
      migrated.profile && typeof migrated.profile === "object" ? migrated.profile : {};
    const rawBioObj =
      rawProfile.bio && typeof rawProfile.bio === "object" ? rawProfile.bio : {};
    const rawBioData =
      rawBioObj.data && typeof rawBioObj.data === "object"
        ? rawBioObj.data
        : typeof migrated.biodata === "object" && migrated.biodata !== null
          ? migrated.biodata
          : {};

    const mergedBioData = {
      ...base.profile.bio.data,
      ...rawBioData
    };
    const hasExplicitSlots =
      Object.prototype.hasOwnProperty.call(rawBioData, "titlePrefix") ||
      Object.prototype.hasOwnProperty.call(rawBioData, "titleSuffix");
    if (!hasExplicitSlots) {
      const slots = getBioTitleSlots(rawBioData);
      mergedBioData.titlePrefix = slots.prefix;
      mergedBioData.titleSuffix = slots.suffix;
    } else {
      mergedBioData.titlePrefix = String(mergedBioData.titlePrefix || "").trim();
      mergedBioData.titleSuffix = String(mergedBioData.titleSuffix || "").trim();
    }
    mergedBioData.professionalTitles = normalizeProfessionalTitles(mergedBioData);
    mergedBioData.professionalTitle = formatBiodataProfessionalTitleText(mergedBioData);

    merged.profile.bio = {
      icon: String(rawBioObj.icon || SECTION_META.bio.icon),
      data: mergedBioData
    };

    const normalizeOptionalPercent = (rawVal) => {
      if (rawVal === undefined || rawVal === null || String(rawVal).trim() === "") return "";
      const n = Number(rawVal);
      if (!Number.isFinite(n)) return "";
      return Math.max(0, Math.min(100, Math.round(n)));
    };

    Object.keys(SECTION_META).forEach((key) => {
      if (key === "bio") return;
      const secObj = rawProfile[key];
      let items = [];
      if (secObj && Array.isArray(secObj.items)) {
        items = secObj.items;
      } else if (Array.isArray(secObj)) {
        items = secObj;
      } else if (key === "experience" && Array.isArray(rawProfile.experiences)) {
        items = rawProfile.experiences;
      } else if (key === "education" && Array.isArray(rawProfile.educations)) {
        items = rawProfile.educations;
      } else if (key === "project" && Array.isArray(rawProfile.portfolios)) {
        items = rawProfile.portfolios;
      } else if (key === "skill" && Array.isArray(rawProfile.skills)) {
        items = rawProfile.skills;
      } else if (key === "scientificPublication" && Array.isArray(rawProfile.publications)) {
        items = rawProfile.publications;
      } else if (key === "book" && Array.isArray(rawProfile.books)) {
        items = rawProfile.books;
      }

      merged.profile[key] = {
        icon: String((secObj && secObj.icon) || SECTION_META[key].icon),
        items: items.map((it, idx) => {
          const safeItem = it && typeof it === "object" ? { ...it } : {};
          const rawId =
            safeItem.id !== undefined && safeItem.id !== null
              ? String(safeItem.id).trim()
              : "";
          if (key === "skill") {
            safeItem.percentage = normalizeOptionalPercent(safeItem.percentage);
          } else if (key === "language") {
            safeItem.speaking = normalizeOptionalPercent(safeItem.speaking);
            safeItem.listening = normalizeOptionalPercent(safeItem.listening);
            safeItem.reading = normalizeOptionalPercent(safeItem.reading);
            safeItem.writing = normalizeOptionalPercent(safeItem.writing);
          }
          return {
            ...safeItem,
            id: rawId || generateId(`${key}-${idx}`)
          };
        })
      };
    });

    return merged;
  }

  function buildPublicExportState(stateObj = currentState, { stripBase64Images = false } = {}) {
    const normalized = normalizeState(stateObj);
    const visList = normalized.settings.biodataVisibility || [];

    const isAllowed = (key) => {
      const found = visList.find((v) => v.key === key);
      if (!found) return false;
      return Boolean(found.profileResume || found.coverLetter);
    };

    const bioData = { ...normalized.profile.bio.data };

    SENSITIVE_BIO_KEYS.forEach((key) => {
      if (!isAllowed(key)) {
        bioData[key] = "";
      }
    });

    if (!isAllowed("fullName")) {
      bioData.titlePrefix = "";
      bioData.titleSuffix = "";
      bioData.professionalTitles = [];
      bioData.professionalTitle = "";
    }

    if (!isAllowed("heightWeight")) {
      bioData.heightCm = "";
      bioData.weightKg = "";
    }

    if (!isAllowed("avatar")) {
      bioData.avatar = "";
    } else if (stripBase64Images && isBase64DataUrl(bioData.avatar)) {
      bioData.avatar = "";
    }

    if (!bioData.whatsappEnabled) {
      bioData.whatsappNumber = "";
      bioData.whatsappMessage = "";
    } else if (!isAllowed("phone") && !String(bioData.whatsappNumber || "").trim()) {
      bioData.whatsappNumber = "";
    }

    if (stripBase64Images && isBase64DataUrl(bioData.signature)) {
      bioData.signature = "";
    }

    normalized.profile.bio.data = bioData;

    normalized.coverLetter = {
      ...createDefaultState().coverLetter,
      date: normalized.coverLetter?.date || new Date().toISOString().slice(0, 10)
    };
    normalized.settings.resumePresets = [];

    if (stripBase64Images) {
      ["achievement", "courseTraining", "scientificPublication", "book", "organization", "project", "interest"].forEach((secKey) => {
        const sec = normalized.profile[secKey];
        if (sec && Array.isArray(sec.items)) {
          sec.items = sec.items.map((item) => {
            if (item && isBase64DataUrl(item.image)) {
              return { ...item, image: "" };
            }
            return item;
          });
        }
      });
    }

    return normalized;
  }

  let currentState = createDefaultState();
  let sourceType = "default";
  let lastStorageError = "";
  let cachedSharedUrlPayload = undefined;
  const listeners = new Set();

  function getState() {
    return deepClone(currentState);
  }

  function getSourceType() {
    return sourceType;
  }

  /**
   * Menghasilkan deskripsi sumber data yang benar-benar membedakan antara:
   * - Server (./profile.txt)
   * - Lokal hasil edit dari ./profile.txt
   * - Lokal hasil import file .txt tertentu
   * - Lokal hasil muat Bookmark tertentu
   * - Tautan Berbagi (URL #data=)
   */
  function getSourceDescription(stateObj = currentState) {
    const origin = normalizeSourceOrigin(stateObj?.meta?.sourceOrigin);
    if (sourceType === "url" || origin.kind === "url") {
      return {
        label: "Tautan Berbagi (URL #data=)",
        originKind: "url",
        detail: "Data sementara dari URL (belum disimpan ke perangkat)"
      };
    }
    if (sourceType === "profile.txt") {
      return {
        label: "Server (./profile.txt)",
        originKind: "profile.txt",
        detail: "Langsung dari file ./profile.txt di server"
      };
    }
    if (sourceType === "bookmark" || origin.kind === "bookmark") {
      const bmName = origin.label || "Bookmark Profil";
      return {
        label: `Lokal — Bookmark: "${bmName}"${origin.editedLocally ? " (Diedit)" : ""}`,
        originKind: "bookmark",
        detail: `Dimuat dari slot Bookmark "${bmName}"`
      };
    }
    if (origin.kind === "import") {
      const fileLabel = origin.fileName || "file.txt";
      return {
        label: `Lokal — Import: ${fileLabel}${origin.editedLocally ? " (Diedit)" : ""}`,
        originKind: "import",
        detail: `Hasil impor dari file "${fileLabel}"`
      };
    }
    if (origin.kind === "url-saved") {
      return {
        label: `Lokal — Disimpan dari Shared Link${origin.editedLocally ? " (Diedit)" : ""}`,
        originKind: "url-saved",
        detail: "Disimpan ke perangkat dari tautan berbagi"
      };
    }
    if (origin.kind === "profile.txt") {
      return {
        label: `Lokal — Berbasis ./profile.txt${origin.editedLocally ? " (Diedit)" : ""}`,
        originKind: "profile.txt",
        detail: "Salinan lokal yang berasal dari ./profile.txt"
      };
    }
    if (origin.kind === "default" && origin.label && sourceType === "localStorage") {
      return {
        label: `Lokal — ${origin.label}`,
        originKind: "default",
        detail: origin.editedLocally
          ? "Workspace aktif tetap tersimpan di browser meski bookmark sumbernya telah dihapus."
          : "Data aktif tersimpan di penyimpanan lokal browser."
      };
    }
    if (sourceType === "localStorage") {
      return {
        label: "Lokal — Penyimpanan Browser (Data Kustom/Lama)",
        originKind: "default",
        detail: "Data lokal sebelum pelacakan asal file"
      };
    }
    return {
      label: "Default Bawaan",
      originKind: "default",
      detail: "State bawaan kosong"
    };
  }

  function getLastStorageError() {
    return lastStorageError;
  }

  function subscribe(listener) {
    if (typeof listener === "function") {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
    return () => {};
  }

  function notifyListeners() {
    const snapshot = getState();
    listeners.forEach((fn) => {
      try {
        fn(snapshot, sourceType);
      } catch (err) {
        console.error("[ProfileApp] Listener error:", err);
      }
    });
  }

  function saveToLocalStorage(stateObj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));
      lastStorageError = "";
      return true;
    } catch (err) {
      const isQuota =
        err &&
        (err.name === "QuotaExceededError" ||
          err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          err.code === 22);
      lastStorageError = isQuota
        ? "Penyimpanan browser penuh (kuota localStorage terlampaui). Kurangi ukuran gambar/bookmark atau ekspor backup .txt."
        : `Gagal menyimpan ke penyimpanan lokal: ${err && err.message ? err.message : "Error tidak diketahui"}`;
      console.warn("[ProfileApp]", lastStorageError, err);
      return false;
    }
  }

  function clearLocalStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      lastStorageError = "";
      return true;
    } catch (err) {
      lastStorageError = "Gagal menghapus data penyimpanan lokal.";
      console.warn("[ProfileApp]", lastStorageError, err);
      return false;
    }
  }

  function loadFromLocalStorage() {
    try {
      const rawStr = localStorage.getItem(STORAGE_KEY);
      if (!rawStr) return null;
      return normalizeState(JSON.parse(rawStr));
    } catch (err) {
      console.warn("[ProfileApp] Gagal membaca localStorage:", err);
      return null;
    }
  }

  // =========================================================================
  // PELACAKAN VERSI SERVER (./waktunya.txt + CONTENT HASH)
  // =========================================================================

  function getLastSeenServerVersion() {
    try {
      return String(localStorage.getItem(LAST_SERVER_VERSION_KEY) || "").trim();
    } catch (_) {
      return "";
    }
  }

  function setLastSeenServerVersion(ver) {
    try {
      if (ver) {
        localStorage.setItem(LAST_SERVER_VERSION_KEY, String(ver));
      }
    } catch (_) {
      // Abaikan jika storage terbatas
    }
  }

  function getDismissedServerVersion() {
    try {
      return String(localStorage.getItem(DISMISSED_SERVER_VERSION_KEY) || "").trim();
    } catch (_) {
      return "";
    }
  }

  function dismissServerVersion(ver) {
    try {
      if (ver) {
        localStorage.setItem(DISMISSED_SERVER_VERSION_KEY, String(ver));
        return true;
      }
    } catch (_) {
      // Abaikan
    }
    return false;
  }

  async function fetchServerVersionMarker(url = DEFAULT_VERSION_URL) {
    try {
      const cacheBuster = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
      const res = await fetch(cacheBuster, { cache: "no-store" });
      if (!res.ok) return "";
      const text = await res.text();
      const firstLine = String(text || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean);
      return firstLine ? firstLine.slice(0, 120) : "";
    } catch (_) {
      return "";
    }
  }

  function buildServerVersionToken(waktunyaText, parsedProfile, contentHash) {
    const label = String(waktunyaText || "").trim() || String(parsedProfile?.meta?.updatedAt || "").trim() || "v0";
    return `${label}::${contentHash}`;
  }

  // =========================================================================
  // AUTO-BACKUP SEBELUM RESET / RESTORE & UNDO
  // =========================================================================

  function saveAutoBackup(reason = "auto-backup") {
    try {
      const payload = {
        reason: String(reason),
        savedAt: new Date().toISOString(),
        state: getState()
      };
      localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(payload));
      return payload;
    } catch (err) {
      console.warn("[ProfileApp] Gagal menyimpan auto-backup:", err);
      return null;
    }
  }

  function getAutoBackup() {
    try {
      const raw = localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state) return null;
      return {
        reason: String(parsed.reason || "auto-backup"),
        savedAt: String(parsed.savedAt || ""),
        state: normalizeState(parsed.state)
      };
    } catch (_) {
      return null;
    }
  }

  function restoreAutoBackup() {
    const backup = getAutoBackup();
    if (!backup) return null;
    setState(backup.state, {
      persist: true,
      source: "localStorage",
      sourceOrigin: backup.state?.meta?.sourceOrigin,
      silent: false
    });
    return backup;
  }

  function clearAutoBackup() {
    try {
      localStorage.removeItem(AUTO_BACKUP_STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function countBase64ImagesInState(stateObj) {
    if (!stateObj || typeof stateObj !== "object") return 0;
    let count = 0;
    if (isBase64DataUrl(stateObj?.profile?.bio?.data?.avatarUrl)) {
      count += 1;
    }
    Object.keys(SECTION_META).forEach((secKey) => {
      if (secKey === "bio") return;
      const items = stateObj?.profile?.[secKey]?.items;
      if (!Array.isArray(items)) return;
      items.forEach((item) => {
        if (item && isBase64DataUrl(item.imageUrl)) {
          count += 1;
        }
      });
    });
    return count;
  }

  function getLocalStorageItemBytes(key) {
    try {
      const val = localStorage.getItem(key);
      if (val === null) return 0;
      return (String(key).length + String(val).length) * 2;
    } catch (_) {
      return 0;
    }
  }

  function getStorageUsageStats() {
    const quotaBytes = 5 * 1024 * 1024;
    const printPrefsKey = "portable_profile_builder_print_prefs_v1";
    const knownKeys = new Set([
      STORAGE_KEY,
      BOOKMARKS_STORAGE_KEY,
      AUTO_BACKUP_STORAGE_KEY,
      FORM_DRAFT_STORAGE_KEY,
      printPrefsKey,
      LAST_SERVER_VERSION_KEY,
      DISMISSED_SERVER_VERSION_KEY
    ]);

    const activeBytes = getLocalStorageItemBytes(STORAGE_KEY);
    const bookmarksBytes = getLocalStorageItemBytes(BOOKMARKS_STORAGE_KEY);
    const autoBackupBytes = getLocalStorageItemBytes(AUTO_BACKUP_STORAGE_KEY);
    const formDraftBytes = getLocalStorageItemBytes(FORM_DRAFT_STORAGE_KEY);
    const printPrefsBytes = getLocalStorageItemBytes(printPrefsKey);

    let totalUsedBytes =
      activeBytes +
      bookmarksBytes +
      autoBackupBytes +
      formDraftBytes +
      printPrefsBytes +
      getLocalStorageItemBytes(LAST_SERVER_VERSION_KEY) +
      getLocalStorageItemBytes(DISMISSED_SERVER_VERSION_KEY);

    let otherBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key || knownKeys.has(key)) continue;
        const size = getLocalStorageItemBytes(key);
        otherBytes += size;
        totalUsedBytes += size;
      }
    } catch (_) {
      // Abaikan jika browser membatasi iterasi storage
    }

    const bookmarks = getBookmarks();
    const autoBackup = getAutoBackup();
    let base64Count = countBase64ImagesInState(currentState);
    bookmarks.forEach((bm) => {
      base64Count += countBase64ImagesInState(bm.state);
    });
    if (autoBackup && autoBackup.state) {
      base64Count += countBase64ImagesInState(autoBackup.state);
    }

    const percent = Math.min(100, Math.round((totalUsedBytes / quotaBytes) * 1000) / 10);
    const level = percent >= 90 ? "danger" : percent >= 70 ? "warn" : "ok";

    return {
      quotaBytes,
      totalUsedBytes,
      activeBytes,
      bookmarksBytes,
      autoBackupBytes,
      formDraftBytes,
      printPrefsBytes,
      otherBytes,
      percent,
      level,
      bookmarkCount: bookmarks.length,
      hasAutoBackup: Boolean(autoBackup),
      base64Count
    };
  }

  // =========================================================================
  // AUTO-DRAFT PEMULIHAN DARURAT (BIODATA / ITEM / COVER LETTER)
  // =========================================================================

  function saveFormDraft(draftPayload) {
    if (!draftPayload || typeof draftPayload !== "object") return false;
    try {
      const entry = {
        formType: String(draftPayload.formType || "bio"),
        groupKey: String(draftPayload.groupKey || "bio"),
        editingItemId: draftPayload.editingItemId ? String(draftPayload.editingItemId) : "",
        label: String(draftPayload.label || "Biodata"),
        data: draftPayload.data && typeof draftPayload.data === "object" ? draftPayload.data : {},
        savedAt: new Date().toISOString()
      };
      localStorage.setItem(FORM_DRAFT_STORAGE_KEY, JSON.stringify(entry));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getFormDraft() {
    try {
      const raw = localStorage.getItem(FORM_DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.data) return null;
      return {
        formType: String(parsed.formType || "bio"),
        groupKey: String(parsed.groupKey || "bio"),
        editingItemId: parsed.editingItemId ? String(parsed.editingItemId) : "",
        label: String(parsed.label || "Biodata"),
        data: parsed.data && typeof parsed.data === "object" ? parsed.data : {},
        savedAt: String(parsed.savedAt || "")
      };
    } catch (_) {
      return null;
    }
  }

  function clearFormDraft() {
    try {
      localStorage.removeItem(FORM_DRAFT_STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  // =========================================================================
  // BOOKMARK / SNAPSHOT LOKAL (MAKSIMAL 7 PROFIL)
  // =========================================================================

  function getBookmarks() {
    try {
      const rawStr = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (!rawStr) return [];
      const parsed = JSON.parse(rawStr);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item === "object" && item.id && item.state)
        .map((item) => ({
          id: String(item.id),
          label: String(item.label || "Bookmark Profil"),
          origin: String(item.origin || "Bookmark Manual"),
          savedAt: String(item.savedAt || new Date().toISOString()),
          state: normalizeState(item.state)
        }));
    } catch (err) {
      console.warn("[ProfileApp] Gagal membaca bookmarks:", err);
      return [];
    }
  }

  function persistBookmarks(list) {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(list));
      lastStorageError = "";
      return true;
    } catch (err) {
      const isQuota =
        err &&
        (err.name === "QuotaExceededError" ||
          err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          err.code === 22);
      lastStorageError = isQuota
        ? "Kuota penyimpanan browser penuh saat menyimpan Bookmark. Kurangi ukuran foto atau hapus slot Bookmark lama."
        : "Gagal menyimpan Bookmark ke penyimpanan browser.";
      console.warn("[ProfileApp]", lastStorageError, err);
      return false;
    }
  }

  function saveBookmark(label = "", options = {}) {
    const existing = getBookmarks();
    if (existing.length >= MAX_BOOKMARKS) {
      lastStorageError = `Batas maksimal ${MAX_BOOKMARKS} slot Bookmark tercapai. Hapus atau timpa salah satu slot terlebih dahulu.`;
      return { ok: false, error: lastStorageError, code: "MAX_BOOKMARKS", entry: null };
    }

    const targetState = options.state ? normalizeState(options.state) : getState();
    const cleanLabel = String(label || "").trim();
    const fullName = String(targetState?.profile?.bio?.data?.fullName || "").trim();
    const defaultLabel = fullName ? `${fullName} — Bookmark` : "Bookmark Profil";
    const entry = {
      id: generateId("bm"),
      label: cleanLabel || defaultLabel,
      origin: String(options.origin || getSourceDescription(targetState).label),
      savedAt: new Date().toISOString(),
      state: targetState
    };

    const nextList = [entry, ...existing];
    const ok = persistBookmarks(nextList);
    if (!ok) {
      return { ok: false, error: lastStorageError || "Gagal menyimpan Bookmark.", code: "STORAGE_ERROR", entry: null };
    }
    if (!options.state && sourceType !== "url") {
      const prevOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
      setState(currentState, {
        persist: true,
        source: "bookmark",
        sourceOrigin: {
          ...prevOrigin,
          kind: "bookmark",
          bookmarkId: entry.id,
          label: entry.label,
          editedLocally: false
        }
      });
    }
    return { ok: true, error: "", code: "", entry };
  }

  function replaceBookmark(bookmarkId, label = "", options = {}) {
    const existing = getBookmarks();
    const idx = existing.findIndex((b) => b.id === bookmarkId);
    if (idx === -1) {
      return { ok: false, error: "Slot Bookmark tidak ditemukan.", entry: null };
    }

    const targetState = options.state ? normalizeState(options.state) : getState();
    const cleanLabel = String(label || "").trim();
    const entry = {
      id: existing[idx].id,
      label: cleanLabel || existing[idx].label || "Bookmark Profil",
      origin: String(options.origin || getSourceDescription(targetState).label),
      savedAt: new Date().toISOString(),
      state: targetState
    };

    const nextList = [...existing];
    nextList[idx] = entry;
    const ok = persistBookmarks(nextList);
    if (!ok) {
      return { ok: false, error: lastStorageError || "Gagal menimpa bookmark.", entry: null };
    }

    const curOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
    const isSameOrigin =
      curOrigin.kind === "bookmark" &&
      ((curOrigin.bookmarkId && curOrigin.bookmarkId === entry.id) ||
        (!curOrigin.bookmarkId && curOrigin.label === existing[idx].label));
    if (!options.state && isSameOrigin) {
      setState(currentState, {
        persist: true,
        source: "bookmark",
        sourceOrigin: {
          ...curOrigin,
          kind: "bookmark",
          bookmarkId: entry.id,
          label: entry.label,
          editedLocally: false
        }
      });
    }

    return { ok: true, error: "", entry };
  }

  function applyBookmark(bookmarkId) {
    const found = getBookmarks().find((b) => b.id === bookmarkId);
    if (!found) return false;
    const bmOrigin = normalizeSourceOrigin(found.state?.meta?.sourceOrigin);
    setState(found.state, {
      persist: true,
      source: "bookmark",
      sourceOrigin: {
        ...bmOrigin,
        kind: "bookmark",
        bookmarkId: found.id,
        label: found.label,
        editedLocally: false
      }
    });
    return true;
  }

  function getActiveEditableBookmark(stateObj = currentState) {
    if (sourceType === "url") return null;
    const origin = normalizeSourceOrigin(stateObj?.meta?.sourceOrigin);
    if (origin.kind !== "bookmark" || !origin.editedLocally) return null;
    const bookmarks = getBookmarks();
    const matched = bookmarks.find(
      (b) =>
        (origin.bookmarkId && b.id === origin.bookmarkId) ||
        (!origin.bookmarkId && origin.label && b.label === origin.label)
    );
    return matched ? { id: matched.id, label: matched.label, savedAt: matched.savedAt } : null;
  }

  function renameBookmark(bookmarkId, newLabel = "") {
    const cleanLabel = String(newLabel || "").trim();
    if (!cleanLabel) {
      return { ok: false, error: "Nama bookmark tidak boleh kosong.", entry: null };
    }
    const existing = getBookmarks();
    const idx = existing.findIndex((b) => b.id === bookmarkId);
    if (idx === -1) {
      return { ok: false, error: "Slot bookmark tidak ditemukan.", entry: null };
    }

    const prevEntry = existing[idx];
    const updatedEntry = {
      ...prevEntry,
      label: cleanLabel
    };
    const nextList = [...existing];
    nextList[idx] = updatedEntry;
    const ok = persistBookmarks(nextList);
    if (!ok) {
      return {
        ok: false,
        error: lastStorageError || "Gagal mengubah nama bookmark.",
        entry: null
      };
    }

    const curOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
    const isSameOrigin =
      curOrigin.kind === "bookmark" &&
      ((curOrigin.bookmarkId && curOrigin.bookmarkId === updatedEntry.id) ||
        (!curOrigin.bookmarkId && curOrigin.label === prevEntry.label));
    if (isSameOrigin && sourceType !== "url") {
      setState(currentState, {
        persist: true,
        source: sourceType === "bookmark" ? "bookmark" : "localStorage",
        sourceOrigin: {
          ...curOrigin,
          kind: "bookmark",
          bookmarkId: updatedEntry.id,
          label: updatedEntry.label
        }
      });
    }

    return { ok: true, error: "", entry: updatedEntry };
  }

  function deleteBookmark(bookmarkId) {
    const existing = getBookmarks();
    const deletedEntry = existing.find((b) => b.id === bookmarkId) || null;
    const nextList = existing.filter((b) => b.id !== bookmarkId);
    persistBookmarks(nextList);

    if (deletedEntry && sourceType !== "url") {
      const curOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
      const isSameOrigin =
        curOrigin.kind === "bookmark" &&
        ((curOrigin.bookmarkId && curOrigin.bookmarkId === deletedEntry.id) ||
          (!curOrigin.bookmarkId && curOrigin.label === deletedEntry.label));
      if (isSameOrigin) {
        setState(currentState, {
          persist: true,
          source: "localStorage",
          sourceOrigin: {
            kind: "default",
            bookmarkId: "",
            fileName: "",
            label: "Workspace Browser (Bookmark Dihapus)",
            editedLocally: true
          }
        });
      }
    }

    return nextList;
  }

  // =========================================================================
  // KOMPRESI & DEKOMPRESI URL (#data= / ?data=) DENGAN LZ-STRING
  // =========================================================================

  function getLzString() {
    return global.LZString || null;
  }

  function compressStateToParam(stateObj, { publicOnly = true, stripBase64Images = true } = {}) {
    const lz = getLzString();
    if (!lz || typeof lz.compressToEncodedURIComponent !== "function") {
      throw new Error("lz-string library is not loaded.");
    }
    const prepared = publicOnly
      ? buildPublicExportState(stateObj, { stripBase64Images })
      : normalizeState(stateObj);
    return lz.compressToEncodedURIComponent(JSON.stringify(prepared));
  }

  function decompressParamToState(compressedStr) {
    if (!compressedStr || typeof compressedStr !== "string") return null;
    const lz = getLzString();
    if (!lz || typeof lz.decompressFromEncodedURIComponent !== "function") {
      console.warn("[ProfileApp] lz-string is unavailable to decode URL payload.");
      return null;
    }
    try {
      const jsonStr = lz.decompressFromEncodedURIComponent(compressedStr);
      if (!jsonStr) return null;
      return normalizeState(JSON.parse(jsonStr));
    } catch (err) {
      console.warn("[ProfileApp] Failed to decode URL payload:", err);
      return null;
    }
  }

  function readSharedStateFromUrl(forceRefresh = false) {
    if (!forceRefresh && cachedSharedUrlPayload !== undefined) {
      return cachedSharedUrlPayload ? deepClone(cachedSharedUrlPayload) : null;
    }

    try {
      let rawParam = "";
      const hashStr = String(global.location.hash || "");
      if (hashStr.startsWith("#")) {
        const hashParams = new URLSearchParams(hashStr.slice(1));
        rawParam = hashParams.get("data") || "";
      }

      if (!rawParam) {
        const searchParams = new URLSearchParams(global.location.search);
        rawParam = searchParams.get("data") || "";
      }

      if (!rawParam) {
        cachedSharedUrlPayload = null;
        return null;
      }

      const decoded = decompressParamToState(rawParam);
      if (decoded) {
        decoded.meta.sourceOrigin = normalizeSourceOrigin({
          kind: "url",
          label: "Shared Link",
          editedLocally: false
        });
      }
      cachedSharedUrlPayload = decoded || null;
      return decoded ? deepClone(decoded) : null;
    } catch (err) {
      console.warn("[ProfileApp] Gagal membaca data dari URL:", err);
      cachedSharedUrlPayload = null;
      return null;
    }
  }

  function hasSharedUrlData() {
    return readSharedStateFromUrl() !== null;
  }

  function generateShareLink(
    stateObj = currentState,
    targetPage = "index.html",
    options = {}
  ) {
    const publicOnly = options.publicOnly !== false;
    const stripBase64Images = options.stripBase64Images !== false;
    const useHash = options.useHash !== false;

    const compressed = compressStateToParam(stateObj, {
      publicOnly,
      stripBase64Images
    });
    const url = new URL(targetPage, global.location.href);
    url.search = "";
    url.hash = "";

    if (useHash) {
      url.hash = `data=${compressed}`;
    } else {
      url.searchParams.set("data", compressed);
    }

    const finalUrl = url.toString();
    return {
      url: finalUrl,
      length: finalUrl.length,
      isLong: finalUrl.length > MAX_URL_LENGTH_WARN,
      maxRecommendedLength: MAX_URL_LENGTH_WARN
    };
  }

  function clearSharedPayloadFromAddressBar() {
    cachedSharedUrlPayload = null;
    try {
      if (global.history && typeof global.history.replaceState === "function") {
        const cleanUrl = `${global.location.pathname}${global.location.search}`;
        global.history.replaceState(null, "", cleanUrl || "index.html");
      }
    } catch (_) {
      // Abaikan bila dibatasi environment
    }
  }

  function saveSharedStateToDevice() {
    saveAutoBackup("before-save-shared");
    const shared = readSharedStateFromUrl(true) || getState();
    const ok = setState(shared, {
      persist: true,
      source: "localStorage",
      sourceOrigin: normalizeSourceOrigin({
        kind: "url-saved",
        label: "Shared Link",
        editedLocally: false
      })
    });
    clearSharedPayloadFromAddressBar();
    return Boolean(ok);
  }

  // =========================================================================
  // FETCH ./profile.txt + ./waktunya.txt & DATA PRECEDENCE
  // =========================================================================

  async function fetchDefaultProfileTxt(url = DEFAULT_PROFILE_URL) {
    const cacheBuster = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
    const [response, waktunyaText] = await Promise.all([
      fetch(cacheBuster, { cache: "no-store" }),
      fetchServerVersionMarker(DEFAULT_VERSION_URL)
    ]);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while fetching ${url}`);
    }
    const text = await response.text();
    const parsed = JSON.parse(text);
    const normalized = normalizeState(parsed);
    const contentHash = computeProfileContentHash(normalized);
    const serverUpdatedAt = String(parsed?.meta?.updatedAt || normalized.meta.updatedAt || "");
    const serverVersionLabel = waktunyaText || serverUpdatedAt;
    const serverVersion = buildServerVersionToken(waktunyaText, parsed, contentHash);

    normalized.meta.sourceOrigin = normalizeSourceOrigin({
      kind: "profile.txt",
      fileName: "profile.txt",
      label: "Server ./profile.txt",
      serverUpdatedAt,
      serverVersion,
      serverVersionLabel,
      serverContentHash: contentHash,
      editedLocally: false
    });
    return normalized;
  }

  async function loadState(options = {}) {
    const ignoreUrl = Boolean(options.ignoreUrl);
    const silent = Boolean(options.silent);

    if (!ignoreUrl) {
      const urlState = readSharedStateFromUrl();
      if (urlState) {
        currentState = urlState;
        sourceType = "url";
        if (!silent) notifyListeners();
        return { state: getState(), source: sourceType, error: null };
      }
    }

    const localState = loadFromLocalStorage();
    if (localState) {
      currentState = localState;
      sourceType =
        localState.meta?.sourceOrigin?.kind === "bookmark" && !localState.meta?.sourceOrigin?.editedLocally
          ? "bookmark"
          : "localStorage";
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: null };
    }

    try {
      const fileState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      currentState = fileState;
      sourceType = "profile.txt";
      setLastSeenServerVersion(fileState.meta?.sourceOrigin?.serverVersion);
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: null };
    } catch (err) {
      const isFileProtocol = global.location && global.location.protocol === "file:";
      const friendlyMsg = isFileProtocol
        ? "Opened directly via file:// so ./profile.txt is blocked by browser CORS policy. Use Import .txt or serve via a local HTTP server."
        : `Failed to load ./profile.txt (${err.message}). Using built-in default state.`;
      console.warn("[ProfileApp]", friendlyMsg);
      currentState = createDefaultState();
      sourceType = "default";
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: friendlyMsg };
    }
  }

  /**
   * Memeriksa pembaruan server secara independen dari jam/zona waktu sistem perangkat:
   * membandingkan token versi (./waktunya.txt + content hash ./profile.txt) terhadap
   * serverVersion yang tersimpan di sourceOrigin atau riwayat versi server terakhir yang dilihat.
   */
  async function checkDefaultProfileUpdate() {
    try {
      const remoteState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      const remoteOrigin = normalizeSourceOrigin(remoteState?.meta?.sourceOrigin);
      const remoteVersion = remoteOrigin.serverVersion;
      const remoteVersionLabel = remoteOrigin.serverVersionLabel || remoteOrigin.serverUpdatedAt;

      if (remoteVersion && remoteVersion === getDismissedServerVersion()) {
        return { hasUpdate: false, remoteState };
      }

      const localOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
      const lastSeenServerVer = getLastSeenServerVersion();

      let hasUpdate = false;
      if (localOrigin.serverVersion) {
        hasUpdate = remoteVersion !== localOrigin.serverVersion;
      } else if (localOrigin.kind === "profile.txt" && localOrigin.serverUpdatedAt) {
        hasUpdate = remoteOrigin.serverUpdatedAt !== localOrigin.serverUpdatedAt;
      } else if (lastSeenServerVer) {
        hasUpdate = remoteVersion !== lastSeenServerVer;
      }

      if (hasUpdate) {
        return {
          hasUpdate: true,
          remoteVersion,
          remoteVersionLabel,
          remoteUpdatedAt: remoteState.meta.updatedAt,
          localUpdatedAt: currentState?.meta?.updatedAt || "",
          remoteState
        };
      }
      return { hasUpdate: false, remoteState };
    } catch (err) {
      return { hasUpdate: false, error: err.message };
    }
  }

  async function resetToDefaultProfileTxt() {
    saveAutoBackup("before-reset");
    clearLocalStorage();
    clearSharedPayloadFromAddressBar();
    try {
      const fileState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      currentState = fileState;
      sourceType = "profile.txt";
      setLastSeenServerVersion(fileState.meta?.sourceOrigin?.serverVersion);
      notifyListeners();
      return { state: getState(), source: sourceType };
    } catch (err) {
      currentState = createDefaultState();
      sourceType = "default";
      notifyListeners();
      return { state: getState(), source: sourceType };
    }
  }

  function setState(
    nextState,
    {
      persist = true,
      source = "localStorage",
      sourceOrigin = undefined,
      markEdited = false,
      silent = false
    } = {}
  ) {
    const prevOrigin = normalizeSourceOrigin(currentState?.meta?.sourceOrigin);
    const normalized = normalizeState(nextState);
    normalized.meta.updatedAt = new Date().toISOString();

    if (sourceOrigin) {
      normalized.meta.sourceOrigin = normalizeSourceOrigin(sourceOrigin);
      if (normalized.meta.sourceOrigin.serverVersion) {
        setLastSeenServerVersion(normalized.meta.sourceOrigin.serverVersion);
      }
    } else if (markEdited) {
      normalized.meta.sourceOrigin = {
        ...prevOrigin,
        kind: prevOrigin.kind === "url" ? "url-saved" : prevOrigin.kind || "default",
        editedLocally: true
      };
    }

    currentState = normalized;
    sourceType = source;
    if (persist) {
      saveToLocalStorage(currentState);
    }
    if (!silent) {
      notifyListeners();
    }
    return getState();
  }

  // =========================================================================
  // EXPORT & IMPORT FILE .TXT (TERINTEGRASI DENGAN BOOKMARK LOKAL)
  // =========================================================================

  function exportTxt(
    stateObj = currentState,
    filename = "profile.txt",
    options = {}
  ) {
    const publicOnly = Boolean(options.publicOnly);
    const stripBase64Images = Boolean(options.stripBase64Images);

    const payload = publicOnly
      ? buildPublicExportState(stateObj, { stripBase64Images })
      : normalizeState(stateObj);

    payload.meta.updatedAt = new Date().toISOString();
    const content = JSON.stringify(payload, null, 2);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    return { ok: true, filename };
  }

  function summarizeProfileState(parsedRaw, normalizedState) {
    const bio = normalizedState?.profile?.bio?.data || {};
    const sectionCounts = {};
    let totalItems = 0;
    Object.keys(SECTION_META).forEach((secKey) => {
      if (secKey === "bio") return;
      const len = Array.isArray(normalizedState?.profile?.[secKey]?.items)
        ? normalizedState.profile[secKey].items.length
        : 0;
      sectionCounts[secKey] = len;
      totalItems += len;
    });

    const cl = normalizedState?.coverLetter || {};
    const hasCoverLetter = Boolean(
      String(cl.recipient || cl.recipientName || "").trim() ||
        String(cl.company || cl.companyName || "").trim() ||
        String(cl.position || cl.subject || "").trim() ||
        String(cl.body || "").trim() ||
        (Array.isArray(cl.paragraphs) && cl.paragraphs.some((p) => String(p || "").trim()))
    );

    const hasPrivateFields = Boolean(
      String(bio.phone || "").trim() ||
        String(bio.address || "").trim() ||
        String(bio.dateOfBirth || "").trim() ||
        String(bio.placeOfBirth || "").trim() ||
        hasCoverLetter
    );

    return {
      fullName: String(bio.fullName || "").trim() || "Tanpa Nama",
      headline: String(bio.headline || "").trim(),
      updatedAt: String(parsedRaw?.meta?.updatedAt || normalizedState?.meta?.updatedAt || ""),
      sectionCounts,
      totalItems,
      hasCoverLetter,
      hasPrivateFields,
      base64Count: countBase64ImagesInState(normalizedState)
    };
  }

  function inspectTxtFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("Tidak ada file yang dipilih."));
        return;
      }

      const maxBytes = 5 * 1024 * 1024;
      if (typeof file.size === "number" && file.size > maxBytes) {
        reject(new Error("Ukuran file melebihi batas 5 MB."));
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (
            !parsed ||
            typeof parsed !== "object" ||
            Array.isArray(parsed) ||
            (!parsed.profile && !parsed.biodata)
          ) {
            throw new Error("Format JSON di dalam file .txt tidak dikenali.");
          }

          const normalized = normalizeState(parsed);
          const summary = summarizeProfileState(parsed, normalized);

          resolve({
            fileName: file.name,
            fileSize: typeof file.size === "number" ? file.size : 0,
            parsedState: parsed,
            normalizedState: normalized,
            summary
          });
        } catch (err) {
          reject(new Error(`Gagal membaca file .txt: ${err.message}`));
        }
      };
      reader.onerror = () => reject(new Error("Gagal membaca file .txt."));
      reader.readAsText(file, "utf-8");
    });
  }

  function commitImportedProfileState(parsedState, fileName = "profile.txt", options = {}) {
    if (!parsedState || typeof parsedState !== "object") {
      throw new Error("Payload profil impor tidak valid.");
    }
    const saveAsBookmark = options.saveAsBookmark !== false;

    saveAutoBackup("before-import");

    const importedOrigin = {
      kind: "import",
      fileName,
      label: fileName.replace(/\.txt$/i, ""),
      serverUpdatedAt: String(parsedState?.meta?.sourceOrigin?.serverUpdatedAt || ""),
      serverVersion: String(parsedState?.meta?.sourceOrigin?.serverVersion || ""),
      serverVersionLabel: String(parsedState?.meta?.sourceOrigin?.serverVersionLabel || ""),
      serverContentHash: String(parsedState?.meta?.sourceOrigin?.serverContentHash || ""),
      editedLocally: false
    };

    const updated = setState(parsedState, {
      persist: true,
      source: "localStorage",
      sourceOrigin: importedOrigin
    });

    let bookmarkResult = null;
    if (saveAsBookmark) {
      const customBmLabel = String(options.bookmarkLabel || "").trim();
      const fullName = String(updated?.profile?.bio?.data?.fullName || "").trim();
      const baseFile = fileName.replace(/\.txt$/i, "");
      const defaultBmLabel =
        fullName && fullName !== "Nama Lengkap Anda"
          ? `${fullName} (${baseFile})`
          : `Import: ${baseFile}`;
      bookmarkResult = saveBookmark(customBmLabel || defaultBmLabel, {
        state: updated,
        origin: `Import .txt (${fileName})`
      });
    }

    return {
      state: updated,
      fileName,
      bookmarkResult
    };
  }

  async function importTxt(file, options = {}) {
    const inspected = await inspectTxtFile(file);
    return commitImportedProfileState(inspected.parsedState, inspected.fileName, options);
  }

  if (typeof global.addEventListener === "function") {
    global.addEventListener("storage", (event) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          currentState = normalizeState(JSON.parse(event.newValue));
          sourceType = "localStorage";
          notifyListeners();
        } catch (_) {
          // Abaikan payload korup dari tab lain
        }
      }
    });
  }

  // =========================================================================
  // FORMATTER & FILTER BIODATA (profileResume / coverLetter)
  // =========================================================================

  function getBioTitleSlots(bioData = {}) {
    if (!bioData || typeof bioData !== "object") {
      return { prefix: "", suffix: "" };
    }
    const hasExplicitSlots =
      Object.prototype.hasOwnProperty.call(bioData, "titlePrefix") ||
      Object.prototype.hasOwnProperty.call(bioData, "titleSuffix");
    if (hasExplicitSlots) {
      return {
        prefix: String(bioData.titlePrefix || "").trim(),
        suffix: String(bioData.titleSuffix || "").trim()
      };
    }

    if (Array.isArray(bioData.professionalTitles) && bioData.professionalTitles.length) {
      const visibleEntries = bioData.professionalTitles.filter(
        (it) => it && typeof it === "object" && String(it.title || "").trim() && it.visible !== false
      );
      const sourceEntries = visibleEntries.length
        ? visibleEntries
        : bioData.professionalTitles.filter((it) => it && typeof it === "object" && String(it.title || "").trim());
      return {
        prefix: sourceEntries
          .filter((it) => it.position === "prefix")
          .map((it) => String(it.title || "").trim())
          .join(" "),
        suffix: sourceEntries
          .filter((it) => it.position !== "prefix")
          .map((it) => String(it.title || "").trim())
          .join(", ")
      };
    }

    const legacyStr = String(bioData.professionalTitle || "").trim();
    if (!legacyStr) return { prefix: "", suffix: "" };
    return bioData.titlePosition === "prefix"
      ? { prefix: legacyStr, suffix: "" }
      : { prefix: "", suffix: legacyStr };
  }

  function normalizeProfessionalTitles(bioData = {}) {
    const slots = getBioTitleSlots(bioData);
    const list = [];
    if (slots.prefix) {
      list.push({ id: "ttl-prefix", title: slots.prefix, position: "prefix", visible: true });
    }
    if (slots.suffix) {
      list.push({ id: "ttl-suffix", title: slots.suffix, position: "suffix", visible: true });
    }
    return list;
  }

  function getVisibleProfessionalTitles(bioData = {}) {
    return normalizeProfessionalTitles(bioData).filter((it) => it.title && it.visible !== false);
  }

  function formatBiodataProfessionalTitleText(bioData = {}) {
    return getVisibleProfessionalTitles(bioData)
      .map((it) => it.title)
      .join(", ");
  }

  function joinNameWithTitleList(fullName, titleEntries = []) {
    const cleanName = String(fullName || "").trim();
    const prefixes = titleEntries
      .filter((t) => t.position === "prefix" && t.title)
      .map((t) => t.title)
      .join(" ");
    const suffixes = titleEntries
      .filter((t) => t.position !== "prefix" && t.title)
      .map((t) => t.title)
      .join(", ");

    let result = cleanName;
    if (prefixes) {
      result = result ? `${prefixes} ${result}` : prefixes;
    }
    if (suffixes) {
      result = result ? `${result}, ${suffixes}` : suffixes;
    }
    return result.trim();
  }

  function formatFullNameWithTitle(bioData = {}) {
    const visibleTitles = getVisibleProfessionalTitles(bioData);
    return joinNameWithTitleList(bioData.fullName || "", visibleTitles);
  }

  function formatDisplayNameForTarget(target = "profileResume", state = currentState) {
    const bioData = state?.profile?.bio?.data || {};
    const showName = isBiodataVisible("fullName", target, state);
    if (!showName) return "";
    const fullName = String(bioData.fullName || "").trim();
    if (!fullName) return "";
    const visibleTitles = getVisibleProfessionalTitles(bioData);
    return joinNameWithTitleList(fullName, visibleTitles);
  }

  function formatHeightWeight(bioData = {}) {
    const h =
      bioData.heightCm !== undefined &&
      bioData.heightCm !== null &&
      String(bioData.heightCm).trim() !== ""
        ? `${String(bioData.heightCm).trim()} cm`
        : "";
    const w =
      bioData.weightKg !== undefined &&
      bioData.weightKg !== null &&
      String(bioData.weightKg).trim() !== ""
        ? `${String(bioData.weightKg).trim()} kg`
        : "";
    if (h && w) return `${h} / ${w}`;
    return h || w || "";
  }

  function getBiodataFieldValue(key, bioData = {}) {
    switch (key) {
      case "avatar":
        return String(bioData.avatar || "").trim();
      case "fullName":
        return String(bioData.fullName || "").trim();
      case "nickName":
        return String(bioData.nickName || "").trim();
      case "professionalTitle":
        return formatBiodataProfessionalTitleText(bioData);
      case "cityOfBirth":
        return String(bioData.cityOfBirth || "").trim();
      case "placeOfBirth":
        return String(bioData.placeOfBirth || "").trim();
      case "dateOfBirth":
        return String(bioData.dateOfBirth || "").trim();
      case "address":
        return String(bioData.address || "").trim();
      case "phone":
        return String(bioData.phone || "").trim();
      case "gender":
        return String(bioData.gender || "").trim();
      case "religion":
        return String(bioData.religion || "").trim();
      case "maritalStatus":
        return String(bioData.maritalStatus || "").trim();
      case "nationality":
        return String(bioData.nationality || "").trim();
      case "heightWeight":
        return formatHeightWeight(bioData);
      case "email":
        return String(bioData.email || "").trim();
      case "lastEducation":
        return String(bioData.lastEducation || "").trim();
      default:
        return bioData[key] !== undefined && bioData[key] !== null
          ? String(bioData[key]).trim()
          : "";
    }
  }

  function isBiodataVisible(key, target = "profileResume", state = currentState) {
    const list = state?.settings?.biodataVisibility || DEFAULT_BIODATA_VISIBILITY;
    const found = list.find((item) => item.key === key);
    if (!found) return false;
    return target === "coverLetter" ? Boolean(found.coverLetter) : Boolean(found.profileResume);
  }

  function getFilteredBiodata(target = "profileResume", state = currentState) {
    const validTarget = target === "coverLetter" ? "coverLetter" : "profileResume";
    const visList = state?.settings?.biodataVisibility || [];
    const bioData = state?.profile?.bio?.data || {};

    return visList
      .filter((item) => Boolean(item[validTarget]))
      .map((item) => ({
        key: item.key,
        label: item.label,
        value: getBiodataFieldValue(item.key, bioData)
      }));
  }

  // =========================================================================
  // MUTATOR STATE (BIODATA, 12 KELOMPOK, SETTINGS, COVER LETTER)
  // =========================================================================

  function updateBio(partialBio) {
    const next = getState();
    next.profile.bio.data = {
      ...next.profile.bio.data,
      ...(partialBio || {})
    };
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateSectionIcon(sectionKey, iconName) {
    if (!SECTION_META[sectionKey]) return getState();
    const next = getState();
    next.profile[sectionKey].icon =
      String(iconName || "").trim() || SECTION_META[sectionKey].icon;
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function addSectionItem(sectionKey, itemData) {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? next.profile[sectionKey].items
      : [];
    const newItem = {
      ...(itemData || {}),
      id:
        itemData && itemData.id && String(itemData.id).trim()
          ? String(itemData.id).trim()
          : generateId(sectionKey)
    };
    if (sectionKey === "education" && newItem.type === "informal") {
      delete newItem.department;
      delete newItem.score;
    }
    items.push(newItem);
    next.profile[sectionKey].items = items;
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateSectionItem(sectionKey, itemId, partialItem) {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? next.profile[sectionKey].items
      : [];
    next.profile[sectionKey].items = items.map((it) => {
      if (String(it.id) !== String(itemId)) return it;
      const merged = { ...it, ...(partialItem || {}), id: String(it.id) };
      if (sectionKey === "education" && merged.type === "informal") {
        delete merged.department;
        delete merged.score;
      }
      return merged;
    });
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function removeSectionItem(sectionKey, itemId) {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? next.profile[sectionKey].items
      : [];
    next.profile[sectionKey].items = items.filter((it) => String(it.id) !== String(itemId));
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function moveSectionItem(sectionKey, itemId, direction = "up") {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? [...next.profile[sectionKey].items]
      : [];
    const idx = items.findIndex((it) => String(it.id) === String(itemId));
    if (idx === -1) return getState();

    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return getState();

    const temp = items[idx];
    items[idx] = items[targetIdx];
    items[targetIdx] = temp;

    next.profile[sectionKey].items = items;
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function sortSectionItemsByYear(sectionKey) {
    const sortable = ["experience", "education", "scientificPublication", "book"];
    if (!sortable.includes(sectionKey)) return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? [...next.profile[sectionKey].items]
      : [];

    const scoreItem = (it) => {
      if (sectionKey === "experience") {
        if (it.isCurrent) return 999999;
        const end = parseInt(String(it.endDate || "").replace(/\D/g, ""), 10);
        const start = parseInt(String(it.startDate || "").replace(/\D/g, ""), 10);
        return (Number.isFinite(end) ? end : 0) || (Number.isFinite(start) ? start : 0);
      }
      if (sectionKey === "scientificPublication" || sectionKey === "book") {
        const y = parseInt(String(it.year || "").replace(/\D/g, ""), 10);
        return Number.isFinite(y) ? y : 0;
      }
      const grad = String(it.graduationYear || "").toLowerCase();
      if (grad.includes("present") || grad.includes("sekarang")) return 999999;
      const gNum = parseInt(grad.replace(/\D/g, ""), 10);
      const eNum = parseInt(String(it.entryYear || "").replace(/\D/g, ""), 10);
      return (Number.isFinite(gNum) ? gNum : 0) || (Number.isFinite(eNum) ? eNum : 0);
    };

    items.sort((a, b) => scoreItem(b) - scoreItem(a));
    next.profile[sectionKey].items = items;
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateBiodataVisibility(key, target, checked) {
    if (target !== "profileResume" && target !== "coverLetter") return getState();
    const next = getState();
    next.settings.biodataVisibility = (next.settings.biodataVisibility || []).map((item) => {
      if (item.key !== key) return item;
      return { ...item, [target]: Boolean(checked) };
    });
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateAllBiodataVisibility(entries = []) {
    if (!Array.isArray(entries)) return getState();
    const next = getState();
    const mapByKey = new Map(
      entries
        .filter((it) => it && it.key)
        .map((it) => [String(it.key), it])
    );
    next.settings.biodataVisibility = (next.settings.biodataVisibility || []).map((item) => {
      const updated = mapByKey.get(item.key);
      if (!updated) return item;
      return {
        ...item,
        profileResume: Boolean(updated.profileResume),
        coverLetter: Boolean(updated.coverLetter)
      };
    });
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateItemsPerPage(rawValue) {
    const next = getState();
    next.settings.itemsPerPage = normalizeItemsPerPage(rawValue);
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateOwnerSettings(partialSettings = {}) {
    const next = getState();
    if (typeof partialSettings.noindex === "boolean") {
      next.settings.noindex = partialSettings.noindex;
    }
    if (partialSettings.documentLang === "en" || partialSettings.documentLang === "id") {
      next.settings.documentLang = partialSettings.documentLang;
    }
    if (partialSettings.resumeLang === "en" || partialSettings.resumeLang === "id") {
      next.settings.resumeLang = partialSettings.resumeLang;
    }
    if (partialSettings.coverLetterLang === "en" || partialSettings.coverLetterLang === "id") {
      next.settings.coverLetterLang = partialSettings.coverLetterLang;
    }
    if (["clean-modern", "classic-formal", "compact"].includes(partialSettings.resumeTemplate)) {
      next.settings.resumeTemplate = partialSettings.resumeTemplate;
    }
    if (
      ["formal-standard", "modern-clean", "academic-classic", "executive-minimal"].includes(
        partialSettings.coverLetterTemplate
      ) ||
      (typeof global.CoverLetterStudio?.hasTemplate === "function" &&
        global.CoverLetterStudio.hasTemplate(partialSettings.coverLetterTemplate))
    ) {
      next.settings.coverLetterTemplate = partialSettings.coverLetterTemplate;
    }
    if (partialSettings.theme && typeof partialSettings.theme === "object") {
      next.settings.theme = normalizeTheme({
        ...(next.settings.theme || {}),
        ...partialSettings.theme
      });
    }
    if (Array.isArray(partialSettings.resumePresets)) {
      next.settings.resumePresets = normalizeResumePresets(partialSettings.resumePresets);
    }
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateThemeSettings(partialTheme = {}) {
    const next = getState();
    next.settings.theme = normalizeTheme({
      ...(next.settings.theme || {}),
      ...(partialTheme || {})
    });
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  function updateCoverLetter(partialLetter) {
    const next = getState();
    const merged = {
      ...next.coverLetter,
      ...(partialLetter || {})
    };
    merged.purpose = merged.purpose === "academic" ? "academic" : "work";
    merged.experienceLevel = merged.experienceLevel === "fresh-graduate" ? "fresh-graduate" : "experienced";
    merged.letterCity = String(merged.letterCity || "");
    merged.attachment =
      merged.attachment !== undefined ? String(merged.attachment || "") : "1 (satu) berkas";
    merged.includeBiodataBlock = merged.includeBiodataBlock !== false;
    next.coverLetter = merged;
    return setState(next, { persist: true, source: "localStorage", markEdited: true });
  }

  global.ProfileApp = {
    STORAGE_KEY,
    BOOKMARKS_STORAGE_KEY,
    AUTO_BACKUP_STORAGE_KEY,
    FORM_DRAFT_STORAGE_KEY,
    DEFAULT_PROFILE_URL,
    DEFAULT_VERSION_URL,
    DEFAULT_ITEMS_PER_PAGE,
    MAX_BOOKMARKS,
    MAX_RESUME_PRESETS,
    MAX_URL_LENGTH_WARN,
    SECTION_META,
    DEFAULT_BIODATA_VISIBILITY,
    THEME_ACCENT_PRESETS,
    THEME_PALETTE_PRESETS,
    THEME_SURFACE_PRESETS,
    normalizeTheme,
    normalizeResumePresets,
    createDefaultState,
    migrateState,
    normalizeState,
    buildPublicExportState,
    sanitizeUrl,
    isBase64DataUrl,
    compressImageFileToDataUrl,
    loadState,
    checkDefaultProfileUpdate,
    dismissServerVersion,
    resetToDefaultProfileTxt,
    getState,
    getSourceType,
    getSourceDescription,
    getLastStorageError,
    setState,
    subscribe,
    saveAutoBackup,
    getAutoBackup,
    restoreAutoBackup,
    clearAutoBackup,
    getStorageUsageStats,
    saveFormDraft,
    getFormDraft,
    clearFormDraft,
    getBookmarks,
    saveBookmark,
    replaceBookmark,
    renameBookmark,
    applyBookmark,
    getActiveEditableBookmark,
    deleteBookmark,
    compressStateToParam,
    decompressParamToState,
    readSharedStateFromUrl,
    hasSharedUrlData,
    generateShareLink,
    clearSharedPayloadFromAddressBar,
    saveSharedStateToDevice,
    exportTxt,
    inspectTxtFile,
    commitImportedProfileState,
    importTxt,
    getBioTitleSlots,
    normalizeProfessionalTitles,
    getVisibleProfessionalTitles,
    formatFullNameWithTitle,
    formatDisplayNameForTarget,
    formatHeightWeight,
    isBiodataVisible,
    getFilteredBiodata,
    getItemsPerPage,
    updateBio,
    updateSectionIcon,
    addSectionItem,
    updateSectionItem,
    removeSectionItem,
    moveSectionItem,
    sortSectionItemsByYear,
    updateBiodataVisibility,
    updateAllBiodataVisibility,
    updateItemsPerPage,
    updateOwnerSettings,
    updateThemeSettings,
    updateCoverLetter
  };
})(window);
