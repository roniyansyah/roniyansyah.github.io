/**
 * app.js - State & Data Engine
 * Portable Profile, Resume & Cover Letter Builder (GitHub Pages Edition)
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "portable_profile_builder_state_v1";
  const DEFAULT_PROFILE_PATH = "./profile.txt";
  const DEFAULT_ITEMS_PER_PAGE = 7;

  const LIST_SECTIONS = [
    "education",
    "experience",
    "skill",
    "achievement",
    "courseTraining",
    "language",
    "organization",
    "project",
    "interest",
    "socialMedia"
  ];

  const SECTION_META = {
    bio: { title: "Bio", icon: "user", isList: false },
    education: { title: "Education", icon: "graduation-cap", isList: true },
    experience: { title: "Experience", icon: "briefcase", isList: true },
    skill: { title: "Skill", icon: "wrench", isList: true },
    achievement: { title: "Achievement", icon: "trophy", isList: true },
    courseTraining: { title: "Course & Training", icon: "award", isList: true },
    language: { title: "Language", icon: "languages", isList: true },
    organization: { title: "Organization", icon: "users", isList: true },
    project: { title: "Project", icon: "folder-git-2", isList: true },
    interest: { title: "Interest", icon: "sparkles", isList: true },
    socialMedia: { title: "Social Media", icon: "share-2", isList: true }
  };

  function createDefaultState() {
    return {
      meta: {
        schemaVersion: "1.5",
        updatedAt: new Date().toISOString()
      },
      settings: {
        itemsPerPage: DEFAULT_ITEMS_PER_PAGE,
        biodataVisibility: [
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
        ]
      },
      profile: {
        bio: {
          icon: "user",
          data: {
            avatar: "",
            fullName: "",
            nickName: "",
            professionalTitle: "",
            titlePosition: "suffix", // "prefix" | "suffix"
            headline: "",
            summary: "",
            cityOfBirth: "",
            placeOfBirth: "",
            dateOfBirth: "",
            gender: "",
            religion: "",
            maritalStatus: "",
            nationality: "",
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
        education: { icon: "graduation-cap", items: [] },
        experience: { icon: "briefcase", items: [] },
        skill: { icon: "wrench", items: [] },
        achievement: { icon: "trophy", items: [] },
        courseTraining: { icon: "award", items: [] },
        language: { icon: "languages", items: [] },
        organization: { icon: "users", items: [] },
        project: { icon: "folder-git-2", items: [] },
        interest: { icon: "sparkles", items: [] },
        socialMedia: { icon: "share-2", items: [] }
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

  let currentState = createDefaultState();
  let currentSource = "default"; // "url" | "localStorage" | "profile.txt" | "default"
  const listeners = new Set();

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 7);
    return `${prefix || "item"}-${Date.now().toString(36)}-${rand}`;
  }

  function sanitizeItemsPerPage(value) {
    const parsed = parseInt(value, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      return DEFAULT_ITEMS_PER_PAGE;
    }
    return Math.min(parsed, 100);
  }

  /**
   * Menggabungkan data mentah dengan struktur bawaan agar key baru tetap aman
   */
  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== "object") return base;

    if (raw.meta && typeof raw.meta === "object") {
      base.meta = { ...base.meta, ...raw.meta };
    }

    if (raw.settings && typeof raw.settings === "object") {
      base.settings.itemsPerPage = sanitizeItemsPerPage(raw.settings.itemsPerPage);

      if (Array.isArray(raw.settings.biodataVisibility)) {
        const incomingMap = new Map(
          raw.settings.biodataVisibility
            .filter((item) => item && item.key)
            .map((item) => [item.key, item])
        );

        base.settings.biodataVisibility = base.settings.biodataVisibility.map((defItem) => {
          const found = incomingMap.get(defItem.key);
          if (!found) return defItem;
          incomingMap.delete(defItem.key);
          return {
            key: defItem.key,
            label: found.label || defItem.label,
            profileResume: Boolean(found.profileResume),
            coverLetter: Boolean(found.coverLetter)
          };
        });

        incomingMap.forEach((extraItem) => {
          base.settings.biodataVisibility.push({
            key: extraItem.key,
            label: extraItem.label || extraItem.key,
            profileResume: Boolean(extraItem.profileResume),
            coverLetter: Boolean(extraItem.coverLetter)
          });
        });
      }
    }

    if (raw.profile && typeof raw.profile === "object") {
      if (raw.profile.bio && typeof raw.profile.bio === "object") {
        base.profile.bio.icon = raw.profile.bio.icon || base.profile.bio.icon;
        if (raw.profile.bio.data && typeof raw.profile.bio.data === "object") {
          base.profile.bio.data = {
            ...base.profile.bio.data,
            ...raw.profile.bio.data
          };
        }
      }

      LIST_SECTIONS.forEach((sectionKey) => {
        const rawSec = raw.profile[sectionKey];
        if (rawSec && typeof rawSec === "object") {
          base.profile[sectionKey].icon = rawSec.icon || base.profile[sectionKey].icon;
          if (Array.isArray(rawSec.items)) {
            base.profile[sectionKey].items = rawSec.items.map((item, idx) => ({
              id: item && item.id ? String(item.id) : `${sectionKey}-${idx + 1}`,
              ...item
            }));
          }
        }
      });
    }

    if (raw.coverLetter && typeof raw.coverLetter === "object") {
      base.coverLetter = {
        ...base.coverLetter,
        ...raw.coverLetter
      };
    }

    return base;
  }

  function notifyListeners() {
    const snapshot = getState();
    listeners.forEach((cb) => {
      try {
        cb(snapshot, currentSource);
      } catch (err) {
        console.error("[ProfileApp] Listener error:", err);
      }
    });
  }

  function subscribe(callback) {
    if (typeof callback === "function") {
      listeners.add(callback);
      return () => listeners.delete(callback);
    }
    return () => {};
  }

  function getState() {
    return deepClone(currentState);
  }

  function getDataSource() {
    return currentSource;
  }

  function getItemsPerPage(stateOverride = null) {
    const st = stateOverride || currentState;
    return sanitizeItemsPerPage(st?.settings?.itemsPerPage);
  }

  function saveToLocalStorage(stateObj) {
    try {
      const toSave = stateObj || currentState;
      toSave.meta = toSave.meta || {};
      toSave.meta.schemaVersion = "1.5";
      toSave.meta.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      return true;
    } catch (err) {
      console.error("[ProfileApp] Gagal menyimpan ke localStorage:", err);
      return false;
    }
  }

  function setState(updater, options = { persist: true, source: null }) {
    const nextRaw =
      typeof updater === "function" ? updater(deepClone(currentState)) : updater;
    currentState = normalizeState(nextRaw);

    if (options && options.source) {
      currentSource = options.source;
    }
    if (!options || options.persist !== false) {
      saveToLocalStorage(currentState);
    }

    notifyListeners();
    return getState();
  }

  /**
   * Data Precedence:
   * 1. URL Parameter (?data=) via LZString
   * 2. localStorage Browser
   * 3. File ./profile.txt
   */
  async function loadState() {
    // 1. Cek parameter URL ?data=
    try {
      const params = new URLSearchParams(window.location.search);
      const compressed = params.get("data");
      if (compressed && global.LZString && typeof global.LZString.decompressFromEncodedURIComponent === "function") {
        const jsonStr = global.LZString.decompressFromEncodedURIComponent(compressed);
        if (jsonStr) {
          const parsed = JSON.parse(jsonStr);
          currentState = normalizeState(parsed);
          currentSource = "url";
          notifyListeners();
          return { state: getState(), source: currentSource };
        }
      }
    } catch (err) {
      console.warn("[ProfileApp] Parameter ?data= tidak valid, lanjut ke localStorage:", err);
    }

    // 2. Cek localStorage
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        currentState = normalizeState(parsed);
        currentSource = "localStorage";
        notifyListeners();
        return { state: getState(), source: currentSource };
      }
    } catch (err) {
      console.warn("[ProfileApp] Data localStorage rusak, lanjut ke profile.txt:", err);
    }

    // 3. Ambil bawaan dari ./profile.txt
    try {
      const response = await fetch(DEFAULT_PROFILE_PATH, { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} saat memuat ${DEFAULT_PROFILE_PATH}`);
      }
      const text = await response.text();
      const parsed = JSON.parse(text);
      currentState = normalizeState(parsed);
      currentSource = "profile.txt";
      notifyListeners();
      return { state: getState(), source: currentSource };
    } catch (err) {
      console.error("[ProfileApp] Gagal memuat ./profile.txt, menggunakan state kosong:", err);
      currentState = createDefaultState();
      currentSource = "default";
      notifyListeners();
      return { state: getState(), source: currentSource };
    }
  }

  /**
   * Menyimpan data yang dibuka dari ?data= ke localStorage perangkat ini
   */
  function saveSharedStateToDevice() {
    const ok = saveToLocalStorage(currentState);
    if (ok) {
      currentSource = "localStorage";
      notifyListeners();
    }
    return ok;
  }

  /**
   * Reset localStorage dan muat ulang dari ./profile.txt
   */
  async function resetToDefaultProfile() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.warn("[ProfileApp] Gagal menghapus localStorage:", err);
    }
    return loadState();
  }

  // =========================================================================
  // HELPER FORMATTING & FILTERING BIODATA
  // =========================================================================

  function formatFullNameWithTitle(bioData) {
    const bio = bioData || currentState.profile.bio.data;
    const name = (bio.fullName || "").trim();
    const title = (bio.professionalTitle || "").trim();
    const pos = bio.titlePosition === "prefix" ? "prefix" : "suffix";

    if (!name && !title) return "";
    if (!title) return name;
    if (!name) return title;

    if (pos === "prefix") {
      return `${title} ${name}`;
    }
    return title.startsWith(",") ? `${name}${title}` : `${name}, ${title}`;
  }

  function formatHeightWeight(bioData) {
    const bio = bioData || currentState.profile.bio.data;
    const h = bio.heightCm !== undefined && bio.heightCm !== null ? String(bio.heightCm).trim() : "";
    const w = bio.weightKg !== undefined && bio.weightKg !== null ? String(bio.weightKg).trim() : "";

    if (h && w) return `${h} cm / ${w} kg`;
    if (h) return `${h} cm`;
    if (w) return `${w} kg`;
    return "";
  }

  function isBiodataVisible(key, target = "profileResume", stateOverride = null) {
    const state = stateOverride || currentState;
    const list = state?.settings?.biodataVisibility || [];
    const found = list.find((item) => item.key === key);
    return found ? Boolean(found[target]) : false;
  }

  function getFilteredBiodata(target = "profileResume", stateOverride = null) {
    const state = stateOverride || currentState;
    const visibilityList = (state.settings && state.settings.biodataVisibility) || [];
    const bio = (state.profile && state.profile.bio && state.profile.bio.data) || {};

    return visibilityList
      .filter((row) => row.key !== "avatar" && Boolean(row[target]))
      .map((row) => {
        let value = "";

        if (row.key === "heightWeight") {
          value = formatHeightWeight(bio);
        } else if (row.key === "fullName") {
          value = bio.fullName || "";
        } else {
          value = bio[row.key] !== undefined && bio[row.key] !== null ? String(bio[row.key]) : "";
        }

        return {
          key: row.key,
          label: row.label,
          value: value.trim()
        };
      });
  }

  // =========================================================================
  // OPERASI UPDATE BIO, SETTINGS, COVER LETTER & 10 KELOMPOK LIST
  // =========================================================================

  function updateBio(partialBio) {
    return setState((draft) => {
      draft.profile.bio.data = {
        ...draft.profile.bio.data,
        ...partialBio
      };
      return draft;
    });
  }

  function updateSectionIcon(sectionKey, iconName) {
    return setState((draft) => {
      if (draft.profile[sectionKey]) {
        draft.profile[sectionKey].icon = String(iconName || "").trim();
      }
      return draft;
    });
  }

  function updateItemsPerPage(itemsPerPage) {
    return setState((draft) => {
      draft.settings.itemsPerPage = sanitizeItemsPerPage(itemsPerPage);
      return draft;
    });
  }

  function updateBiodataVisibility(key, target, isVisible) {
    if (target !== "profileResume" && target !== "coverLetter") return getState();
    return setState((draft) => {
      const targetRow = draft.settings.biodataVisibility.find((item) => item.key === key);
      if (targetRow) {
        targetRow[target] = Boolean(isVisible);
      }
      return draft;
    });
  }

  function updateCoverLetter(partialCoverLetter) {
    return setState((draft) => {
      draft.coverLetter = {
        ...draft.coverLetter,
        ...partialCoverLetter
      };
      return draft;
    });
  }

  function addSectionItem(sectionKey, itemData) {
    if (!LIST_SECTIONS.includes(sectionKey)) {
      throw new Error(`Section '${sectionKey}' bukan bertipe list.`);
    }
    return setState((draft) => {
      const newItem = {
        id: itemData && itemData.id ? String(itemData.id) : generateId(sectionKey.slice(0, 3)),
        ...itemData
      };
      if (sectionKey === "education" && newItem.type === "informal") {
        delete newItem.department;
        delete newItem.score;
      }
      draft.profile[sectionKey].items.push(newItem);
      return draft;
    });
  }

  function updateSectionItem(sectionKey, itemId, partialItem) {
    if (!LIST_SECTIONS.includes(sectionKey)) return getState();
    return setState((draft) => {
      const items = draft.profile[sectionKey].items;
      const idx = items.findIndex((item) => item.id === itemId);
      if (idx !== -1) {
        const merged = { ...items[idx], ...partialItem, id: itemId };
        if (sectionKey === "education" && merged.type === "informal") {
          delete merged.department;
          delete merged.score;
        }
        items[idx] = merged;
      }
      return draft;
    });
  }

  function removeSectionItem(sectionKey, itemId) {
    if (!LIST_SECTIONS.includes(sectionKey)) return getState();
    return setState((draft) => {
      draft.profile[sectionKey].items = draft.profile[sectionKey].items.filter(
        (item) => item.id !== itemId
      );
      return draft;
    });
  }

  function moveSectionItem(sectionKey, itemId, directionOrNewIndex) {
    if (!LIST_SECTIONS.includes(sectionKey)) return getState();
    return setState((draft) => {
      const items = draft.profile[sectionKey].items;
      const currentIndex = items.findIndex((item) => item.id === itemId);
      if (currentIndex === -1) return draft;

      let targetIndex = currentIndex;
      if (directionOrNewIndex === "up") {
        targetIndex = Math.max(0, currentIndex - 1);
      } else if (directionOrNewIndex === "down") {
        targetIndex = Math.min(items.length - 1, currentIndex + 1);
      } else if (typeof directionOrNewIndex === "number") {
        targetIndex = Math.max(0, Math.min(items.length - 1, directionOrNewIndex));
      }

      if (targetIndex === currentIndex) return draft;

      const [movedItem] = items.splice(currentIndex, 1);
      items.splice(targetIndex, 0, movedItem);
      return draft;
    });
  }

  // =========================================================================
  // BACKUP / RESTORE (.TXT) & SHAREABLE LINK (?data=)
  // =========================================================================

  function exportTxt(dataOverride = null, filename = "profile.txt") {
    const dataToExport = normalizeState(dataOverride || currentState);
    dataToExport.meta.updatedAt = new Date().toISOString();

    const jsonString = JSON.stringify(dataToExport, null, 2);
    const blob = new Blob([jsonString], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "profile.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return jsonString;
  }

  function importTxt(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("Tidak ada file yang dipilih."));
        return;
      }

      const reader = new FileReader();
      reader.onload = function (event) {
        try {
          const content = String(event.target.result || "").trim();
          const parsed = JSON.parse(content);

          if (!parsed || typeof parsed !== "object" || !parsed.profile) {
            throw new Error("Format JSON di dalam file .txt tidak valid atau tidak memiliki bagian 'profile'.");
          }

          const updated = setState(parsed, { persist: true, source: "localStorage" });
          resolve(updated);
        } catch (err) {
          reject(new Error(`Gagal membaca file .txt: ${err.message}`));
        }
      };

      reader.onerror = function () {
        reject(new Error("Terjadi kesalahan saat membaca file dari perangkat."));
      };

      reader.readAsText(file, "UTF-8");
    });
  }

  function generateShareLink(dataOverride = null, targetPage = "index.html") {
    if (!global.LZString || typeof global.LZString.compressToEncodedURIComponent !== "function") {
      throw new Error("Library LZString belum dimuat. Pastikan CDN lz-string terpasang di HTML.");
    }

    const payload = normalizeState(dataOverride || currentState);
    const compressed = global.LZString.compressToEncodedURIComponent(JSON.stringify(payload));

    const url = new URL(targetPage, window.location.href);
    url.searchParams.set("data", compressed);
    return url.toString();
  }

  function hasSharedUrlData() {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get("data"));
  }

  global.ProfileApp = {
    STORAGE_KEY,
    DEFAULT_ITEMS_PER_PAGE,
    LIST_SECTIONS,
    SECTION_META,
    createDefaultState,
    loadState,
    getState,
    setState,
    getDataSource,
    getItemsPerPage,
    subscribe,
    saveSharedStateToDevice,
    resetToDefaultProfile,
    formatFullNameWithTitle,
    formatHeightWeight,
    isBiodataVisible,
    getFilteredBiodata,
    updateBio,
    updateSectionIcon,
    updateItemsPerPage,
    updateBiodataVisibility,
    updateCoverLetter,
    addSectionItem,
    updateSectionItem,
    removeSectionItem,
    moveSectionItem,
    exportTxt,
    importTxt,
    generateShareLink,
    hasSharedUrlData
  };
})(window);