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
    "language",
    "organization",
    "project",
    "interest",
    "socialMedia"
  ];

  const profileUiState = {
    expandedSections: {},
    activeTocSection: "bio",
    modalSectionKey: null,
    modalPage: 1,
    modalTriggerEl: null,
    pendingScrollTargetId: null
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

  function formatIndonesianDate(isoDateStr) {
    const clean = String(isoDateStr || "").trim();
    if (!clean) return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!match) return clean;
    const months = [
      "Januari",
      "Februari",
      "Maret",
      "April",
      "Mei",
      "Juni",
      "Juli",
      "Agustus",
      "September",
      "Oktober",
      "November",
      "Desember"
    ];
    const year = parseInt(match[1], 10);
    const monthIdx = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    if (monthIdx < 0 || monthIdx > 11) return clean;
    return `${day} ${months[monthIdx]} ${year}`;
  }

  function applyPlaceholders(text, cl = {}) {
    return String(text || "")
      .replace(/\{\{\s*company\s*\}\}/gi, String(cl.company || ""))
      .replace(/\{\{\s*position\s*\}\}/gi, String(cl.position || ""))
      .replace(/\{\{\s*recipient\s*\}\}/gi, String(cl.recipient || ""));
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

  function isOwnerModeActive(state) {
    return Boolean(state?.settings?.showOwnerTools !== false);
  }

  function applyOwnerVisibilityAndMeta(state) {
    const isOwner = isOwnerModeActive(state);
    document.querySelectorAll("[data-owner-only]").forEach((el) => {
      el.hidden = !isOwner;
      el.style.display = isOwner ? "" : "none";
    });

    const toggleOwnerBtn = document.getElementById("btn-toggle-owner-mode");
    if (toggleOwnerBtn) {
      toggleOwnerBtn.textContent = isOwner ? "Mode Pengunjung" : "Mode Pemilik";
    }

    const metaRobots = document.getElementById("meta-robots");
    if (metaRobots) {
      const shouldNoIndex = Boolean(state?.settings?.noindex);
      metaRobots.setAttribute("content", shouldNoIndex ? "noindex, nofollow" : "index, follow");
    }

    const bioName = String(state?.profile?.bio?.data?.fullName || "").trim();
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
    const displayName = APP().formatFullNameWithTitle(bio) || "Nama Lengkap Anda";
    const headline = bio.headline || "";
    const summary = bio.summary || "";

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
      initialsEl.textContent = getInitials(bio.fullName || displayName);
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
      summaryEl.textContent = summary;
      summaryEl.style.display = summary ? "" : "none";
    }
    if (footerEl) {
      const year = new Date().getFullYear();
      footerEl.textContent = `© ${year} ${bio.fullName || "Portable Profile"} • Portable Profile, Resume & Cover Letter Builder`;
    }

    const exportBtn = document.getElementById("btn-hero-export-txt");
    if (exportBtn && !exportBtn.dataset.bound) {
      exportBtn.dataset.bound = "1";
      exportBtn.addEventListener("click", () => {
        APP().exportTxt(APP().getState(), "profile-public.txt", { publicOnly: true });
        showToast("Backup .txt publik diunduh.");
      });
    }

    const ownerToggleBtn = document.getElementById("btn-toggle-owner-mode");
    if (ownerToggleBtn && !ownerToggleBtn.dataset.bound) {
      ownerToggleBtn.dataset.bound = "1";
      ownerToggleBtn.addEventListener("click", () => {
        const current = APP().getState();
        const nextOwner = !(current?.settings?.showOwnerTools !== false);
        APP().updateOwnerSettings({ showOwnerTools: nextOwner });
        showToast(nextOwner ? "Mode Pemilik aktif." : "Mode Pengunjung aktif.");
      });
    }
  }

  function renderWhatsAppFab(state) {
    const fab = document.getElementById("whatsapp-fab");
    if (!fab) return;

    const bio = state.profile.bio.data || {};
    const enabled = Boolean(bio.whatsappEnabled);
    const waNumber = normalizeWhatsappNumber(bio.whatsappNumber || bio.phone);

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

  function renderProfileBiodata(state) {
    const container = document.getElementById("profile-biodata");
    const sectionEl = document.getElementById("biodata-section");
    if (!container) return;

    const filtered = APP().getFilteredBiodata("profileResume", state).filter(
      (item) => item.value !== ""
    );

    if (sectionEl) {
      sectionEl.style.display = filtered.length ? "" : "none";
    }

    if (!filtered.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = filtered
      .map(
        (item) => `
          <div class="biodata-card" data-bio-key="${escapeHtml(item.key)}">
            <span class="biodata-label">${escapeHtml(item.label)}</span>
            <span class="biodata-value">${escapeHtml(item.value)}</span>
          </div>
        `
      )
      .join("");
  }

  function renderSectionItemsMarkup(sectionKey, items, state) {
    if (sectionKey === "bio") {
      const filteredBio = APP().getFilteredBiodata("profileResume", state).filter(
        (item) => item.value !== "" && item.key !== "avatar"
      );
      const summary = state.profile.bio.data?.summary || "";

      return `
        ${summary ? `<p class="group-lead">${escapeHtml(summary)}</p>` : ""}
        ${
          filteredBio.length
            ? `<div class="bio-detail-grid">${filteredBio
                .map(
                  (item) => `
                    <div class="bio-detail-item">
                      <span class="detail-label">${escapeHtml(item.label)}</span>
                      <span class="detail-val">${escapeHtml(item.value)}</span>
                    </div>
                  `
                )
                .join("")}</div>`
            : `<p class="empty-note">Tidak ada detail biodata yang diaktifkan untuk publik.</p>`
        }
      `;
    }

    if (!items.length) {
      const title = APP().SECTION_META[sectionKey]?.title || sectionKey;
      return `<p class="empty-note">Belum ada data pada bagian ${escapeHtml(title)}.</p>`;
    }

    if (sectionKey === "education") {
      return `<div class="timeline">${items
        .map((edu) => {
          const isFormal = edu.type !== "informal";
          const period = [edu.entryYear, edu.graduationYear].filter(Boolean).join(" - ");
          return `
            <article class="timeline-item">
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
        .map((exp) => {
          const endLabel = exp.isCurrent ? "Present" : exp.endDate || "";
          const period = [exp.startDate, endLabel].filter(Boolean).join(" - ");
          return `
            <article class="timeline-item">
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
          return `
            <div class="skill-tag">
              <span class="skill-name">${escapeHtml(sk.name || "")}</span>
              ${metaText ? `<small class="skill-meta">${escapeHtml(metaText)}</small>` : ""}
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
          return `
            <article class="list-card">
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
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "courseTraining") {
      return `<div class="card-list">${items
        .map(
          (crs) => `
          <article class="list-card">
            <h3>${escapeHtml(crs.title || "")}</h3>
            <div class="item-meta">
              ${crs.organizer ? `<span>${escapeHtml(crs.organizer)}</span>` : ""}
              ${crs.year ? `<span>${escapeHtml(crs.year)}</span>` : ""}
              ${crs.credentialId ? `<span>ID: ${escapeHtml(crs.credentialId)}</span>` : ""}
            </div>
            ${crs.note ? `<p class="item-desc">${escapeHtml(crs.note)}</p>` : ""}
          </article>
        `
        )
        .join("")}</div>`;
    }

    if (sectionKey === "language") {
      return `<div class="language-grid">${items
        .map((lng) => {
          const testInfo = [lng.testName, lng.testScore].filter(Boolean).join(": ");
          return `
            <div class="language-card">
              <div class="lang-top">
                <strong>${escapeHtml(lng.language || "")}</strong>
                ${lng.proficiency ? `<span class="badge-type">${escapeHtml(lng.proficiency)}</span>` : ""}
              </div>
              ${testInfo ? `<p class="lang-test">${escapeHtml(testInfo)}</p>` : ""}
            </div>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "organization") {
      return `<div class="timeline">${items
        .map(
          (org) => `
          <article class="timeline-item">
            <h3>${escapeHtml(org.organizationName || "")}</h3>
            <div class="item-meta">
              ${org.role ? `<strong>${escapeHtml(org.role)}</strong>` : ""}
              ${org.period ? `<span>${escapeHtml(org.period)}</span>` : ""}
            </div>
            ${org.description ? `<p class="item-desc">${escapeHtml(org.description)}</p>` : ""}
          </article>
        `
        )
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
          return `
            <article class="project-card">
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
                  ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Lihat Proyek →</a>`
                  : ""
              }
            </article>
          `;
        })
        .join("")}</div>`;
    }

    if (sectionKey === "interest") {
      return `<div class="interests-list">${items
        .map(
          (intr) => `
          <div class="interest-chip">
            <strong>${escapeHtml(intr.name || "")}</strong>
            ${intr.note ? `<span>${escapeHtml(intr.note)}</span>` : ""}
          </div>
        `
        )
        .join("")}</div>`;
    }

    if (sectionKey === "socialMedia") {
      return `<div class="social-grid">${items
        .map((soc) => {
          const safeUrl = sanitizeUrl(soc.url);
          return `
            <div class="social-card">
              <span class="social-platform">${escapeHtml(soc.platform || "")}</span>
              <span class="social-handle">${escapeHtml(soc.username || "")}</span>
              ${
                safeUrl
                  ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="text-link">Kunjungi Tautan</a>`
                  : ""
              }
            </div>
          `;
        })
        .join("")}</div>`;
    }

    return "";
  }

  function renderSingleSectionHtml(sectionKey, state) {
    const sec = state.profile[sectionKey];
    const meta = APP().SECTION_META[sectionKey];
    if (!sec || !meta) return "";

    const isOwner = isOwnerModeActive(state);
    const allItems = sectionKey === "bio" ? [] : Array.isArray(sec.items) ? sec.items : [];

    // Bagian kosong disembunyikan untuk pengunjung (kecuali Bio)
    if (!isOwner && sectionKey !== "bio" && allItems.length === 0) {
      return "";
    }

    const iconName = sec.icon || meta.icon;
    const title = meta.title;
    const isExpanded = Boolean(profileUiState.expandedSections[sectionKey]);
    const itemsPerPage = APP().getItemsPerPage(state);

    const totalCount = sectionKey === "bio" ? 1 : allItems.length;
    const visibleItems = sectionKey === "bio" ? [] : allItems.slice(0, itemsPerPage);
    const hasMore = sectionKey !== "bio" && allItems.length > itemsPerPage;

    const bodyHtml = renderSectionItemsMarkup(sectionKey, visibleItems, state);

    const countBadge =
      sectionKey !== "bio"
        ? `<span class="section-count-badge">${totalCount}</span>`
        : "";

    const loadMoreBtnHtml =
      isExpanded && hasMore
        ? `
          <div class="section-load-more-bar">
            <button type="button" class="btn-load-more-modal" data-open-pagination-modal="${escapeHtml(sectionKey)}">
              <span>Load More (${allItems.length} item &bull; Halaman 1/${Math.ceil(allItems.length / itemsPerPage)})</span>
              <i data-lucide="arrow-up-right" class="ui-icon"></i>
            </button>
          </div>
        `
        : "";

    const bodyId = `sec-body-${escapeHtml(sectionKey)}`;

    return `
      <section
        id="sec-${escapeHtml(sectionKey)}"
        data-profile-section="${escapeHtml(sectionKey)}"
        class="section profile-group-section collapsible-section ${isExpanded ? "is-expanded" : "is-collapsed"}"
      >
        <button
          type="button"
          class="collapsible-header"
          data-toggle-section="${escapeHtml(sectionKey)}"
          aria-expanded="${String(isExpanded)}"
          aria-controls="${bodyId}"
        >
          <span class="collapsible-title-group">
            ${iconTag(iconName, "section-icon")}
            <span class="collapsible-title-text">${escapeHtml(title)}</span>
            ${countBadge}
          </span>
          <span class="collapsible-chevron-wrap">
            <span class="collapsible-state-label">${isExpanded ? "Tutup" : "Preview"}</span>
            <i data-lucide="chevron-down" class="collapsible-chevron"></i>
          </span>
        </button>

        <div id="${bodyId}" class="collapsible-body-wrapper">
          <div class="collapsible-content" ${isExpanded ? "" : "inert"}>
            ${bodyHtml}
            ${loadMoreBtnHtml}
          </div>
          <button
            type="button"
            class="collapsible-gradient-fade"
            data-toggle-section="${escapeHtml(sectionKey)}"
            aria-label="Tampilkan seluruh bagian ${escapeHtml(title)}"
          >
            <span class="fade-hint-pill">Klik untuk baca selengkapnya</span>
          </button>
        </div>
      </section>
    `;
  }

  function syncSectionVisualState(sectionKey) {
    const secEl = document.getElementById(`sec-${sectionKey}`);
    if (!secEl) return;
    const isExpanded = Boolean(profileUiState.expandedSections[sectionKey]);
    secEl.classList.toggle("is-expanded", isExpanded);
    secEl.classList.toggle("is-collapsed", !isExpanded);

    const headerBtn = secEl.querySelector(".collapsible-header");
    if (headerBtn) {
      headerBtn.setAttribute("aria-expanded", String(isExpanded));
    }
    const labelEl = secEl.querySelector(".collapsible-state-label");
    if (labelEl) {
      labelEl.textContent = isExpanded ? "Tutup" : "Preview";
    }
    const contentEl = secEl.querySelector(".collapsible-content");
    if (contentEl) {
      if (isExpanded) {
        contentEl.removeAttribute("inert");
      } else {
        contentEl.setAttribute("inert", "");
      }
    }
  }

  function renderProfileSections(state) {
    const container = document.getElementById("profile-sections-container");
    if (!container) return;

    container.innerHTML = SECTION_ORDER.map((key) => renderSingleSectionHtml(key, state)).join("");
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

  function openPaginationModal(sectionKey, page = 1, triggerEl = null) {
    const modal = document.getElementById("section-pagination-modal");
    if (!modal || !APP()) return;

    profileUiState.modalTriggerEl = triggerEl || document.activeElement;
    profileUiState.modalSectionKey = sectionKey;
    profileUiState.modalPage = Math.max(1, page);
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

    const items = Array.isArray(sec.items) ? sec.items : [];
    const perPage = APP().getItemsPerPage(state);
    const totalPages = Math.max(1, Math.ceil(items.length / perPage));
    const currentPage = Math.min(Math.max(1, profileUiState.modalPage), totalPages);
    profileUiState.modalPage = currentPage;

    const startIdx = (currentPage - 1) * perPage;
    const pageItems = items.slice(startIdx, startIdx + perPage);

    const iconEl = document.getElementById("pg-modal-icon");
    const titleEl = document.getElementById("pg-modal-title");
    const subEl = document.getElementById("pg-modal-subtitle");
    const bodyEl = document.getElementById("pg-modal-body");
    const footerEl = document.getElementById("pg-modal-footer");

    if (iconEl) iconEl.innerHTML = iconTag(sec.icon || meta.icon, "section-icon");
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) {
      const fromNum = items.length ? startIdx + 1 : 0;
      const toNum = Math.min(startIdx + perPage, items.length);
      subEl.textContent = `Menampilkan ${fromNum}–${toNum} dari ${items.length} data (${perPage} per halaman)`;
    }

    if (bodyEl) {
      bodyEl.innerHTML = renderSectionItemsMarkup(sectionKey, pageItems, state);
      bodyEl.scrollTop = 0;
    }

    if (footerEl) {
      const pagesHtml = [];
      for (let p = 1; p <= totalPages; p += 1) {
        pagesHtml.push(
          `<button type="button" class="pg-page-btn ${p === currentPage ? "is-active" : ""}" data-pg-goto="${p}">${p}</button>`
        );
      }

      footerEl.innerHTML = `
        <button type="button" class="pg-nav-btn" data-pg-goto="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>← Prev</button>
        <div class="pg-page-numbers">${pagesHtml.join("")}</div>
        <button type="button" class="pg-nav-btn" data-pg-goto="${currentPage + 1}" ${currentPage >= totalPages ? "disabled" : ""}>Next →</button>
      `;
    }

    const modalCard = document.querySelector("#section-pagination-modal .pg-modal-card");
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

  function renderFloatingToc(state) {
    const listEl = document.getElementById("floating-toc-list");
    if (!listEl) return;

    const isOwner = isOwnerModeActive(state);
    const visibleKeys = SECTION_ORDER.filter((key) => {
      if (isOwner || key === "bio") return true;
      const items = Array.isArray(state.profile?.[key]?.items) ? state.profile[key].items : [];
      return items.length > 0;
    });

    listEl.innerHTML = visibleKeys
      .map((key) => {
        const meta = APP().SECTION_META[key];
        const sec = state.profile[key];
        const isActive = profileUiState.activeTocSection === key;
        return `
          <li>
            <a
              href="#sec-${escapeHtml(key)}"
              class="toc-link ${isActive ? "is-active" : ""}"
              data-toc-target="${escapeHtml(key)}"
            >
              ${iconTag(sec?.icon || meta.icon, "toc-icon")}
              <span>${escapeHtml(meta.title)}</span>
            </a>
          </li>
        `;
      })
      .join("");

    const expandAllBtn = document.getElementById("toc-expand-all-btn");
    if (expandAllBtn) {
      const allOpen = visibleKeys.every((k) => Boolean(profileUiState.expandedSections[k]));
      expandAllBtn.textContent = allOpen ? "Tutup Semua" : "Buka Semua";
    }

    refreshIcons(listEl);
  }

  function updateScrollSpyHighlight() {
    const sections = document.querySelectorAll("[data-profile-section]");
    if (!sections.length) return;

    const offset = 150;
    let currentKey = SECTION_ORDER[0];

    sections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= offset) {
        currentKey = sec.getAttribute("data-profile-section") || currentKey;
      }
    });

    if (profileUiState.activeTocSection !== currentKey) {
      profileUiState.activeTocSection = currentKey;
      document.querySelectorAll(".toc-link").forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("data-toc-target") === currentKey);
      });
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
          return;
        }

        const toggleEl = e.target.closest("[data-toggle-section]");
        if (toggleEl) {
          const secKey = toggleEl.getAttribute("data-toggle-section");
          profileUiState.expandedSections[secKey] = !profileUiState.expandedSections[secKey];
          syncSectionVisualState(secKey);
          renderFloatingToc(APP().getState());
        }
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
      if (tocToggleBtn) {
        tocToggleBtn.addEventListener("click", () => {
          wakeFloatingToc();
          const isOpen = tocAside.classList.toggle("is-open");
          tocToggleBtn.setAttribute("aria-expanded", String(isOpen));
        });
      }

      const expandAllBtn = document.getElementById("toc-expand-all-btn");
      if (expandAllBtn) {
        expandAllBtn.addEventListener("click", () => {
          const allOpen = SECTION_ORDER.every((k) => Boolean(profileUiState.expandedSections[k]));
          const nextVal = !allOpen;
          SECTION_ORDER.forEach((k) => {
            profileUiState.expandedSections[k] = nextVal;
            syncSectionVisualState(k);
          });
          renderFloatingToc(APP().getState());
        });
      }

      tocAside.addEventListener("click", (e) => {
        const link = e.target.closest("[data-toc-target]");
        if (!link) return;

        const targetKey = link.getAttribute("data-toc-target");
        if (!profileUiState.expandedSections[targetKey]) {
          profileUiState.expandedSections[targetKey] = true;
          syncSectionVisualState(targetKey);
        }

        profileUiState.activeTocSection = targetKey;
        renderFloatingToc(APP().getState());

        tocAside.classList.remove("is-open");
        if (tocToggleBtn) tocToggleBtn.setAttribute("aria-expanded", "false");
        wakeFloatingToc();

        const targetEl = document.getElementById(`sec-${targetKey}`);
        if (targetEl && typeof targetEl.scrollIntoView === "function") {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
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
  }

  function renderIndexPage(state) {
    bindProfilePageEvents();
    applyOwnerVisibilityAndMeta(state);
    renderSharedLinkBanner();
    renderProfileHero(state);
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

  const studioUiState = {
    activeTab: "edit",
    activeGroup: "bio",
    editingItemId: null,
    resumeTemplate: "clean-modern",
    coverLetterTemplate: "formal-standard",
    mobileClPreview: false
  };

  function getActiveCoverLetterDraft(state) {
    const baseCl = { ...(state.coverLetter || {}) };
    const formEl = document.getElementById("cover-letter-form");
    if (formEl && document.activeElement && formEl.contains(document.activeElement)) {
      if (formEl.recipient) baseCl.recipient = formEl.recipient.value;
      if (formEl.company) baseCl.company = formEl.company.value;
      if (formEl.companyAddress) baseCl.companyAddress = formEl.companyAddress.value;
      if (formEl.position) baseCl.position = formEl.position.value;
      if (formEl.date) baseCl.date = formEl.date.value;
      if (formEl.body) baseCl.body = formEl.body.value;
      if (formEl.includeSignature) baseCl.includeSignature = formEl.includeSignature.checked;
    }
    return baseCl;
  }

  function renderStudioStatusBar(state) {
    const badge = document.getElementById("studio-source-badge");
    const undoBtn = document.getElementById("btn-undo-autobackup");
    if (!badge || !APP()) return;

    const src = APP().getSourceType ? APP().getSourceType() : "localStorage";
    const mapLabel = {
      url: "Shared URL (Belum diimpor)",
      localStorage: "Penyimpanan Lokal (Browser)",
      "profile.txt": "Bawaan ./profile.txt",
      bookmark: "Snapshot Bookmark Lokal",
      default: "Default Awal"
    };
    badge.textContent = `Sumber: ${mapLabel[src] || src}`;

    if (undoBtn && typeof APP().getAutoBackup === "function") {
      const backup = APP().getAutoBackup();
      undoBtn.hidden = !backup;
    }

    if (state && state.meta && state.meta.updatedAt) {
      const statusEl = document.getElementById("studio-feedback-text");
      if (statusEl && statusEl.textContent === "Siap digunakan.") {
        statusEl.textContent = `Terakhir diperbarui: ${formatTimestamp(state.meta.updatedAt)}`;
      }
    }
  }

  function renderStudioSettingsTable(state) {
    const perPageInput = document.getElementById("studio-items-per-page");
    if (perPageInput && document.activeElement !== perPageInput) {
      perPageInput.value = APP().getItemsPerPage(state);
    }

    const showOwnerChk = document.getElementById("studio-show-owner-tools");
    if (showOwnerChk && document.activeElement !== showOwnerChk) {
      showOwnerChk.checked = state?.settings?.showOwnerTools !== false;
    }

    const noindexChk = document.getElementById("studio-noindex-toggle");
    if (noindexChk && document.activeElement !== noindexChk) {
      noindexChk.checked = Boolean(state?.settings?.noindex);
    }

    const tbody = document.getElementById("settings-biodata-tbody");
    if (!tbody || document.activeElement && tbody.contains(document.activeElement)) return;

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
        const countBadge =
          key === "bio"
            ? ""
            : `<span class="group-pill-count">${escapeHtml(getGroupItemCountLabel(key, state))}</span>`;
        return `
          <button
            type="button"
            class="studio-group-btn ${isActive ? "is-active" : ""}"
            data-group-tab="${escapeHtml(key)}"
          >
            ${iconTag(secIcon)}
            <span>${escapeHtml(meta.title)}</span>
            ${countBadge}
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
      const countText =
        studioUiState.activeGroup === "bio"
          ? "Biodata & Kontak Utama"
          : `${getGroupItemCountLabel(studioUiState.activeGroup, state)} item tersimpan`;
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
      case "skill":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Skill Name <input type="text" name="name" value="${val("name")}" required /></label>
            <label>Category <input type="text" name="category" value="${val("category")}" placeholder="Hard Skill / Soft Skill" /></label>
            <label>Level <input type="text" name="level" value="${val("level")}" placeholder="Beginner / Intermediate / Advanced" /></label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "achievement":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Title <input type="text" name="title" value="${val("title")}" required /></label>
            <label>Issuer <input type="text" name="issuer" value="${val("issuer")}" /></label>
            <label>Year <input type="text" name="year" value="${val("year")}" /></label>
            <label>Credential ID / URL Verifikasi <input type="text" name="credentialId" value="${val("credentialId")}" placeholder="Nomor surat atau URL verifikasi" /></label>
            <label class="full-span">News URL <input type="text" name="newsUrl" value="${val("newsUrl")}" placeholder="https://..." /></label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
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
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "language":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Language <input type="text" name="language" value="${val("language")}" required placeholder="misal: English, Japanese" /></label>
            <label>Proficiency Level <input type="text" name="proficiency" value="${val("proficiency")}" placeholder="Native / Fluent / CEFR B2" /></label>
            <label>Language Test <input type="text" name="testName" value="${val("testName")}" placeholder="TOEFL ITP / IELTS / JLPT" /></label>
            <label>Test Score <input type="text" name="testScore" value="${val("testScore")}" placeholder="misal: 565 atau 7.5" /></label>
            <div class="full-span form-actions">
              <button type="submit" class="btn-primary">${submitLabel}</button>
              ${cancelBtnHtml}
            </div>
          </form>
        `;
      case "organization":
        return `
          <form id="${formId}" class="studio-form-grid" data-editing-id="${isEditing ? escapeHtml(item.id) : ""}">
            <label>Organization Name <input type="text" name="organizationName" value="${val("organizationName")}" required /></label>
            <label>Role / Position <input type="text" name="role" value="${val("role")}" /></label>
            <label>Period <input type="text" name="period" value="${val("period")}" placeholder="misal: 2019 - 2021" /></label>
            <label class="full-span">Description <textarea name="description" rows="2">${val("description")}</textarea></label>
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

  function renderStudioGroupEditor(state) {
    const editorContainer = document.getElementById("studio-group-editor");
    if (!editorContainer) return;

    const activeEl = document.activeElement;
    if (
      activeEl &&
      editorContainer.contains(activeEl) &&
      (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")
    ) {
      return;
    }

    const groupKey = studioUiState.activeGroup;
    const sec = state.profile[groupKey];
    const meta = APP().SECTION_META[groupKey];

    const iconControlHtml = `
      <div class="field-row icon-setting-row">
        <label>
          <span>Icon Kelompok (${escapeHtml(meta.title)})</span>
          <input type="text" id="studio-section-icon-input" value="${escapeHtml(sec.icon || meta.icon)}" placeholder="misal: user, briefcase, trophy" />
        </label>
        <div class="icon-preview-box">
          <span>Preview:</span>
          ${iconTag(sec.icon || meta.icon)}
        </div>
      </div>
    `;

    if (groupKey === "bio") {
      const b = sec.data || {};
      editorContainer.innerHTML = `
        <div class="editor-panel-header">
          <h3>${iconTag(sec.icon || meta.icon)} <span>Edit Bio</span></h3>
        </div>
        ${iconControlHtml}
        <form id="studio-bio-form" class="studio-form-grid">
          <label class="full-span">
            Profile Photo / Avatar (Path Repo ./assets/avatar.jpg, URL, atau Data-URL)
            <input type="text" name="avatar" value="${escapeHtml(b.avatar)}" placeholder="./assets/avatar.jpg atau https://..." />
          </label>
          <label>Full Name <input type="text" name="fullName" value="${escapeHtml(b.fullName)}" /></label>
          <label>Nick Name <input type="text" name="nickName" value="${escapeHtml(b.nickName)}" /></label>
          <label>Professional Title <input type="text" name="professionalTitle" value="${escapeHtml(b.professionalTitle)}" placeholder="contoh: S.Kom. atau Ir." /></label>
          <label>Letak Professional Title
            <select name="titlePosition">
              <option value="suffix" ${b.titlePosition !== "prefix" ? "selected" : ""}>Di Akhir Nama (Suffix)</option>
              <option value="prefix" ${b.titlePosition === "prefix" ? "selected" : ""}>Di Awal Nama (Prefix)</option>
            </select>
          </label>
          <label class="full-span">Headline <input type="text" name="headline" value="${escapeHtml(b.headline)}" /></label>
          <label class="full-span">Summary <textarea name="summary" rows="3">${escapeHtml(b.summary)}</textarea></label>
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

          <label class="full-span">
            Signature (URL / Path Repo / Data-URL — khusus Job Application Letter)
            <input type="text" name="signature" value="${escapeHtml(b.signature)}" placeholder="./assets/signature.png atau URL gambar" />
          </label>
          <div class="full-span form-actions">
            <button type="submit" class="btn-primary">Simpan Bio</button>
          </div>
        </form>
      `;
      refreshIcons(editorContainer);
      return;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
    const editingItem = studioUiState.editingItemId
      ? items.find((it) => String(it.id) === String(studioUiState.editingItemId)) || null
      : null;

    const listHtml = items.length
      ? items
          .map(
            (item, idx) => `
              <div class="studio-item-row" data-item-id="${escapeHtml(item.id)}">
                <div class="studio-item-info">
                  <span class="item-order-badge">#${idx + 1}</span>
                  <strong>${escapeHtml(getItemTitlePreview(groupKey, item))}</strong>
                </div>
                <div class="studio-item-actions">
                  <button type="button" class="btn-mini" data-edit-item-id="${escapeHtml(item.id)}">Edit</button>
                  <button type="button" class="btn-mini" data-move-dir="up" data-item-id="${escapeHtml(item.id)}" ${idx === 0 ? "disabled" : ""} title="Geser ke atas">↑</button>
                  <button type="button" class="btn-mini" data-move-dir="down" data-item-id="${escapeHtml(item.id)}" ${idx === items.length - 1 ? "disabled" : ""} title="Geser ke bawah">↓</button>
                  <button type="button" class="btn-mini btn-danger" data-delete-item-id="${escapeHtml(item.id)}">Hapus</button>
                </div>
              </div>
            `
          )
          .join("")
      : `<p class="empty-note">Belum ada item. Tambahkan item baru menggunakan form di bawah.</p>`;

    editorContainer.innerHTML = `
      <div class="editor-panel-header">
        <h3>${iconTag(sec.icon || meta.icon)} <span>Kelola ${escapeHtml(meta.title)}</span></h3>
      </div>
      ${iconControlHtml}
      <div class="studio-items-list">${listHtml}</div>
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
        "Mode Ekspor Publik aktif: field biodata yang tidak dicentang pada visibilitas akan dikosongkan sebelum diekspor.";
    } else {
      warnEl.textContent = `Peringatan: Ekspor Lengkap menyertakan seluruh data pribadi${
        exposed.length ? ` (${exposed.join(", ")})` : ""
      } serta field tersembunyi.`;
    }
  }

  function renderResumePreview(state) {
    const previewEl = document.getElementById("resume-preview-area");
    if (!previewEl) return;

    const bio = state.profile.bio.data || {};
    const fullNameDisplay = APP().formatFullNameWithTitle(bio) || "Nama Lengkap";
    const biodataItems = APP().getFilteredBiodata("profileResume", state).filter(
      (x) => x.value && x.key !== "avatar"
    );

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
    const lngItems = state.profile.language?.items || [];
    const orgItems = state.profile.organization?.items || [];
    const prjItems = state.profile.project?.items || [];
    const intrItems = state.profile.interest?.items || [];
    const socItems = state.profile.socialMedia?.items || [];

    previewEl.className = `doc-preview doc-resume template-${studioUiState.resumeTemplate}`;
    previewEl.innerHTML = `
      <header class="doc-header">
        <h2>${escapeHtml(fullNameDisplay)}</h2>
        ${bio.headline ? `<p class="doc-headline">${escapeHtml(bio.headline)}</p>` : ""}
        ${bio.summary ? `<p class="doc-summary">${escapeHtml(bio.summary)}</p>` : ""}
      </header>
      ${biodataHtml ? `<section class="doc-block"><h3>Biodata</h3>${biodataHtml}</section>` : ""}
      ${
        expItems.length
          ? `<section class="doc-block"><h3>Experience</h3>${expItems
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
          ? `<section class="doc-block"><h3>Education</h3>${eduItems
              .map((ed) => {
                const isFormal = ed.type !== "informal";
                return `<div class="doc-entry"><strong>${escapeHtml(ed.schoolOrCampus || "")}</strong> ${
                  isFormal && ed.department ? `— <span>${escapeHtml(ed.department)}</span>` : ""
                } (${escapeHtml([ed.entryYear, ed.graduationYear].filter(Boolean).join(" - "))})${
                  isFormal && ed.score ? ` • Skor: ${escapeHtml(ed.score)}` : ""
                }${ed.note ? `<p>${escapeHtml(ed.note)}</p>` : ""}</div>`;
              })
              .join("")}</section>`
          : ""
      }
      ${
        skillItems.length
          ? `<section class="doc-block"><h3>Skills</h3><p>${skillItems
              .map((s) => escapeHtml(s.name || ""))
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
      ${
        achItems.length
          ? `<section class="doc-block"><h3>Achievements</h3>${achItems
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
          ? `<section class="doc-block"><h3>Course &amp; Training</h3>${crsItems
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
        lngItems.length
          ? `<section class="doc-block"><h3>Languages</h3><p>${lngItems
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
          ? `<section class="doc-block"><h3>Organizations</h3>${orgItems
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
          ? `<section class="doc-block"><h3>Projects</h3>${prjItems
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
          ? `<section class="doc-block"><h3>Interests</h3><p>${intrItems
              .map((i) => escapeHtml(i.name || ""))
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
      ${
        socItems.length
          ? `<section class="doc-block"><h3>Social Media</h3><p>${socItems
              .map((s) => escapeHtml(`${s.platform || ""}${s.username ? `: ${s.username}` : ""}`))
              .filter(Boolean)
              .join(" • ")}</p></section>`
          : ""
      }
    `;
  }

  function renderCoverLetterFormAndPreview(state, useDraft = false) {
    const cl = useDraft ? getActiveCoverLetterDraft(state) : state.coverLetter || {};
    const bio = state.profile.bio.data || {};
    const senderName = APP().formatFullNameWithTitle(bio) || "Nama Pelamar";
    const senderBiodata = APP().getFilteredBiodata("coverLetter", state).filter((x) => x.value);

    const formEl = document.getElementById("cover-letter-form");
    if (formEl && document.activeElement && !formEl.contains(document.activeElement)) {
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

    const recipientFormatted = applyPlaceholders(cl.recipient || "HRD / Recruiter", cl);
    const companyFormatted = applyPlaceholders(cl.company || "", cl);
    const positionFormatted = applyPlaceholders(cl.position || "", cl);
    const dateFormatted = formatIndonesianDate(cl.date || "");

    previewEl.className = `doc-preview doc-cover-letter template-${studioUiState.coverLetterTemplate}`;
    previewEl.innerHTML = `
      <div class="cl-meta-top">
        ${dateFormatted ? `<p class="cl-date">${escapeHtml(dateFormatted)}</p>` : ""}
        <p>Kepada Yth.<br/><strong>${escapeHtml(recipientFormatted)}</strong></p>
        ${
          companyFormatted
            ? `<p><strong>${escapeHtml(companyFormatted)}</strong>${
                cl.companyAddress ? `<br/>${escapeHtml(cl.companyAddress)}` : ""
              }</p>`
            : ""
        }
        ${
          positionFormatted
            ? `<p class="cl-subject"><strong>Perihal:</strong> Lamaran Posisi ${escapeHtml(positionFormatted)}</p>`
            : ""
        }
      </div>
      ${
        senderBiodata.length
          ? `<div class="cl-applicant-data"><h4>Data Pelamar</h4><ul>${senderBiodata
              .map((item) => `<li><strong>${escapeHtml(item.label)}:</strong> ${escapeHtml(item.value)}</li>`)
              .join("")}</ul></div>`
          : ""
      }
      <div class="cl-body">
        ${bodyParagraphs.map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br/>")}</p>`).join("")}
      </div>
      <div class="cl-signoff">
        <p>Hormat saya,</p>
        ${
          showSignature
            ? `<div class="cl-signature-box"><img src="${escapeHtml(safeSigUrl)}" alt="Signature" class="cl-signature-img" /></div>`
            : `<div class="cl-signature-space"></div>`
        }
        <p class="cl-signer-name"><strong>${escapeHtml(senderName)}</strong></p>
      </div>
    `;
  }

  function exportDocxDocument() {
    if (!global.docx || !global.saveAs) {
      showToast("Library docx.js atau FileSaver.js belum termuat.", true);
      return;
    }

    const state = APP().getState();
    const bio = state.profile.bio.data || {};
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = global.docx;

    const children = [
      new Paragraph({
        text: APP().formatFullNameWithTitle(bio) || "Curriculum Vitae",
        heading: HeadingLevel.HEADING_1
      })
    ];

    if (bio.headline) {
      children.push(new Paragraph({ children: [new TextRun({ text: bio.headline, italics: true })] }));
    }
    if (bio.summary) {
      children.push(new Paragraph({ text: bio.summary }));
    }

    const biodata = APP().getFilteredBiodata("profileResume", state).filter(
      (x) => x.value && x.key !== "avatar"
    );
    if (biodata.length) {
      children.push(new Paragraph({ text: "Biodata", heading: HeadingLevel.HEADING_2 }));
      biodata.forEach((d) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${d.label}: `, bold: true }),
              new TextRun({ text: d.value })
            ]
          })
        );
      });
    }

    const addSectionHeading = (title) => {
      children.push(new Paragraph({ text: title, heading: HeadingLevel.HEADING_2 }));
    };

    const expItems = state.profile.experience?.items || [];
    if (expItems.length) {
      addSectionHeading("Experience");
      expItems.forEach((e) => {
        const period = [e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" - ");
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${e.role || ""} — ${e.company || ""}`, bold: true }),
              period ? new TextRun({ text: ` (${period})` }) : new TextRun({ text: "" })
            ]
          })
        );
        if (e.description) children.push(new Paragraph({ text: e.description }));
      });
    }

    const eduItems = state.profile.education?.items || [];
    if (eduItems.length) {
      addSectionHeading("Education");
      eduItems.forEach((ed) => {
        const isFormal = ed.type !== "informal";
        const period = [ed.entryYear, ed.graduationYear].filter(Boolean).join(" - ");
        const deptPart = isFormal && ed.department ? ` — ${ed.department}` : "";
        const scorePart = isFormal && ed.score ? ` • Skor: ${ed.score}` : "";
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${ed.schoolOrCampus || ""}${deptPart}`, bold: true }),
              new TextRun({ text: `${period ? ` (${period})` : ""}${scorePart}` })
            ]
          })
        );
        if (ed.note) children.push(new Paragraph({ text: ed.note }));
      });
    }

    const skillItems = state.profile.skill?.items || [];
    if (skillItems.length) {
      addSectionHeading("Skills");
      children.push(
        new Paragraph({
          text: skillItems
            .map((s) => `${s.name || ""}${s.level ? ` [${s.level}]` : ""}`)
            .filter(Boolean)
            .join(" • ")
        })
      );
    }

    const extraSections = [
      ["Achievements", state.profile.achievement?.items || [], (a) => `${a.title || ""} (${[a.issuer, a.year].filter(Boolean).join(", ")}) ${a.description || ""}`],
      ["Course & Training", state.profile.courseTraining?.items || [], (c) => `${c.title || ""} (${[c.organizer, c.year].filter(Boolean).join(", ")}) ${c.note || ""}`],
      ["Languages", state.profile.language?.items || [], (l) => `${l.language || ""} (${l.proficiency || ""}) ${[l.testName, l.testScore].filter(Boolean).join(": ")}`],
      ["Organizations", state.profile.organization?.items || [], (o) => `${o.organizationName || ""} — ${o.role || ""} (${o.period || ""}) ${o.description || ""}`],
      ["Projects", state.profile.project?.items || [], (p) => `${p.title || ""} (${p.year || ""}) ${p.description || ""}`],
      ["Interests", state.profile.interest?.items || [], (i) => `${i.name || ""}${i.note ? ` — ${i.note}` : ""}`],
      ["Social Media", state.profile.socialMedia?.items || [], (s) => `${s.platform || ""}: ${s.username || ""} ${s.url || ""}`]
    ];

    extraSections.forEach(([heading, arr, formatter]) => {
      if (!Array.isArray(arr) || !arr.length) return;
      addSectionHeading(heading);
      arr.forEach((it) => {
        children.push(new Paragraph({ text: formatter(it).trim() }));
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

  function exportCoverLetterDocx() {
    if (!global.docx || !global.saveAs) {
      showToast("Library docx.js atau FileSaver.js belum termuat.", true);
      return;
    }

    const state = APP().getState();
    const cl = getActiveCoverLetterDraft(state);
    const bio = state.profile.bio.data || {};
    const senderName = APP().formatFullNameWithTitle(bio) || "Nama Pelamar";
    const senderBiodata = APP().getFilteredBiodata("coverLetter", state).filter((x) => x.value);

    const { Document, Packer, Paragraph, TextRun } = global.docx;
    const children = [];

    const dateFormatted = formatIndonesianDate(cl.date || "");
    if (dateFormatted) {
      children.push(new Paragraph({ text: dateFormatted }));
    }

    const recipientFormatted = applyPlaceholders(cl.recipient || "HRD / Recruiter", cl);
    const companyFormatted = applyPlaceholders(cl.company || "", cl);
    const positionFormatted = applyPlaceholders(cl.position || "", cl);

    children.push(new Paragraph({ text: "Kepada Yth." }));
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
            new TextRun({ text: "Perihal: ", bold: true }),
            new TextRun({ text: `Lamaran Posisi ${positionFormatted}` })
          ]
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
            ]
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
      children.push(new Paragraph({ text: para }));
      children.push(new Paragraph({ text: "" }));
    });

    children.push(new Paragraph({ text: "Hormat saya," }));
    children.push(new Paragraph({ text: "" }));
    children.push(new Paragraph({ children: [new TextRun({ text: senderName, bold: true })] }));

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    Packer.toBlob(doc).then((blob) => {
      global.saveAs(blob, "cover-letter.docx");
      showToast("File DOCX Cover Letter diunduh.");
    });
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

  function bindStudioEvents() {
    const studioRoot = document.getElementById("studio-app");
    if (!studioRoot || studioRoot.dataset.bound) return;
    studioRoot.dataset.bound = "1";

    studioRoot.addEventListener("click", async (e) => {
      const groupBtn = e.target.closest("[data-group-tab]");
      if (groupBtn) {
        studioUiState.activeGroup = groupBtn.getAttribute("data-group-tab");
        studioUiState.editingItemId = null;
        renderStudioGroupTabs(APP().getState());
        renderStudioGroupEditor(APP().getState());
        return;
      }

      const tabBtn = e.target.closest("[data-studio-tab]");
      if (tabBtn) {
        setActiveStudioTab(tabBtn.getAttribute("data-studio-tab"));
        return;
      }

      if (e.target.closest("#btn-cl-toggle-preview")) {
        studioUiState.mobileClPreview = !studioUiState.mobileClPreview;
        renderCoverLetterFormAndPreview(APP().getState(), true);
        return;
      }

      if (e.target.closest("#btn-undo-autobackup")) {
        const restored = APP().restoreAutoBackup();
        if (restored) {
          setStudioFeedback("Auto-backup terakhir berhasil dipulihkan.");
          showToast("Data dipulihkan dari auto-backup.");
        }
        return;
      }

      if (e.target.closest("#btn-studio-reset-profile")) {
        const confirmed = confirm(
          "Auto-backup akan dibuat otomatis sebelum reset.\n\nReset penyimpanan lokal di perangkat ini dan muat ulang data dari ./profile.txt?"
        );
        if (!confirmed) return;
        const result = await APP().resetToDefaultProfileTxt();
        studioUiState.editingItemId = null;
        setStudioFeedback("Data lokal di-reset dan dimuat ulang dari ./profile.txt (auto-backup tersedia).");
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
        if (APP().applyBookmark(bmId)) {
          studioUiState.editingItemId = null;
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
        renderStudioGroupEditor(APP().getState());
        return;
      }

      if (e.target.closest("#btn-cancel-edit-item")) {
        studioUiState.editingItemId = null;
        renderStudioGroupEditor(APP().getState());
        return;
      }

      const moveBtn = e.target.closest("[data-move-dir]");
      if (moveBtn) {
        if (!ensureLocalEditPermission("menggeser urutan item")) return;
        const dir = moveBtn.getAttribute("data-move-dir");
        const id = moveBtn.getAttribute("data-item-id");
        APP().moveSectionItem(studioUiState.activeGroup, id, dir);
        setStudioFeedback("Urutan item diperbarui.");
        return;
      }

      const delBtn = e.target.closest("[data-delete-item-id]");
      if (delBtn) {
        if (!ensureLocalEditPermission("menghapus item")) return;
        const id = delBtn.getAttribute("data-delete-item-id");
        if (String(studioUiState.editingItemId) === String(id)) {
          studioUiState.editingItemId = null;
        }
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

    // Pratinjau Cover Letter real-time dengan debounce
    studioRoot.addEventListener("input", (e) => {
      if (e.target && e.target.closest("#cover-letter-form")) {
        if (clDebounceTimer) clearTimeout(clDebounceTimer);
        clDebounceTimer = setTimeout(() => {
          renderCoverLetterFormAndPreview(APP().getState(), true);
        }, 120);
      }
    });

    studioRoot.addEventListener("change", (e) => {
      if (e.target && e.target.id === "studio-mobile-group-select") {
        studioUiState.activeGroup = e.target.value;
        studioUiState.editingItemId = null;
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

      if (e.target && e.target.id === "studio-show-owner-tools") {
        if (!ensureLocalEditPermission("mengubah mode pemilik")) return;
        APP().updateOwnerSettings({ showOwnerTools: e.target.checked });
        setStudioFeedback("Pengaturan Mode Pemilik / Pengunjung diperbarui.");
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
        renderResumePreview(APP().getState());
      }

      if (e.target && e.target.id === "cover-letter-template-select") {
        studioUiState.coverLetterTemplate = e.target.value;
        renderCoverLetterFormAndPreview(APP().getState(), true);
      }

      if (e.target && e.target.id === "export-privacy-mode") {
        renderPrivacyHint(APP().getState());
      }

      if (e.target && e.target.closest("#cover-letter-form")) {
        renderCoverLetterFormAndPreview(APP().getState(), true);
      }
    });

    studioRoot.addEventListener("submit", (e) => {
      if (e.target && e.target.id === "studio-bio-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Bio")) return;
        const fd = new FormData(e.target);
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

        if (isEditForm) {
          const itemId = e.target.getAttribute("data-editing-id");
          APP().updateSectionItem(groupKey, itemId, payload);
          studioUiState.editingItemId = null;
          setStudioFeedback("Perubahan item tersimpan.");
        } else {
          APP().addSectionItem(groupKey, payload);
          e.target.reset();
          setStudioFeedback("Item baru ditambahkan dan tersimpan.");
        }
        return;
      }

      if (e.target && e.target.id === "cover-letter-form") {
        e.preventDefault();
        if (!ensureLocalEditPermission("menyimpan Cover Letter")) return;
        const fd = new FormData(e.target);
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

    const inputImport = document.getElementById("input-import-txt");
    if (inputImport) {
      inputImport.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          await APP().importTxt(file);
          studioUiState.editingItemId = null;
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
    applyOwnerVisibilityAndMeta(state);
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
      owner: state?.settings?.showOwnerTools,
      noindex: state?.settings?.noindex
    });
    if (sig === lastRenderedSignature && !loadResult) {
      return;
    }
    lastRenderedSignature = sig;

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