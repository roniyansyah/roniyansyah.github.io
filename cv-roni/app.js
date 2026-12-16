/**
 * app.js - State & Data Engine
 * Mengelola state aplikasi, data precedence (?data= -> localStorage -> ./profile.txt),
 * Bookmark/Snapshot lokal, Reset ke profile.txt, Backup/Restore .txt, dan Shareable Link.
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "portable_profile_builder_state_v1";
  const BOOKMARKS_STORAGE_KEY = "portable_profile_builder_bookmarks_v1";
  const DEFAULT_PROFILE_URL = "./profile.txt";
  const DEFAULT_ITEMS_PER_PAGE = 7;

  const SECTION_META = {
    bio: { title: "Ringkasan Lengkap", icon: "user" },
    experience: { title: "Experience", icon: "briefcase" },
    education: { title: "Education", icon: "graduation-cap" },
    skill: { title: "Skill", icon: "wrench" },
    project: { title: "Project", icon: "folder-git-2" },
    achievement: { title: "Achievement", icon: "trophy" },
    courseTraining: { title: "Course & Training", icon: "award" },
    organization: { title: "Organization", icon: "users" },
    language: { title: "Language", icon: "languages" },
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

  function createDefaultState() {
    return {
      meta: {
        schemaVersion: "1.5",
        updatedAt: new Date().toISOString()
      },
      settings: {
        itemsPerPage: DEFAULT_ITEMS_PER_PAGE,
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
        experience: { icon: SECTION_META.experience.icon, items: [] },
        education: { icon: SECTION_META.education.icon, items: [] },
        skill: { icon: SECTION_META.skill.icon, items: [] },
        project: { icon: SECTION_META.project.icon, items: [] },
        achievement: { icon: SECTION_META.achievement.icon, items: [] },
        courseTraining: { icon: SECTION_META.courseTraining.icon, items: [] },
        organization: { icon: SECTION_META.organization.icon, items: [] },
        language: { icon: SECTION_META.language.icon, items: [] },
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

  function normalizeItemsPerPage(rawValue) {
    const num = parseInt(rawValue, 10);
    if (!Number.isFinite(num) || num < 1) return DEFAULT_ITEMS_PER_PAGE;
    return Math.min(num, 100);
  }

  function getItemsPerPage(state = currentState) {
    return normalizeItemsPerPage(state?.settings?.itemsPerPage);
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== "object") return base;

    const merged = {
      meta: {
        schemaVersion: raw.meta?.schemaVersion || base.meta.schemaVersion,
        updatedAt: raw.meta?.updatedAt || new Date().toISOString()
      },
      settings: {
        itemsPerPage: normalizeItemsPerPage(raw.settings?.itemsPerPage),
        biodataVisibility: []
      },
      profile: {},
      coverLetter: {
        ...base.coverLetter,
        ...(raw.coverLetter && typeof raw.coverLetter === "object" ? raw.coverLetter : {})
      }
    };

    const rawVisList = Array.isArray(raw.settings?.biodataVisibility)
      ? raw.settings.biodataVisibility
      : [];
    const rawVisMap = new Map(rawVisList.filter((x) => x && x.key).map((x) => [x.key, x]));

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
      if (extra && extra.key && !rawVisMap.has(extra.key)) {
        merged.settings.biodataVisibility.push({
          key: extra.key,
          label: extra.label || extra.key,
          profileResume: Boolean(extra.profileResume),
          coverLetter: Boolean(extra.coverLetter)
        });
      }
    });

    const rawProfile = raw.profile && typeof raw.profile === "object" ? raw.profile : {};
    const rawBioObj = rawProfile.bio && typeof rawProfile.bio === "object" ? rawProfile.bio : {};
    const rawBioData =
      rawBioObj.data && typeof rawBioObj.data === "object"
        ? rawBioObj.data
        : typeof raw.biodata === "object" && raw.biodata !== null
          ? raw.biodata
          : {};

    merged.profile.bio = {
      icon: rawBioObj.icon || SECTION_META.bio.icon,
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

      merged.profile[key] = {
        icon: (secObj && secObj.icon) || SECTION_META[key].icon,
        items: items.map((it, idx) => ({
          id: it && it.id ? String(it.id) : generateId(`${key}-${idx}`),
          ...(it && typeof it === "object" ? it : {})
        }))
      };
    });

    return merged;
  }

  let currentState = createDefaultState();
  let sourceType = "default";
  const listeners = new Set();

  function getState() {
    return deepClone(currentState);
  }

  function getSourceType() {
    return sourceType;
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
      return true;
    } catch (err) {
      console.warn("[ProfileApp] Gagal menyimpan ke localStorage:", err);
      return false;
    }
  }

  function clearLocalStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (err) {
      console.warn("[ProfileApp] Gagal menghapus localStorage:", err);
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
      return true;
    } catch (err) {
      console.warn("[ProfileApp] Gagal menyimpan bookmarks:", err);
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
    persistBookmarks(nextList);
    return entry;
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
  // KOMPRESI & DEKOMPRESI URL (?data=) DENGAN LZ-STRING
  // =========================================================================

  function getLzString() {
    return global.LZString || null;
  }

  function compressStateToParam(stateObj) {
    const lz = getLzString();
    if (!lz || typeof lz.compressToEncodedURIComponent !== "function") {
      throw new Error("Library lz-string belum termuat.");
    }
    const jsonStr = JSON.stringify(normalizeState(stateObj));
    return lz.compressToEncodedURIComponent(jsonStr);
  }

  function decompressParamToState(compressedStr) {
    if (!compressedStr || typeof compressedStr !== "string") return null;
    const lz = getLzString();
    if (!lz || typeof lz.decompressFromEncodedURIComponent !== "function") {
      console.warn("[ProfileApp] lz-string tidak tersedia untuk dekompresi ?data=");
      return null;
    }
    try {
      const jsonStr = lz.decompressFromEncodedURIComponent(compressedStr);
      if (!jsonStr) return null;
      return normalizeState(JSON.parse(jsonStr));
    } catch (err) {
      console.warn("[ProfileApp] Gagal mendekode parameter ?data=:", err);
      return null;
    }
  }

  function readSharedStateFromUrl() {
    try {
      const params = new URLSearchParams(global.location.search);
      const rawParam = params.get("data");
      if (!rawParam) return null;
      return decompressParamToState(rawParam);
    } catch (err) {
      console.warn("[ProfileApp] Gagal membaca URL search params:", err);
      return null;
    }
  }

  function hasSharedUrlData() {
    return readSharedStateFromUrl() !== null;
  }

  function generateShareLink(stateObj = currentState, targetPage = "index.html") {
    const compressed = compressStateToParam(stateObj);
    const url = new URL(targetPage, global.location.href);
    url.search = "";
    url.searchParams.set("data", compressed);
    return url.toString();
  }

  function saveSharedStateToDevice() {
    const shared = readSharedStateFromUrl() || getState();
    setState(shared, { persist: true, source: "localStorage" });
    return true;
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

    if (!ignoreUrl) {
      const urlState = readSharedStateFromUrl();
      if (urlState) {
        currentState = urlState;
        sourceType = "url";
        notifyListeners();
        return { state: getState(), source: sourceType };
      }
    }

    const localState = loadFromLocalStorage();
    if (localState) {
      currentState = localState;
      sourceType = "localStorage";
      notifyListeners();
      return { state: getState(), source: sourceType };
    }

    try {
      const fileState = await fetchDefaultProfileTxt(DEFAULT_PROFILE_URL);
      currentState = fileState;
      sourceType = "profile.txt";
      notifyListeners();
      return { state: getState(), source: sourceType };
    } catch (err) {
      console.warn("[ProfileApp] Fallback ke default state karena ./profile.txt gagal dimuat:", err.message);
      currentState = createDefaultState();
      sourceType = "default";
      notifyListeners();
      return { state: getState(), source: sourceType };
    }
  }

  async function resetToDefaultProfileTxt() {
    clearLocalStorage();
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

  function setState(nextState, { persist = true, source = "localStorage" } = {}) {
    const normalized = normalizeState(nextState);
    normalized.meta.updatedAt = new Date().toISOString();
    currentState = normalized;
    sourceType = source;
    if (persist) {
      saveToLocalStorage(currentState);
    }
    notifyListeners();
    return getState();
  }

  // =========================================================================
  // BACKUP & RESTORE FILE .TXT
  // =========================================================================

  function exportTxt(stateObj = currentState, filename = "profile.txt") {
    const normalized = normalizeState(stateObj);
    normalized.meta.updatedAt = new Date().toISOString();
    const content = JSON.stringify(normalized, null, 2);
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
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || typeof parsed !== "object" || (!parsed.profile && !parsed.biodata)) {
            throw new Error("Format JSON di dalam file .txt tidak dikenali sebagai data profil.");
          }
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
    const h = bioData.heightCm !== undefined && bioData.heightCm !== null && String(bioData.heightCm).trim() !== ""
      ? `${String(bioData.heightCm).trim()} cm`
      : "";
    const w = bioData.weightKg !== undefined && bioData.weightKg !== null && String(bioData.weightKg).trim() !== ""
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
        return bioData[key] !== undefined && bioData[key] !== null ? String(bioData[key]).trim() : "";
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
    next.profile[sectionKey].icon = String(iconName || "").trim() || SECTION_META[sectionKey].icon;
    return setState(next, { persist: true, source: "localStorage" });
  }

  function addSectionItem(sectionKey, itemData) {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items) ? next.profile[sectionKey].items : [];
    const newItem = {
      id: itemData && itemData.id ? String(itemData.id) : generateId(sectionKey),
      ...(itemData || {})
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
    const items = Array.isArray(next.profile[sectionKey].items) ? next.profile[sectionKey].items : [];
    next.profile[sectionKey].items = items.map((it) => {
      if (it.id !== itemId) return it;
      const merged = { ...it, ...(partialItem || {}) };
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
    const items = Array.isArray(next.profile[sectionKey].items) ? next.profile[sectionKey].items : [];
    next.profile[sectionKey].items = items.filter((it) => it.id !== itemId);
    return setState(next, { persist: true, source: "localStorage" });
  }

  function moveSectionItem(sectionKey, itemId, direction = "up") {
    if (!SECTION_META[sectionKey] || sectionKey === "bio") return getState();
    const next = getState();
    const items = Array.isArray(next.profile[sectionKey].items) ? [...next.profile[sectionKey].items] : [];
    const idx = items.findIndex((it) => it.id === itemId);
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
    DEFAULT_PROFILE_URL,
    DEFAULT_ITEMS_PER_PAGE,
    SECTION_META,
    DEFAULT_BIODATA_VISIBILITY,
    createDefaultState,
    normalizeState,
    loadState,
    resetToDefaultProfileTxt,
    getState,
    getSourceType,
    setState,
    subscribe,
    getBookmarks,
    saveBookmark,
    applyBookmark,
    deleteBookmark,
    compressStateToParam,
    decompressParamToState,
    readSharedStateFromUrl,
    hasSharedUrlData,
    generateShareLink,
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
    updateCoverLetter
  };
})(window);