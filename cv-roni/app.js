/**
 * app.js - State & Data Engine
 * Mengelola state aplikasi, data precedence (#data= / ?data= -> localStorage -> ./profile.txt),
 * Bookmark/Snapshot lokal, Auto-backup sebelum Reset, Ekspor Publik vs Lengkap, dan Shareable Link.
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "portable_profile_builder_state_v1";
  const BOOKMARKS_STORAGE_KEY = "portable_profile_builder_bookmarks_v1";
  const AUTO_BACKUP_STORAGE_KEY = "portable_profile_builder_autobackup_v1";
  const DEFAULT_PROFILE_URL = "./profile.txt";
  const DEFAULT_ITEMS_PER_PAGE = 7;
  const MAX_URL_LENGTH_WARN = 2000;

  const SECTION_META = {
    bio: { title: "Bio", icon: "user" },
    education: { title: "Education", icon: "graduation-cap" },
    experience: { title: "Experience", icon: "briefcase" },
    skill: { title: "Skill", icon: "wrench" },
    achievement: { title: "Achievement", icon: "trophy" },
    courseTraining: { title: "Course & Training", icon: "award" },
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
    { key: "professionalTitle", label: "Professional Title", profileResume: true, coverLetter: true },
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
    { key: "email", label: "Email", profileResume: true, coverLetter: true },
    { key: "lastEducation", label: "Last Education", profileResume: true, coverLetter: true }
  ];

  // Field sensitif biodata yang terkait langsung dengan visibilitas profileResume / coverLetter
  const SENSITIVE_BIO_KEYS = [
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

  function createDefaultState() {
    return {
      meta: {
        schemaVersion: "1.6",
        updatedAt: new Date().toISOString()
      },
      settings: {
        itemsPerPage: DEFAULT_ITEMS_PER_PAGE,
        showOwnerTools: true,
        noindex: false,
        biodataVisibility: DEFAULT_BIODATA_VISIBILITY.map((item) => ({ ...item }))
      },
      profile: {
        bio: {
          icon: SECTION_META.bio.icon,
          data: {
            avatar: "./assets/avatar.jpg",
            fullName: "Nama Lengkap Anda",
            nickName: "Panggilan",
            professionalTitle: "",
            titlePosition: "suffix",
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
        language: { icon: SECTION_META.language.icon, items: [] },
        organization: { icon: SECTION_META.organization.icon, items: [] },
        project: { icon: SECTION_META.project.icon, items: [] },
        interest: { icon: SECTION_META.interest.icon, items: [] },
        socialMedia: { icon: SECTION_META.socialMedia.icon, items: [] }
      },
      coverLetter: {
        recipient: "",
        company: "",
        companyAddress: "",
        position: "",
        date: new Date().toISOString().slice(0, 10),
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

  /**
   * Sanitasi URL aman:
   * - Membuang karakter kontrol/whitespace tersembunyi (mencegah java\nscript:)
   * - Mengizinkan path relatif aman, data:image raster (tanpa SVG), serta http/https/mailto/tel
   */
  function sanitizeUrl(url) {
    const raw = String(url || "")
      .replace(/[\u0000-\u001F\u007F\s]+/g, "")
      .trim();
    if (!raw) return "";
    if (/^(\.{0,2}\/|assets\/|images\/)/i.test(raw)) return raw;
    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(raw)) return raw;
    try {
      const parsed = new URL(raw, "https://placeholder.invalid/");
      if (["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) {
        return raw;
      }
    } catch (_) {
      return "";
    }
    return "";
  }

  function isBase64DataUrl(val) {
    return typeof val === "string" && /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(val.trim());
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

    const merged = {
      meta: {
        schemaVersion: "1.6",
        updatedAt: migrated.meta?.updatedAt || new Date().toISOString()
      },
      settings: {
        itemsPerPage: normalizeItemsPerPage(migrated.settings?.itemsPerPage),
        showOwnerTools:
          typeof migrated.settings?.showOwnerTools === "boolean"
            ? migrated.settings.showOwnerTools
            : base.settings.showOwnerTools,
        noindex:
          typeof migrated.settings?.noindex === "boolean"
            ? migrated.settings.noindex
            : base.settings.noindex,
        biodataVisibility: []
      },
      profile: {},
      coverLetter: {
        ...base.coverLetter,
        ...(migrated.coverLetter && typeof migrated.coverLetter === "object"
          ? migrated.coverLetter
          : {})
      }
    };

    const rawVisList = Array.isArray(migrated.settings?.biodataVisibility)
      ? migrated.settings.biodataVisibility
      : [];
    const rawVisMap = new Map(
      rawVisList.filter((x) => x && x.key).map((x) => [String(x.key), x])
    );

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

    rawVisList.forEach((extra) => {
      if (extra && extra.key && !rawVisMap.has(String(extra.key))) {
        merged.settings.biodataVisibility.push({
          key: String(extra.key),
          label: String(extra.label || extra.key),
          profileResume: Boolean(extra.profileResume),
          coverLetter: Boolean(extra.coverLetter)
        });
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

    merged.profile.bio = {
      icon: String(rawBioObj.icon || SECTION_META.bio.icon),
      data: {
        ...base.profile.bio.data,
        ...rawBioData
      }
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
      }

      // Perbaikan: pastikan id selalu string non-kosong agar tidak menimpa id dan tidak "tersangkut"
      merged.profile[key] = {
        icon: String((secObj && secObj.icon) || SECTION_META[key].icon),
        items: items.map((it, idx) => {
          const safeItem = it && typeof it === "object" ? { ...it } : {};
          const rawId =
            safeItem.id !== undefined && safeItem.id !== null
              ? String(safeItem.id).trim()
              : "";
          return {
            ...safeItem,
            id: rawId || generateId(`${key}-${idx}`)
          };
        })
      };
    });

    return merged;
  }

  /**
   * Membuat salinan state untuk mode "Ekspor Publik" (membuang field biodata yang
   * disembunyikan di profileResume & coverLetter, serta opsi membuang data-URL base64).
   */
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
        bioData[key] = key === "heightCm" || key === "weightKg" ? "" : "";
      }
    });

    if (!isAllowed("avatar")) {
      bioData.avatar = "";
    } else if (stripBase64Images && isBase64DataUrl(bioData.avatar)) {
      bioData.avatar = "";
    }

    if (stripBase64Images && isBase64DataUrl(bioData.signature)) {
      bioData.signature = "";
    }

    normalized.profile.bio.data = bioData;
    return normalized;
  }

  let currentState = createDefaultState();
  let sourceType = "default";
  let lastStorageError = "";
  let cachedSharedUrlPayload = undefined; // undefined = belum dihitung
  const listeners = new Set();

  function getState() {
    return deepClone(currentState);
  }

  function getSourceType() {
    return sourceType;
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
    setState(backup.state, { persist: true, source: "localStorage", silent: false });
    return backup;
  }

  // =========================================================================
  // BOOKMARK / SNAPSHOT LOKAL (DI STUDIO)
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
          label: String(item.label || "Snapshot Profil"),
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
      lastStorageError =
        "Gagal menyimpan bookmark: kuota penyimpanan lokal browser penuh.";
      console.warn("[ProfileApp]", lastStorageError, err);
      return false;
    }
  }

  function saveBookmark(label = "") {
    const cleanLabel = String(label || "").trim();
    const fullName = String(currentState?.profile?.bio?.data?.fullName || "").trim();
    const defaultLabel = fullName ? `${fullName} — Snapshot` : "Snapshot Profil";
    const entry = {
      id: generateId("bm"),
      label: cleanLabel || defaultLabel,
      savedAt: new Date().toISOString(),
      state: getState()
    };

    const existing = getBookmarks();
    const nextList = [entry, ...existing].slice(0, 20);
    const ok = persistBookmarks(nextList);
    return ok ? entry : null;
  }

  function applyBookmark(bookmarkId) {
    const found = getBookmarks().find((b) => b.id === bookmarkId);
    if (!found) return false;
    setState(found.state, { persist: true, source: "bookmark" });
    return true;
  }

  function deleteBookmark(bookmarkId) {
    const nextList = getBookmarks().filter((b) => b.id !== bookmarkId);
    persistBookmarks(nextList);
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
      throw new Error("Library lz-string belum termuat.");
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
      console.warn("[ProfileApp] lz-string tidak tersedia untuk dekompresi data URL");
      return null;
    }
    try {
      const jsonStr = lz.decompressFromEncodedURIComponent(compressedStr);
      if (!jsonStr) return null;
      return normalizeState(JSON.parse(jsonStr));
    } catch (err) {
      console.warn("[ProfileApp] Gagal mendekode data URL:", err);
      return null;
    }
  }

  /**
   * Membaca data berbagi dari URL hash (#data=...) terlebih dahulu,
   * lalu fallback ke query (?data=...) agar kompatibel dengan tautan lama.
   */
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

  /**
   * Menghasilkan Shareable Link menggunakan hash (#data=...) secara default
   * agar payload tidak terkirim ke server/log/Referer.
   */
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
      url.hash = `data=${encodeURIComponent(compressed)}`;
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
    const ok = setState(shared, { persist: true, source: "localStorage" });
    clearSharedPayloadFromAddressBar();
    return Boolean(ok);
  }

  // =========================================================================
  // FETCH ./profile.txt & DATA PRECEDENCE
  // =========================================================================

  async function fetchDefaultProfileTxt(url = DEFAULT_PROFILE_URL) {
    const cacheBuster = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
    const response = await fetch(cacheBuster, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saat mengambil ${url}`);
    }
    const text = await response.text();
    const parsed = JSON.parse(text);
    return normalizeState(parsed);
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
      sourceType = "localStorage";
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: null };
    }

    try {
      const fileState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      currentState = fileState;
      sourceType = "profile.txt";
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: null };
    } catch (err) {
      const isFileProtocol = global.location && global.location.protocol === "file:";
      const friendlyMsg = isFileProtocol
        ? "Aplikasi dibuka langsung via file:// sehingga ./profile.txt diblokir browser. Gunakan Restore .txt atau jalankan via local server."
        : `Gagal memuat ./profile.txt (${err.message}). Menggunakan state bawaan.`;
      console.warn("[ProfileApp]", friendlyMsg);
      currentState = createDefaultState();
      sourceType = "default";
      if (!silent) notifyListeners();
      return { state: getState(), source: sourceType, error: friendlyMsg };
    }
  }

  /**
   * Memeriksa apakah ./profile.txt memiliki meta.updatedAt lebih baru dibanding state saat ini.
   */
  async function checkDefaultProfileUpdate() {
    try {
      const remoteState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      const remoteTime = Date.parse(remoteState?.meta?.updatedAt || "");
      const localTime = Date.parse(currentState?.meta?.updatedAt || "");
      if (Number.isFinite(remoteTime) && (!Number.isFinite(localTime) || remoteTime > localTime)) {
        return {
          hasUpdate: true,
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
    { persist = true, source = "localStorage", silent = false } = {}
  ) {
    const normalized = normalizeState(nextState);
    normalized.meta.updatedAt = new Date().toISOString();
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
  // BACKUP & RESTORE FILE .TXT (PUBLIK VS LENGKAP)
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
  }

  function importTxt(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("Tidak ada file yang dipilih."));
        return;
      }

      const maxBytes = 5 * 1024 * 1024; // 5 MB
      if (typeof file.size === "number" && file.size > maxBytes) {
        reject(new Error("Ukuran file melebihi batas maksimal 5 MB."));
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
            throw new Error(
              "Format JSON di dalam file .txt tidak dikenali sebagai data profil."
            );
          }
          saveAutoBackup("before-import");
          const updated = setState(parsed, { persist: true, source: "localStorage" });
          resolve(updated);
        } catch (err) {
          reject(new Error(`Gagal memuat file .txt: ${err.message}`));
        }
      };
      reader.onerror = () => reject(new Error("Gagal membaca file .txt."));
      reader.readAsText(file, "utf-8");
    });
  }

  // Sinkronisasi antar-tab browser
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

  function formatFullNameWithTitle(bioData = {}) {
    const fullName = String(bioData.fullName || "").trim();
    const title = String(bioData.professionalTitle || "").trim();
    const pos = bioData.titlePosition === "prefix" ? "prefix" : "suffix";

    if (!title) return fullName;
    if (!fullName) return title;
    if (pos === "prefix") {
      return `${title} ${fullName}`.trim();
    }
    return `${fullName}, ${title}`.trim();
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
        return formatFullNameWithTitle(bioData);
      case "nickName":
        return String(bioData.nickName || "").trim();
      case "professionalTitle":
        return String(bioData.professionalTitle || "").trim();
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
  // MUTATOR STATE (BIO, 11 KELOMPOK, SETTINGS, COVER LETTER)
  // =========================================================================

  function updateBio(partialBio) {
    const next = getState();
    next.profile.bio.data = {
      ...next.profile.bio.data,
      ...(partialBio || {})
    };
    return setState(next, { persist: true, source: "localStorage" });
  }

  function updateSectionIcon(sectionKey, iconName) {
    if (!SECTION_META[sectionKey]) return getState();
    const next = getState();
    next.profile[sectionKey].icon =
      String(iconName || "").trim() || SECTION_META[sectionKey].icon;
    return setState(next, { persist: true, source: "localStorage" });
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
    return setState(next, { persist: true, source: "localStorage" });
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
    return setState(next, { persist: true, source: "localStorage" });
  }

  function removeSectionItem(sectionKey, itemId) {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items)
      ? next.profile[sectionKey].items
      : [];
    next.profile[sectionKey].items = items.filter((it) => String(it.id) !== String(itemId));
    return setState(next, { persist: true, source: "localStorage" });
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
    return setState(next, { persist: true, source: "localStorage" });
  }

  function updateBiodataVisibility(key, target, checked) {
    if (target !== "profileResume" && target !== "coverLetter") return getState();
    const next = getState();
    next.settings.biodataVisibility = (next.settings.biodataVisibility || []).map((item) => {
      if (item.key !== key) return item;
      return { ...item, [target]: Boolean(checked) };
    });
    return setState(next, { persist: true, source: "localStorage" });
  }

  function updateItemsPerPage(rawValue) {
    const next = getState();
    next.settings.itemsPerPage = normalizeItemsPerPage(rawValue);
    return setState(next, { persist: true, source: "localStorage" });
  }

  function updateOwnerSettings(partialSettings = {}) {
    const next = getState();
    if (typeof partialSettings.showOwnerTools === "boolean") {
      next.settings.showOwnerTools = partialSettings.showOwnerTools;
    }
    if (typeof partialSettings.noindex === "boolean") {
      next.settings.noindex = partialSettings.noindex;
    }
    return setState(next, { persist: true, source: "localStorage" });
  }

  function updateCoverLetter(partialLetter) {
    const next = getState();
    next.coverLetter = {
      ...next.coverLetter,
      ...(partialLetter || {})
    };
    return setState(next, { persist: true, source: "localStorage" });
  }

  global.ProfileApp = {
    STORAGE_KEY,
    BOOKMARKS_STORAGE_KEY,
    AUTO_BACKUP_STORAGE_KEY,
    DEFAULT_PROFILE_URL,
    DEFAULT_ITEMS_PER_PAGE,
    MAX_URL_LENGTH_WARN,
    SECTION_META,
    DEFAULT_BIODATA_VISIBILITY,
    createDefaultState,
    migrateState,
    normalizeState,
    buildPublicExportState,
    sanitizeUrl,
    isBase64DataUrl,
    loadState,
    checkDefaultProfileUpdate,
    resetToDefaultProfileTxt,
    getState,
    getSourceType,
    getLastStorageError,
    setState,
    subscribe,
    saveAutoBackup,
    getAutoBackup,
    restoreAutoBackup,
    getBookmarks,
    saveBookmark,
    applyBookmark,
    deleteBookmark,
    compressStateToParam,
    decompressParamToState,
    readSharedStateFromUrl,
    hasSharedUrlData,
    generateShareLink,
    clearSharedPayloadFromAddressBar,
    saveSharedStateToDevice,
    exportTxt,
    importTxt,
    formatFullNameWithTitle,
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
    updateBiodataVisibility,
    updateItemsPerPage,
    updateOwnerSettings,
    updateCoverLetter
  };
})(window);