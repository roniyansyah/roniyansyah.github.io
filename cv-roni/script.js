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

  const profileUiState = {
    activeTocSection: "biodata",
    modalSectionKey: null,
    modalPage: 1,
    modalSearchQuery: "",
    modalTriggerEl: null,
    lightboxTriggerEl: null
  };

  const studioUiState = {
    activeTab: "edit",
    activeGroup: "bio",
    editingItemId: null,
    itemFilterQuery: "",
    resumeTemplate: "clean-modern",
    coverLetterTemplate: "formal-standard",
    mobileClPreview: false,
    coverLetterDraft: null,
    forceEditorRender: false
  };

  let scrollSpyBound = false;
  let tocFadeTimer = null;
  let toastTimer = null;
  let clDebounceTimer = null;
  let lastRenderedSignature = "";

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

  function refreshIcons(rootEl = document) {
    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons({ root: rootEl });
    }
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
    }, 3400);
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
      .replace(/\{\{\s*company\s*\}\}/gi, String(cl.company || ""))
      .replace(/\{\{\s*position\s*\}\}/gi, String(cl.position || ""))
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
        showToast("File .txt publik diunduh.");
      });
    }

    if (btnSaveLocal && !btnSaveLocal.dataset.bound) {
      btnSaveLocal.dataset.bound = "1";
      btnSaveLocal.addEventListener("click", () => {
        const saved = APP().saveSharedStateToDevice();
        if (saved) {
          showToast("Profil tersimpan ke perangkat ini.");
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

    if (loadResult && loadResult.error) {
      banner.hidden = false;
      textEl.textContent = loadResult.error;
      actionsEl.innerHTML = `<a href="studio.html#studio-bookmarks-card" class="btn-banner btn-banner-primary">Buka Restore .txt</a>`;
      return;
    }

    if (APP() && APP().getSourceType() === "localStorage" && typeof APP().checkDefaultProfileUpdate === "function") {
      APP().checkDefaultProfileUpdate().then((res) => {
        if (!res || !res.hasUpdate) return;
        banner.hidden = false;
        textEl.textContent = "Tersedia pembaruan pada ./profile.txt yang lebih baru dari data lokal Anda.";
        actionsEl.innerHTML = `<button type="button" id="btn-load-remote-profile" class="btn-banner btn-banner-primary">Muat Versi Baru</button>`;
        const btnLoad = document.getElementById("btn-load-remote-profile");
        if (btnLoad) {
          btnLoad.addEventListener("click", () => {
            APP().saveAutoBackup("before-remote-update");
            APP().setState(res.remoteState, { persist: true, source: "profile.txt" });
            banner.hidden = true;
            showToast("Data diperbarui dari ./profile.txt (backup lama tersimpan).");
          });
        }
      }).catch(() => {});
    }
  }

  // =========================================================================
  // RENDERER HALAMAN MY PROFILE (index.html)
  // =========================================================================

  function renderProfileHero(state) {
    const bio = state.profile.bio.data || {};
    const visibleName = APP().formatDisplayNameForTarget("profileResume", state);
    const displayName = visibleName || bio.nickName || "Profile";
    const headline = bio.headline || "";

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
        avatarImg.alt = `Foto ${displayName}`;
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
      // Ringkasan naratif ditampilkan pada bagian Bio (#sec-bio) agar tidak terduplikasi di Hero
      summaryEl.textContent = "";
      summaryEl.style.display = "none";
    }

    const heroMetaEl = document.getElementById("hero-meta-strip");
    if (heroMetaEl) {
      const metaParts = [];
      const locationVal =
        (APP().isBiodataVisible("address", "profileResume", state) && bio.address) ||
        (APP().isBiodataVisible("cityOfBirth", "profileResume", state) && bio.cityOfBirth) ||
        "";
      if (locationVal) {
        metaParts.push(`<span class="hero-meta-item">${escapeHtml(locationVal)}</span>`);
      }

      const emailVal = APP().isBiodataVisible("email", "profileResume", state) ? bio.email : "";
      const safeMail = emailVal ? sanitizeUrl(`mailto:${emailVal}`) : "";
      if (safeMail) {
        metaParts.push(`<a class="hero-meta-link" href="${escapeHtml(safeMail)}">${escapeHtml(emailVal)}</a>`);
      }

      const expCount = Array.isArray(state.profile?.experience?.items) ? state.profile.experience.items.length : 0;
      const projCount = Array.isArray(state.profile?.project?.items) ? state.profile.project.items.length : 0;
      if (expCount > 0) {
        metaParts.push(`<span class="hero-meta-item">${expCount} Experience</span>`);
      }
      if (projCount > 0) {
        metaParts.push(`<span class="hero-meta-item">${projCount} Projects</span>`);
      }

      if (metaParts.length) {
        heroMetaEl.innerHTML = metaParts.join('<span class="meta-sep" aria-hidden="true">·</span>');
        heroMetaEl.hidden = false;
      } else {
        heroMetaEl.innerHTML = "";
        heroMetaEl.hidden = true;
      }
    }

    if (footerEl) {
      const year = new Date().getFullYear();
      footerEl.textContent = `© ${year} ${bio.fullName || "Portable Profile"} • Portable Profile, Resume & Cover Letter Builder`;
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
        aria-label="Salin ${escapeHtml(labelText)}"
        title="Salin ${escapeHtml(labelText)}"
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

  function renderProfileBiodata(state) {
    const container = document.getElementById("profile-biodata");
    const sectionEl = document.getElementById("biodata-section");
    if (!container) return;

    const filtered = APP().getFilteredBiodata("profileResume", state).filter(
      (item) => item.value !== "" && item.key !== "avatar"
    );

    if (sectionEl) {
      sectionEl.style.display = filtered.length ? "" : "none";
    }

    if (!filtered.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = filtered
      .map((item) => {
        const isCopyable = item.key === "email" || item.key === "phone";
        const copyLabel = item.key === "email" ? "Email" : "Nomor telepon";
        const fieldIcon = getBiodataFieldIcon(item.key);
        return `
          <div class="biodata-card ${isCopyable ? "has-copy-action" : ""}" data-bio-key="${escapeHtml(item.key)}">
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

  function renderItemPhotoButtonHtml(rawUrl, altTitle, variantClass = "") {
    const safeUrl = sanitizeUrl(rawUrl);
    if (!safeUrl) return "";
    const caption = String(altTitle || "Foto Profil").trim();
    return `
      <button
        type="button"
        class="item-media-btn ${escapeHtml(variantClass)}"
        data-lightbox-src="${escapeHtml(safeUrl)}"
        data-lightbox-title="${escapeHtml(caption)}"
        aria-label="Perbesar foto ${escapeHtml(caption)}"
        title="Klik untuk memperbesar foto"
      >
        <img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(caption)}" loading="lazy" referrerpolicy="no-referrer" />
        <span class="item-media-zoom" aria-hidden="true">${iconTag("maximize-2", "ui-icon")}</span>
      </button>
    `;
  }

  function renderSectionItemsMarkup(sectionKey, items, state) {
    // Bagian Bio difokuskan pada narasi ringkasan diri (tanpa menduplikasi Headline di Hero maupun kontak di Biodata)
    if (sectionKey === "bio") {
      const bioData = state.profile.bio.data || {};
      const summary = String(bioData.summary || "").trim();
      if (summary) {
        return `<p class="group-lead bio-narrative">${escapeHtml(summary)}</p>`;
      }
      return `<p class="empty-note">Ringkasan bio belum diisi di Studio.</p>`;
    }

    if (!items.length) {
      const title = APP().SECTION_META[sectionKey]?.title || sectionKey;
      return `<p class="empty-note">Belum ada data pada bagian ${escapeHtml(title)}.</p>`;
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
                ${isFormal && edu.score ? `<span>Skor/Nilai: ${escapeHtml(edu.score)}</span>` : ""}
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
          const metaText = [sk.category, sk.level].filter(Boolean).join(" • ");
          const steps = getSkillLevelStep(sk.level);
          return `
            <div class="skill-tag">
              <div class="skill-main">
                <span class="skill-name">${escapeHtml(sk.name || "")}</span>
                ${metaText ? `<small class="skill-meta">${escapeHtml(metaText)}</small>` : ""}
              </div>
              ${steps ? renderMeterBars(steps, 4, sk.level) : ""}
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
          const photoHtml = renderItemPhotoButtonHtml(ach.image, ach.title || "Penghargaan", "list-card-media");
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
                        ? `<a href="${escapeHtml(credUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Kredensial / Verifikasi</a>`
                        : `<span class="badge-muted">ID: ${escapeHtml(ach.credentialId)}</span>`
                      : ""
                  }
                  ${
                    newsUrl
                      ? `<a href="${escapeHtml(newsUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Liputan Berita</a>`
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
          const photoHtml = renderItemPhotoButtonHtml(crs.image, crs.title || "Sertifikat Pelatihan", "list-card-media");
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
          return `
            <div class="language-card">
              <div class="lang-top">
                <strong>${escapeHtml(lng.language || "")}</strong>
                <div class="lang-badges">
                  ${steps ? renderMeterBars(steps, 5, lng.proficiency) : ""}
                  ${lng.proficiency ? `<span class="badge-type">${escapeHtml(lng.proficiency)}</span>` : ""}
                </div>
              </div>
              ${testInfo ? `<p class="lang-test">${escapeHtml(testInfo)}</p>` : ""}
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
            org.organizationName || "Dokumentasi Organisasi",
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
            prj.title || "Thumbnail Proyek",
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
                  ? `<div class="item-links"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Lihat Proyek →</a></div>`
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
            intr.name || "Dokumentasi Minat",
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
          if (safeUrl) {
            return `
              <a class="social-card is-interactive" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">
                <div class="social-card-text">
                  <span class="social-platform">${escapeHtml(soc.platform || "")}</span>
                  <span class="social-handle">${escapeHtml(soc.username || "")}</span>
                </div>
                ${iconTag("arrow-up-right", "ui-icon social-arrow")}
              </a>
            `;
          }
          return `
            <div class="social-card">
              <div class="social-card-text">
                <span class="social-platform">${escapeHtml(soc.platform || "")}</span>
                <span class="social-handle">${escapeHtml(soc.username || "")}</span>
              </div>
            </div>
          `;
        })
        .join("")}</div>`;
    }

    return "";
  }

  function isSectionVisibleOnProfile(sectionKey, state) {
    if (sectionKey === "bio") {
      return Boolean(String(state.profile?.bio?.data?.summary || "").trim());
    }
    const items = Array.isArray(state.profile?.[sectionKey]?.items) ? state.profile[sectionKey].items : [];
    return items.length > 0;
  }

  function renderSingleSectionHtml(sectionKey, state) {
    const sec = state.profile[sectionKey];
    const meta = APP().SECTION_META[sectionKey];
    if (!sec || !meta) return "";

    if (!isSectionVisibleOnProfile(sectionKey, state)) {
      return "";
    }

    const allItems = sectionKey === "bio" ? [] : Array.isArray(sec.items) ? sec.items : [];
    const iconName = sec.icon || meta.icon;
    const title = meta.title;
    const itemsPerPage = APP().getItemsPerPage(state);

    const totalCount = sectionKey === "bio" ? 1 : allItems.length;
    const visibleItems = sectionKey === "bio" ? [] : allItems.slice(0, itemsPerPage);
    const hasMore = sectionKey !== "bio" && allItems.length > itemsPerPage;

    const bodyHtml = renderSectionItemsMarkup(sectionKey, visibleItems, state);

    const countBadge =
      sectionKey !== "bio"
        ? `<span class="section-count-badge">${totalCount}</span>`
        : "";

    const loadMoreBtnHtml = hasMore
      ? `
        <div class="section-load-more-bar">
          <button type="button" class="btn-load-more-modal" data-open-pagination-modal="${escapeHtml(sectionKey)}">
            <span>Load More (${allItems.length} item &bull; Halaman 1/${Math.ceil(allItems.length / itemsPerPage)})</span>
            <i data-lucide="arrow-up-right" class="ui-icon"></i>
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

  function renderProfileSections(state) {
    const container = document.getElementById("profile-sections-container");
    if (!container) return;

    const visibleSections = SECTION_ORDER.filter((key) => isSectionVisibleOnProfile(key, state));
    const navLabel = `Profil (${visibleSections.length})`;
    const desktopNavLink = document.getElementById("nav-profile-sections-link");
    const mobileNavLink = document.getElementById("mobile-nav-profile-link");
    if (desktopNavLink) desktopNavLink.textContent = navLabel;
    if (mobileNavLink) mobileNavLink.textContent = navLabel;

    container.innerHTML = visibleSections.map((key) => renderSingleSectionHtml(key, state)).join("");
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
        ? ` (hasil filter dari ${allItems.length} total)`
        : "";
      subEl.textContent = `Menampilkan ${fromNum}–${toNum} dari ${filteredItems.length} data${filterSuffix} • ${perPage}/halaman`;
    }

    if (bodyEl) {
      if (filteredItems.length === 0 && profileUiState.modalSearchQuery.trim()) {
        bodyEl.innerHTML = `<p class="empty-note">Tidak ada item yang cocok dengan pencarian "<strong>${escapeHtml(profileUiState.modalSearchQuery.trim())}</strong>".</p>`;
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

    SECTION_ORDER.forEach((key) => {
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
        "Menu";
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
      imgEl.alt = caption || "Pratinjau Foto";
      if (capEl) capEl.textContent = caption || "Pratinjau Foto";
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
        const label = copyBtn.getAttribute("data-copy-label") || "Teks";
        const ok = await copyTextToClipboard(val);
        if (ok) {
          copyBtn.classList.add("is-copied");
          setTimeout(() => copyBtn.classList.remove("is-copied"), 1400);
          showToast(`${label} disalin ke clipboard.`);
        } else {
          showToast("Gagal menyalin teks.", true);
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
        global.print();
      });
    });

    document.querySelectorAll("[data-nav-share-wa]").forEach((link) => {
      if (link.dataset.bound) return;
      link.dataset.bound = "1";
      link.addEventListener("click", () => {
        updateNavWhatsappShareLinks();
        toggleMenu(false);
      });
    });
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
    studioUiState.coverLetterDraft = {
      recipient: formEl.recipient ? formEl.recipient.value : "",
      company: formEl.company ? formEl.company.value : "",
      companyAddress: formEl.companyAddress ? formEl.companyAddress.value : "",
      position: formEl.position ? formEl.position.value : "",
      date: formEl.date ? formEl.date.value : "",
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

  function renderStudioStatusBar(state) {
    const badge = document.getElementById("studio-source-badge");
    const undoBtn = document.getElementById("btn-undo-autobackup");
    const metricsEl = document.getElementById("studio-summary-metrics");
    if (!badge || !APP()) return;

    const src = APP().getSourceType ? APP().getSourceType() : "localStorage";
    const mapLabel = {
      url: "Tautan Berbagi (URL)",
      localStorage: "Penyimpanan Lokal (Browser)",
      "profile.txt": "Server (./profile.txt)",
      bookmark: "Snapshot Bookmark Lokal",
      default: "Default Bawaan"
    };
    badge.textContent = `Sumber: ${mapLabel[src] || src}`;

    if (metricsEl) {
      const totalItems = SECTION_ORDER.reduce((sum, key) => {
        if (key === "bio") return sum;
        const arr = state?.profile?.[key]?.items;
        return sum + (Array.isArray(arr) ? arr.length : 0);
      }, 0);
      metricsEl.textContent = `${SECTION_ORDER.length} Kelompok • ${totalItems} Item`;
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

  function renderStudioSettingsTable(state) {
    const perPageInput = document.getElementById("studio-items-per-page");
    if (perPageInput && document.activeElement !== perPageInput) {
      perPageInput.value = APP().getItemsPerPage(state);
    }

    const langSelect = document.getElementById("studio-document-lang");
    if (langSelect && document.activeElement !== langSelect) {
      langSelect.value = state?.settings?.documentLang === "en" ? "en" : "id";
    }

    const resumeTmpl = state?.settings?.resumeTemplate || studioUiState.resumeTemplate || "clean-modern";
    studioUiState.resumeTemplate = resumeTmpl;
    const resumeSelect = document.getElementById("resume-template-select");
    if (resumeSelect && document.activeElement !== resumeSelect) {
      resumeSelect.value = resumeTmpl;
    }

    const clTmpl = state?.settings?.coverLetterTemplate || studioUiState.coverLetterTemplate || "formal-standard";
    studioUiState.coverLetterTemplate = clTmpl;
    const clSelect = document.getElementById("cover-letter-template-select");
    if (clSelect && document.activeElement !== clSelect) {
      clSelect.value = clTmpl;
    }

    const noindexChk = document.getElementById("studio-noindex-toggle");
    if (noindexChk && document.activeElement !== noindexChk) {
      noindexChk.checked = Boolean(state?.settings?.noindex);
    }

    const theme = APP().normalizeTheme(state?.settings?.theme);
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
    if (colorModeSelect && document.activeElement !== colorModeSelect) {
      colorModeSelect.value = theme.colorMode;
    }

    const slotMap = [
      ["studio-theme-slot-1", "studio-theme-hex-1", theme.accentColor],
      ["studio-theme-slot-2", "studio-theme-hex-2", theme.secondaryColor],
      ["studio-theme-slot-3", "studio-theme-hex-3", theme.tertiaryColor],
      ["studio-theme-slot-4", "studio-theme-hex-4", theme.quaternaryColor]
    ];
    slotMap.forEach(([inputId, hexId, val]) => {
      const inp = document.getElementById(inputId);
      if (inp && document.activeElement !== inp) {
        inp.value = val;
      }
      const hexEl = document.getElementById(hexId);
      if (hexEl) {
        hexEl.textContent = val;
      }
    });

    document.querySelectorAll("[data-multi-color-slot]").forEach((el) => {
      el.classList.toggle("is-dimmed", theme.colorMode === "single");
    });
    renderThemeLivePreview(theme);

    const surfaceSelect = document.getElementById("studio-theme-surface-tone");
    if (surfaceSelect && document.activeElement !== surfaceSelect) {
      surfaceSelect.value = theme.surfaceTone;
    }

    const tbody = document.getElementById("settings-biodata-tbody");
    if (!tbody || (document.activeElement && tbody.contains(document.activeElement))) return;

    const rows = state.settings?.biodataVisibility || [];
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
              />
            </td>
            <td class="col-center">
              <input
                type="checkbox"
                data-vis-key="${escapeHtml(row.key)}"
                data-vis-target="coverLetter"
                ${row.coverLetter ? "checked" : ""}
              />
            </td>
          </tr>
        `
      )
      .join("");
  }

  function getGroupItemCountLabel(sectionKey, state) {
    if (sectionKey === "bio") return "Bio";
    const count = Array.isArray(state.profile?.[sectionKey]?.items)
      ? state.profile[sectionKey].items.length
      : 0;
    return `${count}`;
  }

  function renderStudioGroupTabs(state) {
    const tabsContainer = document.getElementById("studio-group-tabs");
    const mobileSelect = document.getElementById("studio-mobile-group-select");
    const bannerEl = document.getElementById("studio-active-group-banner");

    if (tabsContainer) {
      tabsContainer.innerHTML = SECTION_ORDER.map((key) => {
        const meta = APP().SECTION_META[key];
        const secIcon = state.profile[key]?.icon || meta.icon;
        const isActive = studioUiState.activeGroup === key;
        const countNum =
          key === "bio"
            ? `<span class="group-count-num is-bio-tag">Bio</span>`
            : `<span class="group-count-num">${escapeHtml(getGroupItemCountLabel(key, state))}</span>`;
        return `
          <button
            type="button"
            class="studio-group-btn ${isActive ? "is-active" : ""}"
            data-group-tab="${escapeHtml(key)}"
          >
            <span class="studio-group-btn-left">
              ${iconTag(secIcon)}
              <span>${escapeHtml(meta.title)}</span>
            </span>
            ${countNum}
          </button>
        `;
      }).join("");
      refreshIcons(tabsContainer);
    }

    if (mobileSelect) {
      mobileSelect.innerHTML = SECTION_ORDER.map((key) => {
        const meta = APP().SECTION_META[key];
        const suffix = key === "bio" ? "" : ` (${getGroupItemCountLabel(key, state)} item)`;
        return `<option value="${escapeHtml(key)}" ${studioUiState.activeGroup === key ? "selected" : ""}>${escapeHtml(meta.title + suffix)}</option>`;
      }).join("");
    }

    if (bannerEl) {
      const activeMeta = APP().SECTION_META[studioUiState.activeGroup];
      const perPage = APP().getItemsPerPage(state);
      const countText =
        studioUiState.activeGroup === "bio"
          ? "Narasi Bio, Biodata & Kontak Utama"
          : `${getGroupItemCountLabel(studioUiState.activeGroup, state)} item tersimpan • ${perPage}/halaman`;
      bannerEl.innerHTML = `
        <span>Sedang mengedit: <strong>${escapeHtml(activeMeta?.title || studioUiState.activeGroup)}</strong></span>
        <span class="active-banner-sub">${escapeHtml(countText)}</span>
      `;
    }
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
        return `${item.title || "Scientific Publication"}${item.year ? ` (${item.year})` : ""}`;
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
    const submitLabel = isEditing ? "Simpan Perubahan Item" : `+ Tambah ${APP().SECTION_META[groupKey]?.title || "Item"}`;
    const cancelBtnHtml = isEditing
      ? `<button type="button" id="btn-cancel-edit-item" class="btn-secondary-action">Batal</button>`
      : "";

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
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Skill Name <input type="text" name="name" value="${val("name")}" required /></label>
            <label>Category <input type="text" name="category" value="${val("category")}" placeholder="Hard Skill / Soft Skill" /></label>
            <label>Level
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
            <label>Test Score <input type="text" name="testScore" value="${val("testScore")}" placeholder="misal: 565 atau 7.5" /></label>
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
        const platforms = ["LinkedIn", "GitHub", "Pinterest", "YouTube", "WhatsApp", "TikTok", "Facebook", "X"];
        const curPlat = item && item.platform ? item.platform : "LinkedIn";
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Platform
              <select name="platform">
                ${platforms.map((p) => `<option value="${p}" ${curPlat === p ? "selected" : ""}>${p}</option>`).join("")}
              </select>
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
        showToast("Tanda tangan diterapkan. Klik 'Simpan Bio' untuk menyimpan.");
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
      return `<p class="empty-note">Belum ada item. Tambahkan item baru menggunakan form di bawah.</p>`;
    }

    if (!entries.length) {
      return `<p class="empty-note">Tidak ada item yang cocok dengan pencarian "${escapeHtml(filterQuery)}".</p>`;
    }

    const isFiltered = Boolean(q);
    return entries
      .map(({ item, origIdx }) => {
        const meterHtml =
          groupKey === "skill"
            ? renderMeterBars(getSkillLevelStep(item.level), 4, item.level)
            : groupKey === "language"
              ? renderMeterBars(getLanguageLevelStep(item.proficiency), 5, item.proficiency)
              : "";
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
              ${itemThumbHtml}
              <strong>${escapeHtml(getItemTitlePreview(groupKey, item))}</strong>
              ${meterHtml}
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
      activeEl &&
      editorContainer.contains(activeEl) &&
      (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")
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
      editorContainer.innerHTML = `
        <div class="editor-panel-header">
          <h3>${iconTag(currentIcon)} <span>Edit Bio &amp; Biodata</span></h3>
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
          <label>Professional Title <input type="text" name="professionalTitle" value="${escapeHtml(b.professionalTitle)}" placeholder="contoh: S.Kom. atau Ir." /></label>
          <label>Letak Professional Title
            <select name="titlePosition">
              <option value="suffix" ${b.titlePosition !== "prefix" ? "selected" : ""}>Di Akhir Nama (Suffix)</option>
              <option value="prefix" ${b.titlePosition === "prefix" ? "selected" : ""}>Di Awal Nama (Prefix)</option>
            </select>
          </label>
          <label class="full-span">Headline (Hero) <input type="text" name="headline" value="${escapeHtml(b.headline)}" /></label>
          <label class="full-span">Summary (Ditampilkan di bagian Bio) <textarea name="summary" rows="3">${escapeHtml(b.summary)}</textarea></label>
          <label>City of Birth <input type="text" name="cityOfBirth" value="${escapeHtml(b.cityOfBirth)}" /></label>
          <label>Place of Birth <input type="text" name="placeOfBirth" value="${escapeHtml(b.placeOfBirth)}" /></label>
          <label>Date of Birth <input type="date" name="dateOfBirth" value="${escapeHtml(b.dateOfBirth)}" /></label>
          <label>Gender <input type="text" name="gender" value="${escapeHtml(b.gender)}" /></label>
          <label>Religion <input type="text" name="religion" value="${escapeHtml(b.religion)}" /></label>
          <label>Marital Status <input type="text" name="maritalStatus" value="${escapeHtml(b.maritalStatus)}" /></label>
          <label>Nationality <input type="text" name="nationality" value="${escapeHtml(b.nationality)}" /></label>
          <label>Height (cm) <input type="number" step="any" name="heightCm" value="${escapeHtml(b.heightCm)}" placeholder="cm" /></label>
          <label>Weight (kg) <input type="number" step="any" name="weightKg" value="${escapeHtml(b.weightKg)}" placeholder="kg" /></label>
          <label>Phone <input type="text" name="phone" value="${escapeHtml(b.phone)}" /></label>
          <label>Email <input type="email" name="email" value="${escapeHtml(b.email)}" /></label>
          <label>Last Education <input type="text" name="lastEducation" value="${escapeHtml(b.lastEducation)}" /></label>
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
            <button type="submit" class="btn-primary">Simpan Bio</button>
          </div>
        </form>
      `;
      bindSignaturePadCanvas();
      refreshIcons(editorContainer);
      return;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
    const itemsPerPage = APP().getItemsPerPage(state);
    const editingItem = studioUiState.editingItemId
      ? items.find((it) => String(it.id) === String(studioUiState.editingItemId)) || null
      : null;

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
        ${sortBtnHtml}
      </div>
      ${iconControlHtml}
      ${filterRowHtml}
      <div id="studio-items-list-container" class="studio-items-list">${listHtml}</div>
      <div class="add-item-box">
        <h4>${editingItem ? `Edit Item ${escapeHtml(meta.title)}` : `Tambah Item ${escapeHtml(meta.title)}`}</h4>
        ${renderItemFormHtml(groupKey, editingItem)}
      </div>
    `;
    refreshIcons(editorContainer);
  }

  function renderStudioBookmarksList() {
    const listEl = document.getElementById("studio-bookmarks-list");
    if (!listEl || !APP() || typeof APP().getBookmarks !== "function") return;

    const bookmarks = APP().getBookmarks();
    if (!bookmarks.length) {
      listEl.innerHTML = `<p class="empty-note">Belum ada bookmark/snapshot lokal tersimpan.</p>`;
      return;
    }

    listEl.innerHTML = bookmarks
      .map(
        (bm) => `
          <div class="bookmark-item-row" data-bookmark-id="${escapeHtml(bm.id)}">
            <div class="bookmark-meta">
              <strong>${escapeHtml(bm.label)}</strong>
              <small>${escapeHtml(formatTimestamp(bm.savedAt))}</small>
            </div>
            <div class="bookmark-actions">
              <button type="button" class="btn-mini" data-apply-bookmark="${escapeHtml(bm.id)}">Muat</button>
              <button type="button" class="btn-mini btn-danger" data-delete-bookmark="${escapeHtml(bm.id)}">Hapus</button>
            </div>
          </div>
        `
      )
      .join("");
  }

  function renderPrivacyHint(state) {
    const modeSelect = document.getElementById("export-privacy-mode");
    const warnEl = document.getElementById("share-privacy-warning");
    if (!warnEl || !state) return;

    const isPublic = modeSelect ? modeSelect.value === "public" : true;
    const bio = state.profile?.bio?.data || {};
    const exposed = [
      bio.phone ? "nomor telepon" : "",
      bio.address ? "alamat" : "",
      bio.dateOfBirth ? "tanggal lahir" : "",
      bio.email ? "email" : ""
    ].filter(Boolean);

    if (isPublic) {
      warnEl.textContent =
        "Mode Ekspor Publik aktif: field biodata yang tidak dicentang pada visibilitas serta draf Cover Letter pribadi akan dikosongkan sebelum diekspor.";
    } else {
      warnEl.textContent = `Peringatan: Ekspor Lengkap menyertakan seluruh data pribadi${
        exposed.length ? ` (${exposed.join(", ")})` : ""
      }, field tersembunyi, dan draf Cover Letter.`;
    }
  }

  function renderResumePreview(state) {
    const previewEl = document.getElementById("resume-preview-area");
    if (!previewEl) return;

    const docLang = state?.settings?.documentLang === "en" ? "en" : "id";
    const labels =
      docLang === "en"
        ? {
            biodata: "Personal Details",
            experience: "Work Experience",
            education: "Education",
            skills: "Skills",
            achievements: "Achievements",
            courses: "Courses & Training",
            publications: "Scientific Publications",
            books: "Books",
            languages: "Languages",
            organizations: "Organizations",
            projects: "Projects",
            interests: "Interests",
            social: "Social Links",
            score: "Score/GPA"
          }
        : {
            biodata: "Biodata",
            experience: "Experience",
            education: "Education",
            skills: "Skills",
            achievements: "Achievements",
            courses: "Course & Training",
            publications: "Scientific Publication",
            books: "Book",
            languages: "Languages",
            organizations: "Organizations",
            projects: "Projects",
            interests: "Interests",
            social: "Social Media",
            score: "Skor"
          };

    const bio = state.profile.bio.data || {};
    const fullNameDisplay =
      (APP().formatDisplayNameForTarget ? APP().formatDisplayNameForTarget("profileResume", state) : "") ||
      bio.nickName ||
      "Nama Lengkap";
    const excludedHeaderKeys = new Set(["avatar", "fullName", "professionalTitle"]);
    const biodataItems = APP().getFilteredBiodata("profileResume", state).filter(
      (x) => x.value && !excludedHeaderKeys.has(x.key)
    );
    const showAvatar = APP().isBiodataVisible("avatar", "profileResume", state);
    const safeAvatarUrl = showAvatar ? sanitizeUrl(bio.avatar) : "";

    const biodataHtml = biodataItems.length
      ? `<ul class="doc-bio-list">${biodataItems
          .map((d) => `<li><strong>${escapeHtml(d.label)}:</strong> ${escapeHtml(d.value)}</li>`)
          .join("")}</ul>`
      : "";

    const expItems = state.profile.experience?.items || [];
    const eduItems = state.profile.education?.items || [];
    const skillItems = state.profile.skill?.items || [];
    const achItems = state.profile.achievement?.items || [];
    const crsItems = state.profile.courseTraining?.items || [];
    const pubItems = state.profile.scientificPublication?.items || [];
    const bookItems = state.profile.book?.items || [];
    const lngItems = state.profile.language?.items || [];
    const orgItems = state.profile.organization?.items || [];
    const prjItems = state.profile.project?.items || [];
    const intrItems = state.profile.interest?.items || [];
    const socItems = state.profile.socialMedia?.items || [];

    const activeResumeTmpl = state?.settings?.resumeTemplate || studioUiState.resumeTemplate || "clean-modern";
    previewEl.className = `doc-preview doc-resume template-${activeResumeTmpl}`;
    previewEl.innerHTML = `
      <header class="doc-header doc-resume-header ${safeAvatarUrl ? "has-avatar" : ""}">
        ${
          safeAvatarUrl
            ? `<img src="${escapeHtml(safeAvatarUrl)}" alt="${escapeHtml(fullNameDisplay)}" class="doc-resume-avatar" />`
            : ""
        }
        <div>
          <h2>${escapeHtml(fullNameDisplay)}</h2>
          ${bio.headline ? `<p class="doc-headline">${escapeHtml(bio.headline)}</p>` : ""}
          ${bio.summary ? `<p class="doc-summary">${escapeHtml(bio.summary)}</p>` : ""}
        </div>
      </header>
      ${biodataHtml ? `<section class="doc-block"><h3>${labels.biodata}</h3>${biodataHtml}</section>` : ""}
      ${
        expItems.length
          ? `<section class="doc-block"><h3>${labels.experience}</h3>${expItems
              .map(
                (e) =>
                  `<div class="doc-entry"><strong>${escapeHtml(e.role || "")}</strong> — <span>${escapeHtml(e.company || "")}</span> (${escapeHtml(
                    [e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" - ")
                  )})<p>${escapeHtml(e.description || "")}</p></div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        eduItems.length
          ? `<section class="doc-block"><h3>${labels.education}</h3>${eduItems
              .map((ed) => {
                const isFormal = ed.type !== "informal";
                return `<div class="doc-entry"><strong>${escapeHtml(ed.schoolOrCampus || "")}</strong> ${
                  isFormal && ed.department ? `— <span>${escapeHtml(ed.department)}</span>` : ""
                } (${escapeHtml([ed.entryYear, ed.graduationYear].filter(Boolean).join(" - "))})${
                  isFormal && ed.score ? ` • ${labels.score}: ${escapeHtml(ed.score)}` : ""
                }${ed.note ? `<p>${escapeHtml(ed.note)}</p>` : ""}</div>`;
              })
              .join("")}</section>`
          : ""
      }
      ${
        skillItems.length
          ? `<section class="doc-block"><h3>${labels.skills}</h3><p>${skillItems
              .map((s) =>
                escapeHtml(
                  `${s.name || ""}${s.level ? ` [${s.level}]` : ""}${s.category ? ` (${s.category})` : ""}`
                )
              )
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
      ${
        achItems.length
          ? `<section class="doc-block"><h3>${labels.achievements}</h3>${achItems
              .map(
                (a) =>
                  `<div class="doc-entry"><strong>${escapeHtml(a.title || "")}</strong> ${
                    a.issuer || a.year ? `(${escapeHtml([a.issuer, a.year].filter(Boolean).join(", "))})` : ""
                  }${a.description ? `<p>${escapeHtml(a.description)}</p>` : ""}</div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        crsItems.length
          ? `<section class="doc-block"><h3>${labels.courses}</h3>${crsItems
              .map(
                (c) =>
                  `<div class="doc-entry"><strong>${escapeHtml(c.title || "")}</strong> ${
                    c.organizer || c.year ? `(${escapeHtml([c.organizer, c.year].filter(Boolean).join(", "))})` : ""
                  }${c.note ? `<p>${escapeHtml(c.note)}</p>` : ""}</div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        pubItems.length
          ? `<section class="doc-block"><h3>${labels.publications}</h3>${pubItems
              .map(
                (p) =>
                  `<div class="doc-entry"><strong>${escapeHtml(p.title || "")}</strong>${
                    p.journalOrConference || p.year
                      ? ` — <span>${escapeHtml([p.journalOrConference, p.year].filter(Boolean).join(", "))}</span>`
                      : ""
                  }${p.authors ? `<p>${escapeHtml(p.authors)}</p>` : ""}${
                    p.doiOrUrl ? `<p>${escapeHtml(p.doiOrUrl)}</p>` : ""
                  }</div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        bookItems.length
          ? `<section class="doc-block"><h3>${labels.books}</h3>${bookItems
              .map(
                (bk) =>
                  `<div class="doc-entry"><strong>${escapeHtml(bk.title || "")}</strong>${
                    bk.role ? ` (${escapeHtml(bk.role)})` : ""
                  }${
                    bk.publisher || bk.year
                      ? ` — <span>${escapeHtml([bk.publisher, bk.year].filter(Boolean).join(", "))}</span>`
                      : ""
                  }${bk.isbn ? ` • ISBN: ${escapeHtml(bk.isbn)}` : ""}${
                    bk.description ? `<p>${escapeHtml(bk.description)}</p>` : ""
                  }</div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        lngItems.length
          ? `<section class="doc-block"><h3>${labels.languages}</h3><p>${lngItems
              .map((l) =>
                escapeHtml(
                  `${l.language || ""}${l.proficiency ? ` (${l.proficiency})` : ""}${
                    l.testName || l.testScore ? ` — ${[l.testName, l.testScore].filter(Boolean).join(": ")}` : ""
                  }`
                )
              )
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
      ${
        orgItems.length
          ? `<section class="doc-block"><h3>${labels.organizations}</h3>${orgItems
              .map(
                (o) =>
                  `<div class="doc-entry"><strong>${escapeHtml(o.organizationName || "")}</strong> ${
                    o.role ? `— <span>${escapeHtml(o.role)}</span>` : ""
                  } ${o.period ? `(${escapeHtml(o.period)})` : ""}${
                    o.description ? `<p>${escapeHtml(o.description)}</p>` : ""
                  }</div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        prjItems.length
          ? `<section class="doc-block"><h3>${labels.projects}</h3>${prjItems
              .map((p) => {
                const techs = Array.isArray(p.techStack)
                  ? p.techStack
                  : String(p.techStack || "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                return `<div class="doc-entry"><strong>${escapeHtml(p.title || "")}</strong> ${
                  p.year ? `(${escapeHtml(p.year)})` : ""
                }${techs.length ? ` — <span>${escapeHtml(techs.join(", "))}</span>` : ""}${
                  p.description ? `<p>${escapeHtml(p.description)}</p>` : ""
                }</div>`;
              })
              .join("")}</section>`
          : ""
      }
      ${
        intrItems.length
          ? `<section class="doc-block"><h3>${labels.interests}</h3><p>${intrItems
              .map((i) => escapeHtml(i.name || ""))
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
      ${
        socItems.length
          ? `<section class="doc-block"><h3>${labels.social}</h3><p>${socItems
              .map((s) => escapeHtml(`${s.platform || ""}${s.username ? `: ${s.username}` : ""}`))
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
    `;
  }

  function renderCoverLetterFormAndPreview(state, useDraft = false) {
    const cl = useDraft ? getActiveCoverLetterDraft(state) : state.coverLetter || {};
    const docLang = state?.settings?.documentLang === "en" ? "en" : "id";
    const bio = state.profile.bio.data || {};
    const senderName =
      (APP().formatDisplayNameForTarget ? APP().formatDisplayNameForTarget("coverLetter", state) : "") ||
      (docLang === "en" ? "Applicant Name" : "Nama Pelamar");
    const senderBiodata = APP().getFilteredBiodata("coverLetter", state).filter((x) => x.value);

    const formEl = document.getElementById("cover-letter-form");
    if (formEl && (!document.activeElement || !formEl.contains(document.activeElement))) {
      if (formEl.recipient) formEl.recipient.value = cl.recipient || "";
      if (formEl.company) formEl.company.value = cl.company || "";
      if (formEl.companyAddress) formEl.companyAddress.value = cl.companyAddress || "";
      if (formEl.position) formEl.position.value = cl.position || "";
      if (formEl.date) formEl.date.value = cl.date || "";
      if (formEl.body) formEl.body.value = cl.body || "";
      if (formEl.includeSignature) formEl.includeSignature.checked = cl.includeSignature !== false;
    }

    const splitEl = document.querySelector(".cover-letter-split");
    const toggleBtn = document.getElementById("btn-cl-toggle-preview");
    if (splitEl) {
      splitEl.classList.toggle("is-mobile-preview", studioUiState.mobileClPreview);
    }
    if (toggleBtn) {
      toggleBtn.textContent = studioUiState.mobileClPreview
        ? "Kembali ke Form Surat"
        : "Lihat Pratinjau Surat";
    }

    const previewEl = document.getElementById("cover-letter-preview-area");
    if (!previewEl) return;

    const safeSigUrl = sanitizeUrl(bio.signature);
    const showSignature = cl.includeSignature !== false && Boolean(safeSigUrl);
    const formattedBody = applyPlaceholders(cl.body || "", cl);
    const bodyParagraphs = formattedBody
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    const recipientFallback = docLang === "en" ? "Hiring Manager" : "HRD / Recruiter";
    const recipientFormatted = applyPlaceholders(cl.recipient || recipientFallback, cl);
    const companyFormatted = applyPlaceholders(cl.company || "", cl);
    const positionFormatted = applyPlaceholders(cl.position || "", cl);
    const dateFormatted = formatDocumentDate(cl.date || "", docLang);

    const clLabels =
      docLang === "en"
        ? {
            toPrefix: "To:",
            subjectLabel: "Subject:",
            subjectText: `Application for ${positionFormatted}`,
            applicantHeading: "Applicant Information",
            signoff: "Sincerely,"
          }
        : {
            toPrefix: "Kepada Yth.",
            subjectLabel: "Perihal:",
            subjectText: `Lamaran Posisi ${positionFormatted}`,
            applicantHeading: "Data Pelamar",
            signoff: "Hormat saya,"
          };

    const activeClTmpl = state?.settings?.coverLetterTemplate || studioUiState.coverLetterTemplate || "formal-standard";
    previewEl.className = `doc-preview doc-cover-letter template-${activeClTmpl}`;
    previewEl.innerHTML = `
      <div class="cl-meta-top">
        ${dateFormatted ? `<p class="cl-date">${escapeHtml(dateFormatted)}</p>` : ""}
        <p>${clLabels.toPrefix}<br/><strong>${escapeHtml(recipientFormatted)}</strong></p>
        ${
          companyFormatted
            ? `<p><strong>${escapeHtml(companyFormatted)}</strong>${
                cl.companyAddress ? `<br/>${escapeHtml(cl.companyAddress)}` : ""
              }</p>`
            : ""
        }
        ${
          positionFormatted
            ? `<p class="cl-subject"><strong>${clLabels.subjectLabel}</strong> ${escapeHtml(clLabels.subjectText)}</p>`
            : ""
        }
      </div>
      ${
        senderBiodata.length
          ? `<div class="cl-applicant-data"><h4>${clLabels.applicantHeading}</h4><ul>${senderBiodata
              .map((item) => `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.value)}</li>`)
              .join("")}</ul></div>`
          : ""
      }
      <div class="cl-body">
        ${bodyParagraphs.map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br/>")}</p>`).join("")}
      </div>
      <div class="cl-signoff">
        <p>${clLabels.signoff}</p>
        ${
          showSignature
            ? `<div class="cl-signature-box"><img src="${escapeHtml(safeSigUrl)}" alt="Signature" class="cl-signature-img" /></div>`
            : `<div class="cl-signature-space"></div>`
        }
        <p class="cl-signer-name"><strong>${escapeHtml(senderName)}</strong></p>
      </div>
    `;
  }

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

  function exportDocxDocument() {
    if (!global.docx || !global.saveAs) {
      showToast("Library docx.js atau FileSaver.js belum termuat (periksa koneksi internet Anda).", true);
      return;
    }

    const state = APP().getState();
    const docLang = state?.settings?.documentLang === "en" ? "en" : "id";
    const bio = state.profile.bio.data || {};
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = global.docx;

    const resumeName =
      (APP().formatDisplayNameForTarget ? APP().formatDisplayNameForTarget("profileResume", state) : "") ||
      bio.nickName ||
      "Curriculum Vitae";

    const children = [
      new Paragraph({
        text: resumeName,
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 100 }
      })
    ];

    if (bio.headline) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: bio.headline, italics: true, color: "1D4ED8" })],
          spacing: { after: 120 }
        })
      );
    }
    if (bio.summary) {
      children.push(new Paragraph({ text: bio.summary, spacing: { after: 180 } }));
    }

    const addSectionHeading = (title) => {
      children.push(
        new Paragraph({
          text: title,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 80 }
        })
      );
    };

    const excludedDocKeys = new Set(["avatar", "fullName", "professionalTitle"]);
    const biodata = APP().getFilteredBiodata("profileResume", state).filter(
      (x) => x.value && !excludedDocKeys.has(x.key)
    );
    if (biodata.length) {
      addSectionHeading(docLang === "en" ? "Personal Details" : "Biodata");
      biodata.forEach((d) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${d.label}: `, bold: true }),
              new TextRun({ text: d.value })
            ],
            spacing: { after: 40 }
          })
        );
      });
    }

    const expItems = state.profile.experience?.items || [];
    if (expItems.length) {
      addSectionHeading(docLang === "en" ? "Work Experience" : "Experience");
      expItems.forEach((e) => {
        const period = [e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" - ");
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${e.role || ""} — ${e.company || ""}`, bold: true }),
              period ? new TextRun({ text: ` (${period})` }) : new TextRun({ text: "" })
            ],
            spacing: { before: 60, after: 40 }
          })
        );
        if (e.description) {
          children.push(new Paragraph({ text: e.description, spacing: { after: 80 } }));
        }
      });
    }

    const eduItems = state.profile.education?.items || [];
    if (eduItems.length) {
      addSectionHeading("Education");
      eduItems.forEach((ed) => {
        const isFormal = ed.type !== "informal";
        const period = [ed.entryYear, ed.graduationYear].filter(Boolean).join(" - ");
        const deptPart = isFormal && ed.department ? ` — ${ed.department}` : "";
        const scorePart = isFormal && ed.score ? ` • ${docLang === "en" ? "Score" : "Skor"}: ${ed.score}` : "";
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${ed.schoolOrCampus || ""}${deptPart}`, bold: true }),
              new TextRun({ text: `${period ? ` (${period})` : ""}${scorePart}` })
            ],
            spacing: { before: 60, after: 40 }
          })
        );
        if (ed.note) children.push(new Paragraph({ text: ed.note, spacing: { after: 80 } }));
      });
    }

    const skillItems = state.profile.skill?.items || [];
    if (skillItems.length) {
      addSectionHeading("Skills");
      children.push(
        new Paragraph({
          text: skillItems
            .map((s) => `${s.name || ""}${s.level ? ` [${s.level}]` : ""}${s.category ? ` (${s.category})` : ""}`)
            .filter(Boolean)
            .join(" • "),
          spacing: { after: 100 }
        })
      );
    }

    const extraSections = [
      ["Achievements", state.profile.achievement?.items || [], (a) => `${a.title || ""} (${[a.issuer, a.year].filter(Boolean).join(", ")}) ${a.description || ""}`],
      [docLang === "en" ? "Courses & Training" : "Course & Training", state.profile.courseTraining?.items || [], (c) => `${c.title || ""} (${[c.organizer, c.year].filter(Boolean).join(", ")}) ${c.note || ""}`],
      [docLang === "en" ? "Scientific Publications" : "Scientific Publication", state.profile.scientificPublication?.items || [], (p) => `${p.title || ""} (${[p.journalOrConference, p.year].filter(Boolean).join(", ")}) ${p.authors ? `— ${p.authors}` : ""} ${p.doiOrUrl || ""}`],
      [docLang === "en" ? "Books" : "Book", state.profile.book?.items || [], (bk) => `${bk.title || ""}${bk.role ? ` (${bk.role})` : ""} (${[bk.publisher, bk.year].filter(Boolean).join(", ")}) ${bk.isbn ? `ISBN: ${bk.isbn}` : ""} ${bk.description || ""}`],
      ["Languages", state.profile.language?.items || [], (l) => `${l.language || ""} (${l.proficiency || ""}) ${[l.testName, l.testScore].filter(Boolean).join(": ")}`],
      ["Organizations", state.profile.organization?.items || [], (o) => `${o.organizationName || ""} — ${o.role || ""} (${o.period || ""}) ${o.description || ""}`],
      ["Projects", state.profile.project?.items || [], (p) => `${p.title || ""} (${p.year || ""}) ${p.description || ""}`],
      ["Interests", state.profile.interest?.items || [], (i) => `${i.name || ""}${i.note ? ` — ${i.note}` : ""}`],
      [docLang === "en" ? "Social Links" : "Social Media", state.profile.socialMedia?.items || [], (s) => `${s.platform || ""}: ${s.username || ""} ${s.url || ""}`]
    ];

    extraSections.forEach(([heading, arr, formatter]) => {
      if (!Array.isArray(arr) || !arr.length) return;
      addSectionHeading(heading);
      arr.forEach((it) => {
        children.push(new Paragraph({ text: formatter(it).trim(), spacing: { after: 50 } }));
      });
    });

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    Packer.toBlob(doc).then((blob) => {
      global.saveAs(blob, "profile-resume.docx");
      showToast("File DOCX Resume diunduh.");
    });
  }

  async function exportCoverLetterDocx() {
    if (!global.docx || !global.saveAs) {
      showToast("Library docx.js atau FileSaver.js belum termuat (periksa koneksi internet Anda).", true);
      return;
    }

    const state = APP().getState();
    const docLang = state?.settings?.documentLang === "en" ? "en" : "id";
    const cl = getActiveCoverLetterDraft(state);
    const bio = state.profile.bio.data || {};
    const senderName =
      (APP().formatDisplayNameForTarget ? APP().formatDisplayNameForTarget("coverLetter", state) : "") ||
      (docLang === "en" ? "Applicant Name" : "Nama Pelamar");
    const senderBiodata = APP().getFilteredBiodata("coverLetter", state).filter((x) => x.value);

    const { Document, Packer, Paragraph, TextRun, ImageRun } = global.docx;
    const children = [];

    const dateFormatted = formatDocumentDate(cl.date || "", docLang);
    if (dateFormatted) {
      children.push(new Paragraph({ text: dateFormatted, spacing: { after: 140 } }));
    }

    const recipientFormatted = applyPlaceholders(
      cl.recipient || (docLang === "en" ? "Hiring Manager" : "HRD / Recruiter"),
      cl
    );
    const companyFormatted = applyPlaceholders(cl.company || "", cl);
    const positionFormatted = applyPlaceholders(cl.position || "", cl);

    children.push(new Paragraph({ text: docLang === "en" ? "To:" : "Kepada Yth." }));
    children.push(new Paragraph({ children: [new TextRun({ text: recipientFormatted, bold: true })] }));

    if (companyFormatted) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: companyFormatted, bold: true }),
            cl.companyAddress ? new TextRun({ text: ` — ${cl.companyAddress}` }) : new TextRun({ text: "" })
          ]
        })
      );
    }

    if (positionFormatted) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: docLang === "en" ? "Subject: " : "Perihal: ", bold: true }),
            new TextRun({
              text: docLang === "en" ? `Application for ${positionFormatted}` : `Lamaran Posisi ${positionFormatted}`
            })
          ],
          spacing: { before: 100, after: 100 }
        })
      );
    }

    if (senderBiodata.length) {
      children.push(new Paragraph({ text: "" }));
      senderBiodata.forEach((d) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${d.label}: `, bold: true }),
              new TextRun({ text: d.value })
            ],
            spacing: { after: 30 }
          })
        );
      });
    }

    children.push(new Paragraph({ text: "" }));

    const bodyParagraphs = applyPlaceholders(cl.body || "", cl)
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    bodyParagraphs.forEach((para) => {
      children.push(new Paragraph({ text: para, spacing: { after: 140 } }));
    });

    children.push(
      new Paragraph({
        text: docLang === "en" ? "Sincerely," : "Hormat saya,",
        spacing: { before: 140, after: 80 }
      })
    );

    let embeddedSig = false;
    if (cl.includeSignature !== false && bio.signature && ImageRun) {
      const bytes = await fetchImageBytesForDocx(bio.signature);
      if (bytes && bytes.length > 0) {
        try {
          children.push(
            new Paragraph({
              children: [
                new ImageRun({
                  data: bytes,
                  transformation: { width: 140, height: 55 }
                })
              ],
              spacing: { after: 80 }
            })
          );
          embeddedSig = true;
        } catch (_) {
          embeddedSig = false;
        }
      }
    }

    if (!embeddedSig) {
      children.push(new Paragraph({ text: "" }));
    }

    children.push(new Paragraph({ children: [new TextRun({ text: senderName, bold: true })] }));

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    const blob = await Packer.toBlob(doc);
    global.saveAs(blob, "cover-letter.docx");
    showToast("File DOCX Cover Letter diunduh.");
  }

  function setActiveStudioTab(tabName) {
    studioUiState.activeTab = tabName;
    document.querySelectorAll("[data-studio-tab]").forEach((btn) => {
      const isMatch = btn.getAttribute("data-studio-tab") === tabName;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", String(isMatch));
    });
    document.querySelectorAll("[data-studio-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-studio-panel") !== tabName;
    });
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

  function bindStudioEvents() {
    const studioRoot = document.getElementById("studio-app");
    if (!studioRoot || studioRoot.dataset.bound) return;
    studioRoot.dataset.bound = "1";

    studioRoot.addEventListener("click", async (e) => {
      const groupBtn = e.target.closest("[data-group-tab]");
      if (groupBtn) {
        studioUiState.activeGroup = groupBtn.getAttribute("data-group-tab");
        studioUiState.editingItemId = null;
        studioUiState.itemFilterQuery = "";
        studioUiState.forceEditorRender = true;
        renderStudioGroupTabs(APP().getState());
        renderStudioGroupEditor(APP().getState());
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

      if (e.target.closest("#btn-clear-avatar")) {
        const inp = document.querySelector('#studio-bio-form input[name="avatar"]');
        const thumb = document.getElementById("bio-avatar-thumb");
        if (inp) inp.value = "";
        if (thumb) {
          thumb.removeAttribute("src");
          thumb.hidden = true;
        }
        showToast("Foto dikosongkan. Klik 'Simpan Bio' untuk menerapkan.");
        return;
      }

      if (e.target.closest("#btn-clear-signature")) {
        const inp = document.querySelector('#studio-bio-form input[name="signature"]');
        const thumb = document.getElementById("bio-signature-thumb");
        if (inp) inp.value = "";
        if (thumb) {
          thumb.removeAttribute("src");
          thumb.hidden = true;
        }
        showToast("Tanda tangan dikosongkan. Klik 'Simpan Bio' untuk menerapkan.");
        return;
      }

      if (e.target.closest("[data-clear-item-image]")) {
        const card = e.target.closest(".media-input-card");
        const inp = card ? card.querySelector('input[name="image"]') : null;
        const thumb = card ? card.querySelector(".media-thumb-item") : null;
        if (inp) inp.value = "";
        if (thumb) {
          thumb.removeAttribute("src");
          thumb.hidden = true;
        }
        showToast("Foto dikosongkan. Klik simpan item untuk menerapkan.");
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

      const tokenBtn = e.target.closest("[data-cl-token]");
      if (tokenBtn) {
        const token = tokenBtn.getAttribute("data-cl-token");
        const bodyEl = document.querySelector('#cover-letter-form textarea[name="body"]');
        insertTextAtCursor(bodyEl, token);
        syncCoverLetterDraftFromForm();
        renderCoverLetterFormAndPreview(APP().getState(), true);
        return;
      }

      const presetBtn = e.target.closest("[data-cl-preset]");
      if (presetBtn) {
        const presetType = presetBtn.getAttribute("data-cl-preset");
        const bodyEl = document.querySelector('#cover-letter-form textarea[name="body"]');
        if (bodyEl) {
          const idPreset =
            "Dengan hormat,\n\nMelalui surat ini, saya bermaksud mengajukan lamaran pekerjaan untuk posisi {{position}} di {{company}}. Dengan latar belakang pendidikan dan pengalaman yang relevan, saya yakin dapat memberikan kontribusi terbaik bagi tim.\n\nSebagai bahan pertimbangan, saya lampirkan resume dan portofolio saya. Besar harapan saya untuk dapat berdiskusi lebih lanjut dalam sesi wawancara.\n\nAtas perhatian Bapak/Ibu {{recipient}}, saya ucapkan terima kasih.";
          const enPreset =
            "Dear {{recipient}},\n\nI am writing to express my strong interest in the {{position}} role at {{company}}. With my relevant background and hands-on experience, I am confident in my ability to deliver meaningful impact for your team.\n\nEnclosed is my resume highlighting my key achievements and projects. I would welcome the opportunity to discuss how my skills align with {{company}}'s goals.\n\nThank you for your time and consideration.";
          bodyEl.value = presetType === "en-pro" ? enPreset : idPreset;
          syncCoverLetterDraftFromForm();
          renderCoverLetterFormAndPreview(APP().getState(), true);
          showToast("Preset isi surat diterapkan ke editor.");
        }
        return;
      }

      if (e.target.closest("#btn-cl-toggle-preview")) {
        syncCoverLetterDraftFromForm();
        studioUiState.mobileClPreview = !studioUiState.mobileClPreview;
        renderCoverLetterFormAndPreview(APP().getState(), true);
        return;
      }

      if (e.target.closest("#btn-undo-autobackup")) {
        studioUiState.coverLetterDraft = null;
        studioUiState.forceEditorRender = true;
        const restored = APP().restoreAutoBackup();
        if (restored) {
          setStudioFeedback("Auto-backup terakhir berhasil dipulihkan.");
          showToast("Data dipulihkan dari auto-backup.");
        }
        return;
      }

      if (e.target.closest("#btn-studio-reset-profile")) {
        const confirmed = confirm(
          "Auto-backup data lokal akan dibuat otomatis sebelum muat ulang.\n\nHapus perubahan lokal di browser dan muat ulang data langsung dari server (./profile.txt)?"
        );
        if (!confirmed) return;
        studioUiState.editingItemId = null;
        studioUiState.itemFilterQuery = "";
        studioUiState.coverLetterDraft = null;
        studioUiState.forceEditorRender = true;
        const result = await APP().resetToDefaultProfileTxt();
        setStudioFeedback("Data lokal dihapus; profil dimuat ulang langsung dari server ./profile.txt (auto-backup tersedia).");
        showToast("Data dimuat ulang dari server ./profile.txt.");
        renderStudioPage(result.state);
        return;
      }

      if (e.target.closest("#btn-save-bookmark")) {
        if (!ensureLocalEditPermission("menyimpan bookmark")) return;
        const inputEl = document.getElementById("bookmark-label-input");
        const created = APP().saveBookmark(inputEl ? inputEl.value : "");
        if (!created) {
          setStudioFeedback("Gagal menyimpan bookmark.");
          return;
        }
        if (inputEl) inputEl.value = "";
        renderStudioBookmarksList();
        setStudioFeedback(`Bookmark "${created.label}" tersimpan di perangkat ini.`);
        return;
      }

      const applyBmBtn = e.target.closest("[data-apply-bookmark]");
      if (applyBmBtn) {
        if (!ensureLocalEditPermission("memuat bookmark")) return;
        const bmId = applyBmBtn.getAttribute("data-apply-bookmark");
        studioUiState.editingItemId = null;
        studioUiState.coverLetterDraft = null;
        studioUiState.forceEditorRender = true;
        if (APP().applyBookmark(bmId)) {
          setStudioFeedback("Snapshot bookmark berhasil dimuat ke state aktif.");
        }
        return;
      }

      const delBmBtn = e.target.closest("[data-delete-bookmark]");
      if (delBmBtn) {
        const bmId = delBmBtn.getAttribute("data-delete-bookmark");
        APP().deleteBookmark(bmId);
        renderStudioBookmarksList();
        setStudioFeedback("Bookmark dihapus dari penyimpanan lokal.");
        return;
      }

      const editBtn = e.target.closest("[data-edit-item-id]");
      if (editBtn) {
        studioUiState.editingItemId = editBtn.getAttribute("data-edit-item-id");
        studioUiState.forceEditorRender = true;
        renderStudioGroupEditor(APP().getState());
        return;
      }

      if (e.target.closest("#btn-cancel-edit-item")) {
        studioUiState.editingItemId = null;
        studioUiState.forceEditorRender = true;
        renderStudioGroupEditor(APP().getState());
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

      const paletteBtn = e.target.closest("[data-theme-palette]");
      if (paletteBtn) {
        if (!ensureLocalEditPermission("mengubah palet warna")) return;
        const paletteKey = paletteBtn.getAttribute("data-theme-palette");
        const found = (APP().THEME_PALETTE_PRESETS || []).find((p) => p.key === paletteKey);
        if (found) {
          APP().updateThemeSettings({
            palettePreset: found.key,
            colorMode: found.colorMode,
            accentColor: found.accentColor,
            secondaryColor: found.secondaryColor,
            tertiaryColor: found.tertiaryColor,
            quaternaryColor: found.quaternaryColor
          });
          setStudioFeedback(`Palet "${found.label}" diterapkan dan tersimpan.`);
        }
        return;
      }

      if (e.target.closest("#btn-reset-theme")) {
        if (!ensureLocalEditPermission("mereset tema")) return;
        APP().updateThemeSettings({
          accentPreset: "cobalt",
          palettePreset: "harmony",
          colorMode: "multi",
          accentColor: "#1d4ed8",
          secondaryColor: "#0f766e",
          tertiaryColor: "#6d28d9",
          quaternaryColor: "#b45309",
          surfaceTone: "cool"
        });
        setStudioFeedback("Tema dikembalikan ke Harmoni 4 Warna (Default).");
        return;
      }

      const delBtn = e.target.closest("[data-delete-item-id]");
      if (delBtn) {
        if (!ensureLocalEditPermission("menghapus item")) return;
        const id = delBtn.getAttribute("data-delete-item-id");
        if (String(studioUiState.editingItemId) === String(id)) {
          studioUiState.editingItemId = null;
        }
        studioUiState.forceEditorRender = true;
        APP().removeSectionItem(studioUiState.activeGroup, id);
        setStudioFeedback("Item dihapus.");
      }
    });

    // Navigasi keyboard panah kiri/kanan pada tab utama Studio
    const tabListEl = document.querySelector(".studio-main-tabs");
    if (tabListEl && !tabListEl.dataset.keyBound) {
      tabListEl.dataset.keyBound = "1";
      tabListEl.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const tabs = Array.from(tabListEl.querySelectorAll('[role="tab"]'));
        const curIdx = tabs.indexOf(document.activeElement);
        if (curIdx === -1) return;
        e.preventDefault();
        const nextIdx =
          e.key === "ArrowRight"
            ? (curIdx + 1) % tabs.length
            : (curIdx - 1 + tabs.length) % tabs.length;
        const nextTab = tabs[nextIdx];
        nextTab.focus();
        setActiveStudioTab(nextTab.getAttribute("data-studio-tab"));
      });
    }

    // Pratinjau Cover Letter real-time + simpan draft lokal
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
        return;
      }
      const slotName = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-slot") : "";
      if (slotName) {
        const slotIdx = e.target.id.replace("studio-theme-slot-", "");
        const hexEl = document.getElementById(`studio-theme-hex-${slotIdx}`);
        if (hexEl) hexEl.textContent = e.target.value;
        const draftTheme = APP().normalizeTheme({
          ...(APP().getState()?.settings?.theme || {}),
          [slotName]: e.target.value
        });
        renderThemeLivePreview(draftTheme);
        return;
      }
      if (e.target && e.target.closest("#cover-letter-form")) {
        syncCoverLetterDraftFromForm();
        if (clDebounceTimer) clearTimeout(clDebounceTimer);
        clDebounceTimer = setTimeout(() => {
          renderCoverLetterFormAndPreview(APP().getState(), true);
        }, 100);
      }
    });

    studioRoot.addEventListener("change", async (e) => {
      if (e.target && e.target.hasAttribute("data-item-image-file")) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const card = e.target.closest(".media-input-card");
        try {
          const dataUrl = await APP().compressImageFileToDataUrl(file, { maxSize: 720, quality: 0.82 });
          const inp = card ? card.querySelector('input[name="image"]') : null;
          const thumb = card ? card.querySelector(".media-thumb-item") : null;
          if (inp) inp.value = dataUrl;
          if (thumb) {
            thumb.src = dataUrl;
            thumb.hidden = false;
          }
          showToast("Foto dikompresi & siap disimpan. Klik simpan item.");
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
        return;
      }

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
          showToast("Foto dikompresi & siap disimpan. Klik 'Simpan Bio'.");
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
          showToast("Tanda tangan dikompresi & siap disimpan. Klik 'Simpan Bio'.");
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
        return;
      }

      if (e.target && e.target.id === "studio-mobile-group-select") {
        studioUiState.activeGroup = e.target.value;
        studioUiState.editingItemId = null;
        studioUiState.itemFilterQuery = "";
        studioUiState.forceEditorRender = true;
        renderStudioGroupTabs(APP().getState());
        renderStudioGroupEditor(APP().getState());
        return;
      }

      if (e.target && e.target.id === "studio-items-per-page") {
        if (!ensureLocalEditPermission("mengubah pagination")) return;
        APP().updateItemsPerPage(e.target.value);
        setStudioFeedback("Jumlah item per halaman diperbarui.");
        return;
      }

      if (e.target && e.target.id === "studio-document-lang") {
        if (!ensureLocalEditPermission("mengubah bahasa dokumen")) return;
        APP().updateOwnerSettings({ documentLang: e.target.value });
        setStudioFeedback("Bahasa dokumen Resume & Cover Letter diperbarui.");
        return;
      }

      if (e.target && e.target.id === "studio-theme-color-mode") {
        if (!ensureLocalEditPermission("mengubah mode warna bagian")) return;
        APP().updateThemeSettings({ colorMode: e.target.value === "single" ? "single" : "multi" });
        setStudioFeedback("Mode warna bagian profil diperbarui.");
        return;
      }

      const changedSlot = e.target && e.target.getAttribute ? e.target.getAttribute("data-theme-slot") : "";
      if (changedSlot) {
        if (!ensureLocalEditPermission("mengubah warna bagian")) return;
        const patch = { palettePreset: "custom" };
        patch[changedSlot] = e.target.value;
        if (changedSlot === "accentColor") {
          patch.accentPreset = "custom";
        }
        APP().updateThemeSettings(patch);
        setStudioFeedback("Komposisi warna profil diperbarui.");
        return;
      }

      if (e.target && e.target.id === "studio-theme-surface-tone") {
        if (!ensureLocalEditPermission("mengubah nuansa latar")) return;
        APP().updateThemeSettings({ surfaceTone: e.target.value });
        setStudioFeedback("Nuansa latar halaman profil diperbarui.");
        return;
      }

      if (e.target && e.target.id === "studio-noindex-toggle") {
        if (!ensureLocalEditPermission("mengubah pengaturan robots")) return;
        APP().updateOwnerSettings({ noindex: e.target.checked });
        setStudioFeedback("Pengaturan noindex diperbarui.");
        return;
      }

      const visCheckbox = e.target.closest("[data-vis-key]");
      if (visCheckbox) {
        if (!ensureLocalEditPermission("mengubah visibilitas biodata")) {
          visCheckbox.checked = !visCheckbox.checked;
          return;
        }
        const key = visCheckbox.getAttribute("data-vis-key");
        const target = visCheckbox.getAttribute("data-vis-target");
        APP().updateBiodataVisibility(key, target, visCheckbox.checked);
        setStudioFeedback("Visibilitas biodata diperbarui.");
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

      if (e.target && e.target.id === "resume-template-select") {
        studioUiState.resumeTemplate = e.target.value;
        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ resumeTemplate: e.target.value });
        } else {
          renderResumePreview(APP().getState());
        }
        return;
      }

      if (e.target && e.target.id === "cover-letter-template-select") {
        studioUiState.coverLetterTemplate = e.target.value;
        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ coverLetterTemplate: e.target.value });
        } else {
          renderCoverLetterFormAndPreview(APP().getState(), true);
        }
        return;
      }

      if (e.target && e.target.id === "export-privacy-mode") {
        renderPrivacyHint(APP().getState());
      }

      if (e.target && e.target.closest("#cover-letter-form")) {
        syncCoverLetterDraftFromForm();
        renderCoverLetterFormAndPreview(APP().getState(), true);
      }
    });

    studioRoot.addEventListener("submit", (e) => {
      if (e.target && e.target.id === "studio-bio-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Bio")) return;
        const fd = new FormData(e.target);
        studioUiState.forceEditorRender = true;
        APP().updateBio({
          avatar: fd.get("avatar") || "",
          fullName: fd.get("fullName") || "",
          nickName: fd.get("nickName") || "",
          professionalTitle: fd.get("professionalTitle") || "",
          titlePosition: fd.get("titlePosition") || "suffix",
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
          lastEducation: fd.get("lastEducation") || "",
          address: fd.get("address") || "",
          whatsappEnabled: fd.get("whatsappEnabled") === "on",
          whatsappNumber: fd.get("whatsappNumber") || "",
          whatsappMessage: fd.get("whatsappMessage") || "",
          signature: fd.get("signature") || ""
        });
        setStudioFeedback("Bio & pengaturan WhatsApp tersimpan di perangkat ini.");
        showToast("Bio berhasil disimpan.");
        return;
      }

      if (e.target && (e.target.id === "studio-add-item-form" || e.target.id === "studio-edit-item-form")) {
        e.preventDefault();
        const isEditForm = e.target.id === "studio-edit-item-form";
        if (!ensureLocalEditPermission(isEditForm ? "mengedit item" : "menambah item")) return;

        const fd = new FormData(e.target);
        const groupKey = studioUiState.activeGroup;
        const payload = {};
        fd.forEach((val, key) => {
          payload[key] = typeof val === "string" ? val.trim() : val;
        });
        if (groupKey === "experience") {
          payload.isCurrent = fd.get("isCurrent") === "on";
        }
        if (groupKey === "project" && typeof payload.techStack === "string") {
          payload.techStack = payload.techStack
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }

        // Fix: paksa render ulang editor walaupun Enter ditekan saat fokus masih di input
        studioUiState.forceEditorRender = true;
        if (document.activeElement && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }

        if (isEditForm) {
          const itemId = e.target.getAttribute("data-editing-id");
          studioUiState.editingItemId = null;
          APP().updateSectionItem(groupKey, itemId, payload);
          setStudioFeedback("Perubahan item tersimpan.");
        } else {
          APP().addSectionItem(groupKey, payload);
          setStudioFeedback("Item baru ditambahkan dan tersimpan.");
        }
        return;
      }

      if (e.target && e.target.id === "cover-letter-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Cover Letter")) return;
        const fd = new FormData(e.target);
        studioUiState.coverLetterDraft = null;
        APP().updateCoverLetter({
          recipient: fd.get("recipient") || "",
          company: fd.get("company") || "",
          companyAddress: fd.get("companyAddress") || "",
          position: fd.get("position") || "",
          date: fd.get("date") || "",
          includeSignature: fd.get("includeSignature") === "on",
          body: fd.get("body") || ""
        });
        setStudioFeedback("Cover Letter tersimpan.");
        showToast("Cover Letter berhasil disimpan.");
      }
    });

    const btnExport = document.getElementById("btn-export-txt");
    if (btnExport) {
      btnExport.addEventListener("click", () => {
        const modeSelect = document.getElementById("export-privacy-mode");
        const publicOnly = modeSelect ? modeSelect.value === "public" : true;
        const filename = publicOnly ? "profile-public.txt" : "profile-backup-full.txt";
        APP().exportTxt(APP().getState(), filename, { publicOnly });
        setStudioFeedback(
          publicOnly
            ? "File profile-public.txt diunduh (field tersembunyi dibuang)."
            : "File backup lengkap profile-backup-full.txt diunduh."
        );
      });
    }

    const btnExportGithub = document.getElementById("btn-export-github-profile");
    if (btnExportGithub) {
      btnExportGithub.addEventListener("click", () => {
        APP().exportTxt(APP().getState(), "profile.txt", { publicOnly: true });
        setStudioFeedback("File profile.txt (versi publik aman) diunduh untuk di-upload ke GitHub Pages.");
        showToast("profile.txt publik diunduh.");
      });
    }

    const inputImport = document.getElementById("input-import-txt");
    if (inputImport) {
      inputImport.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          studioUiState.editingItemId = null;
          studioUiState.coverLetterDraft = null;
          studioUiState.forceEditorRender = true;
          await APP().importTxt(file);
          setStudioFeedback(`Data berhasil di-restore dari ${file.name} (auto-backup tersedia).`);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          e.target.value = "";
        }
      });
    }

    const btnShare = document.getElementById("btn-generate-share-link");
    const shareOutput = document.getElementById("share-link-output");
    const shareMeta = document.getElementById("share-link-meta");
    if (btnShare) {
      btnShare.addEventListener("click", () => {
        try {
          const modeSelect = document.getElementById("export-privacy-mode");
          const stripBase64El = document.getElementById("share-strip-base64");
          const publicOnly = modeSelect ? modeSelect.value === "public" : true;
          const stripBase64Images = stripBase64El ? stripBase64El.checked : true;

          const result = APP().generateShareLink(APP().getState(), "index.html", {
            publicOnly,
            stripBase64Images,
            useHash: true
          });

          if (shareOutput) {
            shareOutput.value = result.url;
            shareOutput.select();
          }

          if (shareMeta) {
            const lenNote = `Panjang tautan: ${result.length} karakter`;
            const warnNote = result.isLong
              ? ` • Peringatan: melebihi ${result.maxRecommendedLength} karakter, berisiko terpotong di beberapa aplikasi.`
              : " • Ukuran aman untuk dibagikan.";
            shareMeta.textContent = lenNote + warnNote;
          }

          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(result.url).catch(() => {});
          }
          setStudioFeedback("Shareable link (#data=...) dibuat dan disalin ke clipboard.");
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const btnPrint = document.getElementById("btn-print-pdf");
    if (btnPrint) {
      btnPrint.addEventListener("click", () => global.print());
    }

    const btnPrintCl = document.getElementById("btn-print-cl-pdf");
    if (btnPrintCl) {
      btnPrintCl.addEventListener("click", () => global.print());
    }

    const btnDocx = document.getElementById("btn-export-docx");
    if (btnDocx) {
      btnDocx.addEventListener("click", exportDocxDocument);
    }

    const btnClDocx = document.getElementById("btn-export-cl-docx");
    if (btnClDocx) {
      btnClDocx.addEventListener("click", exportCoverLetterDocx);
    }
  }

  function renderStudioPage(state) {
    bindStudioEvents();
    applyPageMetaAndBrand(state);
    renderSharedLinkBanner();
    renderStudioStatusBar(state);
    renderStudioSettingsTable(state);
    renderStudioGroupTabs(state);
    renderStudioGroupEditor(state);
    renderStudioBookmarksList();
    renderPrivacyHint(state);
    renderResumePreview(state);
    renderCoverLetterFormAndPreview(state, true);
    refreshIcons(document.getElementById("studio-app") || document);
  }

  // =========================================================================
  // INITIALIZATION
  // =========================================================================

  function renderByPage(state, loadResult = null) {
    const sig = JSON.stringify({
      updatedAt: state?.meta?.updatedAt,
      source: APP() ? APP().getSourceType() : "",
      noindex: state?.settings?.noindex,
      lang: state?.settings?.documentLang,
      resumeTemplate: state?.settings?.resumeTemplate,
      coverLetterTemplate: state?.settings?.coverLetterTemplate,
      theme: state?.settings?.theme
    });
    if (sig === lastRenderedSignature && !loadResult) {
      return;
    }
    lastRenderedSignature = sig;
    applyThemeToDocument(state);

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
      console.error("[ScriptUI] ProfileApp (app.js) tidak ditemukan.");
      return;
    }

    APP().subscribe((nextState) => {
      renderByPage(nextState);
    });

    const loadResult = await APP().loadState({ silent: true });
    renderByPage(loadResult.state, loadResult);
  });
})(window);
