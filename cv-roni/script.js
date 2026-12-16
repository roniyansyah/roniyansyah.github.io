/**
 * script.js - UI / DOM Controller & Event Binder
 * Menghubungkan ProfileApp (app.js) dengan index.html dan studio.html
 */

(function (global) {
  "use strict";

  const APP = () => global.ProfileApp;

  // =========================================================================
  // UTILITAS UI & KEAMANAN TEKS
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
    if (/^(https?:\/\/|mailto:|tel:|\/\/)/i.test(raw)) return raw;
    if (/^(\.\/|\.\.\/|\/|assets\/|images\/|data:image\/)/i.test(raw)) return raw;
    if (!/^[a-zA-Z0-9+.-]+:/.test(raw)) return raw;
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

  // =========================================================================
  // MOBILE MENU TOGGLE (DIPERTAHANKAN & DISINKRONKAN)
  // =========================================================================

  function toggleMenu(forceState = null) {
    const menuToggle = document.getElementById("menu-toggle");
    const mobileMenu = document.getElementById("mobile-menu");
    if (!menuToggle || !mobileMenu) return;

    const isCurrentlyOpen = mobileMenu.classList.contains("show");
    const shouldOpen = typeof forceState === "boolean" ? forceState : !isCurrentlyOpen;

    if (shouldOpen) {
      menuToggle.classList.add("active");
      menuToggle.setAttribute("aria-expanded", "true");
      mobileMenu.setAttribute("aria-hidden", "false");
      mobileMenu.style.display = "flex";
      setTimeout(() => {
        if (mobileMenu.classList.contains("show") || menuToggle.classList.contains("active")) {
          mobileMenu.classList.add("show");
        }
      }, 10);
      document.body.style.overflow = "hidden";
    } else {
      menuToggle.classList.remove("active");
      menuToggle.setAttribute("aria-expanded", "false");
      mobileMenu.setAttribute("aria-hidden", "true");
      mobileMenu.classList.remove("show");
      setTimeout(() => {
        if (!mobileMenu.classList.contains("show")) {
          mobileMenu.style.display = "none";
        }
      }, 300);
      document.body.style.overflow = "auto";
    }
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
  // RENDERER HALAMAN MY PROFILE (index.html) — 11 KELOMPOK
  // =========================================================================

  function renderProfileHero(state) {
    const bio = state.profile.bio.data || {};
    const displayName = APP().formatFullNameWithTitle(bio) || "Nama Lengkap Anda";
    const headline = bio.headline || "";
    const summary = bio.summary || "";

    const brandEl = document.getElementById("nav-brand");
    const initialsEl = document.getElementById("hero-initials");
    const nameEl = document.getElementById("hero-name");
    const headlineEl = document.getElementById("hero-headline");
    const summaryEl = document.getElementById("hero-summary");
    const footerEl = document.getElementById("footer-text");

    if (brandEl) brandEl.textContent = bio.nickName || bio.fullName || "Profile.";
    if (initialsEl) initialsEl.textContent = getInitials(bio.fullName || displayName);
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

  function renderSingleSectionHtml(sectionKey, state) {
    const sec = state.profile[sectionKey];
    const meta = APP().SECTION_META[sectionKey];
    if (!sec || !meta) return "";

    const iconName = sec.icon || meta.icon;
    const title = meta.title;

    // 1. BIO
    if (sectionKey === "bio") {
      const d = sec.data || {};
      const rows = [
        ["Full Name", APP().formatFullNameWithTitle(d)],
        ["Nick Name", d.nickName],
        ["Professional Title", d.professionalTitle ? `${d.professionalTitle} (${d.titlePosition === "prefix" ? "Awal Nama" : "Akhir Nama"})` : ""],
        ["City of Birth", d.cityOfBirth],
        ["Place of Birth", d.placeOfBirth],
        ["Date of Birth", d.dateOfBirth],
        ["Gender", d.gender],
        ["Religion", d.religion],
        ["Marital Status", d.maritalStatus],
        ["Nationality", d.nationality],
        ["Height / Weight", APP().formatHeightWeight(d)],
        ["Phone", d.phone],
        ["Email", d.email],
        ["Address", d.address],
        ["Last Education", d.lastEducation]
      ].filter(([, val]) => val && String(val).trim() !== "");

      return `
        <section id="sec-bio" class="section profile-group-section">
          <h2 class="section-title">${iconTag(iconName)}<span>${escapeHtml(title)}</span></h2>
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
        </section>
      `;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
    if (!items.length) {
      return `
        <section id="sec-${escapeHtml(sectionKey)}" class="section profile-group-section">
          <h2 class="section-title">${iconTag(iconName)}<span>${escapeHtml(title)}</span></h2>
          <p class="empty-note">Belum ada data pada bagian ${escapeHtml(title)}.</p>
        </section>
      `;
    }

    let bodyHtml = "";

    // 2. EDUCATION (Formal vs Informal)
    if (sectionKey === "education") {
      bodyHtml = `<div class="timeline">${items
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

    // 3. EXPERIENCE (role = Job Title)
    else if (sectionKey === "experience") {
      bodyHtml = `<div class="timeline">${items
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

    // 4. SKILL
    else if (sectionKey === "skill") {
      bodyHtml = `<div class="skills-grid">${items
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

    // 5. ACHIEVEMENT (dengan credentialId & newsUrl)
    else if (sectionKey === "achievement") {
      bodyHtml = `<div class="card-list">${items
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

    // 6. COURSE & TRAINING
    else if (sectionKey === "courseTraining") {
      bodyHtml = `<div class="card-list">${items
        .map((crs) => `
          <article class="list-card">
            <h3>${escapeHtml(crs.title || "")}</h3>
            <div class="item-meta">
              ${crs.organizer ? `<span>${escapeHtml(crs.organizer)}</span>` : ""}
              ${crs.year ? `<span>${escapeHtml(crs.year)}</span>` : ""}
              ${crs.credentialId ? `<span>ID: ${escapeHtml(crs.credentialId)}</span>` : ""}
            </div>
            ${crs.note ? `<p class="item-desc">${escapeHtml(crs.note)}</p>` : ""}
          </article>
        `)
        .join("")}</div>`;
    }

    // 7. LANGUAGE
    else if (sectionKey === "language") {
      bodyHtml = `<div class="language-grid">${items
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

    // 8. ORGANIZATION (memakai period)
    else if (sectionKey === "organization") {
      bodyHtml = `<div class="timeline">${items
        .map((org) => `
          <article class="timeline-item">
            <h3>${escapeHtml(org.organizationName || "")}</h3>
            <div class="item-meta">
              ${org.role ? `<strong>${escapeHtml(org.role)}</strong>` : ""}
              ${org.period ? `<span>${escapeHtml(org.period)}</span>` : ""}
            </div>
            ${org.description ? `<p class="item-desc">${escapeHtml(org.description)}</p>` : ""}
          </article>
        `)
        .join("")}</div>`;
    }

    // 9. PROJECT
    else if (sectionKey === "project") {
      const techList = (t) =>
        Array.isArray(t)
          ? t
          : String(t || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

      bodyHtml = `<div class="projects-grid">${items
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

    // 10. INTEREST
    else if (sectionKey === "interest") {
      bodyHtml = `<div class="interests-list">${items
        .map((intr) => `
          <div class="interest-chip">
            <strong>${escapeHtml(intr.name || "")}</strong>
            ${intr.note ? `<span>${escapeHtml(intr.note)}</span>` : ""}
          </div>
        `)
        .join("")}</div>`;
    }

    // 11. SOCIAL MEDIA
    else if (sectionKey === "socialMedia") {
      bodyHtml = `<div class="social-grid">${items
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

    return `
      <section id="sec-${escapeHtml(sectionKey)}" class="section profile-group-section">
        <h2 class="section-title">${iconTag(iconName)}<span>${escapeHtml(title)}</span></h2>
        ${bodyHtml}
      </section>
    `;
  }

  function renderProfileSections(state) {
    const container = document.getElementById("profile-sections-container");
    if (!container) return;

    const order = [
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

    container.innerHTML = order.map((key) => renderSingleSectionHtml(key, state)).join("");
  }

  function renderIndexPage(state) {
    renderSharedLinkBanner(state);
    renderProfileHero(state);
    renderProfileBiodata(state);
    renderProfileSections(state);
    refreshIcons();
  }

  // =========================================================================
  // CONTROLLER & RENDERER STUDIO (studio.html)
  // =========================================================================

  const studioUiState = {
    activeTab: "edit", // "edit" | "resume" | "coverLetter"
    activeGroup: "bio", // salah satu dari 11 kelompok
    resumeTemplate: "clean-modern", // "clean-modern" | "classic-formal" | "compact"
    coverLetterTemplate: "formal-standard" // "formal-standard" | "modern-clean"
  };

  function renderStudioSettingsTable(state) {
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

  function renderStudioGroupTabs(state) {
    const tabsContainer = document.getElementById("studio-group-tabs");
    if (!tabsContainer) return;

    const keys = [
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

    tabsContainer.innerHTML = keys
      .map((key) => {
        const meta = APP().SECTION_META[key];
        const secIcon = state.profile[key]?.icon || meta.icon;
        const isActive = studioUiState.activeGroup === key;
        return `
          <button
            type="button"
            class="studio-group-btn ${isActive ? "is-active" : ""}"
            data-group-tab="${escapeHtml(key)}"
          >
            ${iconTag(secIcon)}
            <span>${escapeHtml(meta.title)}</span>
          </button>
        `;
      })
      .join("");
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
          <h3>${iconTag(sec.icon || meta.icon)} <span>Edit Bio</span></h3>
        </div>
        ${iconControlHtml}
        <form id="studio-bio-form" class="studio-form-grid">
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
          <label class="full-span">
            Signature (URL / Path Repo / Data-URL — khusus Job Application Letter)
            <input type="text" name="signature" value="${escapeHtml(b.signature)}" placeholder="./assets/signature.png atau URL gambar" />
          </label>
          <div class="full-span form-actions">
            <button type="submit" class="btn-primary">Simpan Bio</button>
          </div>
        </form>
      `;
      return;
    }

    const items = Array.isArray(sec.items) ? sec.items : [];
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
        <h4>Tambah Item ${escapeHtml(meta.title)}</h4>
        ${renderAddItemFormHtml(groupKey)}
      </div>
    `;
  }

  function renderAddItemFormHtml(groupKey) {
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Education</button></div>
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Experience</button></div>
          </form>
        `;
      case "skill":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Skill Name <input type="text" name="name" required /></label>
            <label>Category <input type="text" name="category" placeholder="Hard Skill / Soft Skill" /></label>
            <label>Level <input type="text" name="level" placeholder="Beginner / Intermediate / Advanced" /></label>
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Skill</button></div>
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Achievement</button></div>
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Course &amp; Training</button></div>
          </form>
        `;
      case "language":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Language <input type="text" name="language" required placeholder="misal: English, Japanese" /></label>
            <label>Proficiency Level <input type="text" name="proficiency" placeholder="Native / Fluent / CEFR B2" /></label>
            <label>Language Test <input type="text" name="testName" placeholder="TOEFL ITP / IELTS / JLPT" /></label>
            <label>Test Score <input type="text" name="testScore" placeholder="misal: 565 atau 7.5" /></label>
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Language</button></div>
          </form>
        `;
      case "organization":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Organization Name <input type="text" name="organizationName" required /></label>
            <label>Role / Position <input type="text" name="role" /></label>
            <label>Period <input type="text" name="period" placeholder="misal: 2019 - 2021" /></label>
            <label class="full-span">Description <textarea name="description" rows="2"></textarea></label>
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Organization</button></div>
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Project</button></div>
          </form>
        `;
      case "interest":
        return `
          <form id="studio-add-item-form" class="studio-form-grid">
            <label>Interest <input type="text" name="name" required /></label>
            <label>Note <input type="text" name="note" /></label>
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Interest</button></div>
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
            <div class="full-span form-actions"><button type="submit" class="btn-primary">+ Tambah Social Media</button></div>
          </form>
        `;
      default:
        return "";
    }
  }

  function renderResumePreview(state) {
    const previewEl = document.getElementById("resume-preview-area");
    if (!previewEl) return;

    const bio = state.profile.bio.data || {};
    const fullNameDisplay = APP().formatFullNameWithTitle(bio) || "Nama Lengkap";
    const biodataItems = APP().getFilteredBiodata("profileResume", state).filter((x) => x.value);

    const biodataHtml = biodataItems.length
      ? `<ul class="doc-bio-list">${biodataItems
          .map((d) => `<li><strong>${escapeHtml(d.label)}:</strong> ${escapeHtml(d.value)}</li>`)
          .join("")}</ul>`
      : "";

    const expItems = state.profile.experience?.items || [];
    const eduItems = state.profile.education?.items || [];
    const skillItems = state.profile.skill?.items || [];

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
                (e) => `<div class="doc-entry"><strong>${escapeHtml(e.role || "")}</strong> — <span>${escapeHtml(e.company || "")}</span> (${escapeHtml([e.startDate, e.isCurrent ? "Present" : e.endDate].filter(Boolean).join(" - "))})<p>${escapeHtml(e.description || "")}</p></div>`
              )
              .join("")}</section>`
          : ""
      }
      ${
        eduItems.length
          ? `<section class="doc-block"><h3>Education</h3>${eduItems
              .map((ed) => {
                const isFormal = ed.type !== "informal";
                return `<div class="doc-entry"><strong>${escapeHtml(ed.schoolOrCampus || "")}</strong> ${isFormal && ed.department ? `— <span>${escapeHtml(ed.department)}</span>` : ""} (${escapeHtml([ed.entryYear, ed.graduationYear].filter(Boolean).join(" - "))})${isFormal && ed.score ? ` • Skor: ${escapeHtml(ed.score)}` : ""}${ed.note ? `<p>${escapeHtml(ed.note)}</p>` : ""}</div>`;
              })
              .join("")}</section>`
          : ""
      }
      ${
        skillItems.length
          ? `<section class="doc-block"><h3>Skills</h3><p>${skillItems.map((s) => escapeHtml(s.name || "")).filter(Boolean).join(" • ")}</p></section>`
          : ""
      }
    `;
  }

  function renderCoverLetterFormAndPreview(state) {
    const cl = state.coverLetter || {};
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

    const previewEl = document.getElementById("cover-letter-preview-area");
    if (!previewEl) return;

    const safeSigUrl = sanitizeUrl(bio.signature);
    const showSignature = (cl.includeSignature !== false) && Boolean(safeSigUrl);
    const bodyParagraphs = String(cl.body || "")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    previewEl.className = `doc-preview doc-cover-letter template-${studioUiState.coverLetterTemplate}`;
    previewEl.innerHTML = `
      <div class="cl-meta-top">
        ${cl.date ? `<p class="cl-date">${escapeHtml(cl.date)}</p>` : ""}
        <p>Kepada Yth.<br/><strong>${escapeHtml(cl.recipient || "HRD / Recruiter")}</strong></p>
        ${cl.company ? `<p><strong>${escapeHtml(cl.company)}</strong>${cl.companyAddress ? `<br/>${escapeHtml(cl.companyAddress)}` : ""}</p>` : ""}
        ${cl.position ? `<p class="cl-subject"><strong>Perihal:</strong> Lamaran Posisi ${escapeHtml(cl.position)}</p>` : ""}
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
      alert("Library docx.js atau FileSaver.js belum termuat.");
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

    const biodata = APP().getFilteredBiodata("profileResume", state).filter((x) => x.value);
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

    const doc = new Document({
      sections: [{ properties: {}, children }]
    });

    Packer.toBlob(doc).then((blob) => {
      global.saveAs(blob, "profile-resume.docx");
    });
  }

  function bindStudioEvents() {
    const studioRoot = document.getElementById("studio-app");
    if (!studioRoot || studioRoot.dataset.bound) return;
    studioRoot.dataset.bound = "1";

    studioRoot.addEventListener("click", (e) => {
      const groupBtn = e.target.closest("[data-group-tab]");
      if (groupBtn) {
        studioUiState.activeGroup = groupBtn.getAttribute("data-group-tab");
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

      const moveBtn = e.target.closest("[data-move-dir]");
      if (moveBtn) {
        const dir = moveBtn.getAttribute("data-move-dir");
        const id = moveBtn.getAttribute("data-item-id");
        APP().moveSectionItem(studioUiState.activeGroup, id, dir);
        return;
      }

      const delBtn = e.target.closest("[data-delete-item-id]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-delete-item-id");
        APP().removeSectionItem(studioUiState.activeGroup, id);
      }
    });

    studioRoot.addEventListener("change", (e) => {
      const visCheckbox = e.target.closest("[data-vis-key]");
      if (visCheckbox) {
        const key = visCheckbox.getAttribute("data-vis-key");
        const target = visCheckbox.getAttribute("data-vis-target");
        APP().updateBiodataVisibility(key, target, visCheckbox.checked);
        return;
      }

      if (e.target && e.target.id === "studio-section-icon-input") {
        APP().updateSectionIcon(studioUiState.activeGroup, e.target.value);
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
          signature: fd.get("signature") || ""
        });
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
        APP().addSectionItem(groupKey, payload);
        e.target.reset();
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
      }
    });

    const btnExport = document.getElementById("btn-export-txt");
    if (btnExport) {
      btnExport.addEventListener("click", () => APP().exportTxt(APP().getState(), "profile.txt"));
    }

    const inputImport = document.getElementById("input-import-txt");
    if (inputImport) {
      inputImport.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          await APP().importTxt(file);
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
        } catch (err) {
          alert(err.message);
        }
      });
    }

    const btnPrint = document.getElementById("btn-print-pdf");
    if (btnPrint) {
      btnPrint.addEventListener("click", () => global.print());
    }

    const btnDocx = document.getElementById("btn-export-docx");
    if (btnDocx) {
      btnDocx.addEventListener("click", exportDocxDocument);
    }
  }

  function renderStudioPage(state) {
    bindStudioEvents();
    renderSharedLinkBanner(state);
    renderStudioSettingsTable(state);
    renderStudioGroupTabs(state);
    renderStudioGroupEditor(state);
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