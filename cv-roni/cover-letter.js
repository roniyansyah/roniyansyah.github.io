
(function (global) {
  "use strict";

  // =========================================================================
  // COVER LETTER STUDIO MODULE (cover-letter.js)
  // Modular controller, A4 sheet preview & pagination, PDF/DOCX export,
  // plus developer-extensible registries for Templates and Draft Presets.
  //
  // DEVELOPER EXTENSION GUIDE:
  // 1. Tambah Template baru: panggil `CoverLetterStudio.registerTemplate({...})`
  //    atau tambahkan entri baru pada array `COVER_LETTER_TEMPLATES` di bawah.
  // 2. Tambah Preset Draf baru: panggil `CoverLetterStudio.registerPreset({...})`
  //    atau tambahkan entri baru pada array `COVER_LETTER_PRESETS` di bawah.
  // =========================================================================

  const A4_WIDTH_PX = 794;
  const A4_HEIGHT_PX = 1123;
  const A4_MM_TO_PX = 96 / 25.4;
  const A4_MARGIN_TOP_MM = 15;
  const A4_MARGIN_RIGHT_MM = 18;
  const A4_MARGIN_BOTTOM_MM = 15;
  const A4_MARGIN_LEFT_MM = 18;

  const S = () => global.StudioShared || {};
  const APP = () => (S().APP ? S().APP() : global.ProfileApp);
  const escapeHtml = (v) =>
    typeof S().escapeHtml === "function"
      ? S().escapeHtml(v)
      : String(v ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
  const sanitizeUrl = (u) =>
    typeof S().sanitizeUrl === "function" ? S().sanitizeUrl(u) : String(u || "").trim();
  const refreshIcons = (root) => {
    if (typeof S().refreshIcons === "function") S().refreshIcons(root);
  };
  const iconTag = (name, cls = "ui-icon") =>
    typeof S().iconTag === "function" ? S().iconTag(name, cls) : "";
  const showToast = (msg, isErr = false) => {
    if (typeof S().showToast === "function") S().showToast(msg, isErr);
  };
  const delayMs = (ms) =>
    typeof S().delayMs === "function" ? S().delayMs(ms) : new Promise((r) => setTimeout(r, ms));
  const formatDocumentDate = (iso, lang) =>
    typeof S().formatDocumentDate === "function" ? S().formatDocumentDate(iso, lang) : String(iso || "");
  const applyPlaceholders = (text, cl) =>
    typeof S().applyPlaceholders === "function"
      ? S().applyPlaceholders(text, cl)
      : String(text || "")
          .replace(/\{\{\s*(?:company|institution)\s*\}\}/gi, String(cl?.company || ""))
          .replace(/\{\{\s*(?:position|program|target)\s*\}\}/gi, String(cl?.position || ""))
          .replace(/\{\{\s*recipient\s*\}\}/gi, String(cl?.recipient || ""));

  // =========================================================================
  // 1. DEVELOPER REGISTRY: TEMPLATES
  // =========================================================================

  const COVER_LETTER_TEMPLATES = [
    {
      id: "formal-standard",
      label: "Formal Standard (ATS)",
      badge: "Korporat & ATS",
      suitableFor: "Kerja • Perusahaan / Instansi Formal",
      description:
        "Surat bisnis klasik dengan tipografi serif, tanggal rata kanan, dan struktur bersih agar mudah dipindai rekruter maupun sistem ATS.",
      features: [
        "Kop teks ringkas (nama, headline, dan kontak satu baris)",
        "Tanggal rata kanan bergaya surat lamaran resmi",
        "Tanpa foto agar format dokumen murni fokus pada teks"
      ],
      supportsPhoto: false,
      headerLayout: "classic",
      cssClass: "template-formal-standard",
      docxFont: "Georgia",
      dateAlignRight: true,
      accentHeaderBorder: false
    },
    {
      id: "modern-clean",
      label: "Modern Clean",
      badge: "Modern & Visual",
      suitableFor: "Kerja • Startup / Teknologi / Kreatif",
      description:
        "Kop surat beraksen warna tema dengan dukungan foto profil opsional dari Biodata serta blok tujuan surat beraksen.",
      features: [
        "Mendukung Foto Profil opsional (mengikuti Visibilitas Cover Letter)",
        "Garis aksen tema pada kop surat & blok penerima",
        "Tipografi sans-serif modern yang lega di mata"
      ],
      supportsPhoto: true,
      headerLayout: "modern",
      cssClass: "template-modern-clean",
      docxFont: "Calibri",
      dateAlignRight: false,
      accentHeaderBorder: true
    },
    {
      id: "academic-classic",
      label: "Academic Classic",
      badge: "Beasiswa & Riset",
      suitableFor: "Akademik • Beasiswa / S2-S3 / Dosen & Lab",
      description:
        "Tata letak korespondensi akademik dengan kop terpusat, garis pemisah ganda khas universitas, dan ritme paragraf nyaman dibaca reviewer.",
      features: [
        "Kop identitas terpusat cocok untuk Motivation Letter / SoP",
        "Menampilkan latar akademik & kontak dalam satu baris rapi",
        "Pemisah horizontal klasik antara tujuan surat dan isi narasi"
      ],
      supportsPhoto: false,
      headerLayout: "academic",
      cssClass: "template-academic-classic",
      docxFont: "Georgia",
      dateAlignRight: false,
      accentHeaderBorder: false
    },
    {
      id: "executive-minimal",
      label: "Executive Minimal",
      badge: "Ringkas & Tegas",
      suitableFor: "Kerja / Akademik • Berpengalaman & Senior",
      description:
        "Desain editorial minimalis dengan pemisahan header kiri-kanan antara identitas pengirim dan daftar kontak tanpa bingkai dekoratif.",
      features: [
        "Header dua sisi (Nama & peran di kiri, kontak di kanan)",
        "Blok perihal tegas yang langsung menyorot posisi/program",
        "Cocok untuk kandidat berpengalaman, manajerial, atau spesialis"
      ],
      supportsPhoto: false,
      headerLayout: "minimal",
      cssClass: "template-executive-minimal",
      docxFont: "Calibri",
      dateAlignRight: false,
      accentHeaderBorder: false
    }
  ];

  // =========================================================================
  // 2. DEVELOPER REGISTRY: CONTEXTUAL DRAFT PRESETS (2x2x2 + EXTENSIBLE)
  // =========================================================================

  const COVER_LETTER_PRESETS = [
    // --- BAHASA INDONESIA | KERJA ---
    {
      id: "id-work-fresh",
      lang: "id",
      purpose: "work",
      experienceLevel: "fresh-graduate",
      title: "Lamaran Kerja — Fresh Graduate",
      shortLabel: "Kerja • Fresh Graduate",
      summary: "Format resmi Indonesia yang menonjolkan proyek kuliah, magang, dan kesiapan belajar cepat.",
      body:
        "Dengan hormat,\n\nSehubungan dengan informasi lowongan posisi {{position}} di {{company}}, saya yang bertanda tangan di bawah ini mengajukan permohonan untuk dapat bergabung dan berkontribusi pada posisi tersebut.\n\nSebagai lulusan baru yang memiliki fondasi kuat di bidang terkait serta pengalaman proyek dan magang yang relevan, saya terbiasa menyelesaikan masalah secara terstruktur, cepat beradaptasi dengan teknologi maupun alur kerja baru, dan mampu berkolaborasi lintas tim. Sebagai bahan pertimbangan, bersama surat ini saya lampirkan daftar riwayat hidup (CV/Resume) beserta dokumen pendukung lainnya.\n\nDemikian surat lamaran kerja ini saya sampaikan. Besar harapan saya untuk dapat berdiskusi lebih lanjut pada tahap wawancara. Atas perhatian dan kesempatan yang Bapak/Ibu {{recipient}} berikan, saya ucapkan terima kasih."
    },
    {
      id: "id-work-exp",
      lang: "id",
      purpose: "work",
      experienceLevel: "experienced",
      title: "Lamaran Kerja — Berpengalaman",
      shortLabel: "Kerja • Berpengalaman",
      summary: "Format resmi Indonesia yang menekankan rekam jejak profesional dan dampak terukur.",
      body:
        "Dengan hormat,\n\nMelalui surat ini, saya yang bertanda tangan di bawah ini bermaksud mengajukan lamaran pekerjaan untuk posisi {{position}} di {{company}}.\n\nDengan pengalaman profesional dalam merancang, mengeksekusi, dan meningkatkan kualitas solusi di proyek nyata, saya terbiasa mengelola tanggung jawab lintas fungsi serta menghasilkan capaian kerja yang terukur. Rincian pengalaman kerja, proyek strategis, dan kompetensi teknis telah saya cantumkan pada CV/Resume terlampir sebagai bahan pertimbangan.\n\nDemikian surat lamaran kerja ini saya sampaikan. Saya berharap memperoleh kesempatan untuk berdiskusi mengenai kontribusi yang dapat saya berikan pada tahap wawancara. Atas waktu dan perhatian Bapak/Ibu {{recipient}}, saya ucapkan terima kasih."
    },
    // --- BAHASA INDONESIA | AKADEMIK ---
    {
      id: "id-academic-fresh",
      lang: "id",
      purpose: "academic",
      experienceLevel: "fresh-graduate",
      title: "Aplikasi Akademik / Beasiswa — Mahasiswa & Fresh Graduate",
      shortLabel: "Akademik • Fresh Graduate",
      summary: "Format resmi Indonesia untuk permohonan beasiswa, studi lanjut, atau asisten riset.",
      body:
        "Dengan hormat,\n\nMelalui surat permohonan ini, saya yang bertanda tangan di bawah ini mengajukan pendaftaran untuk {{position}} di {{company}}.\n\nKetertarikan saya terhadap bidang ini tumbuh kuat selama menempuh studi melalui tugas akhir, keterlibatan riset, dan berbagai proyek akademik. Saya memilih {{company}} karena keunggulan kurikulum serta ekosistem pembimbingan yang selaras dengan rencana pengembangan studi dan riset saya ke depan. Sebagai kelengkapan administrasi, saya sertakan CV akademik beserta berkas pendukung terkait.\n\nDemikian surat permohonan ini saya ajukan. Besar harapan saya dapat mengikuti tahap seleksi berikutnya. Atas perhatian dan pertimbangan {{recipient}}, saya ucapkan terima kasih."
    },
    {
      id: "id-academic-exp",
      lang: "id",
      purpose: "academic",
      experienceLevel: "experienced",
      title: "Aplikasi Akademik / Riset — Berpengalaman",
      shortLabel: "Akademik • Berpengalaman",
      summary: "Format resmi Indonesia yang memadukan rekam jejak riset, publikasi, dan rencana kontribusi.",
      body:
        "Dengan hormat,\n\nMelalui surat ini, saya yang bertanda tangan di bawah ini menyampaikan permohonan untuk bergabung pada {{position}} di {{company}}.\n\nBerbekal pengalaman praktis serta keterlibatan dalam penelitian dan penulisan ilmiah, saya bermaksud memperdalam kontribusi metodologis maupun aplikatif bersama kelompok kajian di {{company}}. Riwayat riset, publikasi ilmiah, dan kompetensi utama turut saya sertakan pada CV akademik terlampir.\n\nDemikian surat permohonan ini saya buat dengan sebenar-benarnya. Saya menyambut baik kesempatan untuk memaparkan rencana riset saya lebih lanjut. Terima kasih atas waktu dan pertimbangan {{recipient}}."
    },
    // --- ENGLISH | WORK ---
    {
      id: "en-work-fresh",
      lang: "en",
      purpose: "work",
      experienceLevel: "fresh-graduate",
      title: "Job Application — Fresh Graduate",
      shortLabel: "Work • Fresh Graduate",
      summary: "Highlights academic foundation, internships/projects, and eagerness to grow.",
      body:
        "Dear {{recipient}},\n\nI am writing to express my strong interest in the {{position}} opportunity at {{company}}. As a recent graduate with hands-on academic projects, internship experience, and a solid technical foundation, I am eager to bring fresh energy and disciplined execution to your team.\n\nThrough my coursework and collaborative projects, I developed practical problem-solving skills, adaptability, and a habit of delivering reliable results on schedule. My attached resume provides further detail on my projects, skills, and achievements.\n\nI would welcome the chance to discuss how my background and enthusiasm align with {{company}}'s needs. Thank you for your time and consideration."
    },
    {
      id: "en-work-exp",
      lang: "en",
      purpose: "work",
      experienceLevel: "experienced",
      title: "Job Application — Experienced Professional",
      shortLabel: "Work • Experienced",
      summary: "Emphasizes proven delivery, domain expertise, and measurable business impact.",
      body:
        "Dear {{recipient}},\n\nI am excited to apply for the {{position}} role at {{company}}. With proven industry experience delivering high-impact initiatives and collaborating across cross-functional teams, I am confident in my ability to create immediate value for {{company}}.\n\nIn my previous roles, I have consistently driven measurable outcomes—improving workflows, solving complex technical or operational challenges, and maintaining high quality standards. Please find my attached resume detailing my career track record, key projects, and competencies.\n\nI would welcome the opportunity to discuss how my expertise supports {{company}}'s upcoming priorities. Thank you for your time and consideration."
    },
    // --- ENGLISH | ACADEMIC ---
    {
      id: "en-academic-fresh",
      lang: "en",
      purpose: "academic",
      experienceLevel: "fresh-graduate",
      title: "Academic / Scholarship Application — Early Career",
      shortLabel: "Academic • Fresh Graduate",
      summary: "Focuses on study motivation, research curiosity, and academic preparedness.",
      body:
        "Dear {{recipient}},\n\nI am pleased to submit my application for {{position}} at {{company}}. My motivation to pursue advanced study in this field stems from my undergraduate research, independent projects, and strong desire to contribute rigorous inquiry to pressing real-world questions.\n\n{{company}} stands out for its distinguished faculty, interdisciplinary research environment, and alignment with my academic goals. Enclosed is my academic CV outlining my educational background, projects, and relevant achievements.\n\nThank you very much for considering my application, and I look forward to the opportunity to contribute to {{company}}."
    },
    {
      id: "en-academic-exp",
      lang: "en",
      purpose: "academic",
      experienceLevel: "experienced",
      title: "Academic / Research Application — Experienced",
      shortLabel: "Academic • Experienced",
      summary: "Connects prior research/professional practice, publications, and future agenda.",
      body:
        "Dear {{recipient}},\n\nI am writing to apply for {{position}} at {{company}}. Combining hands-on professional practice with prior research and scholarly contributions, I aim to investigate impactful methodologies and collaborate closely with researchers at {{company}}.\n\nMy background leading complex projects, publishing/presenting findings, and mentoring peers has prepared me to thrive in an intensive academic and research setting. My attached CV details my publications, experience, and technical capabilities.\n\nI would be honored to discuss my proposed research direction and potential fit with your group. Thank you sincerely for your consideration."
    }
  ];

  const runtimeState = {
    lastRenderedCl: null,
    lastLayoutMeta: null,
    resizeObserverBound: false,
    pendingLangSuggestion: null, // { targetLang, preset, reasonText }
    isGeneratingPdf: false
  };

  function registerTemplate(spec) {
    if (!spec || !spec.id) return false;
    const id = String(spec.id).trim();
    if (!id) return false;
    const normalized = {
      supportsPhoto: false,
      headerLayout: "classic",
      cssClass: `template-${id}`,
      docxFont: "Georgia",
      dateAlignRight: false,
      accentHeaderBorder: false,
      features: [],
      ...spec,
      id
    };
    const idx = COVER_LETTER_TEMPLATES.findIndex((t) => t.id === id);
    if (idx !== -1) {
      COVER_LETTER_TEMPLATES[idx] = normalized;
    } else {
      COVER_LETTER_TEMPLATES.push(normalized);
    }
    return true;
  }

  function registerPreset(spec) {
    if (!spec || !spec.id) return false;
    const id = String(spec.id).trim();
    if (!id) return false;
    const normalized = {
      lang: spec.lang === "en" ? "en" : "id",
      purpose: spec.purpose === "academic" ? "academic" : "work",
      experienceLevel: spec.experienceLevel === "fresh-graduate" ? "fresh-graduate" : "experienced",
      title: String(spec.title || id),
      shortLabel: String(spec.shortLabel || spec.title || id),
      summary: String(spec.summary || ""),
      body: String(spec.body || ""),
      ...spec,
      id
    };
    const idx = COVER_LETTER_PRESETS.findIndex((p) => p.id === id);
    if (idx !== -1) {
      COVER_LETTER_PRESETS[idx] = normalized;
    } else {
      COVER_LETTER_PRESETS.push(normalized);
    }
    return true;
  }

  function hasTemplate(id) {
    return COVER_LETTER_TEMPLATES.some((t) => t.id === String(id || "").trim());
  }

  function getTemplateMeta(id) {
    const clean = String(id || "").trim();
    return COVER_LETTER_TEMPLATES.find((t) => t.id === clean) || COVER_LETTER_TEMPLATES[0];
  }

  // =========================================================================
  // 3. CONTEXTUAL METADATA (PURPOSE × EXPERIENCE × LANGUAGE)
  // =========================================================================

  function normalizePurpose(val) {
    return val === "academic" ? "academic" : "work";
  }

  function normalizeExperienceLevel(val) {
    return val === "fresh-graduate" ? "fresh-graduate" : "experienced";
  }

  function getActiveCoverLetterLang(state) {
    const savedClLang =
      state?.settings?.coverLetterLang === "en" || state?.settings?.coverLetterLang === "id"
        ? state.settings.coverLetterLang
        : state?.settings?.documentLang === "en"
          ? "en"
          : "id";
    if (APP() && APP().getSourceType() === "url" && typeof S().getUiCoverLetterLang === "function") {
      return S().getUiCoverLetterLang() || savedClLang;
    }
    return savedClLang;
  }

  function getActiveCoverLetterTemplate(state) {
    const savedTmpl = state?.settings?.coverLetterTemplate || "formal-standard";
    const candidate =
      APP() && APP().getSourceType() === "url" && typeof S().getUiCoverLetterTemplate === "function"
        ? S().getUiCoverLetterTemplate() || savedTmpl
        : savedTmpl;
    return hasTemplate(candidate) ? candidate : "formal-standard";
  }

  function getContextMeta(purpose = "work", experienceLevel = "experienced", lang = "id") {
    const p = normalizePurpose(purpose);
    const exp = normalizeExperienceLevel(experienceLevel);
    const l = lang === "en" ? "en" : "id";

    if (p === "academic") {
      return {
        purpose: p,
        experienceLevel: exp,
        lang: l,
        purposeLabel: l === "en" ? "Academic / Scholarship" : "Akademik / Beasiswa",
        experienceLabel:
          exp === "fresh-graduate"
            ? l === "en"
              ? "Student / Fresh Graduate"
              : "Mahasiswa / Fresh Graduate"
            : l === "en"
              ? "Experienced / Researcher"
              : "Berpengalaman / Peneliti",
        recipientLabel: l === "en" ? "Committee / Supervisor" : "Komite / Dosen Pembimbing",
        recipientPlaceholder:
          l === "en"
            ? "Admissions Committee / Prof. Dr. Jane Doe"
            : "Komite Seleksi Beasiswa / Prof. Dr. Budi",
        recipientFallback: l === "en" ? "Admissions / Scholarship Committee" : "Komite Seleksi / Dosen Pembimbing",
        companyLabel: l === "en" ? "University / Institution / Lab" : "Universitas / Lembaga / Lab",
        companyPlaceholder:
          l === "en" ? "University / Research Institute" : "Institut Teknologi Bandung / Lembaga Riset",
        positionLabel: l === "en" ? "Program / Scholarship / Track" : "Program / Beasiswa / Topik Riset",
        positionPlaceholder:
          exp === "fresh-graduate"
            ? l === "en"
              ? "MSc Computer Science / Research Intern"
              : "Beasiswa Magister (S2) / Asisten Peneliti"
            : l === "en"
              ? "PhD Candidate / Visiting Researcher"
              : "Program Doktoral (S3) / Peneliti Utama",
        addressLabel: l === "en" ? "Campus / Institution Address" : "Alamat Kampus / Lembaga",
        addressPlaceholder:
          l === "en" ? "Campus Street No. 10, City" : "Jl. Ganesha No. 10, Bandung",
        subjectPrefix: l === "en" ? "Academic Application:" : "Permohonan Akademik —",
        defaultSubjectNoPos: l === "en" ? "Academic / Scholarship Application" : "Permohonan Akademik / Beasiswa",
        toPrefix: l === "en" ? "To:" : "Yth.",
        subjectLabel: l === "en" ? "Subject:" : "Perihal",
        attachmentLabel: l === "en" ? "Enclosure:" : "Lampiran",
        placeFallback: l === "en" ? "" : "di Tempat",
        signoff: l === "en" ? "Sincerely," : "Hormat saya,",
        senderFallback: l === "en" ? "Applicant Name" : "Nama Pemohon",
        tokenHints: {
          recipient: l === "en" ? "Committee / Prof" : "Komite / Dosen",
          company: l === "en" ? "University / Institution" : "Universitas / Lembaga",
          position: l === "en" ? "Program / Scholarship" : "Program / Beasiswa"
        }
      };
    }

    return {
      purpose: p,
      experienceLevel: exp,
      lang: l,
      purposeLabel: l === "en" ? "Work / Career" : "Kerja / Karier",
      experienceLabel:
        exp === "fresh-graduate"
          ? "Fresh Graduate"
          : l === "en"
            ? "Experienced"
            : "Berpengalaman",
      recipientLabel: l === "en" ? "Recipient / Hiring Manager" : "Penerima / HRD",
      recipientPlaceholder:
        l === "en" ? "Hiring Manager / Recruitment Team" : "HRD / Manajer Rekrutmen",
      recipientFallback: l === "en" ? "Hiring Manager" : "HRD / Tim Rekrutmen",
      companyLabel: l === "en" ? "Company / Organization" : "Nama Perusahaan / Instansi",
      companyPlaceholder: l === "en" ? "Acme Technology Corp" : "PT Contoh Nusantara",
      positionLabel: l === "en" ? "Target Position" : "Posisi Dilamar",
      positionPlaceholder:
        exp === "fresh-graduate"
          ? l === "en"
            ? "Junior Frontend Developer / Intern"
            : "Junior Frontend Developer / Management Trainee"
          : l === "en"
            ? "Senior Software Engineer"
            : "Senior Frontend Engineer",
      addressLabel: l === "en" ? "Company Address" : "Alamat Perusahaan",
      addressPlaceholder:
        l === "en" ? "100 Market St, Business District" : "Jl. Sudirman No. 10, Jakarta",
      subjectPrefix: l === "en" ? "Application for" : "Lamaran Pekerjaan —",
      defaultSubjectNoPos: l === "en" ? "Job Application" : "Lamaran Pekerjaan",
      toPrefix: l === "en" ? "To:" : "Yth.",
      subjectLabel: l === "en" ? "Subject:" : "Perihal",
      attachmentLabel: l === "en" ? "Enclosure:" : "Lampiran",
      placeFallback: l === "en" ? "" : "di Tempat",
      signoff: l === "en" ? "Sincerely," : "Hormat saya,",
      senderFallback: l === "en" ? "Applicant Name" : "Nama Pelamar",
      tokenHints: {
        recipient: l === "en" ? "Hiring Manager" : "Penerima / HRD",
        company: l === "en" ? "Company" : "Perusahaan",
        position: l === "en" ? "Position" : "Posisi"
      }
    };
  }

  function getPresetsForContext({ lang = "id", purpose = "work", experienceLevel = "experienced" } = {}) {
    const l = lang === "en" ? "en" : "id";
    const p = normalizePurpose(purpose);
    const exp = normalizeExperienceLevel(experienceLevel);

    const exact = COVER_LETTER_PRESETS.filter(
      (item) => item.lang === l && item.purpose === p && item.experienceLevel === exp
    );
    const sameLangPurposeOtherLevel = COVER_LETTER_PRESETS.filter(
      (item) => item.lang === l && item.purpose === p && item.experienceLevel !== exp
    );
    const sameLangOtherPurpose = COVER_LETTER_PRESETS.filter(
      (item) => item.lang === l && item.purpose !== p
    );

    return {
      exact,
      sameLangPurposeOtherLevel,
      sameLangOtherPurpose,
      allForLang: [...exact, ...sameLangPurposeOtherLevel, ...sameLangOtherPurpose]
    };
  }

  function normalizeTextForPresetMatch(text) {
    return String(text || "").replace(/\r\n/g, "\n").trim();
  }

  function findMatchingPresetByBody(bodyText) {
    const normalized = normalizeTextForPresetMatch(bodyText);
    if (!normalized) return null;
    return COVER_LETTER_PRESETS.find((p) => normalizeTextForPresetMatch(p.body) === normalized) || null;
  }

  function detectTextLanguageHeuristic(bodyText) {
    const txt = String(bodyText || "").toLowerCase();
    if (!txt.trim()) return "";
    const idHits = (
      txt.match(/\b(dengan hormat|kepada|melalui surat|saya|posisi|terima kasih|perusahaan|lamaran|beasiswa|universitas|riset|pengalaman)\b/g) ||
      []
    ).length;
    const enHits = (
      txt.match(/\b(dear|writing to|express my|position|role|company|sincerely|resume|attached|consideration|academic|scholarship|university)\b/g) ||
      []
    ).length;
    if (idHits > enHits && idHits >= 2) return "id";
    if (enHits > idHits && enHits >= 2) return "en";
    return "";
  }

  function suggestPresetOnLanguageSwitch(prevLang, nextLang, clDraft = {}) {
    const nextL = nextLang === "en" ? "en" : "id";
    const purpose = normalizePurpose(clDraft.purpose);
    const experienceLevel = normalizeExperienceLevel(clDraft.experienceLevel);
    const matches = getPresetsForContext({ lang: nextL, purpose, experienceLevel });
    const targetPreset = matches.exact[0] || matches.allForLang[0];
    if (!targetPreset) return null;

    const currentBody = normalizeTextForPresetMatch(clDraft.body);
    if (!currentBody) {
      return {
        targetLang: nextL,
        preset: targetPreset,
        isEmptyBody: true,
        reasonText:
          nextL === "en"
            ? `Bahasa surat diatur ke English. Ingin langsung mengisi draf awal dengan preset "${targetPreset.title}"?`
            : `Bahasa surat diatur ke Indonesia. Ingin langsung mengisi draf awal dengan preset "${targetPreset.title}"?`
      };
    }

    const matchedPreset = findMatchingPresetByBody(currentBody);
    if (matchedPreset && matchedPreset.lang === nextL) {
      return null;
    }

    const detectedLang = matchedPreset ? matchedPreset.lang : detectTextLanguageHeuristic(currentBody);
    const differsFromTarget =
      Boolean(matchedPreset && matchedPreset.lang !== nextL) ||
      Boolean(detectedLang && detectedLang !== nextL) ||
      prevLang !== nextL;

    if (!differsFromTarget) return null;

    return {
      targetLang: nextL,
      preset: targetPreset,
      isEmptyBody: false,
      reasonText:
        nextL === "en"
          ? `Bahasa surat diubah ke English, sedangkan isi surat masih teks lama. Terapkan preset "${targetPreset.title}" agar bahasa sejalur?`
          : `Bahasa surat diubah ke Indonesia, sedangkan isi surat masih teks lama. Terapkan preset "${targetPreset.title}" agar bahasa sejalur?`
    };
  }

  // =========================================================================
  // 4. FORM EXTRACTION & UI SYNCHRONIZATION
  // =========================================================================

  function extractPayloadFromForm(formEl) {
    if (!formEl) return null;
    const fd = new FormData(formEl);
    return {
      purpose: normalizePurpose(fd.get("purpose")),
      experienceLevel: normalizeExperienceLevel(fd.get("experienceLevel")),
      recipient: String(fd.get("recipient") || ""),
      company: String(fd.get("company") || ""),
      companyAddress: String(fd.get("companyAddress") || ""),
      position: String(fd.get("position") || ""),
      letterCity: String(fd.get("letterCity") || ""),
      date: String(fd.get("date") || ""),
      attachment: String(fd.get("attachment") || ""),
      includeBiodataBlock: fd.get("includeBiodataBlock") === "on",
      includeSignature: fd.get("includeSignature") === "on",
      body: String(fd.get("body") || "")
    };
  }

  function renderToolbarSelectOptions(state) {
    const langSel = document.getElementById("cover-letter-lang-select");
    const tmplSel = document.getElementById("cover-letter-template-select");
    const docLang = getActiveCoverLetterLang(state);
    const activeTmpl = getActiveCoverLetterTemplate(state);

    if (langSel && document.activeElement !== langSel) {
      langSel.value = docLang;
    }

    if (tmplSel) {
      const existingValues = Array.from(tmplSel.options || []).map((o) => o.value);
      const registryIds = COVER_LETTER_TEMPLATES.map((t) => t.id);
      if (
        existingValues.length !== registryIds.length ||
        existingValues.some((v, idx) => v !== registryIds[idx])
      ) {
        tmplSel.innerHTML = COVER_LETTER_TEMPLATES.map(
          (t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.label)}</option>`
        ).join("");
      }
      if (document.activeElement !== tmplSel) {
        tmplSel.value = activeTmpl;
      }
    }
  }

  function renderTemplateGuideCards(activeTmpl) {
    const gridEl = document.getElementById("cl-template-guide-grid");
    if (!gridEl) return;

    const currentIds = Array.from(gridEl.querySelectorAll("[data-cl-guide-tmpl]")).map((el) =>
      el.getAttribute("data-cl-guide-tmpl")
    );
    const expectedIds = COVER_LETTER_TEMPLATES.map((t) => t.id);
    if (
      currentIds.length !== expectedIds.length ||
      currentIds.some((id, idx) => id !== expectedIds[idx])
    ) {
      gridEl.innerHTML = COVER_LETTER_TEMPLATES.map(
        (tmpl) => `
          <article class="rb-template-guide-card" data-cl-guide-tmpl="${escapeHtml(tmpl.id)}">
            <div class="rb-guide-card-head">
              <div>
                <h4>${escapeHtml(tmpl.label)}</h4>
                <div class="cl-guide-sub">${escapeHtml(tmpl.suitableFor || tmpl.badge || "")}</div>
              </div>
              <span class="rb-guide-active-tag" hidden>Aktif</span>
            </div>
            <p class="rb-guide-card-desc">${escapeHtml(tmpl.description)}</p>
            ${
              Array.isArray(tmpl.features) && tmpl.features.length
                ? `<ul class="rb-guide-list">${tmpl.features
                    .map((f) => `<li>${escapeHtml(f)}</li>`)
                    .join("")}</ul>`
                : ""
            }
          </article>
        `
      ).join("");
    }

    gridEl.querySelectorAll("[data-cl-guide-tmpl]").forEach((card) => {
      const isMatch = card.getAttribute("data-cl-guide-tmpl") === activeTmpl;
      card.classList.toggle("is-active-template", isMatch);
      const badge = card.querySelector(".rb-guide-active-tag");
      if (badge) badge.hidden = !isMatch;
    });
  }

  function syncContextualFormLabels(ctxMeta) {
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    const formEl = document.getElementById("cover-letter-form");
    if (!formEl) return;

    setText("cl-label-recipient", ctxMeta.recipientLabel);
    setText("cl-label-company", ctxMeta.companyLabel);
    setText("cl-label-position", ctxMeta.positionLabel);
    setText("cl-label-address", ctxMeta.addressLabel);

    if (formEl.recipient) formEl.recipient.placeholder = ctxMeta.recipientPlaceholder;
    if (formEl.company) formEl.company.placeholder = ctxMeta.companyPlaceholder;
    if (formEl.position) formEl.position.placeholder = ctxMeta.positionPlaceholder;
    if (formEl.companyAddress) formEl.companyAddress.placeholder = ctxMeta.addressPlaceholder;
    if (formEl.letterCity) {
      formEl.letterCity.placeholder =
        ctxMeta.lang === "en" ? "Optional (for ID format)" : "cth. Jakarta / Bandung";
    }
    if (formEl.attachment) {
      formEl.attachment.placeholder =
        ctxMeta.lang === "en"
          ? "Optional (used in Indonesian format)"
          : ctxMeta.purpose === "academic"
            ? "cth. 1 (satu) bundel berkas"
            : "cth. 1 (satu) berkas";
    }

    // Context badge summary & format indicator
    const ctxPill = document.getElementById("cl-context-summary-pill");
    if (ctxPill) {
      ctxPill.textContent = `${ctxMeta.purposeLabel} • ${ctxMeta.experienceLabel} (${ctxMeta.lang.toUpperCase()})`;
    }
    const fmtPill = document.getElementById("cl-format-mode-pill");
    if (fmtPill) {
      fmtPill.textContent =
        ctxMeta.lang === "id"
          ? "Format Indonesia (Surat Resmi + Blok Biodata)"
          : "International Format (Letterhead)";
    }

    // Helper anchor presets & contextual variable tokens
    const presetsWrap = document.getElementById("cl-presets-list");
    if (presetsWrap) {
      const grouped = getPresetsForContext({
        lang: ctxMeta.lang,
        purpose: ctxMeta.purpose,
        experienceLevel: ctxMeta.experienceLevel
      });
      const primaryList = [...grouped.exact, ...grouped.sameLangPurposeOtherLevel];
      const fallbackList = primaryList.length ? primaryList : grouped.allForLang;
      presetsWrap.innerHTML = fallbackList
        .map((preset) => {
          const isExact =
            preset.purpose === ctxMeta.purpose && preset.experienceLevel === ctxMeta.experienceLevel;
          return `
            <button
              type="button"
              class="btn-mini cl-preset-btn ${isExact ? "is-recommended" : ""}"
              data-cl-preset="${escapeHtml(preset.id)}"
              title="${escapeHtml(preset.summary || preset.title)}"
            >
              ${escapeHtml(preset.shortLabel || preset.title)}
            </button>
          `;
        })
        .join("");
    }

    const tokenBtnsWrap = document.getElementById("cl-tokens-list");
    if (tokenBtnsWrap) {
      tokenBtnsWrap.innerHTML = `
        <button type="button" class="btn-mini" data-cl-token="{{recipient}}" title="Sisipkan nama penerima (${escapeHtml(ctxMeta.tokenHints.recipient)})">{{recipient}}</button>
        <button type="button" class="btn-mini" data-cl-token="{{company}}" title="Sisipkan ${escapeHtml(ctxMeta.tokenHints.company)}">{{company}}</button>
        <button type="button" class="btn-mini" data-cl-token="{{position}}" title="Sisipkan ${escapeHtml(ctxMeta.tokenHints.position)}">{{position}}</button>
      `;
    }
  }

  function renderLangSyncBanner() {
    const banner = document.getElementById("cl-lang-sync-banner");
    const textEl = document.getElementById("cl-lang-sync-text");
    const applyBtn = document.getElementById("btn-cl-apply-lang-preset");
    if (!banner || !textEl || !applyBtn) return;

    const pending = runtimeState.pendingLangSuggestion;
    if (!pending || !pending.preset) {
      banner.hidden = true;
      return;
    }

    textEl.textContent = pending.reasonText;
    applyBtn.textContent = `Terapkan Preset (${pending.targetLang.toUpperCase()})`;
    banner.hidden = false;
    refreshIcons(banner);
  }

  function updateBodyStatsCounter(bodyText) {
    const statsEl = document.getElementById("cl-body-stats");
    if (!statsEl) return;
    const clean = String(bodyText || "").trim();
    const words = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
    const paras = clean
      ? clean
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean).length
      : 0;
    statsEl.textContent = `${words} kata • ${paras} paragraf`;
  }

  // =========================================================================
  // 5. LETTER RENDERING & A4 PAGINATION
  // =========================================================================

  const BIODATA_LABELS_I18N = {
    fullName: { id: "Nama", en: "Full Name" },
    nickName: { id: "Nama Panggilan", en: "Nickname" },
    cityOfBirth: { id: "Kota Lahir", en: "City of Birth" },
    placeOfBirth: { id: "Tempat Lahir", en: "Place of Birth" },
    dateOfBirth: { id: "Tanggal Lahir", en: "Date of Birth" },
    ttl: { id: "Tempat, Tanggal Lahir", en: "Place & Date of Birth" },
    address: { id: "Alamat", en: "Address" },
    phone: { id: "No. Telepon / HP", en: "Phone" },
    email: { id: "Email", en: "Email" },
    gender: { id: "Jenis Kelamin", en: "Gender" },
    religion: { id: "Agama", en: "Religion" },
    maritalStatus: { id: "Status Perkawinan", en: "Marital Status" },
    nationality: { id: "Kewarganegaraan", en: "Nationality" },
    heightWeight: { id: "Tinggi / Berat Badan", en: "Height / Weight" }
  };

  function getLocalizedBioFieldLabel(key, fallbackLabel, docLang) {
    const entry = BIODATA_LABELS_I18N[key];
    if (entry) {
      return docLang === "en" ? entry.en : entry.id;
    }
    return String(fallbackLabel || key || "").trim();
  }

  function resolveCoverLetterSenderName(state) {
    const bio = state?.profile?.bio?.data || {};
    const fullWithTitle =
      APP() && typeof APP().formatDisplayNameForTarget === "function"
        ? APP().formatDisplayNameForTarget("coverLetter", state)
        : "";
    if (fullWithTitle) return fullWithTitle;
    if (
      APP() &&
      typeof APP().isBiodataVisible === "function" &&
      APP().isBiodataVisible("nickName", "coverLetter", state) &&
      String(bio.nickName || "").trim()
    ) {
      return String(bio.nickName).trim();
    }
    return "";
  }

  function buildCoverLetterContactData(state, docLang, resolvedName) {
    const bio = state?.profile?.bio?.data || {};
    const rawList =
      APP() && typeof APP().getFilteredBiodata === "function"
        ? APP().getFilteredBiodata("coverLetter", state)
        : [];
    const visByKey = new Map();
    rawList.forEach((item) => {
      if (item && item.key && String(item.value || "").trim()) {
        visByKey.set(item.key, item);
      }
    });

    const isFullVisible =
      APP() &&
      typeof APP().isBiodataVisible === "function" &&
      APP().isBiodataVisible("fullName", "coverLetter", state) &&
      Boolean(String(bio.fullName || "").trim());
    const isNickVisible =
      APP() &&
      typeof APP().isBiodataVisible === "function" &&
      APP().isBiodataVisible("nickName", "coverLetter", state) &&
      Boolean(String(bio.nickName || "").trim());

    const primaryKeys = new Set(["email", "phone", "address"]);
    const skipKeys = new Set(["avatar", "fullName", "nickName"]);

    const primaryContacts = [];
    const secondaryExtras = [];

    if (
      isFullVisible &&
      isNickVisible &&
      String(bio.nickName || "").trim().toLowerCase() !== String(resolvedName || "").trim().toLowerCase()
    ) {
      secondaryExtras.push({
        key: "nickName",
        label: getLocalizedBioFieldLabel("nickName", "Nick Name", docLang),
        value: String(bio.nickName).trim()
      });
    }

    rawList.forEach((item) => {
      if (!item || !String(item.value || "").trim() || skipKeys.has(item.key)) return;
      const locLabel = getLocalizedBioFieldLabel(item.key, item.label, docLang);
      if (item.key === "dateOfBirth") {
        secondaryExtras.push({
          key: item.key,
          label: locLabel,
          value: formatDocumentDate(item.value, docLang)
        });
        return;
      }
      if (primaryKeys.has(item.key)) {
        primaryContacts.push({
          key: item.key,
          label: locLabel,
          value: String(item.value).trim()
        });
      } else {
        secondaryExtras.push({
          key: item.key,
          label: locLabel,
          value: String(item.value).trim()
        });
      }
    });

    // Build structured Indonesian biodata table rows respecting Visibilitas strictly
    const idRows = [];
    if (resolvedName) {
      idRows.push({
        key: isFullVisible ? "fullName" : "nickName",
        label: getLocalizedBioFieldLabel("fullName", "Nama", docLang),
        value: resolvedName
      });
    }
    if (
      isFullVisible &&
      isNickVisible &&
      String(bio.nickName || "").trim().toLowerCase() !== String(resolvedName || "").trim().toLowerCase()
    ) {
      idRows.push({
        key: "nickName",
        label: getLocalizedBioFieldLabel("nickName", "Nama Panggilan", docLang),
        value: String(bio.nickName).trim()
      });
    }

    // Smart merge Tempat, Tanggal Lahir when placeOfBirth/cityOfBirth and/or dateOfBirth are visible
    const placeItem = visByKey.get("placeOfBirth");
    const cityItem = visByKey.get("cityOfBirth");
    const dobItem = visByKey.get("dateOfBirth");
    const birthPlaceVal = placeItem ? String(placeItem.value).trim() : cityItem ? String(cityItem.value).trim() : "";
    const birthDateVal = dobItem ? formatDocumentDate(dobItem.value, docLang) : "";

    if (birthPlaceVal && birthDateVal) {
      idRows.push({
        key: "ttl",
        label: getLocalizedBioFieldLabel("ttl", "Tempat, Tanggal Lahir", docLang),
        value: `${birthPlaceVal}, ${birthDateVal}`
      });
    } else if (birthDateVal) {
      idRows.push({
        key: "dateOfBirth",
        label: getLocalizedBioFieldLabel("dateOfBirth", "Tanggal Lahir", docLang),
        value: birthDateVal
      });
    } else if (birthPlaceVal) {
      idRows.push({
        key: placeItem ? "placeOfBirth" : "cityOfBirth",
        label: getLocalizedBioFieldLabel(placeItem ? "placeOfBirth" : "cityOfBirth", "Tempat Lahir", docLang),
        value: birthPlaceVal
      });
    }

    const idOrderPriority = [
      "gender",
      "religion",
      "maritalStatus",
      "nationality",
      "heightWeight",
      "address",
      "phone",
      "email"
    ];
    const birthHandled = new Set(["avatar", "fullName", "nickName", "placeOfBirth", "cityOfBirth", "dateOfBirth"]);
    const remainingVisible = rawList.filter(
      (item) => item && String(item.value || "").trim() && !birthHandled.has(item.key)
    );

    idOrderPriority.forEach((pKey) => {
      const found = remainingVisible.find((it) => it.key === pKey);
      if (found) {
        idRows.push({
          key: found.key,
          label: getLocalizedBioFieldLabel(found.key, found.label, docLang),
          value: String(found.value).trim()
        });
      }
    });

    remainingVisible.forEach((item) => {
      if (!idOrderPriority.includes(item.key)) {
        idRows.push({
          key: item.key,
          label: getLocalizedBioFieldLabel(item.key, item.label, docLang),
          value: String(item.value).trim()
        });
      }
    });

    return {
      senderName: resolvedName,
      primaryContacts,
      secondaryExtras,
      idRows
    };
  }

  function buildCoverLetterParts(state, cl, docLang, tmplMeta) {
    const isIndonesianFormat = docLang === "id";
    const ctxMeta = getContextMeta(cl.purpose, cl.experienceLevel, docLang);
    const bio = state?.profile?.bio?.data || {};
    const resolvedSenderName = resolveCoverLetterSenderName(state);
    const displaySenderName = resolvedSenderName || ctxMeta.senderFallback;

    const safeSigUrl = sanitizeUrl(bio.signature);
    const showSignature = cl.includeSignature !== false && Boolean(safeSigUrl);
    const safeAvatarUrl = sanitizeUrl(bio.avatar);
    const showAvatar =
      Boolean(tmplMeta.supportsPhoto) &&
      APP() &&
      typeof APP().isBiodataVisible === "function" &&
      APP().isBiodataVisible("avatar", "coverLetter", state) &&
      Boolean(safeAvatarUrl);

    const contactData = buildCoverLetterContactData(state, docLang, resolvedSenderName);
    const recipientFormatted = applyPlaceholders(cl.recipient || ctxMeta.recipientFallback, cl);
    const companyFormatted = applyPlaceholders(cl.company || "", cl);
    const positionFormatted = applyPlaceholders(cl.position || "", cl);
    const dateFormatted = formatDocumentDate(cl.date || "", docLang);
    const letterCityFormatted = String(cl.letterCity || "").trim();
    const idPlaceDateText =
      letterCityFormatted && dateFormatted
        ? `${letterCityFormatted}, ${dateFormatted}`
        : dateFormatted || letterCityFormatted;
    const attachmentText = String(cl.attachment || "").trim();
    const subjectFullText = positionFormatted
      ? `${ctxMeta.subjectPrefix} ${positionFormatted}`
      : isIndonesianFormat
        ? ctxMeta.defaultSubjectNoPos
        : "";

    const formattedBody = applyPlaceholders(cl.body || "", cl);
    const rawParas = formattedBody
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let senderHeaderHtml = "";
    let metaTopHtml = "";
    let bodyFlowHtmls = [];
    let signoffHtml = "";

    const showBiodataInId =
      isIndonesianFormat &&
      cl.includeBiodataBlock !== false &&
      contactData.idRows.length > 0;

    if (isIndonesianFormat) {
      // FORMAT RESMI INDONESIA (Surat Lamaran Kerja / Permohonan Akademik)
      // Tidak menggunakan Kop Surat Barat di atas; menggunakan Tempat & Tanggal di kanan atas,
      // Perihal & Lampiran di kiri atas, Yth., Salam Pembuka, Blok Data Diri, Isi, Penutup & TTD kanan bawah.
      if (showAvatar && !showBiodataInId) {
        senderHeaderHtml = `
          <div class="cl-id-modern-photo-corner">
            <img src="${escapeHtml(safeAvatarUrl)}" alt="${escapeHtml(displaySenderName)}" class="cl-avatar-img cl-id-pasfoto" referrerpolicy="no-referrer" />
          </div>
        `;
      }

      const recipientAddressText = String(cl.companyAddress || "").trim() || ctxMeta.placeFallback;
      const metaRowsHtml = [
        subjectFullText
          ? `<tr><th>${escapeHtml(ctxMeta.subjectLabel)}</th><td class="cl-id-colon">:</td><td><strong>${escapeHtml(subjectFullText)}</strong></td></tr>`
          : "",
        attachmentText
          ? `<tr><th>${escapeHtml(ctxMeta.attachmentLabel)}</th><td class="cl-id-colon">:</td><td>${escapeHtml(attachmentText)}</td></tr>`
          : ""
      ]
        .filter(Boolean)
        .join("");

      metaTopHtml = `
        <div class="cl-id-meta-top">
          <div class="cl-id-top-bar">
            <div class="cl-id-top-left">
              ${metaRowsHtml ? `<table class="cl-id-meta-table">${metaRowsHtml}</table>` : ""}
            </div>
            ${
              idPlaceDateText
                ? `<div class="cl-id-top-right"><p class="cl-id-date">${escapeHtml(idPlaceDateText)}</p></div>`
                : ""
            }
          </div>
          <div class="cl-id-recipient-block">
            <p class="cl-id-to-line">${escapeHtml(ctxMeta.toPrefix)}</p>
            <p class="cl-id-recipient-name"><strong>${escapeHtml(recipientFormatted)}</strong></p>
            ${companyFormatted ? `<p class="cl-id-company-name">${escapeHtml(companyFormatted)}</p>` : ""}
            ${recipientAddressText ? `<p class="cl-id-company-addr">${escapeHtml(recipientAddressText)}</p>` : ""}
          </div>
        </div>
      `;

      const biodataBlockHtml = showBiodataInId
        ? (() => {
            const rowsHtml = contactData.idRows
              .map(
                (row) =>
                  `<tr><th>${escapeHtml(row.label)}</th><td class="cl-id-colon">:</td><td>${escapeHtml(row.value)}</td></tr>`
              )
              .join("");
            return `
              <div class="cl-id-biodata-block">
                <p class="cl-id-biodata-lead">Adapun data diri saya adalah sebagai berikut:</p>
                <div class="cl-id-biodata-row-wrap ${showAvatar ? "has-pasfoto" : ""}">
                  <table class="cl-id-biodata-table">${rowsHtml}</table>
                  ${
                    showAvatar
                      ? `<div class="cl-id-pasfoto-wrap"><img src="${escapeHtml(safeAvatarUrl)}" alt="${escapeHtml(displaySenderName)}" class="cl-avatar-img cl-id-pasfoto" referrerpolicy="no-referrer" /></div>`
                      : ""
                  }
                </div>
              </div>
            `;
          })()
        : "";

      if (rawParas.length === 0) {
        bodyFlowHtmls = [
          `<p class="cl-body-p cl-body-empty">${escapeHtml(
            "Tulis paragraf isi surat di panel sebelah kiri atau pilih salah satu Preset Draf untuk memulai."
          )}</p>`,
          ...(biodataBlockHtml ? [biodataBlockHtml] : [])
        ];
      } else if (showBiodataInId) {
        const splitIdx =
          rawParas.length >= 2 && /^dengan hormat/i.test(rawParas[0]) ? 2 : 1;
        const openingParas = rawParas.slice(0, splitIdx);
        const closingParas = rawParas.slice(splitIdx);
        const lastOpenText = openingParas[openingParas.length - 1] || "";
        const skipDuplicateLead = /data diri.*berikut\s*:|sebagai berikut\s*:$/i.test(lastOpenText);

        bodyFlowHtmls = [
          ...openingParas.map((p) => `<p class="cl-body-p">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`),
          skipDuplicateLead
            ? biodataBlockHtml.replace('<p class="cl-id-biodata-lead">Adapun data diri saya adalah sebagai berikut:</p>', "")
            : biodataBlockHtml,
          ...closingParas.map((p) => `<p class="cl-body-p">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
        ];
      } else {
        bodyFlowHtmls = rawParas.map(
          (para) => `<p class="cl-body-p">${escapeHtml(para).replace(/\n/g, "<br/>")}</p>`
        );
      }

      signoffHtml = `
        <div class="cl-signoff is-id-right">
          <p class="cl-signoff-closing">${escapeHtml(ctxMeta.signoff)}</p>
          ${
            showSignature
              ? `<div class="cl-signature-box"><img src="${escapeHtml(safeSigUrl)}" alt="Tanda Tangan" class="cl-signature-img" /></div>`
              : `<div class="cl-signature-space"></div>`
          }
          ${
            resolvedSenderName
              ? `<p class="cl-signer-name"><strong>${escapeHtml(resolvedSenderName)}</strong></p>`
              : ""
          }
        </div>
      `;
    } else {
      // INTERNATIONAL FORMAT (English Cover Letter with Letterhead Kop Surat)
      const primaryLineHtml = contactData.primaryContacts
        .map((c) => `<span class="cl-contact-chip">${escapeHtml(c.value)}</span>`)
        .join('<span class="cl-contact-sep" aria-hidden="true">•</span>');

      const secondaryLineHtml = contactData.secondaryExtras
        .map(
          (c) =>
            `<span class="cl-submeta-item"><strong>${escapeHtml(c.label)}:</strong> ${escapeHtml(c.value)}</span>`
        )
        .join('<span class="cl-contact-sep" aria-hidden="true">•</span>');

      const hasHeadline = Boolean(String(bio.headline || "").trim()) && Boolean(resolvedSenderName);
      const hasHeaderContent =
        Boolean(resolvedSenderName) ||
        showAvatar ||
        contactData.primaryContacts.length > 0 ||
        contactData.secondaryExtras.length > 0;

      if (hasHeaderContent) {
        if (tmplMeta.headerLayout === "minimal") {
          senderHeaderHtml = `
            <header class="cl-sender-header cl-header-minimal">
              <div class="cl-sender-left">
                ${resolvedSenderName ? `<h2 class="cl-sender-name">${escapeHtml(resolvedSenderName)}</h2>` : ""}
                ${hasHeadline ? `<p class="cl-sender-headline">${escapeHtml(bio.headline)}</p>` : ""}
              </div>
              <div class="cl-sender-right">
                ${primaryLineHtml ? `<div class="cl-sender-contacts is-stacked">${primaryLineHtml}</div>` : ""}
                ${secondaryLineHtml ? `<div class="cl-sender-submeta is-stacked">${secondaryLineHtml}</div>` : ""}
              </div>
            </header>
          `;
        } else {
          senderHeaderHtml = `
            <header class="cl-sender-header cl-header-${escapeHtml(tmplMeta.headerLayout || "classic")}">
              ${
                showAvatar
                  ? `<img src="${escapeHtml(safeAvatarUrl)}" alt="${escapeHtml(displaySenderName)}" class="cl-avatar-img" referrerpolicy="no-referrer" />`
                  : ""
              }
              <div class="cl-sender-meta">
                ${resolvedSenderName ? `<h2 class="cl-sender-name">${escapeHtml(resolvedSenderName)}</h2>` : ""}
                ${hasHeadline ? `<p class="cl-sender-headline">${escapeHtml(bio.headline)}</p>` : ""}
                ${primaryLineHtml ? `<div class="cl-sender-contacts">${primaryLineHtml}</div>` : ""}
                ${secondaryLineHtml ? `<div class="cl-sender-submeta">${secondaryLineHtml}</div>` : ""}
              </div>
            </header>
          `;
        }
      }

      metaTopHtml = `
        <div class="cl-meta-top">
          ${dateFormatted ? `<p class="cl-date">${escapeHtml(dateFormatted)}</p>` : ""}
          <p class="cl-recipient-block">
            <span class="cl-to-prefix">${escapeHtml(ctxMeta.toPrefix)}</span><br/>
            <strong>${escapeHtml(recipientFormatted)}</strong>
          </p>
          ${
            companyFormatted || cl.companyAddress
              ? `<p class="cl-org-block">${
                  companyFormatted ? `<strong>${escapeHtml(companyFormatted)}</strong>` : ""
                }${companyFormatted && cl.companyAddress ? "<br/>" : ""}${
                  cl.companyAddress ? escapeHtml(cl.companyAddress) : ""
                }</p>`
              : ""
          }
          ${
            subjectFullText
              ? `<p class="cl-subject"><strong>${escapeHtml(ctxMeta.subjectLabel)}</strong> ${escapeHtml(subjectFullText)}</p>`
              : ""
          }
        </div>
      `;

      bodyFlowHtmls = rawParas.length
        ? rawParas.map((para) => `<p class="cl-body-p">${escapeHtml(para).replace(/\n/g, "<br/>")}</p>`)
        : [
            `<p class="cl-body-p cl-body-empty">${escapeHtml(
              "Write your letter paragraphs on the left panel or choose a draft preset to get started."
            )}</p>`
          ];

      signoffHtml = `
        <div class="cl-signoff">
          <p class="cl-signoff-closing">${escapeHtml(ctxMeta.signoff)}</p>
          ${
            showSignature
              ? `<div class="cl-signature-box"><img src="${escapeHtml(safeSigUrl)}" alt="Signature" class="cl-signature-img" /></div>`
              : `<div class="cl-signature-space"></div>`
          }
          ${
            resolvedSenderName
              ? `<p class="cl-signer-name"><strong>${escapeHtml(resolvedSenderName)}</strong></p>`
              : ""
          }
        </div>
      `;
    }

    return {
      isIndonesianFormat,
      ctxMeta,
      tmplMeta,
      docLang,
      resolvedSenderName,
      displaySenderName,
      contactData,
      showBiodataInId,
      senderHeaderHtml,
      metaTopHtml,
      bodyFlowHtmls,
      bodyParagraphHtmls: bodyFlowHtmls,
      signoffHtml,
      rawParagraphs: rawParas,
      recipientFormatted,
      companyFormatted,
      positionFormatted,
      subjectFullText,
      dateFormatted,
      letterCityFormatted,
      idPlaceDateText,
      attachmentText,
      showAvatar,
      showSignature
    };
  }

  function paginateCoverLetterPartsToA4(parts, tmplMeta) {
    const printableWidthPx = Math.round(
      A4_WIDTH_PX - (A4_MARGIN_LEFT_MM + A4_MARGIN_RIGHT_MM) * A4_MM_TO_PX
    );
    const printableHeightPx = Math.round(
      A4_HEIGHT_PX - (A4_MARGIN_TOP_MM + A4_MARGIN_BOTTOM_MM) * A4_MM_TO_PX - 16
    );
    const flowItems = parts.bodyFlowHtmls || parts.bodyParagraphHtmls || [];

    let measuredHeaderH = 0;
    let measuredMetaH = 0;
    let measuredItemHeights = [];
    let measuredSignoffH = 0;
    let canMeasureDom = false;

    if (typeof document !== "undefined" && document.body && typeof document.createElement === "function") {
      try {
        const sandbox = document.createElement("div");
        const langClass = parts.isIndonesianFormat ? "doc-lang-id" : "doc-lang-en";
        sandbox.className = `a4-measure-sandbox doc-cover-letter ${langClass} ${tmplMeta.cssClass}`;
        sandbox.style.width = `${printableWidthPx}px`;
        sandbox.innerHTML = `
          <div data-cl-measure="header">${parts.senderHeaderHtml}</div>
          <div data-cl-measure="meta">${parts.metaTopHtml}</div>
          <div class="cl-body" data-cl-measure="body">
            ${flowItems.join("")}
          </div>
          <div data-cl-measure="signoff">${parts.signoffHtml}</div>
        `;
        document.body.appendChild(sandbox);

        const hEl = sandbox.querySelector('[data-cl-measure="header"]');
        const mEl = sandbox.querySelector('[data-cl-measure="meta"]');
        const sEl = sandbox.querySelector('[data-cl-measure="signoff"]');
        const bodyWrapEl = sandbox.querySelector('[data-cl-measure="body"]');
        const itemEls = bodyWrapEl ? Array.from(bodyWrapEl.children || []) : [];

        measuredHeaderH = hEl ? Math.ceil(hEl.getBoundingClientRect().height || 0) : 0;
        measuredMetaH = mEl ? Math.ceil(mEl.getBoundingClientRect().height || 0) : 0;
        measuredSignoffH = sEl ? Math.ceil(sEl.getBoundingClientRect().height || 0) : 0;
        measuredItemHeights = itemEls.map((el) => Math.ceil((el.getBoundingClientRect().height || 0) + 10));

        canMeasureDom =
          measuredMetaH > 0 ||
          measuredSignoffH > 0 ||
          measuredItemHeights.some((h) => h > 0);
        document.body.removeChild(sandbox);
      } catch (_) {
        canMeasureDom = false;
      }
    }

    if (!canMeasureDom) {
      return [
        {
          pageNum: 1,
          headerHtml: parts.senderHeaderHtml,
          metaTopHtml: parts.metaTopHtml,
          paragraphsHtml: flowItems.join(""),
          signoffHtml: parts.signoffHtml
        }
      ];
    }

    const pages = [];
    let currentParas = [];
    let usedHeight = measuredHeaderH + measuredMetaH + 14;

    flowItems.forEach((itemHtml, idx) => {
      const itemH = measuredItemHeights[idx] || 40;
      if (currentParas.length > 0 && usedHeight + itemH > printableHeightPx) {
        pages.push({
          pageNum: pages.length + 1,
          headerHtml: pages.length === 0 ? parts.senderHeaderHtml : "",
          metaTopHtml: pages.length === 0 ? parts.metaTopHtml : "",
          paragraphsHtml: currentParas.join(""),
          signoffHtml: ""
        });
        currentParas = [itemHtml];
        usedHeight = itemH + 16;
      } else {
        currentParas.push(itemHtml);
        usedHeight += itemH;
      }
    });

    if (usedHeight + measuredSignoffH + 12 > printableHeightPx && currentParas.length > 1) {
      const lastItem = currentParas.pop();
      pages.push({
        pageNum: pages.length + 1,
        headerHtml: pages.length === 0 ? parts.senderHeaderHtml : "",
        metaTopHtml: pages.length === 0 ? parts.metaTopHtml : "",
        paragraphsHtml: currentParas.join(""),
        signoffHtml: ""
      });
      pages.push({
        pageNum: pages.length + 1,
        headerHtml: "",
        metaTopHtml: "",
        paragraphsHtml: lastItem || "",
        signoffHtml: parts.signoffHtml
      });
    } else {
      pages.push({
        pageNum: pages.length + 1,
        headerHtml: pages.length === 0 ? parts.senderHeaderHtml : "",
        metaTopHtml: pages.length === 0 ? parts.metaTopHtml : "",
        paragraphsHtml: currentParas.join(""),
        signoffHtml: parts.signoffHtml
      });
    }

    return pages;
  }

  function fitA4StackToContainer(scrollEl, stackEl) {
    if (!scrollEl || !stackEl) return false;
    const cs = getComputedStyle(scrollEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const availW = scrollEl.clientWidth - padX - 8;
    if (availW <= 40) return false;

    const viewScale = Math.min(1, availW / A4_WIDTH_PX);
    const scaledW = Math.round(A4_WIDTH_PX * viewScale);

    stackEl.querySelectorAll(".a4-page-viewport").forEach((vp) => {
      const sheet = vp.querySelector(".a4-page-sheet");
      if (!sheet) return;
      if (viewScale < 0.995) {
        vp.style.width = `${scaledW}px`;
        vp.style.height = `${Math.round(A4_HEIGHT_PX * viewScale)}px`;
        sheet.style.transform = `scale(${viewScale})`;
        sheet.style.transformOrigin = "top left";
      } else {
        vp.style.width = "";
        vp.style.height = "";
        sheet.style.transform = "";
        sheet.style.transformOrigin = "";
      }
    });

    stackEl.querySelectorAll(".a4-page-badge-row").forEach((row) => {
      row.style.maxWidth = `${scaledW}px`;
    });
    return true;
  }

  function ensurePreviewResizeObserver() {
    if (runtimeState.resizeObserverBound || typeof global.ResizeObserver !== "function") return;
    const scrollWrap = document.getElementById("cl-preview-scroll-wrap");
    if (!scrollWrap) return;
    runtimeState.resizeObserverBound = true;

    let lastW = scrollWrap.clientWidth;
    let rafId = 0;

    const runSync = () => {
      rafId = 0;
      if (typeof S().getActiveTab === "function" && S().getActiveTab() !== "cover-letter") return;
      const w = scrollWrap.clientWidth;
      if (w <= 40) {
        lastW = w;
        return;
      }
      if (lastW <= 40 || Math.abs(w - lastW) >= 2) {
        lastW = w;
        fitA4StackToContainer(scrollWrap, document.getElementById("cover-letter-preview-area"));
      }
    };

    const ro = new global.ResizeObserver(() => {
      if (rafId) {
        if (typeof global.cancelAnimationFrame === "function") global.cancelAnimationFrame(rafId);
        else clearTimeout(rafId);
      }
      if (typeof global.requestAnimationFrame === "function") {
        rafId = global.requestAnimationFrame(runSync);
      } else {
        rafId = setTimeout(runSync, 16);
      }
    });
    ro.observe(scrollWrap);
  }

  function renderFormAndPreview(state, useDraft = false) {
    if (!APP()) return;
    const curState = state || APP().getState();
    const rawDraft =
      useDraft && typeof S().getCoverLetterDraft === "function" ? S().getCoverLetterDraft() : null;
    const cl = {
      purpose: "work",
      experienceLevel: "experienced",
      ...(curState.coverLetter || {}),
      ...(rawDraft || {})
    };
    cl.purpose = normalizePurpose(cl.purpose);
    cl.experienceLevel = normalizeExperienceLevel(cl.experienceLevel);

    const docLang = getActiveCoverLetterLang(curState);
    const activeTmpl = getActiveCoverLetterTemplate(curState);
    const tmplMeta = getTemplateMeta(activeTmpl);
    const ctxMeta = getContextMeta(cl.purpose, cl.experienceLevel, docLang);

    renderToolbarSelectOptions(curState);
    renderTemplateGuideCards(activeTmpl);

    // Sync form controls without clobbering focused inputs
    const formEl = document.getElementById("cover-letter-form");
    if (formEl) {
      formEl.querySelectorAll('input[name="purpose"]').forEach((r) => {
        r.checked = r.value === cl.purpose;
      });
      formEl.querySelectorAll('input[name="experienceLevel"]').forEach((r) => {
        r.checked = r.value === cl.experienceLevel;
      });
      if (!document.activeElement || !formEl.contains(document.activeElement)) {
        if (formEl.recipient) formEl.recipient.value = cl.recipient || "";
        if (formEl.company) formEl.company.value = cl.company || "";
        if (formEl.companyAddress) formEl.companyAddress.value = cl.companyAddress || "";
        if (formEl.position) formEl.position.value = cl.position || "";
        if (formEl.letterCity) formEl.letterCity.value = cl.letterCity || "";
        if (formEl.date) formEl.date.value = cl.date || "";
        if (formEl.attachment) formEl.attachment.value = cl.attachment ?? "";
        if (formEl.body) formEl.body.value = cl.body || "";
        if (formEl.includeBiodataBlock) formEl.includeBiodataBlock.checked = cl.includeBiodataBlock !== false;
        if (formEl.includeSignature) formEl.includeSignature.checked = cl.includeSignature !== false;
        const hasDraft = Boolean(rawDraft);
        const isDirty = typeof S().isCoverLetterDirty === "function" ? S().isCoverLetterDirty() : false;
        if (!hasDraft && !isDirty && typeof S().captureFormBaseline === "function") {
          S().captureFormBaseline("coverLetter");
        }
      }
    }

    syncContextualFormLabels(ctxMeta);
    updateBodyStatsCounter(cl.body || "");
    renderLangSyncBanner();

    // Sync Mobile Split View
    const isMobilePreview =
      typeof S().getMobileClPreview === "function" ? Boolean(S().getMobileClPreview()) : false;
    const splitEl = document.getElementById("cover-letter-workspace");
    if (splitEl) {
      splitEl.classList.toggle("is-mobile-preview", isMobilePreview);
      splitEl.setAttribute("data-mobile-view", isMobilePreview ? "preview" : "form");
    }
    document.querySelectorAll("[data-cl-mobile-view]").forEach((btn) => {
      const wantPreview = btn.getAttribute("data-cl-mobile-view") === "preview";
      const act = wantPreview === isMobilePreview;
      btn.classList.toggle("is-active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });

    // Build A4 Preview Sheets
    const parts = buildCoverLetterParts(curState, cl, docLang, tmplMeta);
    const pages = paginateCoverLetterPartsToA4(parts, tmplMeta);
    runtimeState.lastRenderedCl = { cl, docLang, tmplMeta, parts, pages };

    const langClass = parts.isIndonesianFormat ? "doc-lang-id" : "doc-lang-en";
    const previewEl = document.getElementById("cover-letter-preview-area");
    if (previewEl) {
      const marginVarsInline = `--a4-margin-top-mm:${A4_MARGIN_TOP_MM}mm; --a4-margin-right-mm:${A4_MARGIN_RIGHT_MM}mm; --a4-margin-bottom-mm:${A4_MARGIN_BOTTOM_MM}mm; --a4-margin-left-mm:${A4_MARGIN_LEFT_MM}mm;`;
      previewEl.className = "rb-a4-canvas a4-pages-stack cl-a4-canvas";
      previewEl.innerHTML = pages
        .map(
          (pg) => `
          <div class="a4-page-wrapper">
            <div class="a4-page-badge-row">
              <span class="a4-page-label">Halaman ${pg.pageNum} dari ${pages.length}</span>
              <span class="a4-page-meta">A4 Portrait • ${escapeHtml(tmplMeta.label)} • ${docLang.toUpperCase()} • ${escapeHtml(ctxMeta.purposeLabel)}</span>
            </div>
            <div class="a4-page-viewport">
              <div class="a4-page-sheet a4-cover-letter-sheet doc-cover-letter ${langClass} ${escapeHtml(tmplMeta.cssClass)}" style="${marginVarsInline}">
                <div class="a4-sheet-inner">
                  ${pg.headerHtml}
                  ${pg.metaTopHtml}
                  <div class="cl-body">${pg.paragraphsHtml}</div>
                  ${pg.signoffHtml}
                </div>
                <div class="a4-page-footer-num">Halaman ${pg.pageNum} / ${pages.length}</div>
              </div>
            </div>
          </div>
        `
        )
        .join("");
      refreshIcons(previewEl);

      const fitRun = () =>
        fitA4StackToContainer(document.getElementById("cl-preview-scroll-wrap"), previewEl);
      fitRun();
      if (typeof global.requestAnimationFrame === "function") {
        global.requestAnimationFrame(fitRun);
      }
    }

    const pagePill = document.getElementById("cl-live-page-pill");
    if (pagePill) {
      pagePill.textContent = `${pages.length} Hal A4 • ${tmplMeta.label} (${docLang.toUpperCase()})`;
    }

    // Also update Print-Only A4 Sheet
    renderPrintSheet(curState, parts, pages, tmplMeta);
  }

  function renderPrintSheet(state, parts, pages, tmplMeta) {
    const printEl = document.getElementById("cl-print-sheet");
    if (!printEl) return;
    const langClass = parts.isIndonesianFormat ? "doc-lang-id" : "doc-lang-en";
    const marginVarsInline = `--a4-margin-top-mm:${A4_MARGIN_TOP_MM}mm; --a4-margin-right-mm:${A4_MARGIN_RIGHT_MM}mm; --a4-margin-bottom-mm:${A4_MARGIN_BOTTOM_MM}mm; --a4-margin-left-mm:${A4_MARGIN_LEFT_MM}mm;`;
    printEl.className = `profile-print-only-sheet doc-cover-letter ${langClass} ${tmplMeta.cssClass}`;
    printEl.innerHTML = pages
      .map(
        (pg) => `
        <div class="a4-print-page doc-cover-letter ${langClass} ${escapeHtml(tmplMeta.cssClass)}" style="${marginVarsInline}">
          ${pg.headerHtml}
          ${pg.metaTopHtml}
          <div class="cl-body">${pg.paragraphsHtml}</div>
          ${pg.signoffHtml}
        </div>
      `
      )
      .join("");

    let pageStyleEl = document.getElementById("dynamic-cl-print-page-style");
    if (!pageStyleEl && document.head) {
      pageStyleEl = document.createElement("style");
      pageStyleEl.id = "dynamic-cl-print-page-style";
      document.head.appendChild(pageStyleEl);
    }
    if (pageStyleEl) {
      pageStyleEl.textContent = `@media print { @page { size: A4 portrait; margin: 0; } #cl-print-sheet .a4-print-page { padding: ${A4_MARGIN_TOP_MM}mm ${A4_MARGIN_RIGHT_MM}mm ${A4_MARGIN_BOTTOM_MM}mm ${A4_MARGIN_LEFT_MM}mm; box-sizing: border-box; width: 100%; } }`;
    }
    refreshIcons(printEl);
  }

  function preparePrint(state) {
    const curState = state || APP()?.getState();
    if (!curState) return;
    renderFormAndPreview(curState, true);
  }

  // =========================================================================
  // 6. DIRECT PDF (A4) & DOCX EXPORTERS
  // =========================================================================

  async function downloadCoverLetterPdfDirect(triggerBtn = null) {
    if (!APP() || runtimeState.isGeneratingPdf) return;
    const btn = triggerBtn || document.getElementById("btn-cl-download-pdf");
    const origHtml = btn ? btn.innerHTML : "";
    runtimeState.isGeneratingPdf = true;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `${iconTag("loader-2", "ui-icon")}<span>Membuat PDF...</span>`;
      refreshIcons(btn);
    }

    let captureStage = null;
    try {
      if (typeof S().ensurePdfExportLibs === "function") {
        await S().ensurePdfExportLibs();
      }
      const h2c = global.html2canvas;
      const jsPdfLib = global.jspdf && global.jspdf.jsPDF;
      if (typeof h2c !== "function" || typeof jsPdfLib !== "function") {
        throw new Error("Library PDF (html2canvas / jsPDF) belum siap. Gunakan tombol Cetak.");
      }

      const curState = APP().getState();
      renderFormAndPreview(curState, true);

      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, delayMs(1200)]);
      }

      const previewEl = document.getElementById("cover-letter-preview-area");
      const sourceSheets = previewEl ? Array.from(previewEl.querySelectorAll(".a4-page-sheet")) : [];
      if (!sourceSheets.length) throw new Error("Tidak ada halaman A4 Cover Letter untuk diekspor.");

      captureStage = document.createElement("div");
      captureStage.className = "a4-capture-stage";
      document.body.appendChild(captureStage);

      const JsPDFCtor = jsPdfLib;
      const pdf = new JsPDFCtor({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true
      });
      const pdfPageW = 210;
      const pdfPageH = 297;
      let pdfPageCount = 0;

      for (let i = 0; i < sourceSheets.length; i += 1) {
        const clonedSheet = sourceSheets[i].cloneNode(true);
        clonedSheet.style.transform = "none";
        clonedSheet.style.transformOrigin = "top left";
        clonedSheet.style.margin = "0";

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
          clonedSheet.querySelectorAll("img").forEach((img) => {
            const src = img.getAttribute("src") || "";
            if (!src.startsWith("data:") && !src.startsWith("blob:")) img.remove();
          });
          canvas = await h2c(clonedSheet, {
            scale: 2,
            useCORS: false,
            allowTaint: false,
            backgroundColor: "#ffffff",
            logging: false
          });
        }

        const imgData = canvas.toDataURL("image/jpeg", 0.95);
        const renderedImgH = (canvas.height * pdfPageW) / canvas.width;
        let heightLeft = renderedImgH;
        let yOffset = 0;

        while (heightLeft > 1) {
          if (pdfPageCount > 0) pdf.addPage("a4", "portrait");
          pdf.addImage(imgData, "JPEG", 0, yOffset, pdfPageW, renderedImgH, undefined, "FAST");
          pdfPageCount += 1;
          heightLeft -= pdfPageH;
          yOffset -= pdfPageH;
        }
      }

      const info = runtimeState.lastRenderedCl || {};
      const sender = info.resolvedSenderName || "cover-letter";
      const company = info.companyFormatted || "";
      const slug = `${sender}${company ? `-${company}` : ""}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      pdf.save(`${slug || "cover-letter"}-a4.pdf`);
      showToast("PDF Cover Letter A4 berhasil diunduh.");
    } catch (err) {
      console.error("[CoverLetterStudio] PDF export failed:", err);
      showToast(err && err.message ? err.message : "Gagal membuat PDF Cover Letter.", true);
    } finally {
      if (captureStage && captureStage.parentNode) captureStage.parentNode.removeChild(captureStage);
      runtimeState.isGeneratingPdf = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
        refreshIcons(btn);
      }
    }
  }

  async function exportCoverLetterDocx() {
    const exportBtn = document.getElementById("btn-export-cl-docx");
    if (exportBtn && exportBtn.dataset.exporting === "1") return;
    const prevBtnHtml = exportBtn ? exportBtn.innerHTML : "";
    if (exportBtn) {
      exportBtn.dataset.exporting = "1";
      exportBtn.disabled = true;
      exportBtn.innerHTML = `${iconTag("loader-2", "ui-icon")}<span>Menyiapkan DOCX...</span>`;
      refreshIcons(exportBtn);
    }

    try {
      if (typeof S().ensureDocxExportLibs === "function") {
        await S().ensureDocxExportLibs();
      }
      if (!global.docx || !global.saveAs) {
        throw new Error("Library docx.js atau FileSaver.js gagal dimuat.");
      }

      const state = APP().getState();
      const rawDraft = typeof S().getCoverLetterDraft === "function" ? S().getCoverLetterDraft() : null;
      const cl = {
        purpose: "work",
        experienceLevel: "experienced",
        ...(state.coverLetter || {}),
        ...(rawDraft || {})
      };
      cl.purpose = normalizePurpose(cl.purpose);
      cl.experienceLevel = normalizeExperienceLevel(cl.experienceLevel);

      const docLang = getActiveCoverLetterLang(state);
      const activeTmpl = getActiveCoverLetterTemplate(state);
      const tmplMeta = getTemplateMeta(activeTmpl);
      const ctxMeta = getContextMeta(cl.purpose, cl.experienceLevel, docLang);
      const parts = buildCoverLetterParts(state, cl, docLang, tmplMeta);
      const bio = state?.profile?.bio?.data || {};

      const docFont = tmplMeta.docxFont || "Georgia";
      const isModern = tmplMeta.id === "modern-clean";
      const isAcademic = tmplMeta.id === "academic-classic";
      const accentHex = String(state?.settings?.theme?.accentColor || "#1d4ed8")
        .replace("#", "")
        .toUpperCase();
      const safeAccentHex = /^[0-9A-F]{6}$/.test(accentHex) ? accentHex : "1D4ED8";
      const headingHex = isModern ? safeAccentHex : "0F172A";

      const {
        Document,
        Packer,
        Paragraph,
        TextRun,
        ImageRun,
        Table,
        TableRow,
        TableCell,
        WidthType,
        BorderStyle,
        AlignmentType
      } = global.docx;

      const noBorders = BorderStyle
        ? {
            top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }
          }
        : undefined;

      const children = [];
      const contactLine = parts.contactData.primaryContacts.map((c) => c.value).join("  •  ");
      const submetaLine = parts.contactData.secondaryExtras
        .map((c) => `${c.label}: ${c.value}`)
        .join("  •  ");

      const avatarPng =
        parts.showAvatar && ImageRun && typeof S().fetchPngImageForDocx === "function"
          ? await S().fetchPngImageForDocx(bio.avatar, 60, 76)
          : null;

      if (parts.isIndonesianFormat) {
        // --- DOCX FORMAT RESMI INDONESIA ---
        if (Table && TableRow && TableCell && WidthType) {
          const leftMetaParas = [];
          if (parts.subjectFullText) {
            leftMetaParas.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${ctxMeta.subjectLabel} : `, bold: true, size: 21, font: docFont }),
                  new TextRun({
                    text: parts.subjectFullText,
                    bold: true,
                    size: 21,
                    color: isModern ? safeAccentHex : "0F172A",
                    font: docFont
                  })
                ],
                spacing: { after: 30 }
              })
            );
          }
          if (parts.attachmentText) {
            leftMetaParas.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${ctxMeta.attachmentLabel} : `, bold: true, size: 21, font: docFont }),
                  new TextRun({ text: parts.attachmentText, size: 21, font: docFont })
                ]
              })
            );
          }
          if (!leftMetaParas.length) leftMetaParas.push(new Paragraph({ text: "" }));

          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: noBorders,
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 62, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      children: leftMetaParas
                    }),
                    new TableCell({
                      width: { size: 38, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      children: [
                        new Paragraph({
                          alignment: AlignmentType ? AlignmentType.RIGHT : undefined,
                          children: [
                            new TextRun({
                              text: parts.idPlaceDateText || "",
                              size: 21,
                              color: "334155",
                              font: docFont
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          );
          children.push(new Paragraph({ text: "", spacing: { after: 80 } }));
        } else if (parts.idPlaceDateText) {
          children.push(
            new Paragraph({
              alignment: AlignmentType ? AlignmentType.RIGHT : undefined,
              children: [new TextRun({ text: parts.idPlaceDateText, size: 21, font: docFont })],
              spacing: { after: 80 }
            })
          );
        }

        // Yth. Penerima & Alamat
        const idAddrText = String(cl.companyAddress || "").trim() || ctxMeta.placeFallback;
        children.push(
          new Paragraph({
            children: [new TextRun({ text: ctxMeta.toPrefix, size: 21, font: docFont })]
          }),
          new Paragraph({
            children: [new TextRun({ text: parts.recipientFormatted, bold: true, size: 22, font: docFont })]
          })
        );
        if (parts.companyFormatted) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: parts.companyFormatted, size: 21, font: docFont })]
            })
          );
        }
        if (idAddrText) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: idAddrText, size: 21, font: docFont })],
              spacing: { after: 140 }
            })
          );
        }

        const buildIdBiodataDocx = () => {
          if (!parts.showBiodataInId || !parts.contactData.idRows.length) return;
          if (Table && TableRow && TableCell && WidthType) {
            const bioRows = parts.contactData.idRows.map(
              (r) =>
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 30, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { top: 20, bottom: 20, right: 60 },
                      children: [new Paragraph({ children: [new TextRun({ text: r.label, size: 21, font: docFont })] })]
                    }),
                    new TableCell({
                      width: { size: 4, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { top: 20, bottom: 20 },
                      children: [new Paragraph({ children: [new TextRun({ text: ":", size: 21, font: docFont })] })]
                    }),
                    new TableCell({
                      width: { size: 66, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { top: 20, bottom: 20 },
                      children: [
                        new Paragraph({
                          children: [new TextRun({ text: r.value, bold: r.key === "fullName", size: 21, font: docFont })]
                        })
                      ]
                    })
                  ]
                })
            );

            const bioTable = new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              indent: { size: 240, type: WidthType.DXA },
              borders: noBorders,
              rows: bioRows
            });

            if (avatarPng) {
              children.push(
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  borders: noBorders,
                  rows: [
                    new TableRow({
                      children: [
                        new TableCell({
                          width: { size: 82, type: WidthType.PERCENTAGE },
                          borders: noBorders,
                          children: [bioTable]
                        }),
                        new TableCell({
                          width: { size: 18, type: WidthType.PERCENTAGE },
                          borders: noBorders,
                          children: [
                            new Paragraph({
                              alignment: AlignmentType ? AlignmentType.RIGHT : undefined,
                              children: [
                                new ImageRun({
                                  data: avatarPng.bytes,
                                  transformation: { width: avatarPng.width, height: avatarPng.height }
                                })
                              ]
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              );
            } else {
              children.push(bioTable);
            }
            children.push(new Paragraph({ text: "", spacing: { after: 80 } }));
          } else {
            parts.contactData.idRows.forEach((r) => {
              children.push(
                new Paragraph({
                  indent: { left: 320 },
                  children: [new TextRun({ text: `${r.label} : ${r.value}`, size: 21, font: docFont })],
                  spacing: { after: 40 }
                })
              );
            });
          }
        };

        const splitIdx =
          parts.rawParagraphs.length >= 2 && /^dengan hormat/i.test(parts.rawParagraphs[0]) ? 2 : 1;
        const openingParas = parts.rawParagraphs.slice(0, splitIdx);
        const closingParas = parts.rawParagraphs.slice(splitIdx);

        openingParas.forEach((para) => {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: para, size: 22, font: docFont })],
              spacing: { after: 120, line: 300 }
            })
          );
        });

        if (parts.showBiodataInId) {
          const lastOpen = openingParas[openingParas.length - 1] || "";
          if (!/data diri.*berikut\s*:|sebagai berikut\s*:$/i.test(lastOpen)) {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: "Adapun data diri saya adalah sebagai berikut:",
                    size: 22,
                    font: docFont
                  })
                ],
                spacing: { after: 80 }
              })
            );
          }
          buildIdBiodataDocx();
        }

        closingParas.forEach((para) => {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: para, size: 22, font: docFont })],
              spacing: { after: 120, line: 300 }
            })
          );
        });

        const rightAlign = AlignmentType ? AlignmentType.RIGHT : undefined;
        children.push(
          new Paragraph({
            alignment: rightAlign,
            children: [new TextRun({ text: ctxMeta.signoff, size: 22, font: docFont })],
            spacing: { before: 160, after: 80 }
          })
        );

        let embeddedSig = false;
        if (
          cl.includeSignature !== false &&
          bio.signature &&
          ImageRun &&
          typeof S().fetchPngImageForDocx === "function"
        ) {
          const sigPng = await S().fetchPngImageForDocx(bio.signature, 150, 62);
          if (sigPng && sigPng.bytes && sigPng.bytes.length > 0) {
            children.push(
              new Paragraph({
                alignment: rightAlign,
                children: [
                  new ImageRun({
                    data: sigPng.bytes,
                    transformation: { width: sigPng.width, height: sigPng.height }
                  })
                ],
                spacing: { after: 80 }
              })
            );
            embeddedSig = true;
          }
        }
        if (!embeddedSig) {
          children.push(new Paragraph({ text: "", spacing: { after: 200 } }));
        }
        if (parts.resolvedSenderName) {
          children.push(
            new Paragraph({
              alignment: rightAlign,
              children: [
                new TextRun({
                  text: parts.resolvedSenderName,
                  bold: true,
                  size: 22,
                  color: headingHex,
                  font: docFont
                })
              ]
            })
          );
        }
      } else {
        // --- DOCX INTERNATIONAL FORMAT (ENGLISH) ---
        if (avatarPng && Table && TableRow && TableCell && WidthType) {
          const metaParas = [];
          if (parts.resolvedSenderName) {
            metaParas.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: parts.resolvedSenderName,
                    bold: true,
                    size: 28,
                    color: headingHex,
                    font: docFont
                  })
                ],
                spacing: { after: 30 }
              })
            );
          }
          if (bio.headline && parts.resolvedSenderName) {
            metaParas.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: bio.headline,
                    size: 20,
                    color: isModern ? safeAccentHex : "475569",
                    italics: !isModern,
                    font: docFont
                  })
                ],
                spacing: { after: 40 }
              })
            );
          }
          if (contactLine) {
            metaParas.push(
              new Paragraph({
                children: [new TextRun({ text: contactLine, size: 18, color: "475569", font: docFont })],
                spacing: { after: submetaLine ? 20 : 0 }
              })
            );
          }
          if (submetaLine) {
            metaParas.push(
              new Paragraph({
                children: [new TextRun({ text: submetaLine, size: 17, color: "64748B", font: docFont })]
              })
            );
          }
          if (!metaParas.length) metaParas.push(new Paragraph({ text: "" }));

          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: BorderStyle
                ? {
                    ...noBorders,
                    bottom: {
                      style: BorderStyle.SINGLE,
                      size: isModern ? 12 : 6,
                      color: isModern ? safeAccentHex : "CBD5E1"
                    }
                  }
                : noBorders,
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 15, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { right: 160, bottom: 100 },
                      children: [
                        new Paragraph({
                          children: [
                            new ImageRun({
                              data: avatarPng.bytes,
                              transformation: { width: avatarPng.width, height: avatarPng.height }
                            })
                          ]
                        })
                      ]
                    }),
                    new TableCell({
                      width: { size: 85, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { bottom: 100 },
                      children: metaParas
                    })
                  ]
                })
              ]
            })
          );
          children.push(new Paragraph({ text: "", spacing: { after: 80 } }));
        } else if (parts.resolvedSenderName || contactLine || submetaLine) {
          const headerAlign = isAcademic && AlignmentType ? AlignmentType.CENTER : undefined;
          if (parts.resolvedSenderName) {
            children.push(
              new Paragraph({
                alignment: headerAlign,
                children: [
                  new TextRun({
                    text: parts.resolvedSenderName,
                    bold: true,
                    size: 28,
                    color: headingHex,
                    font: docFont
                  })
                ],
                spacing: { after: bio.headline ? 30 : 40 }
              })
            );
          }
          if (bio.headline && parts.resolvedSenderName) {
            children.push(
              new Paragraph({
                alignment: headerAlign,
                children: [
                  new TextRun({
                    text: bio.headline,
                    size: 20,
                    color: isModern ? safeAccentHex : "475569",
                    italics: isAcademic,
                    font: docFont
                  })
                ],
                spacing: { after: contactLine || submetaLine ? 40 : 120 }
              })
            );
          }
          if (contactLine) {
            children.push(
              new Paragraph({
                alignment: headerAlign,
                children: [new TextRun({ text: contactLine, size: 18, color: "475569", font: docFont })],
                border:
                  !submetaLine && BorderStyle
                    ? {
                        bottom: {
                          style: BorderStyle.SINGLE,
                          size: isModern ? 12 : 6,
                          color: isModern ? safeAccentHex : "CBD5E1"
                        }
                      }
                    : undefined,
                spacing: { after: submetaLine ? 30 : 140 }
              })
            );
          }
          if (submetaLine) {
            children.push(
              new Paragraph({
                alignment: headerAlign,
                children: [new TextRun({ text: submetaLine, size: 17, color: "64748B", font: docFont })],
                border: BorderStyle
                  ? {
                      bottom: {
                        style: BorderStyle.SINGLE,
                        size: isModern ? 12 : 6,
                        color: isModern ? safeAccentHex : "CBD5E1"
                      }
                    }
                  : undefined,
                spacing: { after: 140 }
              })
            );
          }
        }

        if (parts.dateFormatted) {
          children.push(
            new Paragraph({
              alignment: tmplMeta.dateAlignRight && AlignmentType ? AlignmentType.RIGHT : undefined,
              children: [new TextRun({ text: parts.dateFormatted, size: 21, color: "334155", font: docFont })],
              spacing: { after: 140 }
            })
          );
        }

        const metaBorder =
          isModern && BorderStyle
            ? { left: { style: BorderStyle.SINGLE, size: 18, color: safeAccentHex } }
            : undefined;
        const metaIndent = isModern ? { left: 160 } : undefined;

        children.push(
          new Paragraph({
            border: metaBorder,
            indent: metaIndent,
            children: [new TextRun({ text: ctxMeta.toPrefix, size: 21, font: docFont })]
          })
        );
        children.push(
          new Paragraph({
            border: metaBorder,
            indent: metaIndent,
            children: [
              new TextRun({ text: parts.recipientFormatted, bold: true, size: 22, font: docFont })
            ]
          })
        );

        if (parts.companyFormatted || cl.companyAddress) {
          children.push(
            new Paragraph({
              border: metaBorder,
              indent: metaIndent,
              children: [
                new TextRun({
                  text: parts.companyFormatted || "",
                  bold: true,
                  size: 22,
                  font: docFont
                }),
                cl.companyAddress
                  ? new TextRun({
                      text: parts.companyFormatted ? ` — ${cl.companyAddress}` : cl.companyAddress,
                      size: 21,
                      font: docFont
                    })
                  : new TextRun({ text: "", font: docFont })
              ]
            })
          );
        }

        if (parts.subjectFullText) {
          children.push(
            new Paragraph({
              border: metaBorder,
              indent: metaIndent,
              children: [
                new TextRun({
                  text: `${ctxMeta.subjectLabel} `,
                  bold: true,
                  size: 22,
                  color: isModern ? safeAccentHex : "0F172A",
                  font: docFont
                }),
                new TextRun({
                  text: parts.subjectFullText,
                  bold: isModern || tmplMeta.id === "executive-minimal",
                  size: 22,
                  font: docFont
                })
              ],
              spacing: { before: 80, after: 140 }
            })
          );
        }

        children.push(new Paragraph({ text: "", spacing: { after: 60 } }));

        parts.rawParagraphs.forEach((para) => {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: para, size: 22, font: docFont })],
              spacing: { after: 140, line: isModern || tmplMeta.id === "executive-minimal" ? 280 : 310 }
            })
          );
        });

        children.push(
          new Paragraph({
            children: [new TextRun({ text: ctxMeta.signoff, size: 22, font: docFont })],
            spacing: { before: 140, after: 80 }
          })
        );

        let embeddedSig = false;
        if (
          cl.includeSignature !== false &&
          bio.signature &&
          ImageRun &&
          typeof S().fetchPngImageForDocx === "function"
        ) {
          const sigPng = await S().fetchPngImageForDocx(bio.signature, 150, 62);
          if (sigPng && sigPng.bytes && sigPng.bytes.length > 0) {
            children.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: sigPng.bytes,
                    transformation: { width: sigPng.width, height: sigPng.height }
                  })
                ],
                spacing: { after: 80 }
              })
            );
            embeddedSig = true;
          }
        }

        if (!embeddedSig) {
          children.push(new Paragraph({ text: "" }));
        }

        if (parts.resolvedSenderName) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: parts.resolvedSenderName,
                  bold: true,
                  size: 22,
                  color: headingHex,
                  font: docFont
                })
              ]
            })
          );
        }
      }

      const doc = new Document({
        sections: [{ properties: {}, children }]
      });

      const blob = await Packer.toBlob(doc);
      global.saveAs(blob, "cover-letter.docx");
      showToast("File DOCX Cover Letter diunduh.");
    } catch (err) {
      console.error("[CoverLetterStudio] DOCX Export failed:", err);
      showToast("Gagal membuat file DOCX Cover Letter. Periksa format gambar atau coba lagi.", true);
    } finally {
      if (exportBtn) {
        delete exportBtn.dataset.exporting;
        exportBtn.disabled = false;
        exportBtn.innerHTML = prevBtnHtml;
        refreshIcons(exportBtn);
      }
    }
  }

  // =========================================================================
  // 7. EVENT BINDING & LIFECYCLE
  // =========================================================================

  function bindEvents() {
    const panel = document.getElementById("panel-cover-letter");
    if (!panel || panel.dataset.clBound) return;
    panel.dataset.clBound = "1";

    panel.addEventListener("change", (e) => {
      if (!APP()) return;
      const t = e.target;

      if (t && t.id === "cover-letter-lang-select") {
        const curState = APP().getState();
        const prevLang = getActiveCoverLetterLang(curState);
        const nextLang = t.value === "en" ? "en" : "id";

        if (typeof S().setUiCoverLetterLang === "function") {
          S().setUiCoverLetterLang(nextLang);
        }

        const draftNow =
          typeof S().syncCoverLetterDraftFromForm === "function"
            ? S().syncCoverLetterDraftFromForm()
            : curState.coverLetter;

        runtimeState.pendingLangSuggestion = suggestPresetOnLanguageSwitch(
          prevLang,
          nextLang,
          draftNow || curState.coverLetter || {}
        );

        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ coverLetterLang: nextLang });
          if (typeof S().setStudioFeedback === "function") {
            S().setStudioFeedback(
              `Bahasa Cover Letter diubah ke ${nextLang === "en" ? "English" : "Bahasa Indonesia"}.`
            );
          }
        } else {
          renderFormAndPreview(APP().getState(), true);
          if (typeof S().renderStudioStatusBar === "function") {
            S().renderStudioStatusBar(APP().getState());
          }
        }
        return;
      }

      if (t && t.id === "cover-letter-template-select") {
        const nextTmpl = hasTemplate(t.value) ? t.value : "formal-standard";
        if (typeof S().setUiCoverLetterTemplate === "function") {
          S().setUiCoverLetterTemplate(nextTmpl);
        }
        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ coverLetterTemplate: nextTmpl });
        } else {
          renderFormAndPreview(APP().getState(), true);
          if (typeof S().renderStudioStatusBar === "function") {
            S().renderStudioStatusBar(APP().getState());
          }
        }
        return;
      }

      if (t && t.closest("#cover-letter-form")) {
        const prevPurpose = t.name === "purpose" || t.name === "experienceLevel";
        const draft =
          typeof S().syncCoverLetterDraftFromForm === "function"
            ? S().syncCoverLetterDraftFromForm()
            : null;
        if (prevPurpose && draft) {
          const matched = findMatchingPresetByBody(draft.body);
          const lang = getActiveCoverLetterLang(APP().getState());
          const targetList = getPresetsForContext({
            lang,
            purpose: draft.purpose,
            experienceLevel: draft.experienceLevel
          }).exact;
          const targetPreset = targetList[0];
          if (matched && targetPreset && matched.id !== targetPreset.id) {
            runtimeState.pendingLangSuggestion = {
              targetLang: lang,
              preset: targetPreset,
              isEmptyBody: false,
              reasonText: `Konteks diubah ke ${getContextMeta(draft.purpose, draft.experienceLevel, lang).purposeLabel} (${getContextMeta(draft.purpose, draft.experienceLevel, lang).experienceLabel}). Terapkan preset "${targetPreset.title}"?`
            };
          } else {
            runtimeState.pendingLangSuggestion = null;
          }
        }
        if (typeof S().evaluateFormDirty === "function") S().evaluateFormDirty("coverLetter");
        renderFormAndPreview(APP().getState(), true);
      }
    });

    panel.addEventListener("input", (e) => {
      if (!APP()) return;
      if (e.target && e.target.closest("#cover-letter-form")) {
        if (typeof S().syncCoverLetterDraftFromForm === "function") {
          S().syncCoverLetterDraftFromForm();
        }
        if (typeof S().evaluateFormDirty === "function") {
          S().evaluateFormDirty("coverLetter");
        }
        renderFormAndPreview(APP().getState(), true);
      }
    });

    panel.addEventListener("click", (e) => {
      if (!APP()) return;

      const mobBtn = e.target.closest("[data-cl-mobile-view]");
      if (mobBtn) {
        const wantPreview = mobBtn.getAttribute("data-cl-mobile-view") === "preview";
        if (typeof S().syncCoverLetterDraftFromForm === "function") {
          S().syncCoverLetterDraftFromForm();
        }
        if (typeof S().setMobileClPreview === "function") {
          S().setMobileClPreview(wantPreview);
        }
        renderFormAndPreview(APP().getState(), true);
        return;
      }

      if (e.target.closest("#btn-cl-apply-lang-preset")) {
        const pending = runtimeState.pendingLangSuggestion;
        const bodyEl = document.querySelector('#cover-letter-form textarea[name="body"]');
        if (pending && pending.preset && bodyEl) {
          bodyEl.value = pending.preset.body;
          runtimeState.pendingLangSuggestion = null;
          if (typeof S().syncCoverLetterDraftFromForm === "function") {
            S().syncCoverLetterDraftFromForm();
          }
          if (typeof S().evaluateFormDirty === "function") {
            S().evaluateFormDirty("coverLetter");
          }
          renderFormAndPreview(APP().getState(), true);
          showToast(`Preset "${pending.preset.title}" diterapkan.`);
        }
        return;
      }

      if (e.target.closest("#btn-cl-dismiss-lang-preset")) {
        runtimeState.pendingLangSuggestion = null;
        renderLangSyncBanner();
        return;
      }

      const tokenBtn = e.target.closest("[data-cl-token]");
      if (tokenBtn) {
        const token = tokenBtn.getAttribute("data-cl-token");
        const bodyEl = document.querySelector('#cover-letter-form textarea[name="body"]');
        if (typeof S().insertTextAtCursor === "function") {
          S().insertTextAtCursor(bodyEl, token);
        } else if (bodyEl) {
          bodyEl.value = `${bodyEl.value}${token}`;
        }
        if (typeof S().syncCoverLetterDraftFromForm === "function") {
          S().syncCoverLetterDraftFromForm();
        }
        if (typeof S().evaluateFormDirty === "function") {
          S().evaluateFormDirty("coverLetter");
        }
        renderFormAndPreview(APP().getState(), true);
        return;
      }

      const presetBtn = e.target.closest("[data-cl-preset]");
      if (presetBtn) {
        const presetId = presetBtn.getAttribute("data-cl-preset");
        const preset =
          COVER_LETTER_PRESETS.find((p) => p.id === presetId) ||
          (presetId === "en-pro"
            ? COVER_LETTER_PRESETS.find((p) => p.id === "en-work-exp")
            : presetId === "id-formal"
              ? COVER_LETTER_PRESETS.find((p) => p.id === "id-work-exp")
              : null);
        const bodyEl = document.querySelector('#cover-letter-form textarea[name="body"]');
        if (preset && bodyEl) {
          bodyEl.value = preset.body;
          runtimeState.pendingLangSuggestion = null;
          if (typeof S().syncCoverLetterDraftFromForm === "function") {
            S().syncCoverLetterDraftFromForm();
          }
          if (typeof S().evaluateFormDirty === "function") {
            S().evaluateFormDirty("coverLetter");
          }
          renderFormAndPreview(APP().getState(), true);
          showToast(`Preset "${preset.title}" diterapkan ke editor.`);
        }
        return;
      }

      const dlPdfBtn = e.target.closest("#btn-cl-download-pdf");
      if (dlPdfBtn) {
        downloadCoverLetterPdfDirect(dlPdfBtn);
        return;
      }

      if (e.target.closest("#btn-print-cl-pdf")) {
        if (typeof S().triggerPrintDialog === "function") {
          S().triggerPrintDialog();
        }
        return;
      }

      if (e.target.closest("#btn-export-cl-docx")) {
        exportCoverLetterDocx();
      }
    });
  }

  function renderIfActive(state) {
    bindEvents();
    ensurePreviewResizeObserver();
    const curState = state || APP()?.getState();
    if (!curState) return;
    renderFormAndPreview(curState, true);
  }

  function onTabActivated(state) {
    bindEvents();
    ensurePreviewResizeObserver();
    const curState = state || APP()?.getState();
    if (!curState) return;
    renderFormAndPreview(curState, true);
  }

  function getStatusMetricsText(state) {
    const curState = state || APP()?.getState();
    const clLang = getActiveCoverLetterLang(curState).toUpperCase();
    const clTmpl = getActiveCoverLetterTemplate(curState);
    const tmplMeta = getTemplateMeta(clTmpl);
    const cl = curState?.coverLetter || {};
    const ctxMeta = getContextMeta(cl.purpose, cl.experienceLevel, clLang.toLowerCase());
    return `Cover Letter • ${tmplMeta.label} (${clLang}) • ${ctxMeta.purposeLabel}`;
  }

  global.CoverLetterStudio = {
    TEMPLATES: COVER_LETTER_TEMPLATES,
    PRESETS: COVER_LETTER_PRESETS,
    registerTemplate,
    registerPreset,
    hasTemplate,
    getTemplateMeta,
    getContextMeta,
    getPresetsForContext,
    findMatchingPresetByBody,
    suggestPresetOnLanguageSwitch,
    extractPayloadFromForm,
    renderFormAndPreview,
    renderIfActive,
    onTabActivated,
    preparePrint,
    downloadPdf: downloadCoverLetterPdfDirect,
    exportDocx: exportCoverLetterDocx,
    getStatusMetricsText,
    clearPendingLangPrompt: () => {
      runtimeState.pendingLangSuggestion = null;
      renderLangSyncBanner();
    },
    getPendingLangPrompt: () => runtimeState.pendingLangSuggestion
  };
})(window);
