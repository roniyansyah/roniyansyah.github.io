/**
 * script.js - UI / DOM Controller & Event Binder
 * Menghubungkan ProfileApp (app.js) dengan index.html dan studio.html
 */

(function (global) {
  "use strict";

  const APP = () => global.ProfileApp;

  const SECTION_ORDER = [
    "bio",
    "experience",
    "education",
    "skill",
    "project",
    "achievement",
    "courseTraining",
    "organization",
    "language",
    "interest",
    "socialMedia"
  ];

  const profileUiState = {
    expandedSections: {},
    activeTocSection: "bio",
    modalSectionKey: null,
    modalPage: 1
  };

  let scrollSpyBound = false;
  let tocFadeTimer = null;

  // =========================================================================
  // UTILITAS UI & KEAMANAN TEKS / URL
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
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(https?:\/\/|mailto:|tel:)/i.test(raw)) return raw;
    if (/^(\.\/|\.\.\/|assets\/|images\/)/i.test(raw)) return raw;
    return "";
  }

  function sanitizeMediaUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^(\.\/|\.\.\/|assets\/|images\/)/i.test(raw)) return raw;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(raw)) return raw;
    return "";
  }

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons();
    }
  }

  function iconTag(iconName, className = "ui-icon") {
    const safeName = escapeHtml(iconName || "circle-dot");
    return `<i data-lucide="${safeName}" class="${escapeHtml(className)}" aria-hidden="true"></i>`;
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

  function setStudioFeedback(message) {
    const el = document.getElementById("studio-feedback-text");
    if (el) el.textContent = message;
  }

  // =========================================================================
  // MOBILE HAMBURGER MENU TOGGLE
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

  // =========================================================================
  // BANNER SHAREABLE LINK (?data=)
  // =========================================================================

  function renderSharedLinkBanner(state) {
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
        APP().exportTxt(current, `${slug || "shared-profile"}.txt`);
      });
    }

    if (btnSaveLocal && !btnSaveLocal.dataset.bound) {
      btnSaveLocal.dataset.bound = "1";
      btnSaveLocal.addEventListener("click", () => {
        const saved = APP().saveSharedStateToDevice();
        if (saved) {
          btnSaveLocal.textContent = "Tersimpan di Perangkat";
          setTimeout(() => {
            btnSaveLocal.textContent = "Simpan ke Perangkat";
          }, 2000);
        }
      });
    }

    if (btnStudio) {
      const params = new URLSearchParams(global.location.search);
      const rawData = params.get("data");
      btnStudio.setAttribute(
        "href",
        rawData ? `studio.html?data=${encodeURIComponent(rawData)}` : "studio.html"
      );
    }

    if (state) refreshIcons();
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
    const safeAvatarUrl = showAvatarSetting ? sanitizeMediaUrl(bio.avatar) : "";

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
        APP().exportTxt(APP().getState(), "profile.txt");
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

    const filtered = APP()
      .getFilteredBiodata("profileResume", state)
      .filter((item) => item.key !== "avatar" && item.value !== "");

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

  function getBioCompleteRows(bioData = {}) {
    return [
      ["Full Name", APP().formatFullNameWithTitle(bioData)],
      ["Nick Name", bioData.nickName],
      [
        "Professional Title",
        bioData.professionalTitle
          ? `${bioData.professionalTitle} (${bioData.titlePosition === "prefix" ? "Awal Nama" : "Akhir Nama"})`
          : ""
      ],
      ["City of Birth", bioData.cityOfBirth],
      ["Place of Birth", bioData.placeOfBirth],
      ["Date of Birth", bioData.dateOfBirth],
      ["Gender", bioData.gender],
      ["Religion", bioData.religion],
      ["Marital Status", bioData.maritalStatus],
      ["Nationality", bioData.nationality],
      ["Height / Weight", APP().formatHeightWeight(bioData)],
      ["Phone", bioData.phone],
      ["Email", bioData.email],
      ["Address", bioData.address],
      ["Last Education", bioData.lastEducation]
    ].filter(([, val]) => val && String(val).trim() !== "");
  }

  function renderSectionItemsMarkup(sectionKey, items, state) {
    if (sectionKey === "bio") {
      const d = state.profile.bio.data || {};
      const rows = getBioCompleteRows(d);

      return `
        ${d.summary ? `<p class="group-lead">${escapeHtml(d.summary)}</p>` : ""}
        <div class="bio-detail-grid">
          ${rows
            .map(
              ([label, val]) => `
                <div class="bio-detail-item">
                  <span class="detail-label">${escapeHtml(label)}</span>
                  <span class="detail-val">${escapeHtml(val)}</span>
                </div>
              `
            )
            .join("")}
        </div>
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

    const iconName = sec.icon || meta.icon;
    const title = meta.title;
    const isExpanded = Boolean(profileUiState.expandedSections[sectionKey]);
    const itemsPerPage = APP().getItemsPerPage(state);

    const allItems = sectionKey === "bio" ? [] : Array.isArray(sec.items) ? sec.items : [];
    const totalCount =
      sectionKey === "bio" ? getBioCompleteRows(sec.data || {}).length : allItems.length;
    const visibleItems = sectionKey === "bio" ? [] : allItems.slice(0, itemsPerPage);
    const hasMore = sectionKey !== "bio" && allItems.length > itemsPerPage;

    const bodyHtml = renderSectionItemsMarkup(sectionKey, visibleItems, state);

    const countBadge = `<span class="section-count-badge">${
      sectionKey === "bio" ? `${totalCount} info` : totalCount
    }</span>`;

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

        <div class="collapsible-body-wrapper">
          <div class="collapsible-content">
            ${bodyHtml}
            ${loadMoreBtnHtml}
          </div>
          <div class="collapsible-gradient-fade" data-toggle-section="${escapeHtml(sectionKey)}" title="Klik untuk menampilkan seluruh bagian ${escapeHtml(title)}">
            <span class="fade-hint-pill">Klik untuk baca selengkapnya</span>
          </div>
        </div>
      </section>
    `;
  }

  function renderProfileSections(state) {
    const container = document.getElementById("profile-sections-container");
    if (!container) return;

    container.innerHTML = SECTION_ORDER.map((key) => renderSingleSectionHtml(key, state)).join("");
  }

  // =========================================================================
  // MODAL PAGINATION UNTUK "LOAD MORE"
  // =========================================================================

  function openPaginationModal(sectionKey, page = 1) {
    const modal = document.getElementById("section-pagination-modal");
    if (!modal || !APP()) return;

    profileUiState.modalSectionKey = sectionKey;
    profileUiState.modalPage = Math.max(1, page);
    renderPaginationModalContent();

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    refreshIcons();
  }

  function closePaginationModal() {
    const modal = document.getElementById("section-pagination-modal");
    if (!modal) return;
    modal.hidden = true;
    profileUiState.modalSectionKey = null;
    document.body.style.overflow = "";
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

    listEl.innerHTML = SECTION_ORDER.map((key) => {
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
    }).join("");

    const expandAllBtn = document.getElementById("toc-expand-all-btn");
    if (expandAllBtn) {
      const allOpen = SECTION_ORDER.every((k) => Boolean(profileUiState.expandedSections[k]));
      expandAllBtn.textContent = allOpen ? "Tutup Semua" : "Buka Semua";
    }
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
          openPaginationModal(secKey, 1);
          return;
        }

        const toggleEl = e.target.closest("[data-toggle-section]");
        if (toggleEl) {
          const secKey = toggleEl.getAttribute("data-toggle-section");
          profileUiState.expandedSections[secKey] = !profileUiState.expandedSections[secKey];
          renderProfileSections(APP().getState());
          renderFloatingToc(APP().getState());
          refreshIcons();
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
            refreshIcons();
          }
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.hidden) {
          closePaginationModal();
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
          });
          renderProfileSections(APP().getState());
          renderFloatingToc(APP().getState());
          refreshIcons();
        });
      }

      tocAside.addEventListener("click", (e) => {
        const link = e.target.closest("[data-toc-target]");
        if (!link) return;

        const targetKey = link.getAttribute("data-toc-target");
        if (!profileUiState.expandedSections[targetKey]) {
          profileUiState.expandedSections[targetKey] = true;
          renderProfileSections(APP().getState());
          refreshIcons();
        }

        profileUiState.activeTocSection = targetKey;
        renderFloatingToc(APP().getState());
        refreshIcons();

        tocAside.classList.remove("is-open");
        if (tocToggleBtn) tocToggleBtn.setAttribute("aria-expanded", "false");
        wakeFloatingToc();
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
    renderSharedLinkBanner(state);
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

  function renderStudioStatusBar(state) {
    const badge = document.getElementById("studio-source-badge");
    if (!badge || !APP()) return;

    const src = APP().getSourceType ? APP().getSourceType() : "localStorage";
    const mapLabel = {
      url: "Shared URL (?data=)",
      localStorage: "Penyimpanan Lokal (Browser)",
      "profile.txt": "Bawaan ./profile.txt",
      bookmark: "Snapshot Bookmark Lokal",
      default: "Default Awal"
    };
    badge.textContent = `Sumber: ${mapLabel[src] || src}`;
  }

  function renderStudioSettingsTable(state) {
    const perPageInput = document.getElementById("studio-items-per-page");
    if (perPageInput && document.activeElement !== perPageInput) {
      perPageInput.value = APP().getItemsPerPage(state);
    }

    const tbody = document.getElementById("settings-biodata-tbody");
    if (!tbody) return;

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
          ? "Biodata, Ringkasan & Kontak Utama"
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

  function populateItemFormValues(formEl, groupKey, itemData) {
    if (!formEl || !itemData) return;
    Object.entries(itemData).forEach(([key, val]) => {
      if (key === "id") return;
      const field = formEl.elements.namedItem(key);
      if (!field) return;
      if (field.type === "checkbox") {
        field.checked = Boolean(val);
      } else if (key === "techStack" && Array.isArray(val)) {
        field.value = val.join(", ");
      } else {
        field.value = val !== null && val !== undefined ? String(val) : "";
      }
    });

    if (groupKey === "education") {
      const isInformal = itemData.type === "informal";
      formEl.querySelectorAll("[data-formal-only]").forEach((el) => {
        el.style.display = isInformal ? "none" : "";
      });
    }
  }

  function renderStudioGroupEditor(state) {
    const editorContainer = document.getElementById("studio-group-editor");
    if (!editorContainer) return;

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
          <h3>${iconTag(sec.icon || meta.icon)} <span>Edit Identitas &amp; Ringkasan Lengkap</span></h3>
        </div>
        ${iconControlHtml}
        <form id="studio-bio-form" class="studio-form-grid">
          <label class="full-span">
            Profile Photo / Avatar (Path Repo ./assets/avatar.jpg, URL https://, atau Data-URL gambar)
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
            Signature (URL https:// / Path Repo ./assets/signature.png / Data-URL — khusus Job Application Letter)
            <input type="text" name="signature" value="${escapeHtml(b.signature)}" placeholder="./assets/signature.png atau https://..." />
          </label>
          <div class="full-span form-actions">
            <button type="submit" class="btn-primary">Simpan Bio</button>
          </div>
        </form>
      `;
      return;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
    const editingItem = studioUiState.editingItemId
      ? items.find((it) => it.id === studioUiState.editingItemId) || null
      : null;

    if (studioUiState.editingItemId && !editingItem) {
      studioUiState.editingItemId = null;
    }

    const listHtml = items.length
      ? items
          .map((item, idx) => {
            const isBeingEdited = editingItem && editingItem.id === item.id;
            return `
              <div class="studio-item-row ${isBeingEdited ? "is-editing-row" : ""}" data-item-id="${escapeHtml(item.id)}">
                <div class="studio-item-info">
                  <span class="item-order-badge">#${idx + 1}</span>
                  <strong>${escapeHtml(getItemTitlePreview(groupKey, item))}</strong>
                  ${isBeingEdited ? `<span class="badge-type">Sedang Diedit</span>` : ""}
                </div>
                <div class="studio-item-actions">
                  <button type="button" class="btn-mini" data-edit-item-id="${escapeHtml(item.id)}">Edit</button>
                  <button type="button" class="btn-mini" data-move-dir="up" data-item-id="${escapeHtml(item.id)}" ${idx === 0 ? "disabled" : ""} title="Geser ke atas">↑</button>
                  <button type="button" class="btn-mini" data-move-dir="down" data-item-id="${escapeHtml(item.id)}" ${idx === items.length - 1 ? "disabled" : ""} title="Geser ke bawah">↓</button>
                  <button type="button" class="btn-mini btn-danger" data-delete-item-id="${escapeHtml(item.id)}">Hapus</button>
                </div>
              </div>
            `;
          })
          .join("")
      : `<p class="empty-note">Belum ada item. Tambahkan item baru menggunakan form di bawah.</p>`;

    editorContainer.innerHTML = `
      <div class="editor-panel-header">
        <h3>${iconTag(sec.icon || meta.icon)} <span>Kelola ${escapeHtml(meta.title)}</span></h3>
      </div>
      ${iconControlHtml}
      <div class="studio-items-list">${listHtml}</div>
      <div class="add-item-box ${editingItem ? "is-edit-mode" : ""}" id="studio-item-form-box">
        <h4>${editingItem ? `Edit Item ${escapeHtml(meta.title)}` : `Tambah Item ${escapeHtml(meta.title)}`}</h4>
        ${renderAddItemFormHtml(groupKey, Boolean(editingItem))}
      </div>
    `;

    if (editingItem) {
      const formEl = document.getElementById("studio-add-item-form");
      populateItemFormValues(formEl, groupKey, editingItem);
    }
  }

  function renderAddItemFormHtml(groupKey, isEditMode = false) {
    const metaTitle = APP().SECTION_META[groupKey]?.title || groupKey;
    const actionsHtml = isEditMode
      ? `
        <div class="full-span form-actions-row">
          <button type="submit" class="btn-primary">Simpan Perubahan</button>
          <button type="button" id="btn-cancel-edit-item" class="btn-secondary-action">Batal Edit</button>
        </div>
      `
      : `
        <div class="full-span form-actions">
          <button type="submit" class="btn-primary">+ Tambah ${escapeHtml(metaTitle)}</button>
        </div>
      `;

    switch (groupKey) {
      case "education":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Type
              <select name="type" id="edu-type-select">
                <option value="formal">Formal</option>
                <option value="informal">Informal</option>
              </select>
            </label>
            <label>Name of School / Campus <input type="text" name="schoolOrCampus" required /></label>
            <label data-formal-only="1">Department <input type="text" name="department" /></label>
            <label>Entry Year <input type="text" name="entryYear" placeholder="misal: 2018" /></label>
            <label>Graduation Year <input type="text" name="graduationYear" placeholder="misal: 2022 atau Present" /></label>
            <label data-formal-only="1">Score <input type="text" name="score" placeholder="misal: 3.80 / 4.00" /></label>
            <label class="full-span">Note <textarea name="note" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "experience":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Role / Job Title <input type="text" name="role" required /></label>
            <label>Company <input type="text" name="company" required /></label>
            <label>Employment Type <input type="text" name="employmentType" placeholder="Full-time / Contract" /></label>
            <label>Location <input type="text" name="location" /></label>
            <label>Start Date <input type="text" name="startDate" placeholder="2022-01" /></label>
            <label>End Date <input type="text" name="endDate" placeholder="2024-12 atau Present" /></label>
            <label class="checkbox-inline full-span"><input type="checkbox" name="isCurrent" /> Masih aktif bekerja (Current)</label>
            <label class="full-span">Description <textarea name="description" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "skill":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Skill Name <input type="text" name="name" required /></label>
            <label>Category <input type="text" name="category" placeholder="Hard Skill / Soft Skill" /></label>
            <label>Level <input type="text" name="level" placeholder="Beginner / Intermediate / Advanced" /></label>
            ${actionsHtml}
          </form>
        `;
      case "achievement":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Title <input type="text" name="title" required /></label>
            <label>Issuer <input type="text" name="issuer" /></label>
            <label>Year <input type="text" name="year" /></label>
            <label>Credential ID / URL Verifikasi <input type="text" name="credentialId" placeholder="Nomor surat atau URL verifikasi" /></label>
            <label class="full-span">News URL <input type="text" name="newsUrl" placeholder="https://..." /></label>
            <label class="full-span">Description <textarea name="description" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "courseTraining":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Course / Training Title <input type="text" name="title" required /></label>
            <label>Organizer <input type="text" name="organizer" /></label>
            <label>Year <input type="text" name="year" /></label>
            <label>Credential ID <input type="text" name="credentialId" /></label>
            <label class="full-span">Note <textarea name="note" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "language":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Language <input type="text" name="language" required placeholder="misal: English, Japanese" /></label>
            <label>Proficiency Level <input type="text" name="proficiency" placeholder="Native / Fluent / CEFR B2" /></label>
            <label>Language Test <input type="text" name="testName" placeholder="TOEFL ITP / IELTS / JLPT" /></label>
            <label>Test Score <input type="text" name="testScore" placeholder="misal: 565 atau 7.5" /></label>
            ${actionsHtml}
          </form>
        `;
      case "organization":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Organization Name <input type="text" name="organizationName" required /></label>
            <label>Role / Position <input type="text" name="role" /></label>
            <label>Period <input type="text" name="period" placeholder="misal: 2019 - 2021" /></label>
            <label class="full-span">Description <textarea name="description" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "project":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Project Title <input type="text" name="title" required /></label>
            <label>Role <input type="text" name="role" /></label>
            <label>Year <input type="text" name="year" /></label>
            <label>URL / Demo <input type="text" name="url" placeholder="https://..." /></label>
            <label class="full-span">Tech Stack (pisahkan dengan koma) <input type="text" name="techStack" placeholder="HTML, CSS, JS" /></label>
            <label class="full-span">Description <textarea name="description" rows="2"></textarea></label>
            ${actionsHtml}
          </form>
        `;
      case "interest":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Interest <input type="text" name="name" required /></label>
            <label>Note <input type="text" name="note" /></label>
            ${actionsHtml}
          </form>
        `;
      case "socialMedia":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Platform
              <select name="platform">
                <option value="LinkedIn">LinkedIn</option>
                <option value="GitHub">GitHub</option>
                <option value="Pinterest">Pinterest</option>
                <option value="YouTube">YouTube</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="TikTok">TikTok</option>
                <option value="Facebook">Facebook</option>
                <option value="X">X</option>
              </select>
            </label>
            <label>Username / Handle <input type="text" name="username" placeholder="@username" /></label>
            <label class="full-span">URL <input type="text" name="url" placeholder="https://..." /></label>
            ${actionsHtml}
          </form>
        `;
      default:
        return "";
    }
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

  function renderResumePreview(state) {
    const previewEl = document.getElementById("resume-preview-area");
    if (!previewEl) return;

    const bio = state.profile.bio.data || {};
    const fullNameDisplay = APP().formatFullNameWithTitle(bio) || "Nama Lengkap";
    const biodataItems = APP()
      .getFilteredBiodata("profileResume", state)
      .filter((x) => x.key !== "avatar" && x.value);

    const biodataHtml = biodataItems.length
      ? `<ul class="doc-bio-list">${biodataItems
          .map((d) => `<li><strong>${escapeHtml(d.label)}:</strong> ${escapeHtml(d.value)}</li>`)
          .join("")}</ul>`
      : "";

    const expItems = state.profile.experience?.items || [];
    const eduItems = state.profile.education?.items || [];
    const skillItems = state.profile.skill?.items || [];
    const projectItems = state.profile.project?.items || [];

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
        projectItems.length
          ? `<section class="doc-block"><h3>Projects</h3>${projectItems
              .map(
                (p) =>
                  `<div class="doc-entry"><strong>${escapeHtml(p.title || "")}</strong>${
                    p.year ? ` (${escapeHtml(p.year)})` : ""
                  }${p.description ? `<p>${escapeHtml(p.description)}</p>` : ""}</div>`
              )
              .join("")}</section>`
          : ""
      }
    `;
  }

  function renderCoverLetterFormAndPreview(state) {
    const cl = state.coverLetter || {};
    const bio = state.profile.bio.data || {};
    const senderName = APP().formatFullNameWithTitle(bio) || "Nama Pelamar";
    const senderBiodata = APP()
      .getFilteredBiodata("coverLetter", state)
      .filter((x) => x.key !== "avatar" && x.value);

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

    const safeSigUrl = sanitizeMediaUrl(bio.signature);
    const showSignature = cl.includeSignature !== false && Boolean(safeSigUrl);
    const bodyParagraphs = String(cl.body || "")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    previewEl.className = `doc-preview doc-cover-letter template-${studioUiState.coverLetterTemplate}`;
    previewEl.innerHTML = `
      <div class="cl-meta-top">
        ${cl.date ? `<p class="cl-date">${escapeHtml(cl.date)}</p>` : ""}
        <p>Kepada Yth.<br/><strong>${escapeHtml(cl.recipient || "HRD / Recruiter")}</strong></p>
        ${
          cl.company
            ? `<p><strong>${escapeHtml(cl.company)}</strong>${
                cl.companyAddress ? `<br/>${escapeHtml(cl.companyAddress)}` : ""
              }</p>`
            : ""
        }
        ${
          cl.position
            ? `<p class="cl-subject"><strong>Perihal:</strong> Lamaran Posisi ${escapeHtml(cl.position)}</p>`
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

  // =========================================================================
  // EKSPOR DOCX TERPISAH UNTUK RESUME DAN COVER LETTER
  // =========================================================================

  function ensureDocxLibraries() {
    if (!global.docx || !global.saveAs) {
      alert("Library docx.js atau FileSaver.js belum termuat.");
      return false;
    }
    return true;
  }

  function exportResumeDocx() {
    if (!ensureDocxLibraries()) return;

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

    const biodata = APP()
      .getFilteredBiodata("profileResume", state)
      .filter((x) => x.key !== "avatar" && x.value);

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

    const experiences = state.profile.experience?.items || [];
    if (experiences.length) {
      children.push(new Paragraph({ text: "Experience", heading: HeadingLevel.HEADING_2 }));
      experiences.forEach((exp) => {
        const period = [exp.startDate, exp.isCurrent ? "Present" : exp.endDate].filter(Boolean).join(" - ");
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: exp.role || "", bold: true }),
              new TextRun({ text: exp.company ? ` — ${exp.company}` : "" }),
              new TextRun({ text: period ? ` (${period})` : "", italics: true })
            ]
          })
        );
        if (exp.description) {
          children.push(new Paragraph({ text: exp.description }));
        }
      });
    }

    const educations = state.profile.education?.items || [];
    if (educations.length) {
      children.push(new Paragraph({ text: "Education", heading: HeadingLevel.HEADING_2 }));
      educations.forEach((edu) => {
        const isFormal = edu.type !== "informal";
        const period = [edu.entryYear, edu.graduationYear].filter(Boolean).join(" - ");
        const parts = [
          new TextRun({ text: edu.schoolOrCampus || "", bold: true }),
          new TextRun({ text: isFormal && edu.department ? ` — ${edu.department}` : "" }),
          new TextRun({ text: period ? ` (${period})` : "", italics: true }),
          new TextRun({ text: isFormal && edu.score ? ` • Skor: ${edu.score}` : "" })
        ];
        children.push(new Paragraph({ children: parts }));
        if (edu.note) {
          children.push(new Paragraph({ text: edu.note }));
        }
      });
    }

    const skills = state.profile.skill?.items || [];
    if (skills.length) {
      children.push(new Paragraph({ text: "Skills", heading: HeadingLevel.HEADING_2 }));
      children.push(
        new Paragraph({
          text: skills
            .map((s) => s.name)
            .filter(Boolean)
            .join(" • ")
        })
      );
    }

    const projects = state.profile.project?.items || [];
    if (projects.length) {
      children.push(new Paragraph({ text: "Projects", heading: HeadingLevel.HEADING_2 }));
      projects.forEach((prj) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: prj.title || "", bold: true }),
              new TextRun({ text: prj.year ? ` (${prj.year})` : "" })
            ]
          })
        );
        if (prj.description) {
          children.push(new Paragraph({ text: prj.description }));
        }
      });
    }

    const achievements = state.profile.achievement?.items || [];
    if (achievements.length) {
      children.push(new Paragraph({ text: "Achievements", heading: HeadingLevel.HEADING_2 }));
      achievements.forEach((ach) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: ach.title || "", bold: true }),
              new TextRun({ text: ach.issuer ? ` — ${ach.issuer}` : "" }),
              new TextRun({ text: ach.year ? ` (${ach.year})` : "" })
            ]
          })
        );
      });
    }

    const languages = state.profile.language?.items || [];
    if (languages.length) {
      children.push(new Paragraph({ text: "Languages", heading: HeadingLevel.HEADING_2 }));
      languages.forEach((lng) => {
        const extra = [lng.proficiency, lng.testName && lng.testScore ? `${lng.testName}: ${lng.testScore}` : ""]
          .filter(Boolean)
          .join(" • ");
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: lng.language || "", bold: true }),
              new TextRun({ text: extra ? ` (${extra})` : "" })
            ]
          })
        );
      });
    }

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    const slug = (bio.fullName || "profile-resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    Packer.toBlob(doc).then((blob) => {
      global.saveAs(blob, `${slug || "profile"}-resume.docx`);
    });
  }

  function exportCoverLetterDocx() {
    if (!ensureDocxLibraries()) return;

    const state = APP().getState();
    const cl = state.coverLetter || {};
    const bio = state.profile.bio.data || {};
    const senderName = APP().formatFullNameWithTitle(bio) || "Nama Pelamar";
    const senderBiodata = APP()
      .getFilteredBiodata("coverLetter", state)
      .filter((x) => x.key !== "avatar" && x.value);

    const { Document, Packer, Paragraph, TextRun } = global.docx;
    const children = [];

    if (cl.date) {
      children.push(new Paragraph({ text: cl.date }));
    }

    children.push(new Paragraph({ text: "Kepada Yth." }));
    children.push(
      new Paragraph({
        children: [new TextRun({ text: cl.recipient || "HRD / Recruiter", bold: true })]
      })
    );

    if (cl.company) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: cl.company, bold: true })]
        })
      );
    }

    if (cl.companyAddress) {
      children.push(new Paragraph({ text: cl.companyAddress }));
    }

    if (cl.position) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Perihal: ", bold: true }),
            new TextRun({ text: `Lamaran Posisi ${cl.position}` })
          ]
        })
      );
    }

    if (senderBiodata.length) {
      children.push(new Paragraph({ text: "" }));
      children.push(
        new Paragraph({
          children: [new TextRun({ text: "Data Pelamar:", bold: true })]
        })
      );
      senderBiodata.forEach((item) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${item.label}: `, bold: true }),
              new TextRun({ text: item.value })
            ]
          })
        );
      });
    }

    children.push(new Paragraph({ text: "" }));
    const bodyParagraphs = String(cl.body || "")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    bodyParagraphs.forEach((para) => {
      children.push(new Paragraph({ text: para }));
    });

    children.push(new Paragraph({ text: "" }));
    children.push(new Paragraph({ text: "Hormat saya," }));
    children.push(new Paragraph({ text: "" }));
    children.push(
      new Paragraph({
        children: [new TextRun({ text: senderName, bold: true })]
      })
    );

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    const slug = (bio.fullName || "cover-letter")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    Packer.toBlob(doc).then((blob) => {
      global.saveAs(blob, `${slug || "applicant"}-cover-letter.docx`);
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
        refreshIcons();
        return;
      }

      const tabBtn = e.target.closest("[data-studio-tab]");
      if (tabBtn) {
        studioUiState.activeTab = tabBtn.getAttribute("data-studio-tab");
        document.querySelectorAll("[data-studio-tab]").forEach((btn) => {
          btn.classList.toggle("is-active", btn === tabBtn);
        });
        document.querySelectorAll("[data-studio-panel]").forEach((panel) => {
          panel.hidden = panel.getAttribute("data-studio-panel") !== studioUiState.activeTab;
        });
        return;
      }

      if (e.target.closest("#btn-cl-toggle-preview")) {
        studioUiState.mobileClPreview = !studioUiState.mobileClPreview;
        renderCoverLetterFormAndPreview(APP().getState());
        return;
      }

      if (e.target.closest("#btn-studio-reset-profile")) {
        const confirmed = confirm(
          "Reset penyimpanan lokal di perangkat ini dan muat ulang data dari ./profile.txt?"
        );
        if (!confirmed) return;
        studioUiState.editingItemId = null;
        const result = await APP().resetToDefaultProfileTxt();
        setStudioFeedback("Data lokal di-reset dan dimuat ulang dari ./profile.txt.");
        renderStudioPage(result.state);
        return;
      }

      if (e.target.closest("#btn-save-bookmark")) {
        const inputEl = document.getElementById("bookmark-label-input");
        const created = APP().saveBookmark(inputEl ? inputEl.value : "");
        if (inputEl) inputEl.value = "";
        renderStudioBookmarksList();
        setStudioFeedback(`Bookmark "${created.label}" tersimpan di perangkat ini.`);
        return;
      }

      const applyBmBtn = e.target.closest("[data-apply-bookmark]");
      if (applyBmBtn) {
        const bmId = applyBmBtn.getAttribute("data-apply-bookmark");
        studioUiState.editingItemId = null;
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

      const editItemBtn = e.target.closest("[data-edit-item-id]");
      if (editItemBtn) {
        studioUiState.editingItemId = editItemBtn.getAttribute("data-edit-item-id");
        renderStudioGroupEditor(APP().getState());
        refreshIcons();
        const formBox = document.getElementById("studio-item-form-box");
        if (formBox) {
          formBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }

      if (e.target.closest("#btn-cancel-edit-item")) {
        studioUiState.editingItemId = null;
        renderStudioGroupEditor(APP().getState());
        refreshIcons();
        setStudioFeedback("Mode edit item dibatalkan.");
        return;
      }

      const moveBtn = e.target.closest("[data-move-dir]");
      if (moveBtn) {
        const dir = moveBtn.getAttribute("data-move-dir");
        const id = moveBtn.getAttribute("data-item-id");
        APP().moveSectionItem(studioUiState.activeGroup, id, dir);
        setStudioFeedback("Urutan item diperbarui.");
        return;
      }

      const delBtn = e.target.closest("[data-delete-item-id]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-delete-item-id");
        if (studioUiState.editingItemId === id) {
          studioUiState.editingItemId = null;
        }
        APP().removeSectionItem(studioUiState.activeGroup, id);
        setStudioFeedback("Item dihapus.");
      }
    });

    studioRoot.addEventListener("change", (e) => {
      if (e.target && e.target.id === "studio-mobile-group-select") {
        studioUiState.activeGroup = e.target.value;
        studioUiState.editingItemId = null;
        renderStudioGroupTabs(APP().getState());
        renderStudioGroupEditor(APP().getState());
        refreshIcons();
        return;
      }

      if (e.target && e.target.id === "studio-items-per-page") {
        APP().updateItemsPerPage(e.target.value);
        setStudioFeedback("Jumlah item per halaman diperbarui.");
        return;
      }

      const visCheckbox = e.target.closest("[data-vis-key]");
      if (visCheckbox) {
        const key = visCheckbox.getAttribute("data-vis-key");
        const target = visCheckbox.getAttribute("data-vis-target");
        APP().updateBiodataVisibility(key, target, visCheckbox.checked);
        setStudioFeedback("Visibilitas biodata diperbarui.");
        return;
      }

      if (e.target && e.target.id === "studio-section-icon-input") {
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
        renderCoverLetterFormAndPreview(APP().getState());
      }
    });

    studioRoot.addEventListener("submit", (e) => {
      if (e.target && e.target.id === "studio-bio-form") {
        e.preventDefault();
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

      if (e.target && e.target.id === "studio-add-item-form") {
        e.preventDefault();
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

        if (studioUiState.editingItemId) {
          const targetId = studioUiState.editingItemId;
          studioUiState.editingItemId = null;
          APP().updateSectionItem(groupKey, targetId, payload);
          setStudioFeedback("Perubahan item berhasil disimpan.");
        } else {
          APP().addSectionItem(groupKey, payload);
          e.target.reset();
          setStudioFeedback("Item baru ditambahkan dan tersimpan.");
        }
        return;
      }

      if (e.target && e.target.id === "cover-letter-form") {
        e.preventDefault();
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
        APP().exportTxt(APP().getState(), "profile.txt");
        setStudioFeedback("File backup profile.txt diunduh.");
      });
    }

    const inputImport = document.getElementById("input-import-txt");
    if (inputImport) {
      inputImport.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          studioUiState.editingItemId = null;
          await APP().importTxt(file);
          setStudioFeedback(`Data berhasil di-restore dari ${file.name}.`);
        } catch (err) {
          alert(err.message);
        } finally {
          e.target.value = "";
        }
      });
    }

    const btnShare = document.getElementById("btn-generate-share-link");
    const shareOutput = document.getElementById("share-link-output");
    if (btnShare) {
      btnShare.addEventListener("click", () => {
        try {
          const link = APP().generateShareLink(APP().getState(), "index.html");
          if (shareOutput) {
            shareOutput.value = link;
            shareOutput.select();
          }
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(link).catch(() => {});
          }
          setStudioFeedback("Shareable link (?data=...) dibuat dan disalin ke clipboard.");
        } catch (err) {
          alert(err.message);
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
      btnDocx.addEventListener("click", exportResumeDocx);
    }

    const btnClDocx = document.getElementById("btn-export-cl-docx");
    if (btnClDocx) {
      btnClDocx.addEventListener("click", exportCoverLetterDocx);
    }
  }

  function renderStudioPage(state) {
    bindStudioEvents();
    renderSharedLinkBanner(state);
    renderStudioStatusBar(state);
    renderStudioSettingsTable(state);
    renderStudioGroupTabs(state);
    renderStudioGroupEditor(state);
    renderStudioBookmarksList();
    renderResumePreview(state);
    renderCoverLetterFormAndPreview(state);
    refreshIcons();
  }

  // =========================================================================
  // INITIALIZATION
  // =========================================================================

  function renderByPage(state) {
    const pageType = document.body.getAttribute("data-page");
    if (pageType === "studio" || document.getElementById("studio-app")) {
      renderStudioPage(state);
    } else {
      renderIndexPage(state);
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

    const { state } = await APP().loadState();
    renderByPage(state);
  });
})(window);