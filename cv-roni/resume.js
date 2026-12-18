/**
 * resume.js - Modular Resume Builder, Tray Drag-and-Drop, Typography/Visual Customizer,
 * Offline QR SVG Generator, Real-Time A4 Pagination, Direct PDF & DOCX Exporter.
 * Pure Vanilla JS (zero framework, zero CDN).
 */

(function (global) {
  "use strict";

  const RESUME_CONFIG_STORAGE_KEY = "portable_profile_builder_resume_config_v2";
  const LEGACY_RESUME_PRINT_KEY = "portable_profile_builder_resume_print_prefs_v1";

  const A4_MM_TO_PX = 3.7795275591;
  const A4_PORTRAIT_W = 794;
  const A4_PORTRAIT_H = 1123;
  const A4_LANDSCAPE_W = 1123;
  const A4_LANDSCAPE_H = 794;

  const DEFAULT_SECTION_ORDER = [
    "biodata",
    "experience",
    "education",
    "informalEdu",
    "skill",
    "project",
    "achievement",
    "courseTraining",
    "scientificPublication",
    "book",
    "language",
    "organization",
    "interest",
    "socialMedia"
  ];

  const COMPACT_SIDEBAR_KEYS = new Set([
    "biodata",
    "skill",
    "language",
    "interest",
    "socialMedia"
  ]);

  const INLINE_CONTAINER_KEYS = new Set(["skill", "language", "interest"]);

  const COLOR_PRESETS = [
    {
      id: "theme",
      label: "Ikuti Tema Studio",
      accent: "#1d4ed8",
      secondary: "#0f766e",
      text: "#0f172a",
      syncTheme: true
    },
    {
      id: "navy",
      label: "Corporate Navy",
      accent: "#1e3a8a",
      secondary: "#2563eb",
      text: "#0f172a"
    },
    {
      id: "emerald",
      label: "Emerald Sage",
      accent: "#0f766e",
      secondary: "#059669",
      text: "#0f172a"
    },
    {
      id: "burgundy",
      label: "Executive Burgundy",
      accent: "#9f1239",
      secondary: "#be123c",
      text: "#1e293b"
    },
    {
      id: "charcoal",
      label: "Warm Slate",
      accent: "#334155",
      secondary: "#64748b",
      text: "#0f172a"
    },
    {
      id: "ats-bw",
      label: "ATS Hitam-Putih",
      accent: "#111827",
      secondary: "#374151",
      text: "#000000",
      printSafeBw: true
    }
  ];

  function createDefaultResumeConfig() {
    return {
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      enabledSections: {}, // empty means all present sections enabled unless key === false
      itemOrderBySection: {},
      hiddenItemsBySection: {},
      pageBreakBefore: {},
      breakMode: "auto",

      fonts: {
        heading: "plus-jakarta-sans",
        subheading: "plus-jakarta-sans",
        body: "plus-jakarta-sans",
        subbody: "plus-jakarta-sans"
      },
      fontSizes: {
        heading: 16.5,
        subheading: 10.5,
        body: 9.2,
        subbody: 8
      },

      photo: {
        show: true,
        size: 70,
        position: "left", // left | right | top
        shape: "rounded", // circle | rounded | square
        effect: "none" // none | grayscale | contrast | framed | shadow
      },

      page: {
        orientation: "portrait", // portrait | landscape
        marginMm: 11,
        marginsMm: {
          top: 11,
          right: 11,
          bottom: 11,
          left: 11
        },
        lineHeight: 1.42,
        itemGapPx: 8,
        sectionGapPx: 14,
        includeUrls: true
      },

      cleanModernLayout: {
        columns: {
          skill: 1,
          interest: 1,
          socialMedia: 1
        },
        columnGapPx: 8
      },

      design: {
        colorPreset: "theme",
        accentColor: "#1d4ed8",
        secondaryColor: "#0f766e",
        textColor: "#0f172a",
        printSafeBw: false,
        titleDesign: "underline", // underline | left-accent | pill-bar | classic-line | minimal
        iconStyle: "badge", // badge | outline | minimal | none
        backgroundStyle: "white" // white | soft-tint | sidebar-tint | top-banner
      },

      qr: {
        enabled: false,
        source: "auto", // auto | custom
        customUrl: "",
        position: "header", // header | sidebar | footer
        size: 56,
        label: "Scan Profile"
      }
    };
  }

  const runtimeState = {
    loaded: false,
    config: createDefaultResumeConfig(),
    activeBuilderTab: "content", // content | typography | page | style
    mobileWorkspaceTab: "controls", // controls | preview
    expandedTraySections: {},
    isGeneratingPdf: false,
    dirtyNeedsRender: true,
    hasRenderedOnce: false,
    hasPendingPreviewChanges: false,
    pendingAlertReason: "",
    needsFitOnReveal: false,
    renderDebounceTimer: null,
    refreshBadgeTimer: null,
    refreshSpinTimer: null,
    fontsReadyHooked: false,
    previewObserverBound: false,
    printModalTriggerEl: null,
    lastPaginatedResult: null
  };

  function S() {
    return global.StudioShared || {};
  }

  function APP() {
    return (S().APP && S().APP()) || global.ProfileApp;
  }

  function escapeHtml(val) {
    if (typeof S().escapeHtml === "function") return S().escapeHtml(val);
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(url) {
    if (typeof S().sanitizeUrl === "function") return S().sanitizeUrl(url);
    if (APP() && typeof APP().sanitizeUrl === "function") return APP().sanitizeUrl(url);
    return String(url || "").trim();
  }

  function iconTag(name, cls = "ui-icon") {
    if (typeof S().iconTag === "function") return S().iconTag(name, cls);
    return `<i data-lucide="${escapeHtml(name || "circle")}" class="${escapeHtml(cls)}" aria-hidden="true"></i>`;
  }

  function refreshIcons(rootEl = document) {
    if (typeof S().refreshIcons === "function") S().refreshIcons(rootEl);
  }

  function showToast(msg, isError = false) {
    if (typeof S().showToast === "function") S().showToast(msg, isError);
  }

  function delayMs(ms = 120) {
    if (typeof S().delayMs === "function") return S().delayMs(ms);
    return new Promise((r) => setTimeout(r, ms));
  }

  function parseOptionalPercent(raw) {
    if (typeof S().parseOptionalPercent === "function") return S().parseOptionalPercent(raw);
    if (raw === "" || raw === null || raw === undefined) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
  }

  function getLanguageSubSkillsList(lng) {
    if (typeof S().getLanguageSubSkillsList === "function") return S().getLanguageSubSkillsList(lng);
    return [];
  }

  function getAvailablePrintFonts() {
    if (typeof S().getAvailablePrintFonts === "function") return S().getAvailablePrintFonts();
    return global.LOCAL_PRINT_FONTS || [{ id: "plus-jakarta-sans", label: "Plus Jakarta Sans", family: '"Plus Jakarta Sans", Arial, sans-serif' }];
  }

  function resolveValidPrintFontId(id) {
    if (typeof S().resolveValidPrintFontId === "function") return S().resolveValidPrintFontId(id);
    return id || "plus-jakarta-sans";
  }

  function getPrintFontStack(id) {
    if (typeof S().getPrintFontStack === "function") return S().getPrintFontStack(id);
    return '"Plus Jakarta Sans", Arial, sans-serif';
  }

  function getPrintFontLabel(id) {
    if (typeof S().getPrintFontLabel === "function") return S().getPrintFontLabel(id);
    return id || "Plus Jakarta Sans";
  }

  function clampNumber(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function sanitizeHexColor(raw, fallback = "#1d4ed8") {
    const str = String(raw || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(str)) return str.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(str)) {
      return `#${str[1]}${str[1]}${str[2]}${str[2]}${str[3]}${str[3]}`.toLowerCase();
    }
    return fallback;
  }

  function mixHexColor(hexA, hexB, weightA = 0.5) {
    const a = sanitizeHexColor(hexA, "#1d4ed8");
    const b = sanitizeHexColor(hexB, "#ffffff");
    const w = Math.min(1, Math.max(0, Number(weightA) || 0));
    const parse = (h) => [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16)
    ];
    const [r1, g1, b1] = parse(a);
    const [r2, g2, b2] = parse(b);
    const toHex = (n) => Math.round(n).toString(16).padStart(2, "0");
    return `#${toHex(r1 * w + r2 * (1 - w))}${toHex(g1 * w + g2 * (1 - w))}${toHex(b1 * w + b2 * (1 - w))}`;
  }

  // =========================================================================
  // PURE-JS OFFLINE QR CODE SVG GENERATOR (Byte Mode, ECC Level L, V1-V8)
  // =========================================================================

  const QR_GENERATOR = (function () {
    // Reed-Solomon GF(256) with primitive polynomial 0x11d (285)
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    (() => {
      let x = 1;
      for (let i = 0; i < 255; i += 1) {
        EXP[i] = x;
        LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
      }
      for (let i = 255; i < 512; i += 1) {
        EXP[i] = EXP[i - 255];
      }
    })();

    function gfMul(a, b) {
      if (a === 0 || b === 0) return 0;
      return EXP[LOG[a] + LOG[b]];
    }

    function rsGeneratorPoly(degree) {
      let poly = [1];
      for (let i = 0; i < degree; i += 1) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = EXP[i];
        for (let j = 0; j < poly.length; j += 1) {
          next[j] ^= poly[j];
          next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
      }
      return poly;
    }

    function rsComputeEcc(data, ecCount) {
      const gen = rsGeneratorPoly(ecCount);
      const res = new Uint8Array(data.length + ecCount);
      res.set(data, 0);
      for (let i = 0; i < data.length; i += 1) {
        const coef = res[i];
        if (coef === 0) continue;
        for (let j = 0; j < gen.length; j += 1) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
      return res.slice(data.length);
    }

    // Version 1..8, Error Correction Level L specs:
    // [size, totalDataCodewords, ecPerBlock, blocksG1, dataPerBlockG1, blocksG2, dataPerBlockG2, alignCenters]
    const VERSION_SPECS = {
      1: [21, 19, 7, 1, 19, 0, 0, []],
      2: [25, 34, 10, 1, 34, 0, 0, [6, 18]],
      3: [29, 55, 15, 1, 55, 0, 0, [6, 22]],
      4: [33, 80, 20, 1, 80, 0, 0, [6, 26]],
      5: [37, 108, 26, 1, 108, 0, 0, [6, 30]],
      6: [41, 136, 18, 2, 68, 0, 0, [6, 34]],
      7: [45, 156, 20, 2, 78, 0, 0, [6, 22, 38]],
      8: [49, 194, 24, 2, 97, 0, 0, [6, 24, 42]]
    };

    const VERSION_INFO_BITS = {
      7: 0x07c94,
      8: 0x085bc
    };

    // Format info for ECC L (01) + masks 0..7 (pre-XORed with 0x5412 per QR spec)
    const FORMAT_INFO_L = [
      0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976
    ];

    function utf8Bytes(str) {
      if (typeof TextEncoder !== "undefined") {
        return Array.from(new TextEncoder().encode(str));
      }
      const unescaped = encodeURIComponent(str);
      const bytes = [];
      for (let i = 0; i < unescaped.length; i += 1) {
        if (unescaped[i] === "%") {
          bytes.push(parseInt(unescaped.slice(i + 1, i + 3), 16));
          i += 2;
        } else {
          bytes.push(unescaped.charCodeAt(i));
        }
      }
      return bytes;
    }

    function encodeMatrix(text) {
      const bytes = utf8Bytes(String(text || ""));
      let version = 0;
      for (let v = 1; v <= 8; v += 1) {
        const cap = VERSION_SPECS[v][1];
        const headerBytes = v <= 9 ? 2 : 3;
        if (bytes.length + headerBytes <= cap) {
          version = v;
          break;
        }
      }
      if (!version) return null;

      const [size, totalDataCw, ecPerBlock, b1, d1, b2, d2, alignCoords] = VERSION_SPECS[version];
      const bits = [];
      const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i -= 1) {
          bits.push((val >>> i) & 1);
        }
      };

      // Mode: Byte (0100), Length (8 bits for V1-V9)
      pushBits(0b0100, 4);
      pushBits(bytes.length, 8);
      bytes.forEach((b) => pushBits(b, 8));

      const maxDataBits = totalDataCw * 8;
      const terminatorLen = Math.min(4, maxDataBits - bits.length);
      for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
      while (bits.length % 8 !== 0) bits.push(0);

      let padToggle = 0;
      while (bits.length < maxDataBits) {
        pushBits(padToggle ? 0x11 : 0xec, 8);
        padToggle ^= 1;
      }

      const dataCw = new Uint8Array(totalDataCw);
      for (let i = 0; i < totalDataCw; i += 1) {
        let byte = 0;
        for (let b = 0; b < 8; b += 1) {
          byte = (byte << 1) | (bits[i * 8 + b] || 0);
        }
        dataCw[i] = byte;
      }

      // Split blocks & compute ECC
      const dataBlocks = [];
      const ecBlocks = [];
      let offset = 0;
      for (let i = 0; i < b1; i += 1) {
        const blk = dataCw.slice(offset, offset + d1);
        offset += d1;
        dataBlocks.push(blk);
        ecBlocks.push(rsComputeEcc(blk, ecPerBlock));
      }
      for (let i = 0; i < b2; i += 1) {
        const blk = dataCw.slice(offset, offset + d2);
        offset += d2;
        dataBlocks.push(blk);
        ecBlocks.push(rsComputeEcc(blk, ecPerBlock));
      }

      // Interleave data + ECC codewords
      const finalStream = [];
      const maxDataLen = Math.max(d1, d2);
      for (let col = 0; col < maxDataLen; col += 1) {
        for (let row = 0; row < dataBlocks.length; row += 1) {
          if (col < dataBlocks[row].length) finalStream.push(dataBlocks[row][col]);
        }
      }
      for (let col = 0; col < ecPerBlock; col += 1) {
        for (let row = 0; row < ecBlocks.length; row += 1) {
          finalStream.push(ecBlocks[row][col]);
        }
      }

      // Convert final stream to bit array
      const streamBits = [];
      finalStream.forEach((byte) => {
        for (let b = 7; b >= 0; b -= 1) streamBits.push((byte >>> b) & 1);
      });

      // Build function module grid
      const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

      const setFunc = (r, c, val) => {
        if (r < 0 || r >= size || c < 0 || c >= size) return;
        mod[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      };

      const drawFinder = (top, left) => {
        for (let dr = -1; dr <= 7; dr += 1) {
          for (let dc = -1; dc <= 7; dc += 1) {
            const r = top + dr;
            const c = left + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) continue;
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            setFunc(r, c, inOuter && (onBorder || inInner));
          }
        }
      };

      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      // Alignment patterns
      if (alignCoords.length >= 2) {
        for (let i = 0; i < alignCoords.length; i += 1) {
          for (let j = 0; j < alignCoords.length; j += 1) {
            const cr = alignCoords[i];
            const cc = alignCoords[j];
            if (isFunc[cr][cc]) continue;
            for (let dr = -2; dr <= 2; dr += 1) {
              for (let dc = -2; dc <= 2; dc += 1) {
                const dark =
                  Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
                setFunc(cr + dr, cc + dc, dark);
              }
            }
          }
        }
      }

      // Timing patterns
      for (let i = 8; i < size - 8; i += 1) {
        if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0);
        if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0);
      }

      // Dark module
      setFunc(size - 8, 8, true);

      // Reserve format info cells
      for (let i = 0; i <= 8; i += 1) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
      }
      for (let i = size - 8; i < size; i += 1) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (i >= size - 7 && !isFunc[i][8]) setFunc(i, 8, false);
      }

      // Version info (V7-V8)
      if (version >= 7 && VERSION_INFO_BITS[version] !== undefined) {
        const vBits = VERSION_INFO_BITS[version];
        for (let i = 0; i < 18; i += 1) {
          const bit = ((vBits >>> i) & 1) === 1;
          const r = Math.floor(i / 3);
          const c = size - 11 + (i % 3);
          setFunc(r, c, bit);
          setFunc(c, r, bit);
        }
      }

      // Zigzag placement
      let bitIdx = 0;
      let dirUp = true;
      for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col -= 1;
        for (let step = 0; step < size; step += 1) {
          const row = dirUp ? size - 1 - step : step;
          for (let dx = 0; dx < 2; dx += 1) {
            const c = col - dx;
            if (!isFunc[row][c]) {
              mod[row][c] = bitIdx < streamBits.length ? streamBits[bitIdx] : 0;
              bitIdx += 1;
            }
          }
        }
        dirUp = !dirUp;
      }

      const maskCond = (mask, r, c) => {
        switch (mask) {
          case 0: return (r + c) % 2 === 0;
          case 1: return r % 2 === 0;
          case 2: return c % 3 === 0;
          case 3: return (r + c) % 3 === 0;
          case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
          case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
          case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
          case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
          default: return false;
        }
      };

      const placeFormatInfo = (grid, mask) => {
        const fmt = FORMAT_INFO_L[mask];
        for (let i = 0; i <= 5; i += 1) grid[8][i] = (fmt >>> (14 - i)) & 1;
        grid[8][7] = (fmt >>> 8) & 1;
        grid[8][8] = (fmt >>> 7) & 1;
        grid[7][8] = (fmt >>> 6) & 1;
        for (let i = 9; i <= 14; i += 1) grid[14 - i][8] = (fmt >>> (14 - i)) & 1;

        for (let i = 0; i <= 7; i += 1) grid[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
        for (let i = 8; i <= 14; i += 1) grid[8][size - 15 + i] = (fmt >>> (14 - i)) & 1;
      };

      const scoreMask = (grid) => {
        let penalty = 0;
        // Rule 1: 5+ consecutive same color
        for (let r = 0; r < size; r += 1) {
          let run = 1;
          for (let c = 1; c < size; c += 1) {
            if (grid[r][c] === grid[r][c - 1]) {
              run += 1;
              if (run === 5) penalty += 3;
              else if (run > 5) penalty += 1;
            } else {
              run = 1;
            }
          }
        }
        for (let c = 0; c < size; c += 1) {
          let run = 1;
          for (let r = 1; r < size; r += 1) {
            if (grid[r][c] === grid[r - 1][c]) {
              run += 1;
              if (run === 5) penalty += 3;
              else if (run > 5) penalty += 1;
            } else {
              run = 1;
            }
          }
        }
        // Rule 2: 2x2 blocks
        for (let r = 0; r < size - 1; r += 1) {
          for (let c = 0; c < size - 1; c += 1) {
            const v = grid[r][c];
            if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
              penalty += 3;
            }
          }
        }
        return penalty;
      };

      let bestMask = 0;
      let bestPenalty = Infinity;
      let bestGrid = null;

      for (let m = 0; m < 8; m += 1) {
        const candidate = mod.map((row, r) => {
          const copy = new Int8Array(row);
          for (let c = 0; c < size; c += 1) {
            if (!isFunc[r][c] && maskCond(m, r, c)) {
              copy[c] ^= 1;
            }
          }
          return copy;
        });
        placeFormatInfo(candidate, m);
        const pen = scoreMask(candidate);
        if (pen < bestPenalty) {
          bestPenalty = pen;
          bestMask = m;
          bestGrid = candidate;
        }
      }

      return { size, grid: bestGrid, version, mask: bestMask };
    }

    function toSvg(url, { sizePx = 56, fgColor = "#0f172a", bgColor = "#ffffff" } = {}) {
      const encoded = encodeMatrix(url);
      if (!encoded || !encoded.grid) return "";
      const { size, grid } = encoded;
      const quiet = 2;
      const total = size + quiet * 2;
      let paths = "";
      for (let r = 0; r < size; r += 1) {
        let runStart = -1;
        for (let c = 0; c <= size; c += 1) {
          const isDark = c < size && grid[r][c] === 1;
          if (isDark && runStart === -1) {
            runStart = c;
          } else if (!isDark && runStart !== -1) {
            const len = c - runStart;
            paths += `M${runStart + quiet},${r + quiet}h${len}v1h-${len}z`;
            runStart = -1;
          }
        }
      }
      const px = Math.max(36, Math.min(110, Number(sizePx) || 56));
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="${escapeHtml(bgColor)}"/><path d="${paths}" fill="${escapeHtml(fgColor)}"/></svg>`;
    }

    return { encodeMatrix, toSvg };
  })();

  // =========================================================================
  // CONFIG NORMALIZATION, PERSISTENCE & PRESETS
  // =========================================================================

  function normalizeOrderArray(arr, fallbackArr) {
    const out = [];
    const seen = new Set();
    if (Array.isArray(arr)) {
      arr.forEach((k) => {
        const key = String(k || "").trim();
        if (key && !seen.has(key)) {
          seen.add(key);
          out.push(key);
        }
      });
    }
    if (Array.isArray(fallbackArr)) {
      fallbackArr.forEach((k) => {
        if (k && !seen.has(k)) {
          seen.add(k);
          out.push(k);
        }
      });
    }
    return out;
  }

  function normalizeResumeConfig(raw) {
    const def = createDefaultResumeConfig();
    if (!raw || typeof raw !== "object") return def;

    const cfg = createDefaultResumeConfig();

    cfg.sectionOrder = normalizeOrderArray(raw.sectionOrder, DEFAULT_SECTION_ORDER);

    if (raw.enabledSections && typeof raw.enabledSections === "object" && !Array.isArray(raw.enabledSections)) {
      Object.entries(raw.enabledSections).forEach(([k, v]) => {
        if (typeof v === "boolean") cfg.enabledSections[k] = v;
      });
    }

    if (raw.itemOrderBySection && typeof raw.itemOrderBySection === "object" && !Array.isArray(raw.itemOrderBySection)) {
      Object.entries(raw.itemOrderBySection).forEach(([secKey, ids]) => {
        if (Array.isArray(ids)) {
          cfg.itemOrderBySection[secKey] = ids.map((id) => String(id));
        }
      });
    }

    if (raw.hiddenItemsBySection && typeof raw.hiddenItemsBySection === "object" && !Array.isArray(raw.hiddenItemsBySection)) {
      Object.entries(raw.hiddenItemsBySection).forEach(([secKey, map]) => {
        if (map && typeof map === "object" && !Array.isArray(map)) {
          const clean = {};
          Object.entries(map).forEach(([id, flag]) => {
            if (flag) clean[id] = true;
          });
          if (Object.keys(clean).length) cfg.hiddenItemsBySection[secKey] = clean;
        }
      });
    }

    if (raw.pageBreakBefore && typeof raw.pageBreakBefore === "object" && !Array.isArray(raw.pageBreakBefore)) {
      Object.entries(raw.pageBreakBefore).forEach(([k, v]) => {
        if (v) cfg.pageBreakBefore[k] = true;
      });
    }

    cfg.breakMode = raw.breakMode === "custom" ? "custom" : "auto";

    const rf = raw.fonts && typeof raw.fonts === "object" ? raw.fonts : {};
    cfg.fonts = {
      heading: resolveValidPrintFontId(rf.heading || def.fonts.heading),
      subheading: resolveValidPrintFontId(rf.subheading || def.fonts.subheading),
      body: resolveValidPrintFontId(rf.body || def.fonts.body),
      subbody: resolveValidPrintFontId(rf.subbody || def.fonts.subbody)
    };

    const rfs = raw.fontSizes && typeof raw.fontSizes === "object" ? raw.fontSizes : {};
    cfg.fontSizes = {
      heading: clampNumber(rfs.heading, 11, 34, def.fontSizes.heading),
      subheading: clampNumber(rfs.subheading, 8.5, 22, def.fontSizes.subheading),
      body: clampNumber(rfs.body, 7.5, 16, def.fontSizes.body),
      subbody: clampNumber(rfs.subbody, 6.5, 14, def.fontSizes.subbody)
    };

    const rph = raw.photo && typeof raw.photo === "object" ? raw.photo : {};
    cfg.photo = {
      show: typeof rph.show === "boolean" ? rph.show : def.photo.show,
      size: Math.round(clampNumber(rph.size, 42, 124, def.photo.size)),
      position: ["left", "right", "top"].includes(rph.position) ? rph.position : def.photo.position,
      shape: ["circle", "rounded", "square"].includes(rph.shape) ? rph.shape : def.photo.shape,
      effect: ["none", "grayscale", "contrast", "framed", "shadow"].includes(rph.effect)
        ? rph.effect
        : def.photo.effect
    };

    const rpg = raw.page && typeof raw.page === "object" ? raw.page : {};
    const legacyMargin = Math.round(clampNumber(rpg.marginMm, 5, 30, def.page.marginMm));
    const rm = rpg.marginsMm && typeof rpg.marginsMm === "object" ? rpg.marginsMm : {};
    const marginsMm = {
      top: Math.round(clampNumber(rm.top, 5, 30, legacyMargin)),
      right: Math.round(clampNumber(rm.right, 5, 30, legacyMargin)),
      bottom: Math.round(clampNumber(rm.bottom, 5, 30, legacyMargin)),
      left: Math.round(clampNumber(rm.left, 5, 30, legacyMargin))
    };
    cfg.page = {
      orientation: rpg.orientation === "landscape" ? "landscape" : "portrait",
      marginMm: marginsMm.top,
      marginsMm,
      lineHeight: Number(clampNumber(rpg.lineHeight, 1.15, 1.85, def.page.lineHeight).toFixed(2)),
      itemGapPx: Math.round(clampNumber(rpg.itemGapPx, 2, 20, def.page.itemGapPx)),
      sectionGapPx: Math.round(clampNumber(rpg.sectionGapPx, 6, 30, def.page.sectionGapPx)),
      includeUrls: typeof rpg.includeUrls === "boolean" ? rpg.includeUrls : def.page.includeUrls
    };

    const rcml = raw.cleanModernLayout && typeof raw.cleanModernLayout === "object" ? raw.cleanModernLayout : {};
    const rcols = rcml.columns && typeof rcml.columns === "object" ? rcml.columns : {};
    const normCol = (v) => ([1, 2, 3, 4].includes(Number(v)) ? Number(v) : 1);
    cfg.cleanModernLayout = {
      columns: {
        skill: normCol(rcols.skill),
        interest: normCol(rcols.interest),
        socialMedia: normCol(rcols.socialMedia)
      },
      columnGapPx: Math.round(clampNumber(rcml.columnGapPx, 4, 28, def.cleanModernLayout.columnGapPx))
    };

    const rds = raw.design && typeof raw.design === "object" ? raw.design : {};
    cfg.design = {
      colorPreset: String(rds.colorPreset || def.design.colorPreset),
      accentColor: sanitizeHexColor(rds.accentColor, def.design.accentColor),
      secondaryColor: sanitizeHexColor(rds.secondaryColor, def.design.secondaryColor),
      textColor: sanitizeHexColor(rds.textColor, def.design.textColor),
      printSafeBw: Boolean(rds.printSafeBw),
      titleDesign: ["underline", "left-accent", "pill-bar", "classic-line", "minimal"].includes(rds.titleDesign)
        ? rds.titleDesign
        : def.design.titleDesign,
      iconStyle: ["badge", "outline", "minimal", "none"].includes(rds.iconStyle)
        ? rds.iconStyle
        : def.design.iconStyle,
      backgroundStyle: ["white", "soft-tint", "sidebar-tint", "top-banner"].includes(rds.backgroundStyle)
        ? rds.backgroundStyle
        : def.design.backgroundStyle
    };

    const rqr = raw.qr && typeof raw.qr === "object" ? raw.qr : {};
    cfg.qr = {
      enabled: Boolean(rqr.enabled),
      source: rqr.source === "custom" ? "custom" : "auto",
      customUrl: String(rqr.customUrl || "").trim().slice(0, 180),
      position: ["header", "sidebar", "footer"].includes(rqr.position) ? rqr.position : "header",
      size: Math.round(clampNumber(rqr.size, 40, 88, def.qr.size)),
      label: String(rqr.label !== undefined ? rqr.label : def.qr.label).slice(0, 32)
    };

    return cfg;
  }

  function getNormalizedMarginsMm(cfg) {
    const def = 11;
    const pg = cfg && cfg.page ? cfg.page : {};
    const fallback = Math.round(clampNumber(pg.marginMm, 5, 30, def));
    const m = pg.marginsMm && typeof pg.marginsMm === "object" ? pg.marginsMm : {};
    return {
      top: Math.round(clampNumber(m.top, 5, 30, fallback)),
      right: Math.round(clampNumber(m.right, 5, 30, fallback)),
      bottom: Math.round(clampNumber(m.bottom, 5, 30, fallback)),
      left: Math.round(clampNumber(m.left, 5, 30, fallback))
    };
  }

  function getCleanModernColumnCount(cfg, secKey, template) {
    if (template !== "clean-modern") return 1;
    if (!["skill", "interest", "socialMedia"].includes(secKey)) return 1;
    const val = Number(cfg?.cleanModernLayout?.columns?.[secKey]);
    return [2, 3, 4].includes(val) ? val : 1;
  }

  function getTemplateCapabilities(template) {
    if (template === "classic-formal") {
      return {
        supportsPhoto: false,
        supportsColors: false,
        supportsTitleDesign: false,
        supportsIconStyle: false,
        supportsBackground: false,
        supportsSidebarTint: false,
        supportsCleanModernColumns: false,
        supportsPageBreaks: true
      };
    }
    if (template === "compact") {
      return {
        supportsPhoto: true,
        supportsColors: true,
        supportsTitleDesign: true,
        supportsIconStyle: true,
        supportsBackground: true,
        supportsSidebarTint: true,
        supportsCleanModernColumns: false,
        supportsPageBreaks: false
      };
    }
    return {
      supportsPhoto: true,
      supportsColors: true,
      supportsTitleDesign: true,
      supportsIconStyle: true,
      supportsBackground: true,
      supportsSidebarTint: false,
      supportsCleanModernColumns: true,
      supportsPageBreaks: true
    };
  }

  function migrateLegacyPrefsIntoConfig() {
    try {
      const legacyRaw = global.localStorage ? global.localStorage.getItem(LEGACY_RESUME_PRINT_KEY) : null;
      if (!legacyRaw) return null;
      const p = JSON.parse(legacyRaw);
      if (!p || typeof p !== "object") return null;
      const migrated = createDefaultResumeConfig();
      if (typeof p.printFontFamily === "string") {
        const fid = resolveValidPrintFontId(p.printFontFamily);
        migrated.fonts = { heading: fid, subheading: fid, body: fid, subbody: fid };
      }
      if (p.printFontSizes && typeof p.printFontSizes === "object") {
        migrated.fontSizes.heading = clampNumber(p.printFontSizes.heading, 11, 34, 16.5);
        migrated.fontSizes.subheading = clampNumber(p.printFontSizes.subHeading, 8.5, 22, 10.5);
        migrated.fontSizes.body = clampNumber(p.printFontSizes.body, 7.5, 16, 9.2);
        migrated.fontSizes.subbody = clampNumber(p.printFontSizes.subBody, 6.5, 14, 8);
      }
      if (typeof p.printIncludeImages === "boolean") migrated.photo.show = p.printIncludeImages;
      if (typeof p.printIncludeUrls === "boolean") migrated.page.includeUrls = p.printIncludeUrls;
      if (Number.isFinite(Number(p.printMarginMm))) {
        const mm = Math.round(clampNumber(p.printMarginMm, 5, 30, 11));
        migrated.page.marginMm = mm;
        migrated.page.marginsMm = { top: mm, right: mm, bottom: mm, left: mm };
      }
      if (p.printManualBreaks && typeof p.printManualBreaks === "object") {
        migrated.pageBreakBefore = { ...p.printManualBreaks };
      }
      if (p.printExcludedSections && typeof p.printExcludedSections === "object") {
        Object.entries(p.printExcludedSections).forEach(([k, val]) => {
          if (val) migrated.enabledSections[k] = false;
        });
      }
      if (p.printExcludedItems && typeof p.printExcludedItems === "object") {
        migrated.hiddenItemsBySection = { ...p.printExcludedItems };
      }
      return normalizeResumeConfig(migrated);
    } catch (_) {
      return null;
    }
  }

  function loadConfig(force = false) {
    if (runtimeState.loaded && !force) return runtimeState.config;
    runtimeState.loaded = true;
    try {
      const raw = global.localStorage ? global.localStorage.getItem(RESUME_CONFIG_STORAGE_KEY) : null;
      if (raw) {
        runtimeState.config = normalizeResumeConfig(JSON.parse(raw));
      } else {
        runtimeState.config = migrateLegacyPrefsIntoConfig() || createDefaultResumeConfig();
      }
    } catch (_) {
      runtimeState.config = createDefaultResumeConfig();
    }
    return runtimeState.config;
  }

  function saveConfig() {
    try {
      if (!global.localStorage) return;
      global.localStorage.setItem(RESUME_CONFIG_STORAGE_KEY, JSON.stringify(runtimeState.config));
    } catch (err) {
      console.warn("[ResumeStudio] Gagal menyimpan resumeConfig:", err);
    }
  }

  function resetConfigToDefault() {
    runtimeState.config = createDefaultResumeConfig();
    saveConfig();
  }

  // =========================================================================
  // PROFILE INTEGRATION, SAFE SYNC & LABEL DICTIONARIES
  // =========================================================================

  function getResumeActiveLang(state) {
    const saved =
      state?.settings?.resumeLang === "en" || state?.settings?.resumeLang === "id"
        ? state.settings.resumeLang
        : state?.settings?.documentLang === "en"
          ? "en"
          : "id";
    if (APP() && APP().getSourceType() === "url") {
      const ov = typeof S().getUiResumeLang === "function" ? S().getUiResumeLang() : null;
      return ov === "en" || ov === "id" ? ov : saved;
    }
    return saved;
  }

  function getResumeActiveTemplate(state) {
    const saved = state?.settings?.resumeTemplate || "clean-modern";
    const valid = new Set(["clean-modern", "classic-formal", "compact"]);
    if (APP() && APP().getSourceType() === "url") {
      const ov = typeof S().getUiResumeTemplate === "function" ? S().getUiResumeTemplate() : null;
      return valid.has(ov) ? ov : valid.has(saved) ? saved : "clean-modern";
    }
    return valid.has(saved) ? saved : "clean-modern";
  }

  function getResumeTemplateDisplayName(tmpl) {
    if (tmpl === "classic-formal") return "Classic Formal (ATS)";
    if (tmpl === "compact") return "Compact (2 Kolom)";
    return "Clean Modern";
  }

  function getResumeLabels(docLang) {
    if (docLang === "en") {
      return {
        biodata: "Personal Details",
        experience: "Work Experience",
        education: "Education",
        informalEdu: "Informal Education",
        skills: "Skills",
        achievements: "Achievements & Awards",
        courses: "Courses & Training",
        publications: "Scientific Publications",
        books: "Books & Authorship",
        languages: "Languages",
        organizations: "Organizations",
        projects: "Projects & Portfolio",
        interests: "Interests",
        social: "Social & Links",
        score: "GPA / Score",
        present: "Present",
        credential: "Credential",
        news: "Coverage",
        link: "Link",
        emptyNote: "No active sections or items selected for this Resume. Enable items in the Content Tray."
      };
    }
    return {
      biodata: "Biodata & Kontak",
      experience: "Pengalaman Kerja",
      education: "Pendidikan Formal",
      informalEdu: "Pendidikan Non-Formal",
      skills: "Keahlian (Skills)",
      achievements: "Prestasi & Penghargaan",
      courses: "Kursus & Pelatihan",
      publications: "Publikasi Ilmiah",
      books: "Buku & Karya",
      languages: "Bahasa",
      organizations: "Organisasi",
      projects: "Proyek & Portofolio",
      interests: "Minat & Hobi",
      social: "Tautan & Media Sosial",
      score: "Skor / IPK",
      present: "Sekarang",
      credential: "Kredensial",
      news: "Liputan",
      link: "Tautan",
      emptyNote: "Tidak ada bagian atau item aktif untuk Resume. Centang bagian atau item pada panel Isi & Urutan."
    };
  }

  function getSectionIconName(secKey, state) {
    if (secKey === "biodata") return state?.profile?.bio?.icon || "user";
    if (secKey === "informalEdu") return "book-open";
    return state?.profile?.[secKey]?.icon || APP()?.SECTION_META?.[secKey]?.icon || "list";
  }

  const MONTHS_FULL_ID = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const MONTHS_SHORT_ID = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
  ];
  const MONTHS_FULL_EN = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const MONTHS_SHORT_EN = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];

  function formatResumeDateToken(rawVal, docLang = "id") {
    const clean = String(rawVal || "").trim();
    if (!clean) return "";
    const lang = docLang === "en" ? "en" : "id";
    if (/^(present|sekarang|current|saat ini|now)$/i.test(clean)) {
      return lang === "en" ? "Present" : "Sekarang";
    }

    const fullMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(clean);
    if (fullMatch) {
      const year = parseInt(fullMatch[1], 10);
      const monthIdx = parseInt(fullMatch[2], 10) - 1;
      const day = parseInt(fullMatch[3], 10);
      if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
        return lang === "en"
          ? `${MONTHS_FULL_EN[monthIdx]} ${day}, ${year}`
          : `${day} ${MONTHS_FULL_ID[monthIdx]} ${year}`;
      }
      return clean;
    }

    const ymMatch = /^(\d{4})[-/](\d{1,2})$/.exec(clean);
    if (ymMatch) {
      const year = parseInt(ymMatch[1], 10);
      const monthIdx = parseInt(ymMatch[2], 10) - 1;
      if (monthIdx >= 0 && monthIdx <= 11) {
        const mon = lang === "en" ? MONTHS_SHORT_EN[monthIdx] : MONTHS_SHORT_ID[monthIdx];
        return `${mon} ${year}`;
      }
      return clean;
    }

    return clean;
  }

  function formatResumePeriodRange(startRaw, endRaw, isCurrent, docLang = "id", presentLabel = "") {
    const start = formatResumeDateToken(startRaw, docLang);
    const end = isCurrent
      ? presentLabel || (docLang === "en" ? "Present" : "Sekarang")
      : formatResumeDateToken(endRaw, docLang);
    return [start, end].filter(Boolean).join(" - ");
  }

  function formatResumePeriodText(rawPeriod, docLang = "id") {
    const clean = String(rawPeriod || "").trim();
    if (!clean) return "";
    const parts = clean.split(/\s*(?:\s[-–—]\s|\bs\/d\b|\bto\b|\bsampai\b)\s*/i);
    if (parts.length === 2) {
      const left = formatResumeDateToken(parts[0], docLang);
      const right = formatResumeDateToken(parts[1], docLang);
      return [left, right].filter(Boolean).join(" - ");
    }
    return formatResumeDateToken(clean, docLang);
  }

  function formatResumeBiodataItemValue(bioItem, docLang = "id") {
    if (!bioItem) return "";
    const val = String(bioItem.value || "").trim();
    if (!val) return "";
    if (bioItem.key === "dateOfBirth") {
      return formatResumeDateToken(val, docLang);
    }
    return val;
  }

  function formatResumeCustomItemSummary(sectionKey, item, labels, docLang = "id") {
    if (!item || typeof item !== "object") return { title: "Item", meta: "" };
    if (sectionKey === "experience") {
      const period = formatResumePeriodRange(item.startDate, item.endDate, item.isCurrent, docLang, labels.present);
      return {
        title: item.role || labels.experience,
        meta: [item.company, period].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "education" || sectionKey === "informalEdu") {
      const isFormal = sectionKey === "education";
      const period = formatResumePeriodRange(item.entryYear, item.graduationYear, false, docLang, labels.present);
      return {
        title: item.schoolOrCampus || (isFormal ? labels.education : labels.informalEdu),
        meta: [isFormal ? item.department : "", period].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "skill") {
      const pct = parseOptionalPercent(item.percentage);
      return {
        title: item.name || labels.skills,
        meta: [item.category, item.level, pct !== null ? `${pct}/100` : ""].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "achievement") {
      return {
        title: item.title || labels.achievements,
        meta: [item.issuer, formatResumeDateToken(item.year, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "courseTraining") {
      return {
        title: item.title || labels.courses,
        meta: [item.organizer, formatResumeDateToken(item.year, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "scientificPublication") {
      return {
        title: item.title || labels.publications,
        meta: [item.journalOrConference, formatResumeDateToken(item.year, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "book") {
      return {
        title: item.title || labels.books,
        meta: [item.publisher, formatResumeDateToken(item.year, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "language") {
      return {
        title: item.language || labels.languages,
        meta: [item.proficiency, item.testName].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "organization") {
      return {
        title: item.organizationName || labels.organizations,
        meta: [item.role, formatResumePeriodText(item.period, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "project") {
      return {
        title: item.title || labels.projects,
        meta: [item.role, formatResumeDateToken(item.year, docLang)].filter(Boolean).join(" • ")
      };
    }
    if (sectionKey === "interest") {
      return { title: item.name || labels.interests, meta: item.note || "" };
    }
    if (sectionKey === "socialMedia") {
      return { title: item.platform || labels.social, meta: item.username || item.url || "" };
    }
    return { title: item.title || item.name || "Item", meta: "" };
  }

  /**
   * Builds raw catalog from ProfileApp state WITHOUT losing any user layout order.
   * Splits `education` cleanly into `education` (formal) & `informalEdu` (informal).
   */
  function buildRawResumeCatalog(state, docLang, template) {
    const labels = getResumeLabels(docLang);
    const mapByKey = new Map();

    const headerHandledKeys = new Set(["avatar", "fullName", "professionalTitle", "email", "phone", "address"]);
    const excludedBioKeys =
      template === "compact" ? new Set(["avatar", "fullName", "professionalTitle"]) : headerHandledKeys;

    const biodataItems = APP()
      .getFilteredBiodata("profileResume", state)
      .filter((x) => x && String(x.value || "").trim() && !excludedBioKeys.has(x.key));

    if (biodataItems.length) {
      mapByKey.set("biodata", {
        key: "biodata",
        title: labels.biodata,
        icon: getSectionIconName("biodata", state),
        column: "sidebar",
        isInlineContainer: true,
        items: biodataItems.map((d) => ({
          id: String(d.key),
          title: d.label,
          meta: formatResumeBiodataItemValue(d, docLang),
          raw: d
        }))
      });
    }

    const eduAll = Array.isArray(state?.profile?.education?.items) ? state.profile.education.items : [];
    const formalEduItems = eduAll.filter((ed) => ed && ed.type !== "informal" && (ed.schoolOrCampus || ed.department || ed.note));
    const informalEduItems = eduAll.filter((ed) => ed && ed.type === "informal" && (ed.schoolOrCampus || ed.note));

    const sectionSources = [
      ["experience", labels.experience, state?.profile?.experience?.items || []],
      ["education", labels.education, formalEduItems],
      ["informalEdu", labels.informalEdu, informalEduItems],
      ["skill", labels.skills, state?.profile?.skill?.items || []],
      ["project", labels.projects, state?.profile?.project?.items || []],
      ["achievement", labels.achievements, state?.profile?.achievement?.items || []],
      ["courseTraining", labels.courses, state?.profile?.courseTraining?.items || []],
      ["scientificPublication", labels.publications, state?.profile?.scientificPublication?.items || []],
      ["book", labels.books, state?.profile?.book?.items || []],
      ["language", labels.languages, state?.profile?.language?.items || []],
      ["organization", labels.organizations, state?.profile?.organization?.items || []],
      ["interest", labels.interests, state?.profile?.interest?.items || []],
      ["socialMedia", labels.social, state?.profile?.socialMedia?.items || []]
    ];

    sectionSources.forEach(([secKey, title, rawArr]) => {
      const cleanArr = Array.isArray(rawArr) ? rawArr.filter((it) => it && typeof it === "object") : [];
      if (!cleanArr.length) return;
      mapByKey.set(secKey, {
        key: secKey,
        title,
        icon: getSectionIconName(secKey, state),
        column: COMPACT_SIDEBAR_KEYS.has(secKey) ? "sidebar" : "main",
        isInlineContainer: INLINE_CONTAINER_KEYS.has(secKey),
        items: cleanArr.map((it, idx) => {
          const summary = formatResumeCustomItemSummary(secKey, it, labels, docLang);
          return {
            id: String(it.id || `${secKey}-${idx}`),
            title: summary.title,
            meta: summary.meta,
            raw: it
          };
        })
      });
    });

    // Sync sectionOrder cleanly without losing unknown/new items
    const cfg = loadConfig();
    const order = normalizeOrderArray(cfg.sectionOrder, DEFAULT_SECTION_ORDER);
    const orderedCatalog = [];

    order.forEach((key) => {
      const sec = mapByKey.get(key);
      if (!sec) return;
      // Order items safely according to itemOrderBySection[key]
      const savedOrder = cfg.itemOrderBySection[key];
      if (Array.isArray(savedOrder) && savedOrder.length) {
        const idxMap = new Map();
        savedOrder.forEach((id, i) => idxMap.set(String(id), i));
        sec.items.sort((a, b) => {
          const ia = idxMap.has(a.id) ? idxMap.get(a.id) : 999999;
          const ib = idxMap.has(b.id) ? idxMap.get(b.id) : 999999;
          return ia - ib;
        });
      }
      orderedCatalog.push(sec);
      mapByKey.delete(key);
    });

    // Append any remaining keys
    mapByKey.forEach((sec) => orderedCatalog.push(sec));
    return orderedCatalog;
  }

  // =========================================================================
  // RESOLVED VISUAL STYLES, HEADER, QR, AND SECTION HTML RENDERING
  // =========================================================================

  function resolveDesignPalette(state) {
    const cfg = loadConfig();
    const d = cfg.design;
    if (d.printSafeBw) {
      return {
        accent: "#111827",
        secondary: "#374151",
        text: "#000000",
        muted: "#4b5563",
        isBw: true
      };
    }
    if (d.colorPreset === "theme") {
      const t = state?.settings?.theme || {};
      return {
        accent: sanitizeHexColor(t.accentColor, "#1d4ed8"),
        secondary: sanitizeHexColor(t.secondaryColor, "#0f766e"),
        text: sanitizeHexColor(d.textColor, "#0f172a"),
        muted: "#475569",
        isBw: false
      };
    }
    return {
      accent: sanitizeHexColor(d.accentColor, "#1d4ed8"),
      secondary: sanitizeHexColor(d.secondaryColor, "#0f766e"),
      text: sanitizeHexColor(d.textColor, "#0f172a"),
      muted: "#475569",
      isBw: false
    };
  }

  function resolveQrTargetUrl(state) {
    const cfg = loadConfig();
    if (!cfg.qr.enabled) return "";
    if (cfg.qr.source === "custom") {
      return sanitizeUrl(cfg.qr.customUrl);
    }
    // Auto-pick best portfolio / LinkedIn / GitHub / website from socialMedia or current URL
    const socials = Array.isArray(state?.profile?.socialMedia?.items) ? state.profile.socialMedia.items : [];
    const preferred =
      socials.find((s) => /website|portfolio|linkedin|github/i.test(String(s.platform || ""))) ||
      socials.find((s) => sanitizeUrl(s.url));
    if (preferred && sanitizeUrl(preferred.url)) {
      return sanitizeUrl(preferred.url);
    }
    if (cfg.qr.customUrl && sanitizeUrl(cfg.qr.customUrl)) {
      return sanitizeUrl(cfg.qr.customUrl);
    }
    const href = String(global.location && global.location.href ? global.location.href : "").split("#")[0];
    return sanitizeUrl(href.replace(/studio\.html$/i, "index.html"));
  }

  function renderQrBlockHtml(state, palette, contextPos) {
    const cfg = loadConfig();
    if (!cfg.qr.enabled) return "";
    const pos = cfg.qr.position || "header";
    if (pos !== contextPos) return "";
    const qrUrl = resolveQrTargetUrl(state);
    if (!qrUrl) return "";

    const svg = QR_GENERATOR.toSvg(qrUrl, {
      sizePx: cfg.qr.size || 56,
      fgColor: palette.isBw ? "#000000" : palette.text || "#0f172a",
      bgColor: "#ffffff"
    });
    if (!svg) return "";
    const labelHtml = cfg.qr.label
      ? `<span class="doc-qr-label">${escapeHtml(cfg.qr.label)}</span>`
      : "";
    return `
      <div class="doc-qr-box doc-qr-pos-${escapeHtml(pos)}" title="${escapeHtml(qrUrl)}">
        <div class="doc-qr-svg-frame">${svg}</div>
        ${labelHtml}
      </div>
    `;
  }

  function getSurfaceStyleVarsString(state, template) {
    const cfg = loadConfig();
    const palette = resolveDesignPalette(state);
    const isAts = template === "classic-formal";
    const margins = getNormalizedMarginsMm(cfg);
    const colGapPx = clampNumber(cfg.cleanModernLayout?.columnGapPx, 4, 28, 8);

    const fH = getPrintFontStack(cfg.fonts.heading);
    const fSh = getPrintFontStack(cfg.fonts.subheading);
    const fB = getPrintFontStack(cfg.fonts.body);
    const fSb = getPrintFontStack(cfg.fonts.subbody);

    const activeAccent = isAts ? "#111827" : palette.accent;
    const activeSecondary = isAts ? "#374151" : palette.secondary;
    const activeText = isAts ? "#000000" : palette.text;

    return [
      `--print-font-family: ${fB}`,
      `--resume-font-heading: ${fH}`,
      `--resume-font-subheading: ${fSh}`,
      `--resume-font-body: ${fB}`,
      `--resume-font-subbody: ${fSb}`,
      `--print-fs-heading: ${cfg.fontSizes.heading}pt`,
      `--print-fs-subheading: ${cfg.fontSizes.subheading}pt`,
      `--print-fs-body: ${cfg.fontSizes.body}pt`,
      `--print-fs-subbody: ${cfg.fontSizes.subbody}pt`,
      `--resume-line-height: ${cfg.page.lineHeight}`,
      `--resume-item-gap: ${cfg.page.itemGapPx}px`,
      `--resume-section-gap: ${cfg.page.sectionGapPx}px`,
      `--resume-col-gap: ${colGapPx}px`,
      `--resume-accent: ${activeAccent}`,
      `--resume-secondary: ${activeSecondary}`,
      `--resume-text: ${activeText}`,
      `--resume-sec-tint-9: ${mixHexColor(activeSecondary, "#ffffff", 0.09)}`,
      `--resume-sec-border-28: ${mixHexColor(activeSecondary, "#cbd5e1", 0.28)}`,
      `--resume-accent-tint-5: ${mixHexColor(activeAccent, "#ffffff", 0.05)}`,
      `--resume-accent-tint-6: ${mixHexColor(activeAccent, "#ffffff", 0.06)}`,
      `--resume-accent-tint-10: ${mixHexColor(activeAccent, "#ffffff", 0.10)}`,
      `--resume-accent-tint-13: ${mixHexColor(activeAccent, "#ffffff", 0.13)}`,
      `--resume-accent-slate-6: ${mixHexColor(activeAccent, "#f8fafc", 0.06)}`,
      `--resume-accent-slate-11: ${mixHexColor(activeAccent, "#f8fafc", 0.11)}`,
      `--resume-accent-border-20: ${mixHexColor(activeAccent, "#e2e8f0", 0.20)}`,
      `--resume-accent-line-30: ${mixHexColor(activeAccent, "#cbd5e1", 0.30)}`,
      `--resume-accent-line-32: ${mixHexColor(activeAccent, "#cbd5e1", 0.32)}`,
      `--resume-accent-line-42: ${mixHexColor(activeAccent, "#cbd5e1", 0.42)}`,
      `--resume-avatar-size: ${cfg.photo.size}px`,
      `--a4-margin-mm: ${margins.top}mm`,
      `--a4-margin-top-mm: ${margins.top}mm`,
      `--a4-margin-right-mm: ${margins.right}mm`,
      `--a4-margin-bottom-mm: ${margins.bottom}mm`,
      `--a4-margin-left-mm: ${margins.left}mm`
    ].join("; ") + ";";
  }

  function getSurfaceClasses(state, template) {
    const cfg = loadConfig();
    const isAts = template === "classic-formal";
    const palette = resolveDesignPalette(state);
    const hideImages = !cfg.photo.show || isAts;
    const hideUrls = !cfg.page.includeUrls;

    return [
      "print-sheet-surface",
      "resume-doc-surface",
      "resume-v2-surface",
      `template-${template}`,
      `resume-title-${isAts ? "classic-line" : cfg.design.titleDesign}`,
      `resume-icon-${isAts ? "none" : cfg.design.iconStyle}`,
      `resume-bg-${isAts ? "white" : cfg.design.backgroundStyle}`,
      `resume-photo-pos-${cfg.photo.position}`,
      `resume-photo-shape-${cfg.photo.shape}`,
      `resume-photo-fx-${cfg.photo.effect}`,
      palette.isBw && !isAts ? "is-bw-print" : "",
      hideImages ? "is-hide-images" : "",
      hideUrls ? "is-hide-urls" : ""
    ]
      .filter(Boolean)
      .join(" ");
  }

  function applyVarsToElement(el, state, template) {
    if (!el) return;
    const cfg = loadConfig();
    const palette = resolveDesignPalette(state);
    const isAts = template === "classic-formal";
    const margins = getNormalizedMarginsMm(cfg);
    const colGapPx = clampNumber(cfg.cleanModernLayout?.columnGapPx, 4, 28, 8);

    const activeAccent = isAts ? "#111827" : palette.accent;
    const activeSecondary = isAts ? "#374151" : palette.secondary;
    const activeText = isAts ? "#000000" : palette.text;

    el.style.setProperty("--print-font-family", getPrintFontStack(cfg.fonts.body));
    el.style.setProperty("--resume-font-heading", getPrintFontStack(cfg.fonts.heading));
    el.style.setProperty("--resume-font-subheading", getPrintFontStack(cfg.fonts.subheading));
    el.style.setProperty("--resume-font-body", getPrintFontStack(cfg.fonts.body));
    el.style.setProperty("--resume-font-subbody", getPrintFontStack(cfg.fonts.subbody));
    el.style.setProperty("--print-fs-heading", `${cfg.fontSizes.heading}pt`);
    el.style.setProperty("--print-fs-subheading", `${cfg.fontSizes.subheading}pt`);
    el.style.setProperty("--print-fs-body", `${cfg.fontSizes.body}pt`);
    el.style.setProperty("--print-fs-subbody", `${cfg.fontSizes.subbody}pt`);
    el.style.setProperty("--resume-line-height", String(cfg.page.lineHeight));
    el.style.setProperty("--resume-item-gap", `${cfg.page.itemGapPx}px`);
    el.style.setProperty("--resume-section-gap", `${cfg.page.sectionGapPx}px`);
    el.style.setProperty("--resume-col-gap", `${colGapPx}px`);
    el.style.setProperty("--resume-accent", activeAccent);
    el.style.setProperty("--resume-secondary", activeSecondary);
    el.style.setProperty("--resume-text", activeText);
    el.style.setProperty("--resume-sec-tint-9", mixHexColor(activeSecondary, "#ffffff", 0.09));
    el.style.setProperty("--resume-sec-border-28", mixHexColor(activeSecondary, "#cbd5e1", 0.28));
    el.style.setProperty("--resume-accent-tint-5", mixHexColor(activeAccent, "#ffffff", 0.05));
    el.style.setProperty("--resume-accent-tint-6", mixHexColor(activeAccent, "#ffffff", 0.06));
    el.style.setProperty("--resume-accent-tint-10", mixHexColor(activeAccent, "#ffffff", 0.10));
    el.style.setProperty("--resume-accent-tint-13", mixHexColor(activeAccent, "#ffffff", 0.13));
    el.style.setProperty("--resume-accent-slate-6", mixHexColor(activeAccent, "#f8fafc", 0.06));
    el.style.setProperty("--resume-accent-slate-11", mixHexColor(activeAccent, "#f8fafc", 0.11));
    el.style.setProperty("--resume-accent-border-20", mixHexColor(activeAccent, "#e2e8f0", 0.20));
    el.style.setProperty("--resume-accent-line-30", mixHexColor(activeAccent, "#cbd5e1", 0.30));
    el.style.setProperty("--resume-accent-line-32", mixHexColor(activeAccent, "#cbd5e1", 0.32));
    el.style.setProperty("--resume-accent-line-42", mixHexColor(activeAccent, "#cbd5e1", 0.42));
    el.style.setProperty("--resume-avatar-size", `${cfg.photo.size}px`);
    el.style.setProperty("--a4-margin-mm", `${margins.top}mm`);
    el.style.setProperty("--a4-margin-top-mm", `${margins.top}mm`);
    el.style.setProperty("--a4-margin-right-mm", `${margins.right}mm`);
    el.style.setProperty("--a4-margin-bottom-mm", `${margins.bottom}mm`);
    el.style.setProperty("--a4-margin-left-mm", `${margins.left}mm`);
  }

  function resolveResumeHeaderName(state, docLang) {
    const bio = state?.profile?.bio?.data || {};
    const showFullName = APP().isBiodataVisible("fullName", "profileResume", state);
    const showNickName = APP().isBiodataVisible("nickName", "profileResume", state);
    const visibleFull =
      showFullName && APP().formatDisplayNameForTarget
        ? String(APP().formatDisplayNameForTarget("profileResume", state) || "").trim()
        : "";
    if (visibleFull) return visibleFull;
    if (showNickName && String(bio.nickName || "").trim()) {
      return String(bio.nickName || "").trim();
    }
    if (!showFullName && !showNickName) {
      return "";
    }
    return docLang === "en" ? "Full Name" : "Nama Lengkap";
  }

  function buildResumeHeaderHtml(state, { docLang, template }) {
    const cfg = loadConfig();
    const bio = state?.profile?.bio?.data || {};
    const palette = resolveDesignPalette(state);
    const fullNameDisplay = resolveResumeHeaderName(state, docLang);

    const showAvatarSetting = APP().isBiodataVisible("avatar", "profileResume", state);
    const isClassicAts = template === "classic-formal";
    const safeAvatarUrl =
      !isClassicAts && cfg.photo.show && showAvatarSetting ? sanitizeUrl(bio.avatar) : "";

    const headerMetaParts = [];
    const emailVal = APP().isBiodataVisible("email", "profileResume", state) ? String(bio.email || "").trim() : "";
    const phoneVal = APP().isBiodataVisible("phone", "profileResume", state) ? String(bio.phone || "").trim() : "";
    const locVal = APP().isBiodataVisible("address", "profileResume", state) ? String(bio.address || "").trim() : "";
    if (emailVal) headerMetaParts.push({ icon: "mail", text: emailVal });
    if (phoneVal) headerMetaParts.push({ icon: "phone", text: phoneVal });
    if (locVal) headerMetaParts.push({ icon: "map-pin", text: locVal });

    const headerQrHtml = renderQrBlockHtml(state, palette, "header");
    const showIconInMeta = !isClassicAts && cfg.design.iconStyle !== "none";

    return `
      <header class="doc-header doc-resume-header ${safeAvatarUrl ? "has-avatar" : ""} ${headerQrHtml ? "has-qr" : ""}">
        ${
          safeAvatarUrl
            ? `<div class="doc-resume-avatar-wrap"><img src="${escapeHtml(safeAvatarUrl)}" alt="${escapeHtml(
                fullNameDisplay || (docLang === "en" ? "Profile Photo" : "Foto Profil")
              )}" class="doc-resume-avatar" referrerpolicy="no-referrer" /></div>`
            : ""
        }
        <div class="doc-resume-header-text">
          ${fullNameDisplay ? `<h2 class="doc-resume-name">${escapeHtml(fullNameDisplay)}</h2>` : ""}
          ${String(bio.headline || "").trim() ? `<p class="doc-headline">${escapeHtml(bio.headline)}</p>` : ""}
          ${
            headerMetaParts.length
              ? `<div class="doc-header-meta-strip">${headerMetaParts
                  .map(
                    (m) =>
                      `<span class="doc-header-meta-item">${
                        showIconInMeta ? iconTag(m.icon, "doc-meta-icon") : ""
                      }<span>${escapeHtml(m.text)}</span></span>`
                  )
                  .join('<span class="doc-meta-sep" aria-hidden="true"> • </span>')}</div>`
              : ""
          }
          ${String(bio.summary || "").trim() ? `<p class="doc-summary">${escapeHtml(bio.summary)}</p>` : ""}
        </div>
        ${headerQrHtml}
      </header>
    `;
  }

  function renderResumeUrlRow(rawOrSafeUrl, labelPrefix = "") {
    const safeUrl = sanitizeUrl(rawOrSafeUrl);
    if (!safeUrl) return "";
    const prefix = labelPrefix ? `<span>${escapeHtml(labelPrefix)}:</span> ` : "";
    return `<div class="doc-item-url">${prefix}<a href="${escapeHtml(
      safeUrl
    )}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeUrl)}</a></div>`;
  }

  function renderResumeSectionRowsHtml(secKey, entries, { docLang, template }) {
    const labels = getResumeLabels(docLang);
    const items = entries.map((e) => e.raw || e);
    const isClassicAts = template === "classic-formal";

    if (secKey === "biodata") {
      return items
        .map((d) => {
          const valText = formatResumeBiodataItemValue(d, docLang);
          return `<li><strong>${escapeHtml(d.label)}:</strong> ${escapeHtml(valText)}</li>`;
        })
        .join("");
    }

    if (secKey === "experience") {
      return items
        .map((e) => {
          const period = formatResumePeriodRange(e.startDate, e.endDate, e.isCurrent, docLang, labels.present);
          const sub = [e.employmentType, e.location].filter(Boolean).join(" • ");
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group">
                  <strong>${escapeHtml(e.role || "")}</strong>${
            e.company ? ` — <span class="doc-entry-org">${escapeHtml(e.company)}</span>` : ""
          }
                </div>
                ${period ? `<span class="doc-entry-period">${escapeHtml(period)}</span>` : ""}
              </div>
              ${sub ? `<div class="doc-entry-submeta">${escapeHtml(sub)}</div>` : ""}
              ${e.description ? `<p class="doc-entry-desc">${escapeHtml(e.description)}</p>` : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "education" || secKey === "informalEdu") {
      const isFormal = secKey === "education";
      return items
        .map((ed) => {
          const period = formatResumePeriodRange(ed.entryYear, ed.graduationYear, false, docLang, labels.present);
          const subMeta = [
            isFormal && ed.department ? ed.department : "",
            isFormal && ed.score ? `${labels.score}: ${ed.score}` : ""
          ]
            .filter(Boolean)
            .join(" • ");
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(ed.schoolOrCampus || "")}</strong></div>
                ${period ? `<span class="doc-entry-period">${escapeHtml(period)}</span>` : ""}
              </div>
              ${subMeta ? `<div class="doc-entry-submeta">${escapeHtml(subMeta)}</div>` : ""}
              ${ed.note ? `<p class="doc-entry-desc">${escapeHtml(ed.note)}</p>` : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "skill") {
      const formatted = items
        .map((s) => {
          const pct = parseOptionalPercent(s.percentage);
          const levelPart = [s.level, pct !== null ? `${pct}/100` : ""].filter(Boolean).join(" • ");
          return `${s.name || ""}${levelPart ? ` (${levelPart})` : ""}${s.category ? ` [${s.category}]` : ""}`.trim();
        })
        .filter(Boolean);
      if (!formatted.length) return "";
      if (isClassicAts) {
        return `<p class="doc-inline-list">${formatted.map((t) => escapeHtml(t)).join(" • ")}</p>`;
      }
      return formatted.map((t) => `<span class="doc-pill-chip">${escapeHtml(t)}</span>`).join("");
    }

    if (secKey === "achievement") {
      return items
        .map((a) => {
          const yearFormatted = formatResumeDateToken(a.year, docLang);
          const metaPeriod = [a.issuer, yearFormatted].filter(Boolean).join(", ");
          const credUrl = sanitizeUrl(a.credentialId);
          const newsUrl = sanitizeUrl(a.newsUrl);
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(a.title || "")}</strong></div>
                ${metaPeriod ? `<span class="doc-entry-period">${escapeHtml(metaPeriod)}</span>` : ""}
              </div>
              ${
                a.credentialId && !credUrl
                  ? `<div class="doc-entry-submeta">${escapeHtml(labels.credential)}: ${escapeHtml(a.credentialId)}</div>`
                  : ""
              }
              ${a.description ? `<p class="doc-entry-desc">${escapeHtml(a.description)}</p>` : ""}
              ${credUrl ? renderResumeUrlRow(credUrl, labels.credential) : ""}
              ${newsUrl ? renderResumeUrlRow(newsUrl, labels.news) : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "courseTraining") {
      return items
        .map((c) => {
          const yearFormatted = formatResumeDateToken(c.year, docLang);
          const metaPeriod = [c.organizer, yearFormatted].filter(Boolean).join(", ");
          const credUrl = sanitizeUrl(c.credentialId);
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(c.title || "")}</strong></div>
                ${metaPeriod ? `<span class="doc-entry-period">${escapeHtml(metaPeriod)}</span>` : ""}
              </div>
              ${
                c.credentialId && !credUrl
                  ? `<div class="doc-entry-submeta">${escapeHtml(labels.credential)}: ${escapeHtml(c.credentialId)}</div>`
                  : ""
              }
              ${c.note ? `<p class="doc-entry-desc">${escapeHtml(c.note)}</p>` : ""}
              ${credUrl ? renderResumeUrlRow(credUrl, labels.credential) : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "scientificPublication") {
      return items
        .map((p) => {
          const yearFormatted = formatResumeDateToken(p.year, docLang);
          const metaPeriod = [p.journalOrConference, yearFormatted].filter(Boolean).join(", ");
          const doiUrl = sanitizeUrl(p.doiOrUrl);
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(p.title || "")}</strong></div>
                ${metaPeriod ? `<span class="doc-entry-period">${escapeHtml(metaPeriod)}</span>` : ""}
              </div>
              ${p.authors ? `<div class="doc-entry-submeta">${escapeHtml(p.authors)}</div>` : ""}
              ${
                p.doiOrUrl
                  ? doiUrl
                    ? renderResumeUrlRow(doiUrl, "DOI/URL")
                    : `<div class="doc-entry-submeta">DOI: ${escapeHtml(p.doiOrUrl)}</div>`
                  : ""
              }
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "book") {
      return items
        .map((bk) => {
          const yearFormatted = formatResumeDateToken(bk.year, docLang);
          const metaPeriod = [bk.publisher, yearFormatted].filter(Boolean).join(", ");
          const sub = [bk.role || "", bk.isbn ? `ISBN: ${bk.isbn}` : ""].filter(Boolean).join(" • ");
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(bk.title || "")}</strong></div>
                ${metaPeriod ? `<span class="doc-entry-period">${escapeHtml(metaPeriod)}</span>` : ""}
              </div>
              ${sub ? `<div class="doc-entry-submeta">${escapeHtml(sub)}</div>` : ""}
              ${bk.description ? `<p class="doc-entry-desc">${escapeHtml(bk.description)}</p>` : ""}
              ${bk.url ? renderResumeUrlRow(bk.url, labels.link) : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "language") {
      const formatted = items
        .map((l) => {
          const subs = getLanguageSubSkillsList(l);
          const subText = subs.length
            ? ` [${subs.map((x) => `${x.label.split(" / ")[0]} ${x.pct}/100`).join(", ")}]`
            : "";
          return `${l.language || ""}${l.proficiency ? ` (${l.proficiency})` : ""}${
            l.testName || l.testScore ? ` — ${[l.testName, l.testScore].filter(Boolean).join(": ")}` : ""
          }${subText}`.trim();
        })
        .filter(Boolean);
      if (!formatted.length) return "";
      if (isClassicAts) {
        return `<p class="doc-inline-list">${formatted.map((t) => escapeHtml(t)).join(" • ")}</p>`;
      }
      return formatted.map((t) => `<span class="doc-pill-chip">${escapeHtml(t)}</span>`).join("");
    }

    if (secKey === "organization") {
      return items
        .map((o) => {
          const periodText = formatResumePeriodText(o.period, docLang);
          return `
          <div class="doc-entry">
            <div class="doc-entry-head">
              <div class="doc-entry-title-group">
                <strong>${escapeHtml(o.organizationName || "")}</strong>${
            o.role ? ` — <span class="doc-entry-org">${escapeHtml(o.role)}</span>` : ""
          }
              </div>
              ${periodText ? `<span class="doc-entry-period">${escapeHtml(periodText)}</span>` : ""}
            </div>
            ${o.description ? `<p class="doc-entry-desc">${escapeHtml(o.description)}</p>` : ""}
          </div>
        `;
        })
        .join("");
    }

    if (secKey === "project") {
      return items
        .map((p) => {
          const techs = Array.isArray(p.techStack)
            ? p.techStack
            : String(p.techStack || "").split(",").map((s) => s.trim()).filter(Boolean);
          const yearFormatted = formatResumeDateToken(p.year, docLang);
          const periodOrRole = [p.role, yearFormatted].filter(Boolean).join(" • ");
          return `
            <div class="doc-entry">
              <div class="doc-entry-head">
                <div class="doc-entry-title-group"><strong>${escapeHtml(p.title || "")}</strong></div>
                ${periodOrRole ? `<span class="doc-entry-period">${escapeHtml(periodOrRole)}</span>` : ""}
              </div>
              ${p.description ? `<p class="doc-entry-desc">${escapeHtml(p.description)}</p>` : ""}
              ${
                techs.length
                  ? isClassicAts
                    ? `<div class="doc-entry-submeta">${escapeHtml(techs.join(", "))}</div>`
                    : `<div class="doc-tech-pills">${techs.map((x) => `<span class="doc-tech-pill">${escapeHtml(x)}</span>`).join("")}</div>`
                  : ""
              }
              ${p.url ? renderResumeUrlRow(p.url, labels.link) : ""}
            </div>
          `;
        })
        .join("");
    }

    if (secKey === "interest") {
      const formatted = items
        .map((i) => `${i.name || ""}${i.note ? ` (${i.note})` : ""}`.trim())
        .filter(Boolean);
      if (!formatted.length) return "";
      if (isClassicAts) {
        return `<p class="doc-inline-list">${formatted.map((t) => escapeHtml(t)).join(" • ")}</p>`;
      }
      return formatted.map((t) => `<span class="doc-pill-chip">${escapeHtml(t)}</span>`).join("");
    }

    if (secKey === "socialMedia") {
      return items
        .map((s) => {
          const safeUrl = sanitizeUrl(s.url);
          const labelPart = `${s.platform || ""}${s.username ? `: ${s.username}` : ""}`.trim();
          return `
            <div class="doc-entry">
              ${labelPart ? `<div><strong>${escapeHtml(s.platform || "")}</strong>${s.username ? `: ${escapeHtml(s.username)}` : ""}</div>` : ""}
              ${
                safeUrl
                  ? `<div class="doc-social-url"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeUrl)}</a></div>`
                  : ""
              }
            </div>
          `;
        })
        .join("");
    }

    return "";
  }

  function wrapResumeSectionContainer(secKey, rowsHtml, template) {
    if (!rowsHtml) return "";
    if (secKey === "biodata") {
      return `<ul class="doc-bio-list">${rowsHtml}</ul>`;
    }
    const cfg = loadConfig();
    const cols = getCleanModernColumnCount(cfg, secKey, template);
    const colGapPx = clampNumber(cfg.cleanModernLayout?.columnGapPx, 4, 28, 8);
    const gridStyle = cols > 1 ? ` style="--resume-cols: ${cols}; --resume-col-gap: ${colGapPx}px;"` : "";
    const gridCls = cols > 1 ? ` doc-cols-grid doc-cols-${cols}` : "";

    if (template !== "classic-formal" && INLINE_CONTAINER_KEYS.has(secKey)) {
      return `<div class="doc-pill-grid${gridCls}"${gridStyle}>${rowsHtml}</div>`;
    }
    return `<div class="doc-entries-list${gridCls}"${gridStyle}>${rowsHtml}</div>`;
  }

  function getFilteredResumeDescriptors(state) {
    const cfg = loadConfig();
    const docLang = getResumeActiveLang(state);
    const activeTmpl = getResumeActiveTemplate(state);
    const catalog = buildRawResumeCatalog(state, docLang, activeTmpl);

    const descriptors = [];
    let totalItems = 0;

    catalog.forEach((sec) => {
      if (cfg.enabledSections[sec.key] === false) return;
      const hiddenMap = cfg.hiddenItemsBySection[sec.key] || {};
      const activeEntries = sec.items.filter((it) => !hiddenMap[it.id]);
      if (!activeEntries.length) return;

      const rowsHtml = renderResumeSectionRowsHtml(sec.key, activeEntries, {
        docLang,
        template: activeTmpl
      });
      if (!String(rowsHtml || "").trim()) return;

      if (sec.key !== "biodata") {
        totalItems += activeEntries.length;
      }

      const isGridColumns = getCleanModernColumnCount(cfg, sec.key, activeTmpl) > 1;
      descriptors.push({
        key: sec.key,
        title: sec.title,
        icon: sec.icon,
        column: sec.column,
        isInlineContainer: sec.isInlineContainer,
        isGridColumns,
        rawItems: activeEntries.map((e) => e.raw),
        bodyMarkup: wrapResumeSectionContainer(sec.key, rowsHtml, activeTmpl)
      });
    });

    return { descriptors, catalog, totalItems, docLang, activeTmpl };
  }

  function renderSectionHeadingIconHtml(secIcon, template) {
    const cfg = loadConfig();
    if (template === "classic-formal" || cfg.design.iconStyle === "none") return "";
    if (cfg.design.iconStyle === "minimal") {
      return `<span class="doc-sec-dot" aria-hidden="true"></span>`;
    }
    return `<span class="doc-sec-icon-wrap" aria-hidden="true">${iconTag(secIcon || "list", "doc-sec-icon")}</span>`;
  }

  function renderResumeSectionBlockHtml(block, template) {
    const contBadge = block.isContinuation ? `<span class="a4-cont-pill">Lanjutan</span>` : "";
    const wrappedBody = block.isPreWrapped
      ? block.bodyHtml
      : wrapResumeSectionContainer(block.key, block.bodyHtml, template);

    return `
      <section class="doc-block" data-resume-section="${escapeHtml(block.key)}">
        <div class="doc-block-title-row">
          <h3>${renderSectionHeadingIconHtml(block.icon, template)}<span>${escapeHtml(block.title)}</span></h3>
          ${contBadge ? `<span class="section-title-right-tools">${contBadge}</span>` : ""}
        </div>
        ${wrappedBody}
      </section>
    `;
  }

  // =========================================================================
  // A4 MEASUREMENT, PAGINATION & ORPHAN PREVENTION
  // =========================================================================

  function getA4DimensionsPx() {
    const cfg = loadConfig();
    if (cfg.page.orientation === "landscape") {
      return { width: A4_LANDSCAPE_W, height: A4_LANDSCAPE_H, orientation: "landscape" };
    }
    return { width: A4_PORTRAIT_W, height: A4_PORTRAIT_H, orientation: "portrait" };
  }

  function splitOversizedResumeRow(childEl, containerEl, maxRowHeightPx) {
    const initialHeight = Math.ceil(childEl.getBoundingClientRect().height);
    if (initialHeight <= maxRowHeightPx) {
      return [{ height: initialHeight, html: childEl.outerHTML, isOversized: false }];
    }

    const descEl = childEl.querySelector(".doc-entry-desc");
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
        measureClone.querySelectorAll(".doc-item-url, .doc-tech-pills, .doc-entry-submeta").forEach((el) => el.remove());
        const headGroup = measureClone.querySelector(".doc-entry-title-group");
        if (headGroup && !headGroup.querySelector(".a4-cont-pill")) {
          const badge = document.createElement("span");
          badge.className = "a4-cont-pill";
          badge.style.marginLeft = "6px";
          badge.textContent = "(cont.)";
          headGroup.appendChild(badge);
        }
      }

      const cloneDesc = measureClone.querySelector(".doc-entry-desc");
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

  function measureResumeSectionsInSandbox(state, descriptors, printableWidthPx, printableHeightPx, activeTmpl, headerHtml) {
    const sandbox = document.createElement("div");
    sandbox.className = `a4-measure-sandbox ${getSurfaceClasses(state, activeTmpl)}`;
    applyVarsToElement(sandbox, state, activeTmpl);
    sandbox.style.width = `${printableWidthPx}px`;

    const buildSecMeasureHtml = (d) => `
      <section class="doc-block resume-measure-sec" data-measure-key="${escapeHtml(d.key)}" data-measure-col="${escapeHtml(d.column)}">
        <div class="doc-block-title-row"><h3>${renderSectionHeadingIconHtml(d.icon, activeTmpl)}<span>${escapeHtml(d.title)}</span></h3></div>
        ${d.bodyMarkup}
      </section>
    `;

    if (activeTmpl === "compact") {
      const sideDesc = descriptors.filter((d) => d.column === "sidebar");
      const mainDesc = descriptors.filter((d) => d.column !== "sidebar");
      sandbox.innerHTML = `
        ${headerHtml}
        <div class="doc-compact-grid">
          <aside class="doc-compact-sidebar">${sideDesc.map(buildSecMeasureHtml).join("")}</aside>
          <div class="doc-compact-main">${mainDesc.map(buildSecMeasureHtml).join("")}</div>
        </div>
      `;
    } else {
      sandbox.innerHTML = `${headerHtml}${descriptors.map(buildSecMeasureHtml).join("")}`;
    }

    document.body.appendChild(sandbox);

    let headerHeight = 96;
    const headerEl = sandbox.querySelector(".doc-resume-header");
    if (headerEl) {
      const rect = headerEl.getBoundingClientRect();
      const mb = parseFloat(getComputedStyle(headerEl).marginBottom) || 0;
      headerHeight = Math.ceil(rect.height + mb);
    }

    const measuredMap = new Map();
    sandbox.querySelectorAll(".resume-measure-sec").forEach((secEl) => {
      const secKey = secEl.getAttribute("data-measure-key") || "";
      const d = descriptors.find((item) => item.key === secKey);
      if (!d) return;

      const titleRowEl = secEl.querySelector(".doc-block-title-row");
      const containerEl = secEl.children[1];
      if (!containerEl) return;

      const secStyle = getComputedStyle(secEl);
      const secTop = (parseFloat(secStyle.marginTop) || 0) + (parseFloat(secStyle.paddingTop) || 0);
      let titleTotal = 24;
      if (titleRowEl) {
        const tStyle = getComputedStyle(titleRowEl);
        titleTotal = titleRowEl.getBoundingClientRect().height + (parseFloat(tStyle.marginBottom) || 0);
      }
      const chromeHeight = Math.ceil(secTop + titleTotal + 3);
      const maxRowHeightPx = Math.max(140, printableHeightPx - chromeHeight);

      const totalBlockH = Math.ceil(secEl.getBoundingClientRect().height + secTop);
      const rows = [];

      if (d.isInlineContainer || d.isGridColumns || d.key === "biodata") {
        rows.push({
          height: Math.max(20, totalBlockH - chromeHeight),
          html: containerEl.outerHTML,
          isOversized: totalBlockH > printableHeightPx,
          isWholeContainer: true
        });
      } else {
        const cStyle = getComputedStyle(containerEl);
        const rowGap = parseFloat(cStyle.rowGap || cStyle.gap) || 0;
        const children = Array.from(containerEl.children);
        children.forEach((child, idx) => {
          const splitParts = splitOversizedResumeRow(child, containerEl, maxRowHeightPx);
          splitParts.forEach((part, pIdx) => {
            rows.push({
              height: part.height + (idx > 0 || pIdx > 0 ? rowGap : 0),
              html: part.html,
              isOversized: part.isOversized,
              isWholeContainer: false
            });
          });
        });
      }

      measuredMap.set(secKey, {
        key: d.key,
        title: d.title,
        icon: d.icon,
        column: d.column,
        chromeHeight,
        rows,
        totalBlockHeight: totalBlockH
      });
    });

    sandbox.remove();
    return { headerHeight, measuredMap };
  }

  function paginateResumeColumnBlocks(secList, startCapacityPx, fullPageCapacityPx, manualBreaks = {}, allowManualBreaks = true) {
    const pageChunks = [];
    let currentCapacity = Math.max(110, startCapacityPx);
    let currentUsed = 0;
    let currentBlocks = [];

    const pushCurrentPage = () => {
      pageChunks.push(currentBlocks);
      currentBlocks = [];
      currentUsed = 0;
      currentCapacity = fullPageCapacityPx;
    };

    secList.forEach((sec, secIndex) => {
      if (!sec || !sec.rows.length) return;
      const wantsBreak = allowManualBreaks && secIndex > 0 && Boolean(manualBreaks[sec.key]);
      if (wantsBreak && currentBlocks.length > 0) {
        pushCurrentPage();
      }

      let rowCursor = 0;
      let isContinuation = false;

      while (rowCursor < sec.rows.length) {
        // Orphan protection: heading + first row must fit together before starting on bottom of a page
        const minNeed = sec.chromeHeight + sec.rows[rowCursor].height;
        if (currentUsed > 0 && currentUsed + minNeed > currentCapacity) {
          pushCurrentPage();
        }

        const chunkRows = [];
        let chunkHeight = sec.chromeHeight;

        while (rowCursor < sec.rows.length) {
          const row = sec.rows[rowCursor];
          if (chunkRows.length === 0 || currentUsed + chunkHeight + row.height <= currentCapacity) {
            chunkRows.push(row);
            chunkHeight += row.height;
            rowCursor += 1;
          } else {
            break;
          }
        }

        const isPreWrapped = Boolean(chunkRows[0] && chunkRows[0].isWholeContainer);
        currentBlocks.push({
          kind: "section",
          key: sec.key,
          title: sec.title,
          icon: sec.icon,
          bodyHtml: chunkRows.map((r) => r.html).join(""),
          isPreWrapped,
          isContinuation,
          secIndex,
          currentlyBreaking: wantsBreak,
          hasOversized: chunkRows.some((r) => r.isOversized)
        });

        currentUsed += chunkHeight;
        isContinuation = true;

        if (rowCursor < sec.rows.length) {
          pushCurrentPage();
        }
      }
    });

    if (currentBlocks.length > 0 || pageChunks.length === 0) {
      pageChunks.push(currentBlocks);
    }

    return pageChunks;
  }

  function paginateResumeToA4(state) {
    const cfg = loadConfig();
    const dims = getA4DimensionsPx();
    const margins = getNormalizedMarginsMm(cfg);
    const marginMm = margins.top;
    const manualBreaks = cfg.pageBreakBefore || {};

    const printableWidthPx = Math.max(320, Math.round(dims.width - (margins.left + margins.right) * A4_MM_TO_PX));
    const qrFooterReserve = cfg.qr.enabled && cfg.qr.position === "footer" ? (cfg.qr.size + 18) : 0;
    const printableHeightPx = Math.max(360, Math.round(dims.height - (margins.top + margins.bottom) * A4_MM_TO_PX - 24 - qrFooterReserve));

    const { descriptors, totalItems, docLang, activeTmpl } = getFilteredResumeDescriptors(state);
    const labels = getResumeLabels(docLang);
    const headerHtml = buildResumeHeaderHtml(state, { docLang, template: activeTmpl });

    const { headerHeight, measuredMap } = measureResumeSectionsInSandbox(
      state,
      descriptors,
      printableWidthPx,
      printableHeightPx,
      activeTmpl,
      headerHtml
    );

    const pages = [];

    if (!descriptors.length) {
      pages.push({
        pageNum: 1,
        mode: activeTmpl,
        hasOversized: false,
        headerHtml,
        blocks: [],
        emptyHtml: `<p class="empty-note">${escapeHtml(labels.emptyNote)}</p>`
      });
      return { pages, marginMm, marginsMm: margins, sectionCount: 0, totalItems, docLang, activeTmpl, dims };
    }

    if (activeTmpl === "compact") {
      const sideSecs = descriptors.filter((d) => d.column === "sidebar").map((d) => measuredMap.get(d.key)).filter(Boolean);
      const mainSecs = descriptors.filter((d) => d.column !== "sidebar").map((d) => measuredMap.get(d.key)).filter(Boolean);

      const firstPageAvail = Math.max(150, printableHeightPx - headerHeight - 8);
      const sidePageChunks = sideSecs.length
        ? paginateResumeColumnBlocks(sideSecs, firstPageAvail, printableHeightPx, {}, false)
        : [[]];
      const mainPageChunks = mainSecs.length
        ? paginateResumeColumnBlocks(mainSecs, firstPageAvail, printableHeightPx, {}, false)
        : [[]];

      const totalCompactPages = Math.max(sidePageChunks.length, mainPageChunks.length);
      for (let i = 0; i < totalCompactPages; i += 1) {
        const sBlocks = sidePageChunks[i] || [];
        const mBlocks = mainPageChunks[i] || [];
        const hasOversized = [...sBlocks, ...mBlocks].some((b) => b.hasOversized);
        pages.push({
          pageNum: i + 1,
          mode: "compact",
          hasOversized,
          headerHtml: i === 0 ? headerHtml : "",
          sidebarBlocks: sBlocks,
          mainBlocks: mBlocks
        });
      }

      return { pages, marginMm, marginsMm: margins, sectionCount: descriptors.length, totalItems, docLang, activeTmpl, dims };
    }

    const orderedSecs = descriptors.map((d) => measuredMap.get(d.key)).filter(Boolean);
    const firstPageAvail = Math.max(150, printableHeightPx - headerHeight);
    const singleColChunks = paginateResumeColumnBlocks(orderedSecs, firstPageAvail, printableHeightPx, manualBreaks, true);

    singleColChunks.forEach((blkList, idx) => {
      pages.push({
        pageNum: idx + 1,
        mode: activeTmpl,
        hasOversized: blkList.some((b) => b.hasOversized),
        headerHtml: idx === 0 ? headerHtml : "",
        blocks: blkList
      });
    });

    return { pages, marginMm, marginsMm: margins, sectionCount: descriptors.length, totalItems, docLang, activeTmpl, dims };
  }

  function renderResumeA4PageInnerHtml(state, page, activeTmpl, totalPages) {
    const palette = resolveDesignPalette(state);
    const isLastPage = page.pageNum === totalPages;

    const sidebarQr = page.pageNum === 1 ? renderQrBlockHtml(state, palette, "sidebar") : "";
    const footerQr = isLastPage ? renderQrBlockHtml(state, palette, "footer") : "";

    if (page.emptyHtml) {
      return `${page.headerHtml || ""}${page.emptyHtml}${footerQr}`;
    }

    if (activeTmpl === "compact") {
      const sideHtml = (page.sidebarBlocks || [])
        .map((blk) => renderResumeSectionBlockHtml(blk, activeTmpl))
        .join("");
      const mainHtml = (page.mainBlocks || [])
        .map((blk) => renderResumeSectionBlockHtml(blk, activeTmpl))
        .join("");

      return `
        ${page.headerHtml || ""}
        <div class="doc-compact-grid">
          ${sideHtml || sidebarQr ? `<aside class="doc-compact-sidebar">${sideHtml}${sidebarQr}</aside>` : ""}
          <div class="doc-compact-main">${mainHtml}</div>
        </div>
        ${footerQr}
      `;
    }

    const blocksHtml = (page.blocks || [])
      .map((blk) => renderResumeSectionBlockHtml(blk, activeTmpl))
      .join("");

    return `${page.headerHtml || ""}${blocksHtml}${sidebarQr ? `<div class="doc-qr-inline-row">${sidebarQr}</div>` : ""}${footerQr}`;
  }

  function fitA4StackToContainer(scrollEl, stackEl, dims) {
    if (!scrollEl || !stackEl) return false;
    const cs = getComputedStyle(scrollEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const availW = scrollEl.clientWidth - padX - 8;
    if (availW <= 40) return false;

    const sheetW = dims.width;
    const sheetH = dims.height;
    const viewScale = Math.min(1, availW / sheetW);
    const scaledW = Math.round(sheetW * viewScale);

    stackEl.querySelectorAll(".a4-page-viewport").forEach((vp) => {
      const sheet = vp.querySelector(".a4-page-sheet");
      if (!sheet) return;
      const isOversizedSheet = sheet.classList.contains("has-oversized-block");
      if (viewScale < 0.995) {
        const curH = isOversizedSheet ? Math.max(sheetH, sheet.scrollHeight || sheetH) : sheetH;
        vp.style.width = `${scaledW}px`;
        vp.style.height = `${Math.round(curH * viewScale)}px`;
        sheet.style.transform = `scale(${viewScale})`;
        sheet.style.transformOrigin = "top left";
      } else {
        vp.style.width = "";
        vp.style.height = isOversizedSheet ? "auto" : "";
        sheet.style.transform = "";
        sheet.style.transformOrigin = "";
      }
    });

    stackEl.querySelectorAll(".a4-page-badge-row").forEach((row) => {
      row.style.maxWidth = `${scaledW}px`;
    });
    return true;
  }

  // =========================================================================
  // BUILDER UI RENDERING (WORKSPACE CONTROLS + TRAY + PRESETS)
  // =========================================================================

  function renderBuilderTrayPanel(state) {
    const cfg = loadConfig();
    const docLang = getResumeActiveLang(state);
    const activeTmpl = getResumeActiveTemplate(state);
    const catalog = buildRawResumeCatalog(state, docLang, activeTmpl);

    let activeSecs = 0;
    let activeItems = 0;
    let totalItems = 0;

    const cardsHtml = catalog
      .map((sec, idx) => {
        totalItems += sec.items.length;
        const secEnabled = cfg.enabledSections[sec.key] !== false;
        const hiddenMap = cfg.hiddenItemsBySection[sec.key] || {};
        const shownItems = secEnabled ? sec.items.filter((it) => !hiddenMap[it.id]) : [];
        if (secEnabled && shownItems.length) {
          activeSecs += 1;
          activeItems += shownItems.length;
        }
        const isExpanded = Boolean(runtimeState.expandedTraySections[sec.key]);
        const hasBreak = Boolean(cfg.pageBreakBefore[sec.key]);
        const canBreak = activeTmpl !== "compact" && idx > 0;

        const itemsHtml = sec.items
          .map((it, itemIdx) => {
            const itemChecked = secEnabled && !hiddenMap[it.id];
            return `
              <div class="rb-tray-item-row" data-rb-item-row="${escapeHtml(sec.key)}::${escapeHtml(it.id)}" data-sec-key="${escapeHtml(sec.key)}" data-item-id="${escapeHtml(it.id)}">
                <span class="rb-drag-handle rb-item-handle" data-rb-drag-item="1" title="Seret untuk mengurutkan item" aria-hidden="true">${iconTag("grip-vertical", "ui-icon")}</span>
                <label class="rb-tray-item-check">
                  <input type="checkbox" data-rb-item-check="1" data-sec-key="${escapeHtml(sec.key)}" data-item-id="${escapeHtml(it.id)}" ${itemChecked ? "checked" : ""} />
                  <span class="rb-tray-item-copy">
                    <strong>${escapeHtml(it.title)}</strong>
                    ${it.meta ? `<small>${escapeHtml(it.meta)}</small>` : ""}
                  </span>
                </label>
                <div class="rb-order-btns">
                  <button type="button" class="btn-mini rb-move-btn" data-rb-move-item="up" data-sec-key="${escapeHtml(sec.key)}" data-item-id="${escapeHtml(it.id)}" ${itemIdx === 0 ? "disabled" : ""} aria-label="Naikkan item">&uarr;</button>
                  <button type="button" class="btn-mini rb-move-btn" data-rb-move-item="down" data-sec-key="${escapeHtml(sec.key)}" data-item-id="${escapeHtml(it.id)}" ${itemIdx === sec.items.length - 1 ? "disabled" : ""} aria-label="Turunkan item">&darr;</button>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="rb-tray-sec-card ${secEnabled ? "" : "is-disabled"} ${isExpanded ? "is-expanded" : ""}" data-rb-sec-card="${escapeHtml(sec.key)}">
            <div class="rb-tray-sec-head">
              <div class="rb-tray-sec-top">
                <span class="rb-drag-handle rb-sec-handle" data-rb-drag-sec="${escapeHtml(sec.key)}" title="Seret untuk mengurutkan bagian" aria-hidden="true">${iconTag("grip-vertical", "ui-icon")}</span>
                <label class="rb-tray-sec-toggle">
                  <input type="checkbox" data-rb-sec-check="${escapeHtml(sec.key)}" ${secEnabled ? "checked" : ""} />
                  <span class="rb-tray-sec-name">${escapeHtml(sec.title)}</span>
                </label>
                <div class="rb-tray-sec-meta">
                  <span class="rb-count-pill">${shownItems.length}/${sec.items.length}</span>
                  <button type="button" class="btn-mini rb-expand-btn" data-rb-expand-sec="${escapeHtml(sec.key)}" aria-expanded="${isExpanded ? "true" : "false"}" title="Kelola item di dalam bagian ini">
                    ${iconTag("chevron-down", "ui-icon")}
                  </button>
                </div>
              </div>
              <div class="rb-tray-sec-actions">
                <div class="rb-tray-sec-break-slot">
                  ${
                    canBreak
                      ? `<button type="button" class="btn-mini rb-break-pill ${hasBreak ? "is-active" : ""}" data-rb-sec-break="${escapeHtml(sec.key)}" title="Mulai bagian ini di halaman A4 baru">${iconTag(hasBreak ? "scissors" : "corner-down-right", "ui-icon")}<span>${hasBreak ? "Hal. Baru ✓" : "Hal. Baru"}</span></button>`
                      : `<span class="rb-tray-sec-pos-note">${idx === 0 ? "Awal Dokumen" : "Kolom Compact"}</span>`
                  }
                </div>
                <div class="rb-order-btns">
                  <button type="button" class="btn-mini rb-move-btn" data-rb-move-sec="up" data-sec-key="${escapeHtml(sec.key)}" ${idx === 0 ? "disabled" : ""} aria-label="Naikkan bagian">&uarr;</button>
                  <button type="button" class="btn-mini rb-move-btn" data-rb-move-sec="down" data-sec-key="${escapeHtml(sec.key)}" ${idx === catalog.length - 1 ? "disabled" : ""} aria-label="Turunkan bagian">&darr;</button>
                </div>
              </div>
            </div>
            <div class="rb-tray-items-list" ${isExpanded ? "" : "hidden"}>
              ${itemsHtml}
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="rb-panel-head">
        <div>
          <h3 class="rb-panel-title">Tray Bagian &amp; Urutan Konten</h3>
          <p class="rb-panel-sub">${activeSecs}/${catalog.length} bagian • ${activeItems}/${totalItems} item tampil (seret gagang atau pakai &uarr;/&darr;).</p>
        </div>
        <div class="rb-quick-actions">
          <button type="button" class="btn-mini" data-rb-action="select-all">Tampilkan Semua</button>
          <button type="button" class="btn-mini" data-rb-action="essential-cv">CV Inti</button>
          <button type="button" class="btn-mini" data-rb-action="reset-order">Reset Urutan</button>
        </div>
      </div>
      <div id="rb-tray-list" class="rb-tray-list">
        ${cardsHtml || `<p class="empty-note">Belum ada data profil dari tab Kelola Data Profil.</p>`}
      </div>
    `;
  }

  function renderBuilderTypographyPhotoPanel(state) {
    const cfg = loadConfig();
    const activeTmpl = getResumeActiveTemplate(state);
    const caps = getTemplateCapabilities(activeTmpl);
    const fonts = getAvailablePrintFonts();
    const makeFontOptions = (selectedId) =>
      fonts
        .map((f) => `<option value="${escapeHtml(f.id)}" ${f.id === selectedId ? "selected" : ""}>${escapeHtml(f.label)}</option>`)
        .join("");

    const levels = [
      { key: "heading", label: "Heading (Nama)", min: 11, max: 34, step: 0.5 },
      { key: "subheading", label: "Subheading (Judul Bagian)", min: 8.5, max: 22, step: 0.5 },
      { key: "body", label: "Body (Teks Utama)", min: 7.5, max: 16, step: 0.2 },
      { key: "subbody", label: "Subbody (Metadata / Tag)", min: 6.5, max: 14, step: 0.2 }
    ];

    const photoSectionHtml = caps.supportsPhoto
      ? `
      <div class="rb-subcard" data-rb-subcard="photo">
        <div class="rb-subcard-head">
          <h4>Foto Profil &amp; Photo Effect</h4>
          <label class="rb-inline-check">
            <input type="checkbox" data-rb-photo="show" ${cfg.photo.show ? "checked" : ""} />
            <span>Tampilkan Foto</span>
          </label>
        </div>
        <div class="rb-grid-2">
          <label class="rb-field">
            <span>Ukuran Foto (px)</span>
            <div class="print-input-unit">
              <input type="number" data-rb-photo-num="size" min="42" max="124" step="2" value="${cfg.photo.size}" />
              <span class="print-unit-suffix">px</span>
            </div>
          </label>
          <label class="rb-field">
            <span>Posisi Foto</span>
            <select data-rb-photo-sel="position">
              <option value="left" ${cfg.photo.position === "left" ? "selected" : ""}>Kiri Header</option>
              <option value="right" ${cfg.photo.position === "right" ? "selected" : ""}>Kanan Header</option>
              <option value="top" ${cfg.photo.position === "top" ? "selected" : ""}>Atas Tengah</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Bentuk Bingkai</span>
            <select data-rb-photo-sel="shape">
              <option value="rounded" ${cfg.photo.shape === "rounded" ? "selected" : ""}>Rounded</option>
              <option value="circle" ${cfg.photo.shape === "circle" ? "selected" : ""}>Lingkaran</option>
              <option value="square" ${cfg.photo.shape === "square" ? "selected" : ""}>Kotak Tegas</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Photo Effect</span>
            <select data-rb-photo-sel="effect">
              <option value="none" ${cfg.photo.effect === "none" ? "selected" : ""}>Normal (Asli)</option>
              <option value="grayscale" ${cfg.photo.effect === "grayscale" ? "selected" : ""}>Grayscale (Monokrom)</option>
              <option value="contrast" ${cfg.photo.effect === "contrast" ? "selected" : ""}>High Contrast Crisp</option>
              <option value="framed" ${cfg.photo.effect === "framed" ? "selected" : ""}>Bingkai Double Border</option>
              <option value="shadow" ${cfg.photo.effect === "shadow" ? "selected" : ""}>Soft Elevation Shadow</option>
            </select>
          </label>
        </div>
      </div>`
      : `
      <div class="rb-subcard rb-template-info-card" data-rb-template-notice="ats-photo">
        <p class="rb-hint">Pengaturan foto disembunyikan pada template <strong>Classic Formal (ATS)</strong> agar dokumen tetap murni teks dan ramah sistem ATS.</p>
      </div>`;

    return `
      <div class="rb-subcard">
        <div class="rb-subcard-head">
          <h4>Font &amp; Ukuran Teks per Level</h4>
          <div class="rb-subcard-actions">
            <button type="button" class="btn-mini" data-rb-action="sync-all-fonts" title="Samakan semua level menggunakan font Heading">Samakan Font</button>
            <button type="button" class="btn-mini" data-rb-action="reset-typography" title="Kembalikan jenis dan ukuran font ke standar cetak">Reset Tipografi</button>
          </div>
        </div>
        <div class="rb-typo-rows">
          ${levels
            .map(
              (lv) => `
              <div class="rb-typo-row">
                <label class="rb-field">
                  <span>Font ${escapeHtml(lv.label)}</span>
                  <select data-rb-font-level="${lv.key}">
                    ${makeFontOptions(cfg.fonts[lv.key])}
                  </select>
                </label>
                <label class="rb-field rb-size-field">
                  <span>Ukuran (pt)</span>
                  <div class="print-input-unit">
                    <input type="number" data-rb-fs-level="${lv.key}" min="${lv.min}" max="${lv.max}" step="${lv.step}" value="${cfg.fontSizes[lv.key]}" />
                    <span class="print-unit-suffix">pt</span>
                  </div>
                </label>
              </div>
            `
            )
            .join("")}
        </div>
      </div>
      ${photoSectionHtml}
    `;
  }

  function renderBuilderPageSpacingPanel(state) {
    const cfg = loadConfig();
    const activeTmpl = getResumeActiveTemplate(state);
    const caps = getTemplateCapabilities(activeTmpl);
    const margins = getNormalizedMarginsMm(cfg);
    const cols = cfg.cleanModernLayout?.columns || { skill: 1, interest: 1, socialMedia: 1 };
    const colGapPx = clampNumber(cfg.cleanModernLayout?.columnGapPx, 4, 28, 8);
    const breakCount = Object.keys(cfg.pageBreakBefore || {}).length;

    const makeColSelect = (secKey, label) => {
      const val = Number(cols[secKey]) || 1;
      return `
        <label class="rb-field">
          <span>Kolom ${escapeHtml(label)}</span>
          <select data-rb-cm-col="${secKey}">
            <option value="1" ${val === 1 ? "selected" : ""}>Default (Mengalir)</option>
            <option value="2" ${val === 2 ? "selected" : ""}>2 Kolom</option>
            <option value="3" ${val === 3 ? "selected" : ""}>3 Kolom</option>
            <option value="4" ${val === 4 ? "selected" : ""}>4 Kolom</option>
          </select>
        </label>
      `;
    };

    const cleanModernColsHtml = caps.supportsCleanModernColumns
      ? `
      <div class="rb-subcard" data-rb-subcard="clean-modern-columns">
        <div class="rb-subcard-head">
          <h4>Tata Letak Kolom (Clean Modern)</h4>
        </div>
        <div class="rb-grid-2">
          ${makeColSelect("skill", "Keahlian (Skills)")}
          ${makeColSelect("interest", "Minat & Hobi")}
          ${makeColSelect("socialMedia", "Social & Link")}
          <label class="rb-field">
            <span>Jarak Antar Kolom (px)</span>
            <div class="print-input-unit">
              <input type="number" data-rb-cm-gap="columnGapPx" min="4" max="28" step="1" value="${colGapPx}" />
              <span class="print-unit-suffix">px</span>
            </div>
          </label>
        </div>
        <p class="rb-hint">Atur item Skills, Interests, dan Social &amp; Link menjadi 2, 3, atau 4 kolom sejajar dengan jarak antar kolom yang dapat disesuaikan.</p>
      </div>`
      : "";

    return `
      <div class="rb-subcard">
        <div class="rb-subcard-head">
          <h4>Page Setup (A4) &amp; Jarak</h4>
          ${
            breakCount > 0 && caps.supportsPageBreaks
              ? `<button type="button" class="btn-mini" data-rb-action="clear-breaks">Reset ${breakCount} Pemisah</button>`
              : ""
          }
        </div>
        <div class="rb-grid-2">
          <label class="rb-field">
            <span>Orientasi Kertas A4</span>
            <select data-rb-page-sel="orientation">
              <option value="portrait" ${cfg.page.orientation === "portrait" ? "selected" : ""}>Portrait (210 × 297 mm)</option>
              <option value="landscape" ${cfg.page.orientation === "landscape" ? "selected" : ""}>Landscape (297 × 210 mm)</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Spasi Baris (Line-Height)</span>
            <input type="number" data-rb-page-num="lineHeight" min="1.15" max="1.85" step="0.05" value="${cfg.page.lineHeight}" />
          </label>
          <label class="rb-field">
            <span>Jarak Antar Item</span>
            <div class="print-input-unit">
              <input type="number" data-rb-page-num="itemGapPx" min="2" max="20" step="1" value="${cfg.page.itemGapPx}" />
              <span class="print-unit-suffix">px</span>
            </div>
          </label>
          <label class="rb-field">
            <span>Jarak Antar Bagian</span>
            <div class="print-input-unit">
              <input type="number" data-rb-page-num="sectionGapPx" min="6" max="30" step="1" value="${cfg.page.sectionGapPx}" />
              <span class="print-unit-suffix">px</span>
            </div>
          </label>
        </div>

        <div class="rb-margin-block">
          <span class="rb-margin-block-title">Margin Kertas per Sisi (mm)</span>
          <div class="rb-grid-2 rb-margin-grid">
            <label class="rb-field">
              <span>Margin Atas (Up)</span>
              <div class="print-input-unit">
                <input type="number" data-rb-page-margin="top" min="5" max="30" step="1" value="${margins.top}" />
                <span class="print-unit-suffix">mm</span>
              </div>
            </label>
            <label class="rb-field">
              <span>Margin Kanan (Right)</span>
              <div class="print-input-unit">
                <input type="number" data-rb-page-margin="right" min="5" max="30" step="1" value="${margins.right}" />
                <span class="print-unit-suffix">mm</span>
              </div>
            </label>
            <label class="rb-field">
              <span>Margin Bawah (Down)</span>
              <div class="print-input-unit">
                <input type="number" data-rb-page-margin="bottom" min="5" max="30" step="1" value="${margins.bottom}" />
                <span class="print-unit-suffix">mm</span>
              </div>
            </label>
            <label class="rb-field">
              <span>Margin Kiri (Left)</span>
              <div class="print-input-unit">
                <input type="number" data-rb-page-margin="left" min="5" max="30" step="1" value="${margins.left}" />
                <span class="print-unit-suffix">mm</span>
              </div>
            </label>
          </div>
        </div>

        <label class="rb-inline-check" style="margin-top:2px;">
          <input type="checkbox" data-rb-page-check="includeUrls" ${cfg.page.includeUrls ? "checked" : ""} />
          <span>Tampilkan Link URL</span>
        </label>
        <p class="rb-hint">Orphan prevention aktif otomatis: judul bagian tidak akan tertinggal sendirian di dasar halaman A4.</p>
      </div>
      ${cleanModernColsHtml}
    `;
  }

  function renderBuilderStyleQrPanel(state) {
    const cfg = loadConfig();
    const activeTmpl = getResumeActiveTemplate(state);
    const caps = getTemplateCapabilities(activeTmpl);
    const palette = resolveDesignPalette(state);
    const activeUrlPreview = resolveQrTargetUrl(state);

    const designCardHtml = caps.supportsColors
      ? `
      <div class="rb-subcard" data-rb-subcard="colors-design">
        <div class="rb-subcard-head">
          <h4>Warna, Title Design, Icon &amp; Background</h4>
          <label class="rb-inline-check">
            <input type="checkbox" data-rb-design-check="printSafeBw" ${cfg.design.printSafeBw ? "checked" : ""} />
            <span>Mode Hitam-Putih (Print/ATS)</span>
          </label>
        </div>

        <div class="rb-preset-chips">
          ${COLOR_PRESETS.map(
            (p) => `
            <button type="button" class="rb-color-chip ${cfg.design.colorPreset === p.id ? "is-active" : ""}" data-rb-color-preset="${p.id}">
              <span class="rb-color-dot" style="background:${p.accent};"></span>
              <span>${escapeHtml(p.label)}</span>
            </button>
          `
          ).join("")}
        </div>

        <div class="rb-grid-3" style="margin-top:8px;">
          <label class="rb-field">
            <span>Warna Aksen</span>
            <div class="rb-color-input-wrap">
              <input type="color" data-rb-color="accentColor" value="${palette.accent}" ${cfg.design.printSafeBw ? "disabled" : ""} />
              <code>${escapeHtml(palette.accent)}</code>
            </div>
          </label>
          <label class="rb-field">
            <span>Warna Pendukung</span>
            <div class="rb-color-input-wrap">
              <input type="color" data-rb-color="secondaryColor" value="${palette.secondary}" ${cfg.design.printSafeBw ? "disabled" : ""} />
              <code>${escapeHtml(palette.secondary)}</code>
            </div>
          </label>
          <label class="rb-field">
            <span>Warna Teks</span>
            <div class="rb-color-input-wrap">
              <input type="color" data-rb-color="textColor" value="${palette.text}" ${cfg.design.printSafeBw ? "disabled" : ""} />
              <code>${escapeHtml(palette.text)}</code>
            </div>
          </label>
        </div>

        <div class="rb-grid-3" style="margin-top:8px;">
          <label class="rb-field">
            <span>Title Design</span>
            <select data-rb-design-sel="titleDesign">
              <option value="underline" ${cfg.design.titleDesign === "underline" ? "selected" : ""}>Garis Aksen</option>
              <option value="left-accent" ${cfg.design.titleDesign === "left-accent" ? "selected" : ""}>Bar Kiri</option>
              <option value="pill-bar" ${cfg.design.titleDesign === "pill-bar" ? "selected" : ""}>Header Blok Lembut</option>
              <option value="classic-line" ${cfg.design.titleDesign === "classic-line" ? "selected" : ""}>Garis Klasik Penuh</option>
              <option value="minimal" ${cfg.design.titleDesign === "minimal" ? "selected" : ""}>Minimalis Bersih</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Gaya Ikon</span>
            <select data-rb-design-sel="iconStyle">
              <option value="badge" ${cfg.design.iconStyle === "badge" ? "selected" : ""}>Ikon Badge</option>
              <option value="outline" ${cfg.design.iconStyle === "outline" ? "selected" : ""}>Ikon Outline</option>
              <option value="minimal" ${cfg.design.iconStyle === "minimal" ? "selected" : ""}>Titik Minimal</option>
              <option value="none" ${cfg.design.iconStyle === "none" ? "selected" : ""}>Tanpa Ikon</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Latar Halaman</span>
            <select data-rb-design-sel="backgroundStyle">
              <option value="white" ${cfg.design.backgroundStyle === "white" ? "selected" : ""}>Putih Bersih</option>
              <option value="soft-tint" ${cfg.design.backgroundStyle === "soft-tint" ? "selected" : ""}>Tint Header Lembut</option>
              ${
                caps.supportsSidebarTint
                  ? `<option value="sidebar-tint" ${cfg.design.backgroundStyle === "sidebar-tint" ? "selected" : ""}>Sidebar Bernuansa</option>`
                  : ""
              }
              <option value="top-banner" ${cfg.design.backgroundStyle === "top-banner" ? "selected" : ""}>Banner Atas Aksen</option>
            </select>
          </label>
        </div>
      </div>`
      : `
      <div class="rb-subcard rb-template-info-card" data-rb-template-notice="ats-colors">
        <p class="rb-hint">Pengaturan warna, desain judul, gaya ikon, dan latar disembunyikan pada template <strong>Classic Formal (ATS)</strong> karena template ini memakai standar monokrom hitam-putih agar optimal terbaca ATS.</p>
      </div>`;

    return `
      ${designCardHtml}
      <div class="rb-subcard">
        <div class="rb-subcard-head">
          <h4>QR Code Offline (Portofolio / Kontak)</h4>
          <label class="rb-inline-check">
            <input type="checkbox" data-rb-qr-check="enabled" ${cfg.qr.enabled ? "checked" : ""} />
            <span>Sertakan QR</span>
          </label>
        </div>
        <div class="rb-grid-2">
          <label class="rb-field">
            <span>Sumber URL QR</span>
            <select data-rb-qr-sel="source">
              <option value="auto" ${cfg.qr.source === "auto" ? "selected" : ""}>Otomatis (Portofolio / LinkedIn)</option>
              <option value="custom" ${cfg.qr.source === "custom" ? "selected" : ""}>URL Kustom</option>
            </select>
          </label>
          <label class="rb-field">
            <span>Posisi QR</span>
            <select data-rb-qr-sel="position">
              <option value="header" ${cfg.qr.position === "header" ? "selected" : ""}>Header Kanan</option>
              <option value="sidebar" ${cfg.qr.position === "sidebar" ? "selected" : ""}>Sidebar / Bawah</option>
              <option value="footer" ${cfg.qr.position === "footer" ? "selected" : ""}>Footer Halaman Akhir</option>
            </select>
          </label>
          <label class="rb-field ${cfg.qr.source === "custom" ? "" : "is-muted"}">
            <span>URL Kustom</span>
            <input type="text" data-rb-qr-input="customUrl" value="${escapeHtml(cfg.qr.customUrl)}" placeholder="https://portfolio.anda.com" />
          </label>
          <label class="rb-field">
            <span>Label QR</span>
            <input type="text" data-rb-qr-input="label" value="${escapeHtml(cfg.qr.label)}" placeholder="Scan Profile" />
          </label>
          <label class="rb-field">
            <span>Ukuran QR (px)</span>
            <div class="print-input-unit">
              <input type="number" data-rb-qr-num="size" min="40" max="88" step="2" value="${cfg.qr.size}" />
              <span class="print-unit-suffix">px</span>
            </div>
          </label>
        </div>
        ${
          cfg.qr.enabled
            ? `<p class="rb-hint">Target QR: <code>${escapeHtml(activeUrlPreview || "Belum ada URL valid")}</code> (SVG offline tanpa CDN).</p>`
            : ""
        }
      </div>
    `;
  }

  function renderBuilderControls(state) {
    const host = document.getElementById("resume-builder-controls-body");
    if (!host) return;

    const validTabs = new Set(["content", "typography", "page", "style"]);
    if (!validTabs.has(runtimeState.activeBuilderTab)) {
      runtimeState.activeBuilderTab = "content";
    }

    document.querySelectorAll("[data-rb-tab]").forEach((btn) => {
      const act = btn.getAttribute("data-rb-tab") === runtimeState.activeBuilderTab;
      btn.classList.toggle("is-active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });

    if (runtimeState.activeBuilderTab === "typography") {
      host.innerHTML = renderBuilderTypographyPhotoPanel(state);
    } else if (runtimeState.activeBuilderTab === "page") {
      host.innerHTML = renderBuilderPageSpacingPanel(state);
    } else if (runtimeState.activeBuilderTab === "style") {
      host.innerHTML = renderBuilderStyleQrPanel(state);
    } else {
      host.innerHTML = renderBuilderTrayPanel(state);
    }

    refreshIcons(host);
  }

  // =========================================================================
  // A4 RENDERING & PENDING REFRESH ALERT SYNCHRONIZATION
  // =========================================================================

  function syncPendingPreviewAlertUi() {
    const pending = Boolean(runtimeState.hasPendingPreviewChanges);
    const alertEl = document.getElementById("rb-preview-change-alert");
    const alertTextEl = document.getElementById("rb-preview-change-alert-text");
    const refreshBtn = document.getElementById("btn-rb-refresh-preview");
    const mobileDot = document.getElementById("rb-mobile-pending-dot");

    if (alertEl) {
      alertEl.hidden = !pending;
      alertEl.classList.toggle("is-visible", pending);
      if (pending) refreshIcons(alertEl);
    }
    if (alertTextEl && pending) {
      alertTextEl.textContent =
        runtimeState.pendingAlertReason ||
        "Pengaturan di Atur Desain & Isi berubah — klik Refresh A4 untuk memperbarui pratinjau.";
    }
    if (refreshBtn) {
      refreshBtn.classList.toggle("is-pending", pending);
    }
    if (mobileDot) {
      mobileDot.hidden = !pending;
    }
  }

  function setPendingPreviewChanges(isPending, reason = "") {
    runtimeState.hasPendingPreviewChanges = Boolean(isPending);
    runtimeState.pendingAlertReason = isPending ? reason : "";
    if (isPending) {
      const badgeEl = document.getElementById("rb-preview-refresh-badge");
      if (badgeEl) {
        badgeEl.classList.remove("is-visible");
        badgeEl.hidden = true;
      }
    }
    syncPendingPreviewAlertUi();
  }

  function markSettingsChangedNeedsRefresh(reason = "") {
    if (runtimeState.renderDebounceTimer) {
      clearTimeout(runtimeState.renderDebounceTimer);
      runtimeState.renderDebounceTimer = null;
    }
    setPendingPreviewChanges(true, reason);
  }

  function renderA4Targets(state) {
    const cfg = loadConfig();
    const paginated = paginateResumeToA4(state);
    runtimeState.lastPaginatedResult = paginated;

    const totalPages = paginated.pages.length;
    const dims = paginated.dims;
    const margins = paginated.marginsMm || getNormalizedMarginsMm(cfg);
    const allMarginsSame =
      margins.top === margins.right && margins.top === margins.bottom && margins.top === margins.left;
    const marginSummary = allMarginsSame
      ? `Margin ${margins.top} mm`
      : `Margin ${margins.top}/${margins.right}/${margins.bottom}/${margins.left} mm`;
    const tmplLabel = getResumeTemplateDisplayName(paginated.activeTmpl);
    const fontBodyLabel = getPrintFontLabel(cfg.fonts.body);
    const flagClasses = getSurfaceClasses(state, paginated.activeTmpl);
    const inlineVars = getSurfaceStyleVarsString(state, paginated.activeTmpl);
    const orientationLabel = dims.orientation === "landscape" ? "A4 Landscape" : "A4 Portrait";

    const buildPagesMarkup = (forPreview) =>
      paginated.pages
        .map((page) => {
          const innerHtml = renderResumeA4PageInnerHtml(state, page, paginated.activeTmpl, totalPages, {
            forPreview
          });
          const oversizedClass = page.hasOversized ? "has-oversized-block" : "";
          const sheetStyle = `width:${dims.width}px; min-height:${dims.height}px; ${!forPreview || !page.hasOversized ? `height:${dims.height}px;` : ""} ${inlineVars}`;
          return `
            <div class="a4-page-wrapper">
              <div class="a4-page-badge-row">
                <span class="a4-page-label">Halaman ${page.pageNum} dari ${totalPages}</span>
                <span class="a4-page-meta">${orientationLabel} • ${escapeHtml(tmplLabel)} • ${escapeHtml(fontBodyLabel)} • Body ${cfg.fontSizes.body}pt • ${marginSummary}</span>
              </div>
              <div class="a4-page-viewport ${oversizedClass}">
                <div class="a4-page-sheet a4-resume-sheet ${flagClasses} ${oversizedClass} is-${dims.orientation}" style="${escapeHtml(sheetStyle)}">
                  <div class="a4-sheet-inner">${innerHtml}</div>
                  <div class="a4-page-footer-num">Halaman ${page.pageNum} / ${totalPages}</div>
                </div>
              </div>
            </div>
          `;
        })
        .join("");

    // 1. Live A4 Workspace Canvas (#resume-preview-area)
    const previewEl = document.getElementById("resume-preview-area");
    if (previewEl) {
      previewEl.className = "rb-a4-canvas a4-pages-stack";
      previewEl.innerHTML = buildPagesMarkup(true);
      refreshIcons(previewEl);
      const scrollWrap = document.getElementById("resume-preview-scroll-wrap") || previewEl.parentElement;
      const fitted = fitA4StackToContainer(scrollWrap, previewEl, dims);
      runtimeState.needsFitOnReveal = !fitted;
    }

    // Badge summary on workspace header
    const pagePill = document.getElementById("rb-live-page-pill");
    if (pagePill) {
      pagePill.textContent = `${totalPages} Hal ${dims.orientation === "landscape" ? "Landscape" : "Portrait"} • ${paginated.sectionCount} Bagian • ${paginated.totalItems} Item`;
    }

    // 2. Fullscreen Modal Preview (if open)
    const modalSheetEl = document.getElementById("resume-print-preview-sheet");
    const printModalEl = document.getElementById("resume-print-modal");
    if (modalSheetEl && printModalEl && !printModalEl.hidden) {
      modalSheetEl.innerHTML = buildPagesMarkup(true);
      refreshIcons(modalSheetEl);
      fitA4StackToContainer(document.getElementById("resume-print-preview-scroll"), modalSheetEl, dims);

      const subtitleEl = document.getElementById("resume-print-modal-subtitle");
      if (subtitleEl) {
        subtitleEl.textContent = `${totalPages} halaman ${orientationLabel} • ${tmplLabel} (${paginated.docLang.toUpperCase()}) • ${paginated.sectionCount} bagian`;
      }
      const mobTabLbl = document.getElementById("resume-print-mobile-tab-preview-label");
      if (mobTabLbl) mobTabLbl.textContent = `Pratinjau A4 (${totalPages})`;
    }

    // 3. Print-only target (#resume-print-sheet)
    const printOnlyEl = document.getElementById("resume-print-sheet");
    if (printOnlyEl) {
      const marginVarsInline = `--a4-margin-mm: ${margins.top}mm; --a4-margin-top-mm: ${margins.top}mm; --a4-margin-right-mm: ${margins.right}mm; --a4-margin-bottom-mm: ${margins.bottom}mm; --a4-margin-left-mm: ${margins.left}mm;`;
      printOnlyEl.className = `profile-print-only-sheet ${flagClasses} is-${dims.orientation}`;
      printOnlyEl.setAttribute("style", inlineVars);
      printOnlyEl.innerHTML = paginated.pages
        .map((page) => {
          const innerHtml = renderResumeA4PageInnerHtml(state, page, paginated.activeTmpl, totalPages);
          return `<div class="a4-print-page ${flagClasses} is-${dims.orientation}" style="${marginVarsInline}">${innerHtml}</div>`;
        })
        .join("");
      refreshIcons(printOnlyEl);
    }

    if (typeof S().renderStudioStatusBar === "function" && S().getActiveTab?.() === "resume") {
      S().renderStudioStatusBar(state);
    }

    runtimeState.hasRenderedOnce = true;
    runtimeState.dirtyNeedsRender = false;
    setPendingPreviewChanges(false);
    return paginated;
  }

  function scheduleLiveRender(delay = 140) {
    if (runtimeState.renderDebounceTimer) {
      clearTimeout(runtimeState.renderDebounceTimer);
    }
    runtimeState.renderDebounceTimer = setTimeout(() => {
      runtimeState.renderDebounceTimer = null;
      if (!APP()) return;
      renderA4Targets(APP().getState());
    }, delay);
  }

  function showRefreshFeedback() {
    const refreshBtn = document.getElementById("btn-rb-refresh-preview");
    const badgeEl = document.getElementById("rb-preview-refresh-badge");
    const previewEl = document.getElementById("resume-preview-area");

    if (refreshBtn) {
      refreshBtn.classList.remove("is-spinning");
      void refreshBtn.offsetWidth;
      refreshBtn.classList.add("is-spinning");
      if (runtimeState.refreshSpinTimer) clearTimeout(runtimeState.refreshSpinTimer);
      runtimeState.refreshSpinTimer = setTimeout(() => {
        refreshBtn.classList.remove("is-spinning");
      }, 480);
    }

    if (previewEl) {
      previewEl.classList.remove("is-refreshed");
      void previewEl.offsetWidth;
      previewEl.classList.add("is-refreshed");
    }

    if (badgeEl) {
      badgeEl.hidden = false;
      badgeEl.classList.add("is-visible");
      if (runtimeState.refreshBadgeTimer) clearTimeout(runtimeState.refreshBadgeTimer);
      runtimeState.refreshBadgeTimer = setTimeout(() => {
        badgeEl.classList.remove("is-visible");
        badgeEl.hidden = true;
      }, 2200);
    }
  }

  async function refreshPreviewNow({ showFeedback = true } = {}) {
    if (!APP()) return null;
    if (runtimeState.renderDebounceTimer) {
      clearTimeout(runtimeState.renderDebounceTimer);
      runtimeState.renderDebounceTimer = null;
    }
    loadConfig();
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, delayMs(350)]);
    }
    const curState = APP().getState();
    syncToolbarSelects(curState);
    const result = renderA4Targets(curState);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        if (!runtimeState.lastPaginatedResult) return;
        fitA4StackToContainer(
          document.getElementById("resume-preview-scroll-wrap"),
          document.getElementById("resume-preview-area"),
          runtimeState.lastPaginatedResult.dims
        );
      });
    }
    if (showFeedback) {
      showRefreshFeedback();
    }
    return result;
  }

  function ensurePreviewObservers() {
    if (!runtimeState.fontsReadyHooked && typeof document !== "undefined" && document.fonts && document.fonts.ready) {
      runtimeState.fontsReadyHooked = true;
      document.fonts.ready.then(() => {
        if (S().getActiveTab?.() === "resume" && APP() && !runtimeState.hasPendingPreviewChanges) {
          renderA4Targets(APP().getState());
        }
      }).catch(() => {});
    }

    if (!runtimeState.previewObserverBound && typeof global.ResizeObserver === "function") {
      const scrollWrap = document.getElementById("resume-preview-scroll-wrap");
      if (scrollWrap) {
        runtimeState.previewObserverBound = true;
        let lastObservedW = scrollWrap.clientWidth;
        let roRafId = 0;
        const runObservedSync = () => {
          roRafId = 0;
          if (S().getActiveTab?.() !== "resume") return;
          const w = scrollWrap.clientWidth;
          if (w <= 40) {
            lastObservedW = w;
            return;
          }
          if (!runtimeState.hasRenderedOnce || (!runtimeState.hasPendingPreviewChanges && runtimeState.dirtyNeedsRender)) {
            lastObservedW = w;
            if (APP()) renderA4Targets(APP().getState());
            return;
          }
          if (lastObservedW <= 40 || runtimeState.needsFitOnReveal || Math.abs(w - lastObservedW) >= 2) {
            lastObservedW = w;
            if (runtimeState.lastPaginatedResult) {
              const fitted = fitA4StackToContainer(
                scrollWrap,
                document.getElementById("resume-preview-area"),
                runtimeState.lastPaginatedResult.dims
              );
              runtimeState.needsFitOnReveal = !fitted;
            }
          }
        };
        const ro = new global.ResizeObserver(() => {
          if (roRafId) {
            if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(roRafId);
            else clearTimeout(roRafId);
            roRafId = 0;
          }
          if (typeof requestAnimationFrame === "function") {
            roRafId = requestAnimationFrame(runObservedSync);
          } else {
            roRafId = setTimeout(runObservedSync, 16);
          }
        });
        ro.observe(scrollWrap);
      }
    }
  }

  function syncToolbarSelects(state) {
    const langSel = document.getElementById("resume-lang-select");
    const tmplSel = document.getElementById("resume-template-select");
    if (langSel && document.activeElement !== langSel) {
      langSel.value = getResumeActiveLang(state);
    }
    const activeTmpl = getResumeActiveTemplate(state);
    if (tmplSel && document.activeElement !== tmplSel) {
      tmplSel.value = activeTmpl;
    }
    document.querySelectorAll("[data-rb-guide-tmpl]").forEach((card) => {
      const isMatch = card.getAttribute("data-rb-guide-tmpl") === activeTmpl;
      card.classList.toggle("is-active-template", isMatch);
      const badge = card.querySelector(".rb-guide-active-tag");
      if (badge) badge.hidden = !isMatch;
    });
  }

  function syncWorkspaceMobileView() {
    const ws = document.getElementById("resume-studio-workspace");
    if (ws) ws.setAttribute("data-mobile-view", runtimeState.mobileWorkspaceTab);
    document.querySelectorAll("[data-rb-mobile-view]").forEach((btn) => {
      const act = btn.getAttribute("data-rb-mobile-view") === runtimeState.mobileWorkspaceTab;
      btn.classList.toggle("is-active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });
    if (runtimeState.mobileWorkspaceTab === "preview") {
      const runRefit = () => {
        if (!APP()) return;
        const previewEl = document.getElementById("resume-preview-area");
        const scrollWrap = document.getElementById("resume-preview-scroll-wrap");
        if (
          !runtimeState.hasRenderedOnce ||
          (!runtimeState.hasPendingPreviewChanges && runtimeState.dirtyNeedsRender) ||
          !runtimeState.lastPaginatedResult
        ) {
          renderA4Targets(APP().getState());
        } else {
          const fitted = fitA4StackToContainer(scrollWrap, previewEl, runtimeState.lastPaginatedResult.dims);
          runtimeState.needsFitOnReveal = !fitted;
          syncPendingPreviewAlertUi();
        }
      };
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => requestAnimationFrame(runRefit));
      } else {
        runRefit();
      }
    }
  }

  // =========================================================================
  // TRAY REORDERING (ARROWS + POINTER DRAG-AND-DROP)
  // =========================================================================

  function moveSectionInOrder(secKey, delta, state) {
    const cfg = loadConfig();
    const docLang = getResumeActiveLang(state);
    const activeTmpl = getResumeActiveTemplate(state);
    const catalogKeys = buildRawResumeCatalog(state, docLang, activeTmpl).map((s) => s.key);
    const idx = catalogKeys.indexOf(secKey);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= catalogKeys.length) return;
    catalogKeys.splice(idx, 1);
    catalogKeys.splice(nextIdx, 0, secKey);
    cfg.sectionOrder = normalizeOrderArray(catalogKeys, DEFAULT_SECTION_ORDER);
    saveConfig();
    renderBuilderControls(state);
    markSettingsChangedNeedsRefresh();
  }

  function moveItemInSection(secKey, itemId, delta, state) {
    const cfg = loadConfig();
    const docLang = getResumeActiveLang(state);
    const activeTmpl = getResumeActiveTemplate(state);
    const catalog = buildRawResumeCatalog(state, docLang, activeTmpl);
    const sec = catalog.find((s) => s.key === secKey);
    if (!sec) return;
    const ids = sec.items.map((it) => String(it.id));
    const idx = ids.indexOf(String(itemId));
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= ids.length) return;
    ids.splice(idx, 1);
    ids.splice(nextIdx, 0, String(itemId));
    cfg.itemOrderBySection[secKey] = ids;
    saveConfig();
    renderBuilderControls(state);
    markSettingsChangedNeedsRefresh();
  }

  function bindTrayPointerDnD(panelEl) {
    if (!panelEl || panelEl.dataset.dndBound) return;
    panelEl.dataset.dndBound = "1";

    let dragCtx = null;

    panelEl.addEventListener("pointerdown", (e) => {
      const secHandle = e.target.closest("[data-rb-drag-sec]");
      const itemHandle = e.target.closest("[data-rb-drag-item]");
      if (!secHandle && !itemHandle) return;
      if (e.button !== undefined && e.button !== 0) return;

      e.preventDefault();
      if (secHandle) {
        const card = secHandle.closest("[data-rb-sec-card]");
        const container = document.getElementById("rb-tray-list");
        if (!card || !container) return;
        dragCtx = {
          kind: "section",
          card,
          container,
          key: card.getAttribute("data-rb-sec-card")
        };
        card.classList.add("is-dragging");
      } else if (itemHandle) {
        const row = itemHandle.closest("[data-rb-item-row]");
        const container = row ? row.parentElement : null;
        if (!row || !container) return;
        dragCtx = {
          kind: "item",
          card: row,
          container,
          secKey: row.getAttribute("data-sec-key")
        };
        row.classList.add("is-dragging");
      }
      document.body.classList.add("is-rb-dragging");
    });

    global.addEventListener("pointermove", (e) => {
      if (!dragCtx) return;
      const selector = dragCtx.kind === "section" ? "[data-rb-sec-card]" : "[data-rb-item-row]";
      const siblings = Array.from(dragCtx.container.children).filter(
        (el) => el !== dragCtx.card && el.matches(selector)
      );
      const y = e.clientY;
      let insertBeforeEl = null;
      for (const sib of siblings) {
        const rect = sib.getBoundingClientRect();
        if (y < rect.top + rect.height / 2) {
          insertBeforeEl = sib;
          break;
        }
      }
      if (insertBeforeEl) {
        dragCtx.container.insertBefore(dragCtx.card, insertBeforeEl);
      } else {
        dragCtx.container.appendChild(dragCtx.card);
      }
    });

    const endDrag = () => {
      if (!dragCtx) return;
      const { kind, card, container, secKey } = dragCtx;
      card.classList.remove("is-dragging");
      document.body.classList.remove("is-rb-dragging");
      dragCtx = null;

      const cfg = loadConfig();
      if (kind === "section") {
        const newOrder = Array.from(container.querySelectorAll("[data-rb-sec-card]")).map((el) =>
          el.getAttribute("data-rb-sec-card")
        );
        cfg.sectionOrder = normalizeOrderArray(newOrder, DEFAULT_SECTION_ORDER);
      } else if (kind === "item" && secKey) {
        const newItemOrder = Array.from(container.querySelectorAll("[data-rb-item-row]")).map((el) =>
          el.getAttribute("data-item-id")
        );
        cfg.itemOrderBySection[secKey] = newItemOrder;
      }
      saveConfig();
      if (APP()) renderBuilderControls(APP().getState());
      markSettingsChangedNeedsRefresh();
    };

    global.addEventListener("pointerup", endDrag);
    global.addEventListener("pointercancel", endDrag);
  }

  // =========================================================================
  // PHOTO EFFECT CANVAS BAKING & PDF / DOCX EXPORTERS
  // =========================================================================

  function bakeImageElementEffectToDataUrl(imgEl, effect, shape) {
    return new Promise((resolve) => {
      try {
        const w = imgEl.naturalWidth || imgEl.width || 140;
        const h = imgEl.naturalHeight || imgEl.height || 140;
        const side = Math.min(280, Math.max(96, Math.max(w, h)));
        const canvas = document.createElement("canvas");
        canvas.width = side;
        canvas.height = side;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        if (shape === "circle") {
          ctx.beginPath();
          ctx.arc(side / 2, side / 2, side / 2, 0, Math.PI * 2);
          ctx.clip();
        } else if (shape === "rounded") {
          const r = side * 0.14;
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.lineTo(side - r, 0);
          ctx.quadraticCurveTo(side, 0, side, r);
          ctx.lineTo(side, side - r);
          ctx.quadraticCurveTo(side, side, side - r, side);
          ctx.lineTo(r, side);
          ctx.quadraticCurveTo(0, side, 0, side - r);
          ctx.lineTo(0, r);
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.clip();
        }
        if (effect === "grayscale") {
          ctx.filter = "grayscale(100%) contrast(1.06)";
        } else if (effect === "contrast") {
          ctx.filter = "contrast(1.16) saturate(1.08)";
        }
        // Cover-crop center square
        const scale = Math.max(side / w, side / h);
        const dw = w * scale;
        const dh = h * scale;
        ctx.drawImage(imgEl, (side - dw) / 2, (side - dh) / 2, dw, dh);
        resolve(canvas.toDataURL("image/png"));
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function downloadResumePdfDirect(triggerBtn = null) {
    if (!APP() || runtimeState.isGeneratingPdf) return;

    const activeBtn = triggerBtn || document.getElementById("btn-resume-download-pdf");
    const origHtml = activeBtn ? activeBtn.innerHTML : "";
    runtimeState.isGeneratingPdf = true;
    if (activeBtn) {
      activeBtn.disabled = true;
      activeBtn.innerHTML = `<span>Membuat PDF...</span>`;
    }

    let captureStage = null;
    try {
      if (typeof S().ensurePdfExportLibs === "function") {
        await S().ensurePdfExportLibs();
      }
      const h2c = global.html2canvas;
      const jsPdfLib = global.jspdf && global.jspdf.jsPDF;
      if (typeof h2c !== "function" || typeof jsPdfLib !== "function") {
        throw new Error("Library PDF (html2canvas / jsPDF) belum siap. Gunakan Cetak Browser.");
      }

      const state = APP().getState();
      const paginated = renderA4Targets(state);
      const dims = paginated.dims;
      const cfg = loadConfig();

      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, delayMs(1400)]);
      }

      const previewEl = document.getElementById("resume-preview-area");
      const sourceSheets = previewEl ? Array.from(previewEl.querySelectorAll(".a4-page-sheet")) : [];
      if (!sourceSheets.length) throw new Error("Tidak ada halaman A4 untuk diekspor.");

      captureStage = document.createElement("div");
      captureStage.className = "a4-capture-stage";
      document.body.appendChild(captureStage);

      const JsPDFCtor = jsPdfLib;
      const isLandscape = dims.orientation === "landscape";
      const pdf = new JsPDFCtor({
        orientation: isLandscape ? "landscape" : "portrait",
        unit: "mm",
        format: "a4",
        compress: true
      });
      const pdfPageW = isLandscape ? 297 : 210;
      const pdfPageH = isLandscape ? 210 : 297;
      let pdfPageCount = 0;

      for (let i = 0; i < sourceSheets.length; i += 1) {
        const clonedSheet = sourceSheets[i].cloneNode(true);
        clonedSheet.style.transform = "none";
        clonedSheet.style.transformOrigin = "top left";
        clonedSheet.style.margin = "0";
        clonedSheet.querySelectorAll(".a4-section-break-btn").forEach((el) => el.remove());

        // Bake photo effect + shape via canvas so html2canvas renders filters reliably
        if (cfg.photo.show && (cfg.photo.effect === "grayscale" || cfg.photo.effect === "contrast")) {
          const imgs = Array.from(clonedSheet.querySelectorAll("img.doc-resume-avatar"));
          for (const img of imgs) {
            const baked = await bakeImageElementEffectToDataUrl(img, cfg.photo.effect, cfg.photo.shape);
            if (baked) img.src = baked;
          }
        }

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
          if (pdfPageCount > 0) {
            pdf.addPage("a4", isLandscape ? "landscape" : "portrait");
          }
          pdf.addImage(imgData, "JPEG", 0, yOffset, pdfPageW, renderedImgH, undefined, "FAST");
          pdfPageCount += 1;
          heightLeft -= pdfPageH;
          yOffset -= pdfPageH;
        }
      }

      const displayName = resolveResumeHeaderName(state, getResumeActiveLang(state)) || "resume";
      const fileSlug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      pdf.save(`${fileSlug || "resume"}-resume-a4.pdf`);
      showToast("PDF Resume A4 berhasil diunduh.");
    } catch (err) {
      console.error("[ResumeStudio] PDF download error:", err);
      showToast(err && err.message ? err.message : "Gagal membuat PDF Resume.", true);
    } finally {
      if (captureStage && captureStage.parentNode) captureStage.parentNode.removeChild(captureStage);
      runtimeState.isGeneratingPdf = false;
      if (activeBtn) {
        activeBtn.disabled = false;
        activeBtn.innerHTML = origHtml;
        refreshIcons(activeBtn);
      }
    }
  }

  async function exportDocxDocument() {
    const exportBtn = document.getElementById("btn-export-docx");
    if (exportBtn && exportBtn.disabled) return;
    const origBtnHtml = exportBtn ? exportBtn.innerHTML : "";
    if (exportBtn) {
      exportBtn.disabled = true;
      exportBtn.innerHTML = `<span>Membuat DOCX...</span>`;
    }

    try {
      if (typeof S().ensureDocxExportLibs === "function") {
        await S().ensureDocxExportLibs();
      }
      if (!global.docx || !global.saveAs) {
        throw new Error("Library docx.js atau FileSaver.js belum termuat.");
      }

      const cfg = loadConfig();
      const state = APP().getState();
      const docLang = getResumeActiveLang(state);
      const activeTmpl = getResumeActiveTemplate(state);
      const labels = getResumeLabels(docLang);
      const isClassicAts = activeTmpl === "classic-formal";
      const isCompact = activeTmpl === "compact";
      const palette = resolveDesignPalette(state);

      const accentHex = (isClassicAts ? "#111827" : palette.accent).replace("#", "").toUpperCase();
      const headingColor = isClassicAts || palette.isBw ? "111827" : accentHex;
      const docFontFamily = isClassicAts ? "Georgia" : "Calibri";

      const bio = state.profile.bio.data || {};
      const resumeName = resolveResumeHeaderName(state, docLang);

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
        ShadingType
      } = global.docx;

      const noBorders = {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }
      };

      const includeAvatar =
        !isClassicAts &&
        cfg.photo.show &&
        APP().isBiodataVisible("avatar", "profileResume", state) &&
        Boolean(sanitizeUrl(bio.avatar));

      let avatarPng = null;
      if (includeAvatar && ImageRun && typeof S().fetchPngImageForDocx === "function") {
        const pxSize = Math.min(96, Math.max(44, cfg.photo.size || 68));
        avatarPng = await S().fetchPngImageForDocx(bio.avatar, pxSize, pxSize);
      }

      const emailVal = APP().isBiodataVisible("email", "profileResume", state) ? String(bio.email || "").trim() : "";
      const phoneVal = APP().isBiodataVisible("phone", "profileResume", state) ? String(bio.phone || "").trim() : "";
      const locVal = APP().isBiodataVisible("address", "profileResume", state) ? String(bio.address || "").trim() : "";
      const headerContactLine = [emailVal, phoneVal, locVal].filter(Boolean).join("  |  ");

      const hPt = Math.round((cfg.fontSizes.heading || 16.5) * 2);
      const subPt = Math.round((cfg.fontSizes.subheading || 10.5) * 2);
      const bPt = Math.round((cfg.fontSizes.body || 9.2) * 2);
      const sbPt = Math.round((cfg.fontSizes.subbody || 8) * 2);

      const headerTextParagraphs = resumeName
        ? [
            new Paragraph({
              children: [
                new TextRun({
                  text: isClassicAts ? resumeName.toUpperCase() : resumeName,
                  bold: true,
                  size: hPt,
                  color: isClassicAts || palette.isBw ? "000000" : "0F172A",
                  font: docFontFamily
                })
              ],
              spacing: { after: 50 }
            })
          ]
        : [];

      if (bio.headline) {
        headerTextParagraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: bio.headline,
                italics: isClassicAts,
                bold: !isClassicAts,
                size: subPt,
                color: headingColor,
                font: docFontFamily
              })
            ],
            spacing: { after: 50 }
          })
        );
      }

      if (headerContactLine) {
        headerTextParagraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: headerContactLine,
                size: sbPt,
                color: "334155",
                font: docFontFamily
              })
            ],
            spacing: { after: 50 }
          })
        );
      }

      if (bio.summary) {
        headerTextParagraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: bio.summary,
                size: bPt,
                color: "334155",
                font: docFontFamily
              })
            ],
            spacing: { after: 100 }
          })
        );
      }

      const buildSectionBlocksForDocx = (secKey, secTitle, items, dense = false) => {
        const out = [];
        out.push(
          new Paragraph({
            children: [
              new TextRun({
                text: secTitle.toUpperCase(),
                bold: true,
                size: dense ? Math.max(18, subPt - 2) : subPt,
                color: headingColor,
                font: docFontFamily
              })
            ],
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: isClassicAts ? 10 : 6,
                color: headingColor
              }
            },
            spacing: { before: dense ? 110 : 160, after: dense ? 55 : 75 }
          })
        );

        const showUrls = Boolean(cfg.page.includeUrls);
        const addUrlPara = (rawUrl, label = "") => {
          if (!showUrls) return;
          const safeUrl = sanitizeUrl(rawUrl);
          if (!safeUrl) return;
          out.push(
            new Paragraph({
              children: [
                ...(label ? [new TextRun({ text: `${label}: `, size: sbPt, color: "475569", font: docFontFamily })] : []),
                new TextRun({
                  text: safeUrl,
                  size: sbPt,
                  color: headingColor,
                  underline: isClassicAts ? {} : undefined,
                  font: docFontFamily
                })
              ],
              spacing: { after: 35 }
            })
          );
        };

        if (secKey === "biodata") {
          items.forEach((d) => {
            const valText = formatResumeBiodataItemValue(d, docLang);
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${d.label}: `, bold: true, size: bPt, font: docFontFamily }),
                  new TextRun({ text: valText, size: bPt, color: "1E293B", font: docFontFamily })
                ],
                spacing: { after: 35 }
              })
            );
          });
          return out;
        }

        const cmCols = getCleanModernColumnCount(cfg, secKey, activeTmpl);

        if (secKey === "skill" || secKey === "language" || secKey === "interest") {
          let entriesList = [];
          if (secKey === "skill") {
            entriesList = items
              .map((s) => {
                const pct = parseOptionalPercent(s.percentage);
                const lp = [s.level, pct !== null ? `${pct}/100` : ""].filter(Boolean).join(" • ");
                return `${s.name || ""}${lp ? ` (${lp})` : ""}${s.category ? ` [${s.category}]` : ""}`;
              })
              .filter(Boolean);
          } else if (secKey === "language") {
            entriesList = items
              .map((l) => {
                const subs = getLanguageSubSkillsList(l);
                const subText = subs.length
                  ? ` [${subs.map((x) => `${x.label.split(" / ")[0]} ${x.pct}/100`).join(", ")}]`
                  : "";
                return `${l.language || ""}${l.proficiency ? ` (${l.proficiency})` : ""}${subText}`;
              })
              .filter(Boolean);
          } else {
            entriesList = items
              .map((i) => `${i.name || ""}${i.note ? ` (${i.note})` : ""}`.trim())
              .filter(Boolean);
          }

          if (cmCols > 1 && entriesList.length && Table && TableRow && TableCell && WidthType) {
            const colWidthPct = Math.floor(100 / cmCols);
            const tableRows = [];
            for (let r = 0; r < entriesList.length; r += cmCols) {
              const cells = [];
              for (let c = 0; c < cmCols; c += 1) {
                const cellText = entriesList[r + c] || "";
                cells.push(
                  new TableCell({
                    width: { size: colWidthPct, type: WidthType.PERCENTAGE },
                    borders: noBorders,
                    margins: { top: 30, bottom: 30, left: 40, right: 60 },
                    children: [
                      new Paragraph({
                        children: cellText
                          ? [new TextRun({ text: `• ${cellText}`, size: bPt, color: "1E293B", font: docFontFamily })]
                          : [],
                        spacing: { after: 20 }
                      })
                    ]
                  })
                );
              }
              tableRows.push(new TableRow({ children: cells }));
            }
            out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noBorders, rows: tableRows }));
            return out;
          }

          const line = entriesList.join("  •  ");
          if (line) {
            out.push(
              new Paragraph({
                children: [new TextRun({ text: line, size: bPt, color: "1E293B", font: docFontFamily })],
                spacing: { after: 75 }
              })
            );
          }
          return out;
        }

        if (secKey === "socialMedia" && cmCols > 1 && items.length && Table && TableRow && TableCell && WidthType) {
          const colWidthPct = Math.floor(100 / cmCols);
          const tableRows = [];
          for (let r = 0; r < items.length; r += cmCols) {
            const cells = [];
            for (let c = 0; c < cmCols; c += 1) {
              const sItem = items[r + c];
              const cellChildren = [];
              if (sItem) {
                cellChildren.push(
                  new Paragraph({
                    children: [
                      new TextRun({ text: `${sItem.platform || ""}`, bold: true, size: bPt, font: docFontFamily }),
                      ...(sItem.username ? [new TextRun({ text: `: ${sItem.username}`, size: bPt, font: docFontFamily })] : [])
                    ],
                    spacing: { after: 15 }
                  })
                );
                const safeUrl = showUrls ? sanitizeUrl(sItem.url) : "";
                if (safeUrl) {
                  cellChildren.push(
                    new Paragraph({
                      children: [new TextRun({ text: safeUrl, size: sbPt, color: headingColor, font: docFontFamily })],
                      spacing: { after: 25 }
                    })
                  );
                }
              } else {
                cellChildren.push(new Paragraph({ text: "" }));
              }
              cells.push(
                new TableCell({
                  width: { size: colWidthPct, type: WidthType.PERCENTAGE },
                  borders: noBorders,
                  margins: { top: 30, bottom: 30, left: 40, right: 60 },
                  children: cellChildren
                })
              );
            }
            tableRows.push(new TableRow({ children: cells }));
          }
          out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: noBorders, rows: tableRows }));
          return out;
        }

        items.forEach((it) => {
          if (secKey === "experience") {
            const period = formatResumePeriodRange(it.startDate, it.endDate, it.isCurrent, docLang, labels.present);
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${it.role || ""}${it.company ? ` — ${it.company}` : ""}`, bold: true, size: bPt, font: docFontFamily }),
                  ...(period ? [new TextRun({ text: `  (${period})`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 45, after: 25 }
              })
            );
            if (it.description) {
              out.push(new Paragraph({ children: [new TextRun({ text: it.description, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 55 } }));
            }
          } else if (secKey === "education" || secKey === "informalEdu") {
            const isFormal = secKey === "education";
            const period = formatResumePeriodRange(it.entryYear, it.graduationYear, false, docLang, labels.present);
            const dept = isFormal && it.department ? ` — ${it.department}` : "";
            const scorePart = isFormal && it.score ? ` • ${labels.score}: ${it.score}` : "";
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${it.schoolOrCampus || ""}${dept}`, bold: true, size: bPt, font: docFontFamily }),
                  new TextRun({ text: `${period ? ` (${period})` : ""}${scorePart}`, size: sbPt, color: "475569", font: docFontFamily })
                ],
                spacing: { before: 45, after: 25 }
              })
            );
            if (it.note) {
              out.push(new Paragraph({ children: [new TextRun({ text: it.note, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 55 } }));
            }
          } else if (secKey === "achievement") {
            const meta = [it.issuer, formatResumeDateToken(it.year, docLang)].filter(Boolean).join(", ");
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: it.title || "", bold: true, size: bPt, font: docFontFamily }),
                  ...(meta ? [new TextRun({ text: ` (${meta})`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.description) out.push(new Paragraph({ children: [new TextRun({ text: it.description, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 30 } }));
            if (sanitizeUrl(it.credentialId)) addUrlPara(it.credentialId, labels.credential);
            if (sanitizeUrl(it.newsUrl)) addUrlPara(it.newsUrl, labels.news);
          } else if (secKey === "courseTraining") {
            const meta = [it.organizer, formatResumeDateToken(it.year, docLang)].filter(Boolean).join(", ");
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: it.title || "", bold: true, size: bPt, font: docFontFamily }),
                  ...(meta ? [new TextRun({ text: ` (${meta})`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.note) out.push(new Paragraph({ children: [new TextRun({ text: it.note, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 30 } }));
            if (sanitizeUrl(it.credentialId)) addUrlPara(it.credentialId, labels.credential);
          } else if (secKey === "scientificPublication") {
            const meta = [it.journalOrConference, formatResumeDateToken(it.year, docLang)].filter(Boolean).join(", ");
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: it.title || "", bold: true, size: bPt, font: docFontFamily }),
                  ...(meta ? [new TextRun({ text: ` — ${meta}`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.authors) out.push(new Paragraph({ children: [new TextRun({ text: it.authors, size: sbPt, color: "475569", font: docFontFamily })], spacing: { after: 20 } }));
            if (it.doiOrUrl) {
              if (sanitizeUrl(it.doiOrUrl)) addUrlPara(it.doiOrUrl, "DOI/URL");
              else out.push(new Paragraph({ children: [new TextRun({ text: `DOI: ${it.doiOrUrl}`, size: sbPt, color: "475569", font: docFontFamily })], spacing: { after: 30 } }));
            }
          } else if (secKey === "book") {
            const meta = [it.publisher, formatResumeDateToken(it.year, docLang)].filter(Boolean).join(", ");
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${it.title || ""}${it.role ? ` (${it.role})` : ""}`, bold: true, size: bPt, font: docFontFamily }),
                  ...(meta ? [new TextRun({ text: ` — ${meta}`, size: sbPt, color: "475569", font: docFontFamily })] : []),
                  ...(it.isbn ? [new TextRun({ text: ` • ISBN: ${it.isbn}`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.description) out.push(new Paragraph({ children: [new TextRun({ text: it.description, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 30 } }));
            if (it.url) addUrlPara(it.url, labels.link);
          } else if (secKey === "organization") {
            const periodText = formatResumePeriodText(it.period, docLang);
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${it.organizationName || ""}${it.role ? ` — ${it.role}` : ""}`, bold: true, size: bPt, font: docFontFamily }),
                  ...(periodText ? [new TextRun({ text: ` (${periodText})`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.description) out.push(new Paragraph({ children: [new TextRun({ text: it.description, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 35 } }));
          } else if (secKey === "project") {
            const techs = Array.isArray(it.techStack)
              ? it.techStack
              : String(it.techStack || "").split(",").map((s) => s.trim()).filter(Boolean);
            const meta = [it.role, formatResumeDateToken(it.year, docLang)].filter(Boolean).join(" • ");
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: it.title || "", bold: true, size: bPt, font: docFontFamily }),
                  ...(meta ? [new TextRun({ text: ` (${meta})`, size: sbPt, color: "475569", font: docFontFamily })] : []),
                  ...(techs.length ? [new TextRun({ text: ` — ${techs.join(", ")}`, size: sbPt, color: "475569", font: docFontFamily })] : [])
                ],
                spacing: { before: 40, after: 20 }
              })
            );
            if (it.description) out.push(new Paragraph({ children: [new TextRun({ text: it.description, size: bPt, color: "334155", font: docFontFamily })], spacing: { after: 30 } }));
            if (it.url) addUrlPara(it.url, labels.link);
          } else if (secKey === "socialMedia") {
            out.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${it.platform || ""}`, bold: true, size: bPt, font: docFontFamily }),
                  ...(it.username ? [new TextRun({ text: `: ${it.username}`, size: bPt, font: docFontFamily })] : [])
                ],
                spacing: { after: 15 }
              })
            );
            if (it.url) addUrlPara(it.url);
          }
        });

        return out;
      };

      const { descriptors } = getFilteredResumeDescriptors(state);
      const children = [];

      if (avatarPng && Table && TableRow && TableCell && WidthType) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: noBorders,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 16, type: WidthType.PERCENTAGE },
                    borders: noBorders,
                    margins: { right: 180 },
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
                    width: { size: 84, type: WidthType.PERCENTAGE },
                    borders: isClassicAts
                      ? noBorders
                      : {
                          ...noBorders,
                          left: { style: BorderStyle.SINGLE, size: 18, color: headingColor }
                        },
                    margins: { left: isClassicAts ? 0 : 180 },
                    children: headerTextParagraphs
                  })
                ]
              })
            ]
          })
        );
      } else {
        children.push(...headerTextParagraphs);
      }

      if (isCompact && Table && TableRow && TableCell && WidthType) {
        const sideChildren = [];
        const mainChildren = [];
        descriptors.forEach((sec) => {
          const target = sec.column === "sidebar" ? sideChildren : mainChildren;
          target.push(...buildSectionBlocksForDocx(sec.key, sec.title, sec.rawItems, true));
        });
        if (sideChildren.length || mainChildren.length) {
          children.push(new Paragraph({ text: "", spacing: { after: 60 } }));
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: noBorders,
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 33, type: WidthType.PERCENTAGE },
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
                        left: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
                        right: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" }
                      },
                      shading: ShadingType ? { type: ShadingType.CLEAR, color: "auto", fill: "F8FAFC" } : undefined,
                      margins: { top: 120, bottom: 120, left: 140, right: 140 },
                      children: sideChildren.length ? sideChildren : [new Paragraph({ text: "" })]
                    }),
                    new TableCell({
                      width: { size: 67, type: WidthType.PERCENTAGE },
                      borders: noBorders,
                      margins: { top: 40, bottom: 40, left: 220, right: 40 },
                      children: mainChildren.length ? mainChildren : [new Paragraph({ text: "" })]
                    })
                  ]
                })
              ]
            })
          );
        }
      } else {
        descriptors.forEach((sec) => {
          children.push(...buildSectionBlocksForDocx(sec.key, sec.title, sec.rawItems, false));
        });
      }

      const margins = getNormalizedMarginsMm(cfg);
      const toTwips = (mm) => Math.round((mm / 25.4) * 1440);
      const doc = new Document({
        sections: [
          {
            properties: {
              page: {
                margin: {
                  top: toTwips(margins.top),
                  right: toTwips(margins.right),
                  bottom: toTwips(margins.bottom),
                  left: toTwips(margins.left)
                }
              }
            },
            children
          }
        ]
      });

      const blob = await Packer.toBlob(doc);
      const fileSlug = (resumeName || "curriculum-vitae").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      global.saveAs(blob, `${fileSlug || "profile"}-resume.docx`);
      showToast(`File DOCX Resume (${getResumeTemplateDisplayName(activeTmpl)}) diunduh.`);
    } catch (err) {
      console.error("[ResumeStudio] DOCX export error:", err);
      showToast(err && err.message ? err.message : "Gagal mengekspor DOCX Resume.", true);
    } finally {
      if (exportBtn) {
        exportBtn.disabled = false;
        exportBtn.innerHTML = origBtnHtml;
        refreshIcons(exportBtn);
      }
    }
  }

  // =========================================================================
  // FULLSCREEN A4 MODAL & EVENT BINDINGS
  // =========================================================================

  function openPrintModal(triggerEl = null) {
    if (!APP()) return;
    const modal = document.getElementById("resume-print-modal");
    if (!modal) {
      if (typeof S().triggerPrintDialog === "function") S().triggerPrintDialog();
      return;
    }
    runtimeState.printModalTriggerEl = triggerEl || document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    renderA4Targets(APP().getState());
    if (typeof S().ensurePdfExportLibs === "function") {
      S().ensurePdfExportLibs().catch(() => {});
    }
    refreshIcons(modal);
    const dlBtn = document.getElementById("btn-resume-print-modal-download-pdf");
    if (dlBtn) dlBtn.focus();
  }

  function closePrintModal() {
    const modal = document.getElementById("resume-print-modal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    const trigger = runtimeState.printModalTriggerEl;
    runtimeState.printModalTriggerEl = null;
    if (trigger && typeof trigger.focus === "function") trigger.focus();
  }

  function preparePrint(state) {
    loadConfig();
    const cfg = loadConfig();
    const curState = state || APP()?.getState();
    let styleEl = document.getElementById("dynamic-resume-print-page-style");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "dynamic-resume-print-page-style";
      document.head.appendChild(styleEl);
    }
    const orient = cfg.page.orientation === "landscape" ? "landscape" : "portrait";
    const margins = getNormalizedMarginsMm(cfg);
    styleEl.textContent = `@media print { @page { size: A4 ${orient}; margin: 0; } .a4-print-page { padding: ${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm; box-sizing: border-box; } }`;
    renderA4Targets(curState);
  }

  function bindWorkspaceEvents() {
    const panel = document.getElementById("panel-resume");
    if (!panel || panel.dataset.rbBound) return;
    panel.dataset.rbBound = "1";

    bindTrayPointerDnD(panel);

    panel.addEventListener("click", (e) => {
      if (!APP()) return;
      const state = APP().getState();
      const cfg = loadConfig();

      const mobileViewBtn = e.target.closest("[data-rb-mobile-view]");
      if (mobileViewBtn) {
        runtimeState.mobileWorkspaceTab = mobileViewBtn.getAttribute("data-rb-mobile-view") === "controls" ? "controls" : "preview";
        syncWorkspaceMobileView();
        return;
      }

      const tabBtn = e.target.closest("[data-rb-tab]");
      if (tabBtn) {
        runtimeState.activeBuilderTab = tabBtn.getAttribute("data-rb-tab") || "content";
        renderBuilderControls(state);
        return;
      }

      const expBtn = e.target.closest("[data-rb-expand-sec]");
      if (expBtn) {
        const key = expBtn.getAttribute("data-rb-expand-sec");
        if (key) {
          runtimeState.expandedTraySections[key] = !runtimeState.expandedTraySections[key];
          renderBuilderControls(state);
        }
        return;
      }

      const breakBtn = e.target.closest("[data-rb-sec-break]");
      if (breakBtn) {
        const key = breakBtn.getAttribute("data-rb-sec-break");
        if (key) {
          if (cfg.pageBreakBefore[key]) delete cfg.pageBreakBefore[key];
          else cfg.pageBreakBefore[key] = true;
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
        }
        return;
      }

      const moveSecBtn = e.target.closest("[data-rb-move-sec]");
      if (moveSecBtn) {
        const dir = moveSecBtn.getAttribute("data-rb-move-sec") === "up" ? -1 : 1;
        const secKey = moveSecBtn.getAttribute("data-sec-key");
        if (secKey) moveSectionInOrder(secKey, dir, state);
        return;
      }

      const moveItemBtn = e.target.closest("[data-rb-move-item]");
      if (moveItemBtn) {
        const dir = moveItemBtn.getAttribute("data-rb-move-item") === "up" ? -1 : 1;
        const secKey = moveItemBtn.getAttribute("data-sec-key");
        const itemId = moveItemBtn.getAttribute("data-item-id");
        if (secKey && itemId) moveItemInSection(secKey, itemId, dir, state);
        return;
      }

      const colorPresetBtn = e.target.closest("[data-rb-color-preset]");
      if (colorPresetBtn) {
        const pid = colorPresetBtn.getAttribute("data-rb-color-preset");
        const found = COLOR_PRESETS.find((p) => p.id === pid);
        if (found) {
          cfg.design.colorPreset = found.id;
          cfg.design.accentColor = found.accent;
          cfg.design.secondaryColor = found.secondary;
          cfg.design.textColor = found.text;
          cfg.design.printSafeBw = Boolean(found.printSafeBw);
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
        }
        return;
      }

      const actionBtn = e.target.closest("[data-rb-action]");
      if (actionBtn) {
        const act = actionBtn.getAttribute("data-rb-action");
        if (act === "select-all") {
          cfg.enabledSections = {};
          cfg.hiddenItemsBySection = {};
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
        } else if (act === "essential-cv") {
          const keep = new Set(["experience", "education", "skill", "project", "language"]);
          const docLang = getResumeActiveLang(state);
          const catalog = buildRawResumeCatalog(state, docLang, getResumeActiveTemplate(state));
          catalog.forEach((s) => {
            cfg.enabledSections[s.key] = keep.has(s.key);
          });
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
          showToast("Filter CV Inti diterapkan. Klik Refresh A4 untuk melihat hasil.");
        } else if (act === "reset-order") {
          cfg.sectionOrder = [...DEFAULT_SECTION_ORDER];
          cfg.itemOrderBySection = {};
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
          showToast("Urutan dikembalikan ke default. Klik Refresh A4 untuk melihat hasil.");
        } else if (act === "sync-all-fonts") {
          const hf = cfg.fonts.heading;
          cfg.fonts = { heading: hf, subheading: hf, body: hf, subbody: hf };
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
          showToast("Semua level memakai font yang sama. Klik Refresh A4 untuk memperbarui.");
        } else if (act === "reset-typography") {
          const defCfg = createDefaultResumeConfig();
          cfg.fonts = { ...defCfg.fonts };
          cfg.fontSizes = { ...defCfg.fontSizes };
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
          showToast("Tipografi dikembalikan ke standar cetak. Klik Refresh A4 untuk memperbarui.");
        } else if (act === "clear-breaks") {
          cfg.pageBreakBefore = {};
          saveConfig();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
        } else if (act === "reset-default") {
          resetConfigToDefault();
          renderBuilderControls(state);
          markSettingsChangedNeedsRefresh();
          showToast("Pengaturan desain Resume dikembalikan ke default. Klik Refresh A4 untuk memperbarui.");
        } else if (act === "refresh-preview-from-alert") {
          refreshPreviewNow({ showFeedback: true });
        }
        return;
      }

      if (e.target.closest("#btn-rb-refresh-preview")) {
        refreshPreviewNow({ showFeedback: true });
        return;
      }
      if (e.target.closest("#btn-resume-download-pdf")) {
        downloadResumePdfDirect(e.target.closest("#btn-resume-download-pdf"));
        return;
      }
      if (e.target.closest("#btn-print-pdf")) {
        openPrintModal(e.target.closest("#btn-print-pdf"));
        return;
      }
      if (e.target.closest("#btn-export-docx")) {
        exportDocxDocument();
      }
    });

    const isNumericBuilderControl = (el) =>
      Boolean(
        el &&
          (el.hasAttribute("data-rb-fs-level") ||
            el.hasAttribute("data-rb-photo-num") ||
            el.hasAttribute("data-rb-page-num") ||
            el.hasAttribute("data-rb-page-margin") ||
            el.hasAttribute("data-rb-cm-gap") ||
            el.hasAttribute("data-rb-qr-num"))
      );

    const readNumericControlConfigValue = (el, cfg) => {
      if (el.hasAttribute("data-rb-fs-level")) return cfg.fontSizes[el.getAttribute("data-rb-fs-level")];
      if (el.hasAttribute("data-rb-photo-num")) return cfg.photo[el.getAttribute("data-rb-photo-num")];
      if (el.hasAttribute("data-rb-page-num")) return cfg.page[el.getAttribute("data-rb-page-num")];
      if (el.hasAttribute("data-rb-page-margin")) {
        const side = el.getAttribute("data-rb-page-margin");
        return getNormalizedMarginsMm(cfg)[side];
      }
      if (el.hasAttribute("data-rb-cm-gap")) return cfg.cleanModernLayout?.columnGapPx ?? 8;
      if (el.hasAttribute("data-rb-qr-num")) return cfg.qr[el.getAttribute("data-rb-qr-num")];
      return undefined;
    };

    const applyNumericControlValue = (el, cfg, val) => {
      if (el.hasAttribute("data-rb-fs-level")) {
        cfg.fontSizes[el.getAttribute("data-rb-fs-level")] = val;
      } else if (el.hasAttribute("data-rb-photo-num")) {
        cfg.photo[el.getAttribute("data-rb-photo-num")] = val;
      } else if (el.hasAttribute("data-rb-page-num")) {
        const key = el.getAttribute("data-rb-page-num");
        cfg.page[key] = val;
        if (key === "marginMm") {
          cfg.page.marginsMm = { top: val, right: val, bottom: val, left: val };
        }
      } else if (el.hasAttribute("data-rb-page-margin")) {
        const side = el.getAttribute("data-rb-page-margin");
        if (["top", "right", "bottom", "left"].includes(side)) {
          cfg.page.marginsMm = { ...getNormalizedMarginsMm(cfg), [side]: val };
          cfg.page.marginMm = cfg.page.marginsMm.top;
        }
      } else if (el.hasAttribute("data-rb-cm-gap")) {
        if (!cfg.cleanModernLayout) {
          cfg.cleanModernLayout = { columns: { skill: 1, interest: 1, socialMedia: 1 }, columnGapPx: 8 };
        }
        cfg.cleanModernLayout.columnGapPx = clampNumber(val, 4, 28, 8);
      } else if (el.hasAttribute("data-rb-qr-num")) {
        cfg.qr[el.getAttribute("data-rb-qr-num")] = val;
      }
    };

    panel.addEventListener("change", (e) => {
      if (!APP()) return;
      const state = APP().getState();
      const cfg = loadConfig();
      const t = e.target;

      if (t.id === "resume-lang-select") {
        const nextLang = t.value === "en" ? "en" : "id";
        if (typeof S().setUiResumeLang === "function") S().setUiResumeLang(nextLang);
        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ resumeLang: nextLang });
        } else {
          renderBuilderControls(APP().getState());
          if (!runtimeState.hasPendingPreviewChanges) scheduleLiveRender(40);
          else syncPendingPreviewAlertUi();
        }
        return;
      }

      if (t.id === "resume-template-select") {
        const nextTmpl = ["clean-modern", "classic-formal", "compact"].includes(t.value) ? t.value : "clean-modern";
        if (typeof S().setUiResumeTemplate === "function") S().setUiResumeTemplate(nextTmpl);
        if (APP().getSourceType() !== "url") {
          APP().updateOwnerSettings({ resumeTemplate: nextTmpl });
        } else {
          renderBuilderControls(APP().getState());
          if (!runtimeState.hasPendingPreviewChanges) scheduleLiveRender(40);
          else syncPendingPreviewAlertUi();
        }
        return;
      }

      const secChk = t.closest("input[data-rb-sec-check]");
      if (secChk) {
        const key = secChk.getAttribute("data-rb-sec-check");
        cfg.enabledSections[key] = Boolean(secChk.checked);
        saveConfig();
        renderBuilderControls(state);
        markSettingsChangedNeedsRefresh();
        return;
      }

      const itemChk = t.closest("input[data-rb-item-check]");
      if (itemChk) {
        const secKey = itemChk.getAttribute("data-sec-key");
        const itemId = itemChk.getAttribute("data-item-id");
        if (!cfg.hiddenItemsBySection[secKey]) cfg.hiddenItemsBySection[secKey] = {};
        if (itemChk.checked) {
          delete cfg.hiddenItemsBySection[secKey][itemId];
          cfg.enabledSections[secKey] = true;
        } else {
          cfg.hiddenItemsBySection[secKey][itemId] = true;
        }
        saveConfig();
        renderBuilderControls(state);
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-font-level")) {
        const lv = t.getAttribute("data-rb-font-level");
        cfg.fonts[lv] = resolveValidPrintFontId(t.value);
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.getAttribute("data-rb-photo") === "show") {
        cfg.photo.show = Boolean(t.checked);
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-photo-sel")) {
        const key = t.getAttribute("data-rb-photo-sel");
        cfg.photo[key] = t.value;
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-page-sel")) {
        cfg.page[t.getAttribute("data-rb-page-sel")] = t.value;
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-cm-col")) {
        const secKey = t.getAttribute("data-rb-cm-col");
        if (["skill", "interest", "socialMedia"].includes(secKey)) {
          if (!cfg.cleanModernLayout) {
            cfg.cleanModernLayout = { columns: { skill: 1, interest: 1, socialMedia: 1 }, columnGapPx: 8 };
          }
          if (!cfg.cleanModernLayout.columns) {
            cfg.cleanModernLayout.columns = { skill: 1, interest: 1, socialMedia: 1 };
          }
          cfg.cleanModernLayout.columns[secKey] = clampNumber(t.value, 1, 4, 1);
          saveConfig();
          markSettingsChangedNeedsRefresh();
        }
        return;
      }

      if (t.getAttribute("data-rb-page-check") === "includeUrls") {
        cfg.page.includeUrls = Boolean(t.checked);
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.getAttribute("data-rb-design-check") === "printSafeBw") {
        cfg.design.printSafeBw = Boolean(t.checked);
        saveConfig();
        renderBuilderControls(state);
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-design-sel")) {
        cfg.design[t.getAttribute("data-rb-design-sel")] = t.value;
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.getAttribute("data-rb-qr-check") === "enabled") {
        cfg.qr.enabled = Boolean(t.checked);
        saveConfig();
        renderBuilderControls(state);
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-qr-sel")) {
        cfg.qr[t.getAttribute("data-rb-qr-sel")] = t.value;
        saveConfig();
        renderBuilderControls(state);
        markSettingsChangedNeedsRefresh();
        return;
      }

      // Clamp committed numeric inputs
      if (isNumericBuilderControl(t)) {
        const min = Number(t.min) || 0;
        const max = Number(t.max) || 999;
        const step = Number(t.step) || 1;
        let val = Number.parseFloat(t.value);
        if (!Number.isFinite(val)) val = min;
        val = clampNumber(val, min, max, min);
        if (step >= 1) val = Math.round(val);
        t.value = String(val);

        applyNumericControlValue(t, cfg, val);
        saveConfig();
        markSettingsChangedNeedsRefresh();
      }
    });

    panel.addEventListener("input", (e) => {
      if (!APP()) return;
      const cfg = loadConfig();
      const t = e.target;

      if (t.hasAttribute("data-rb-color")) {
        const key = t.getAttribute("data-rb-color");
        cfg.design.colorPreset = "custom";
        cfg.design[key] = sanitizeHexColor(t.value, cfg.design[key]);
        const codeEl = t.parentElement ? t.parentElement.querySelector("code") : null;
        if (codeEl) codeEl.textContent = cfg.design[key];
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (t.hasAttribute("data-rb-qr-input")) {
        cfg.qr[t.getAttribute("data-rb-qr-input")] = String(t.value || "").slice(0, 180);
        saveConfig();
        markSettingsChangedNeedsRefresh();
        return;
      }

      if (isNumericBuilderControl(t)) {
        const rawStr = String(t.value || "").trim();
        if (!rawStr) return;
        const min = Number(t.min) || 0;
        const max = Number(t.max) || 999;
        const step = Number(t.step) || 1;
        const parsed = Number.parseFloat(rawStr);
        if (!Number.isFinite(parsed)) return;
        let clamped = clampNumber(parsed, min, max, min);
        if (step >= 1) clamped = Math.round(clamped);

        applyNumericControlValue(t, cfg, clamped);
        saveConfig();
        markSettingsChangedNeedsRefresh();
      }
    });

    panel.addEventListener("focusout", (e) => {
      if (!APP()) return;
      const t = e.target;
      if (isNumericBuilderControl(t)) {
        const cfg = loadConfig();
        const prevVal = readNumericControlConfigValue(t, cfg);
        const min = Number(t.min) || 0;
        const max = Number(t.max) || 999;
        const step = Number(t.step) || 1;
        let val = Number.parseFloat(t.value);
        if (!Number.isFinite(val)) val = min;
        val = clampNumber(val, min, max, min);
        if (step >= 1) val = Math.round(val);
        if (String(t.value) !== String(val)) {
          t.value = String(val);
        }
        applyNumericControlValue(t, cfg, val);
        saveConfig();
        if (prevVal !== val) {
          markSettingsChangedNeedsRefresh();
        }
      }
    });

    if (!global.__pgResumeV2ResizeBound) {
      global.__pgResumeV2ResizeBound = true;
      let rafId = 0;
      global.addEventListener("resize", () => {
        if (S().getActiveTab?.() !== "resume") return;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!runtimeState.lastPaginatedResult) return;
          fitA4StackToContainer(
            document.getElementById("resume-preview-scroll-wrap"),
            document.getElementById("resume-preview-area"),
            runtimeState.lastPaginatedResult.dims
          );
          const pm = document.getElementById("resume-print-modal");
          if (pm && !pm.hidden) {
            fitA4StackToContainer(
              document.getElementById("resume-print-preview-scroll"),
              document.getElementById("resume-print-preview-sheet"),
              runtimeState.lastPaginatedResult.dims
            );
          }
        });
      });
    }
  }

  function bindPrintModalEvents() {
    const modal = document.getElementById("resume-print-modal");
    if (!modal || modal.dataset.rbModalBound) return;
    modal.dataset.rbModalBound = "1";

    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("#resume-print-modal-close") || e.target.closest("#btn-resume-print-modal-cancel")) {
        closePrintModal();
        return;
      }
      if (e.target.closest("#btn-resume-print-modal-download-pdf")) {
        downloadResumePdfDirect(e.target.closest("#btn-resume-print-modal-download-pdf"));
        return;
      }
      if (e.target.closest("#btn-resume-print-modal-execute")) {
        if (typeof S().triggerPrintDialog === "function") S().triggerPrintDialog();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (modal.hidden) return;
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        closePrintModal();
      } else if (e.key === "Tab" && typeof S().getFocusableElements === "function") {
        const focusables = S().getFocusableElements(modal);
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

  // =========================================================================
  // PUBLIC API FOR SCRIPT.JS (STUDIO SHELL)
  // =========================================================================

  function renderIfActive(state) {
    bindWorkspaceEvents();
    bindPrintModalEvents();
    ensurePreviewObservers();
    const curState = state || APP()?.getState();
    if (!curState) return;
    syncToolbarSelects(curState);

    const activeTab = S().getActiveTab ? S().getActiveTab() : "edit";
    const modal = document.getElementById("resume-print-modal");
    const isModalOpen = modal && !modal.hidden;

    if (activeTab !== "resume" && !isModalOpen) {
      runtimeState.dirtyNeedsRender = true;
      if (runtimeState.hasPendingPreviewChanges) {
        runtimeState.pendingAlertReason =
          "Data profil, visibilitas biodata, atau pengaturan Resume berubah — klik Refresh A4 untuk memperbarui pratinjau.";
      }
      return;
    }

    syncWorkspaceMobileView();
    renderBuilderControls(curState);
    if (!runtimeState.hasRenderedOnce || !runtimeState.hasPendingPreviewChanges) {
      renderA4Targets(curState);
    } else {
      syncPendingPreviewAlertUi();
    }
  }

  function onTabActivated(state) {
    bindWorkspaceEvents();
    bindPrintModalEvents();
    ensurePreviewObservers();
    const curState = state || APP()?.getState();
    if (!curState) return;
    syncToolbarSelects(curState);
    syncWorkspaceMobileView();
    renderBuilderControls(curState);
    if (!runtimeState.hasRenderedOnce || !runtimeState.hasPendingPreviewChanges) {
      return refreshPreviewNow({ showFeedback: false });
    } else {
      syncPendingPreviewAlertUi();
      if (typeof requestAnimationFrame === "function" && runtimeState.lastPaginatedResult) {
        requestAnimationFrame(() => {
          if (!runtimeState.lastPaginatedResult) return;
          fitA4StackToContainer(
            document.getElementById("resume-preview-scroll-wrap"),
            document.getElementById("resume-preview-area"),
            runtimeState.lastPaginatedResult.dims
          );
        });
      }
    }
  }

  function invalidateDirty() {
    runtimeState.dirtyNeedsRender = true;
  }

  function getSectionsForNav(state) {
    const curState = state || APP()?.getState();
    if (!curState) return [];
    const docLang = getResumeActiveLang(curState);
    const activeTmpl = getResumeActiveTemplate(curState);
    const { descriptors } = getFilteredResumeDescriptors(curState);
    const tmplLabel = activeTmpl === "classic-formal" ? "ATS" : activeTmpl === "compact" ? "Compact" : "Modern";

    const list = [
      {
        key: "toolbar",
        targetSelector: "#panel-resume .doc-toolbar",
        label: "Toolbar & Ekspor",
        icon: "sliders-horizontal",
        countLabel: tmplLabel
      },
      {
        key: "header",
        targetSelector: "#resume-preview-area .doc-resume-header",
        label: docLang === "en" ? "Header & Summary" : "Header & Ringkasan",
        icon: "user",
        countLabel: "Utama"
      }
    ];

    descriptors.forEach((sec) => {
      list.push({
        key: sec.key,
        targetSelector: `#resume-preview-area [data-resume-section="${sec.key}"]`,
        label: sec.title,
        icon: sec.icon,
        countLabel: sec.key === "biodata" ? "Utama" : `${sec.rawItems.length}`
      });
    });

    return list;
  }

  function getStatusMetricsText(state, totalProfileItems) {
    const rLang = getResumeActiveLang(state) === "en" ? "EN" : "ID";
    const rTmpl = getResumeActiveTemplate(state);
    const tmplLabel = getResumeTemplateDisplayName(rTmpl);
    const pageInfo = runtimeState.lastPaginatedResult ? ` • ${runtimeState.lastPaginatedResult.pages.length} Hal` : "";
    return `Resume • ${tmplLabel} (${rLang})${pageInfo} • ${totalProfileItems} Item`;
  }

  global.ResumeStudio = {
    renderIfActive,
    onTabActivated,
    invalidateDirty,
    refreshPreview: () => refreshPreviewNow({ showFeedback: true }),
    hasPendingPreviewChanges: () => Boolean(runtimeState.hasPendingPreviewChanges),
    getNormalizedConfig: () => loadConfig(),
    formatDateToken: (val, lang) => formatResumeDateToken(val, lang),
    getMobileWorkspaceTab: () => runtimeState.mobileWorkspaceTab,
    getSectionsForNav,
    getStatusMetricsText,
    preparePrint,
    exportDocx: exportDocxDocument,
    openPrintModal,
    downloadPdf: downloadResumePdfDirect,
    _qrToSvg: QR_GENERATOR.toSvg
  };
})(window);
