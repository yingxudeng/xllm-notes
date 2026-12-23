/* ==========================================================================
   xLLM Notes · Lightweight Interactive Runtime (Zero Dependencies)
   - Right-side TOC scroll-spy & layout fallback
   - Light / Dark theme toggle (localStorage persisted)
   - Reading progress bar
   - Code block copy button
   - Universal Tabs switcher (.tabs)
   - Universal Table tag filter ([data-filter-target])
   - Diagram click-to-zoom lightbox (.mermaid svg, .zoomable)
   ========================================================================== */

(function () {
  "use strict";

  const root = document.documentElement;
  const THEME_KEY = "xllm-notes-theme";

  /* 1. Apply saved theme immediately */
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") {
      root.setAttribute("data-theme", saved);
    }
  } catch (_) {}

  /* 2. Inject Cmd+K search trigger & theme toggle button into topbar */
  const topbarInner = document.querySelector(".topbar-inner");
  const isHome = document.body.classList.contains("home");
  const siteBase = isHome ? "" : "../../";

  let openCmdK = null;
  if (topbarInner && !topbarInner.querySelector(".topbar-search-btn")) {
    const sbtn = document.createElement("button");
    sbtn.type = "button";
    sbtn.className = "topbar-search-btn";
    sbtn.setAttribute("aria-label", "全站全文搜索 (Ctrl+K / Cmd+K)");
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
    sbtn.innerHTML = `<span>全站搜索</span><kbd>${isMac ? "⌘K" : "Ctrl K"}</kbd>`;
    sbtn.addEventListener("click", () => { if (openCmdK) openCmdK(); });
    topbarInner.appendChild(sbtn);
  }

  if (topbarInner && !topbarInner.querySelector(".theme-toggle")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-toggle";
    btn.setAttribute("aria-label", "切换浅色/深色主题");

    const syncLabel = () => {
      const dark = root.getAttribute("data-theme") === "dark";
      btn.textContent = dark ? "☀ 浅色" : "☾ 深色";
    };
    syncLabel();

    btn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
      syncLabel();
    });

    topbarInner.appendChild(btn);
  }

  /* 3. Article layout fallback class + Reading progress bar */
  const page = document.querySelector(".page");
  const mainEl = page ? page.querySelector(":scope > main") : null;
  const navEl = page ? page.querySelector(":scope > nav") : null;

  if (page && mainEl && navEl) {
    page.classList.add("has-toc-layout");
  }

  if (mainEl) {
    const bar = document.createElement("div");
    bar.className = "read-progress";
    document.body.prepend(bar);

    let ticking = false;
    const updateProgress = () => {
      const scrollTop = window.scrollY || root.scrollTop;
      const maxScroll = root.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
      bar.style.width = pct.toFixed(1) + "%";
      ticking = false;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) {
        requestAnimationFrame(updateProgress);
        ticking = true;
      }
    }, { passive: true });
    updateProgress();
  }

  /* 4. Right-side TOC Scroll-Spy */
  if (navEl && mainEl) {
    const links = Array.from(navEl.querySelectorAll('a[href^="#"]'));
    const targets = links
      .map((a) => {
        const id = decodeURIComponent(a.getAttribute("href").slice(1));
        const el = document.getElementById(id);
        return el ? { a, el } : null;
      })
      .filter(Boolean);

    if (targets.length > 0) {
      const setActive = (activeLink) => {
        links.forEach((a) => a.classList.toggle("active", a === activeLink));
      };

      const pickCurrent = () => {
        const offset = 120;
        let current = targets[0];
        for (const item of targets) {
          if (item.el.getBoundingClientRect().top <= offset) {
            current = item;
          } else {
            break;
          }
        }
        setActive(current.a);
      };

      let spyTick = false;
      window.addEventListener("scroll", () => {
        if (!spyTick) {
          requestAnimationFrame(() => {
            pickCurrent();
            spyTick = false;
          });
          spyTick = true;
        }
      }, { passive: true });

      pickCurrent();
    }
  }

  /* 5. Code block Copy button (skip mermaid diagrams) */
  document.querySelectorAll("pre").forEach((pre) => {
    if (pre.classList.contains("mermaid") || pre.dataset.noCopy === "true") return;
    if (pre.parentElement && pre.parentElement.classList.contains("pre-wrap")) return;

    const wrap = document.createElement("div");
    wrap.className = "pre-wrap";
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "复制";

    btn.addEventListener("click", async () => {
      const text = pre.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "已复制";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "复制";
          btn.classList.remove("copied");
        }, 1600);
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (__) {}
        document.body.removeChild(ta);
        btn.textContent = "已复制";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "复制";
          btn.classList.remove("copied");
        }, 1600);
      }
    });

    wrap.appendChild(btn);
  });

  /* 6. Universal Tabs Switcher */
  document.querySelectorAll(".tabs").forEach((tabsEl) => {
    const btns = Array.from(tabsEl.querySelectorAll(".tab-btn"));
    const panels = Array.from(tabsEl.querySelectorAll(".tab-panel"));
    if (!btns.length || !panels.length) return;

    const activate = (targetName) => {
      btns.forEach((b) => {
        const active = b.dataset.tab === targetName;
        b.setAttribute("aria-selected", active ? "true" : "false");
        b.tabIndex = active ? 0 : -1;
      });
      panels.forEach((p) => {
        p.hidden = p.dataset.panel !== targetName;
      });
    };

    btns.forEach((btn, idx) => {
      btn.addEventListener("click", () => activate(btn.dataset.tab));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          const next = btns[(idx + 1) % btns.length];
          activate(next.dataset.tab);
          next.focus();
        } else if (e.key === "ArrowLeft") {
          const prev = btns[(idx - 1 + btns.length) % btns.length];
          activate(prev.dataset.tab);
          prev.focus();
        }
      });
    });

    const initial = btns.find((b) => b.getAttribute("aria-selected") === "true") || btns[0];
    if (initial) activate(initial.dataset.tab);
  });

  /* 7. Universal Table Row Tag Filter */
  document.querySelectorAll("[data-filter-target]").forEach((bar) => {
    const tableId = bar.getAttribute("data-filter-target");
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = Array.from(table.querySelectorAll("tbody tr"));
    const pills = Array.from(bar.querySelectorAll(".filter-pill"));
    const countEl = bar.querySelector(".filter-count");

    const applyFilter = (tag) => {
      let visible = 0;
      rows.forEach((row) => {
        const tags = (row.dataset.tags || "").split(",").map((s) => s.trim()).filter(Boolean);
        const show = tag === "all" || tags.includes(tag);
        row.hidden = !show;
        if (show) visible++;
      });
      pills.forEach((p) => p.classList.toggle("active", p.dataset.filter === tag));
      if (countEl) countEl.textContent = `显示 ${visible} / ${rows.length} 项`;
    };

    pills.forEach((p) => {
      p.addEventListener("click", () => applyFilter(p.dataset.filter || "all"));
    });
    applyFilter("all");
  });

  /* 8. Diagram Click-to-Zoom Lightbox */
  let overlay = null;
  const openLightbox = (svgNode) => {
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "lightbox-overlay";
      overlay.innerHTML = '<div class="lightbox-inner"></div>';
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) overlay.hidden = true;
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && overlay && !overlay.hidden) overlay.hidden = true;
      });
      document.body.appendChild(overlay);
    }
    const inner = overlay.querySelector(".lightbox-inner");
    inner.innerHTML = "";
    const clone = svgNode.cloneNode(true);
    clone.removeAttribute("style");
    inner.appendChild(clone);
    overlay.hidden = false;
  };

  document.addEventListener("click", (e) => {
    const svg = e.target.closest(".mermaid svg, svg.zoomable");
    if (svg) openLightbox(svg);
  });

  /* 9. Heading # Permalink Copy Button */
  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (__) {}
      document.body.removeChild(ta);
    }
  };

  if (mainEl) {
    mainEl.querySelectorAll("section[id] > h2, h2[id], h3[id]").forEach((heading) => {
      const targetId = heading.id || (heading.parentElement && heading.parentElement.id);
      if (!targetId || heading.querySelector(".heading-anchor")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "heading-anchor";
      btn.textContent = "#";
      btn.title = "复制章节直达链接";
      btn.setAttribute("aria-label", "复制本节链接");
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        const url = window.location.protocol === "file:"
          ? `#${targetId}`
          : `${window.location.origin}${window.location.pathname}#${targetId}`;
        if (history.replaceState) {
          try { history.replaceState(null, "", `#${targetId}`); } catch (_) {}
        }
        await copyText(url);
        btn.textContent = "已复制";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.textContent = "#";
          btn.classList.remove("copied");
        }, 1400);
      });
      heading.appendChild(btn);
    });
  }

  /* 10. Lightweight Inline Term Tooltip (.term[data-tip]) */
  const terms = document.querySelectorAll(".term[data-tip]");
  if (terms.length > 0) {
    const pop = document.createElement("div");
    pop.className = "term-popover";
    pop.setAttribute("role", "tooltip");
    pop.hidden = true;
    document.body.appendChild(pop);

    let activeTerm = null;
    const showTip = (el) => {
      const tip = el.getAttribute("data-tip");
      if (!tip) return;
      activeTerm = el;
      pop.textContent = tip;
      pop.hidden = false;
      const rect = el.getBoundingClientRect();
      const pr = pop.getBoundingClientRect();
      let left = rect.left + rect.width / 2 - pr.width / 2;
      left = Math.max(12, Math.min(window.innerWidth - pr.width - 12, left));
      let top = rect.top - pr.height - 8;
      if (top < 60) top = rect.bottom + 8;
      pop.style.left = left + "px";
      pop.style.top = top + "px";
    };
    const hideTip = () => {
      activeTerm = null;
      pop.hidden = true;
    };

    terms.forEach((el) => {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      el.addEventListener("mouseenter", () => showTip(el));
      el.addEventListener("mouseleave", hideTip);
      el.addEventListener("focus", () => showTip(el));
      el.addEventListener("blur", hideTip);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeTerm === el) hideTip();
        else showTip(el);
      });
    });
    document.addEventListener("click", hideTip);
    window.addEventListener("scroll", hideTip, { passive: true });
  }

  /* 11. Zero-Dependency Lightweight Syntax Highlighting (C++ / Python / Bash) */
  const escHtml = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const LANG_SPECS = {
    cpp: {
      re: /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^\s*#[ \t]*[a-zA-Z_]+|\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[uUlLfF]+)?)\b|\b(?:struct|class|template|typename|constexpr|const|static|inline|void|bool|return|if|else|for|while|switch|case|break|continue|namespace|using|auto|public|private|protected|override|final|virtual|true|false|nullptr|sizeof|std)\b|\b(?:int8_t|int16_t|int32_t|int64_t|uint8_t|uint16_t|uint32_t|uint64_t|size_t|__aicore__|__attribute__)\b)/gm,
      classify: (tok) => {
        if (tok.startsWith("//") || tok.startsWith("/*")) return "tok-com";
        if (tok.startsWith('"') || tok.startsWith("'")) return "tok-str";
        if (tok.trimStart().startsWith("#")) return "tok-pp";
        if (/^(?:0x|\d)/.test(tok)) return "tok-num";
        if (/^(?:u?int\d+_t|size_t|__)/.test(tok)) return "tok-type";
        return "tok-kw";
      }
    },
    python: {
      re: /(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b|\b(?:def|class|return|if|elif|else|for|in|while|with|as|import|from|try|except|assert|raise|pass|break|continue|and|or|not|is|lambda|yield|True|False|None)\b|\b(?:torch|int32|int64|uint8|bf16|fp16|fp32)\b)/gm,
      classify: (tok) => {
        if (tok.startsWith("#")) return "tok-com";
        if (tok.startsWith('"') || tok.startsWith("'")) return "tok-str";
        if (/^(?:0x|\d)/.test(tok)) return "tok-num";
        if (/^(?:torch|int32|int64|uint8|bf16|fp16|fp32)$/.test(tok)) return "tok-type";
        return "tok-kw";
      }
    },
    bash: {
      re: /(#[^\n]*|"(?:\\.|[^"\\])*"|'[^']*'|\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b|\b(?:for|do|done|if|then|fi|in|export|cd|git|python3?|awk|grep|sort|uniq|llvm-nm|llvm-size|llvm-readelf|readelf|nm)\b)/gm,
      classify: (tok) => {
        if (tok.startsWith("#")) return "tok-com";
        if (tok.startsWith('"') || tok.startsWith("'")) return "tok-str";
        if (/^(?:0x|\d)/.test(tok)) return "tok-num";
        return "tok-kw";
      }
    }
  };

  document.querySelectorAll("pre:not(.ascii):not(.mermaid) > code[class*='language-']").forEach((codeEl) => {
    const cls = codeEl.className || "";
    let lang = null;
    if (/language-(cpp|c\+\+|c)\b/.test(cls)) lang = "cpp";
    else if (/language-(python|py)\b/.test(cls)) lang = "python";
    else if (/language-(bash|sh|shell)\b/.test(cls)) lang = "bash";
    if (!lang) return;

    const spec = LANG_SPECS[lang];
    const src = codeEl.textContent || "";
    let out = "";
    let last = 0;
    spec.re.lastIndex = 0;
    let m;
    while ((m = spec.re.exec(src)) !== null) {
      if (m.index > last) out += escHtml(src.slice(last, m.index));
      const tok = m[0];
      out += `<span class="${spec.classify(tok)}">${escHtml(tok)}</span>`;
      last = spec.re.lastIndex;
    }
    if (last < src.length) out += escHtml(src.slice(last));
    codeEl.innerHTML = out;
  });

  /* 12. Automatic Reading-Time Badge for Articles */
  const metaEl = document.querySelector("header .meta");
  if (mainEl && metaEl && !metaEl.querySelector(".read-time-tag")) {
    const rawText = (mainEl.textContent || "").replace(/\s+/g, " ");
    const cjkChars = (rawText.match(/[\u4e00-\u9fff]/g) || []).length;
    const latinWords = (rawText.replace(/[\u4e00-\u9fff]/g, " ").match(/[A-Za-z0-9_]+/g) || []).length;
    const mins = Math.max(2, Math.round(cjkChars / 360 + latinWords / 220));
    const tag = document.createElement("span");
    tag.className = "tag read-time-tag";
    tag.textContent = `约 ${mins} 分钟阅读`;
    metaEl.appendChild(tag);
  }

  /* 13. Offline Zero-Dependency Cmd+K / Ctrl+K Full-Text Search */
  let cmdkOverlay = null;
  let cmdkInput = null;
  let cmdkList = null;
  let cmdkCount = null;
  let cmdkLoaded = false;
  let cmdkLoading = false;
  let cmdkActive = 0;

  const ensureSearchIndex = (cb) => {
    if (window.__XLLM_SEARCH_INDEX__) {
      cmdkLoaded = true;
      cb();
      return;
    }
    if (cmdkLoading) return;
    cmdkLoading = true;
    const sc = document.createElement("script");
    sc.src = `${siteBase}assets/search-index.js`;
    sc.onload = () => { cmdkLoaded = true; cmdkLoading = false; cb(); };
    sc.onerror = () => { cmdkLoading = false; if (cmdkList) cmdkList.innerHTML = '<div class="cmdk-empty">未找到离线检索索引 assets/search-index.js</div>'; };
    document.head.appendChild(sc);
  };

  const highlightTerms = (text, terms) => {
    let safe = escHtml(text);
    terms.forEach((t) => {
      if (!t) return;
      const re = new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      safe = safe.replace(re, "<mark>$1</mark>");
    });
    return safe;
  };

  const renderCmdKResults = () => {
    if (!cmdkList) return;
    const idx = window.__XLLM_SEARCH_INDEX__ || [];
    const q = (cmdkInput.value || "").trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    const hits = [];

    const GROUP_LABEL = { notes: "知识沉淀", reports: "设计报告", tools: "实用工具" };

    if (terms.length === 0) {
      idx.forEach((doc) => {
        hits.push({
          href: `${siteBase}${doc.u}`,
          title: doc.p,
          page: GROUP_LABEL[doc.g] || doc.g,
          snip: doc.d,
          score: 1
        });
      });
    } else {
      idx.forEach((doc) => {
        const docText = `${doc.p} ${doc.d} ${doc.k}`.toLowerCase();
        if (terms.every((t) => docText.includes(t))) {
          let score = 10;
          terms.forEach((t) => { if (doc.p.toLowerCase().includes(t)) score += 6; });
          hits.push({
            href: `${siteBase}${doc.u}`,
            title: doc.p,
            page: GROUP_LABEL[doc.g] || doc.g,
            snip: doc.d,
            score
          });
        }
        (doc.s || []).forEach((sec) => {
          const secHay = `${doc.p} ${sec.h} ${sec.t} ${doc.k}`.toLowerCase();
          if (terms.every((t) => secHay.includes(t))) {
            let score = 4;
            terms.forEach((t) => {
              if (sec.h.toLowerCase().includes(t)) score += 5;
              if (sec.t.toLowerCase().includes(t)) score += 2;
            });
            const anchor = sec.id ? `#${sec.id}` : "";
            hits.push({
              href: `${siteBase}${doc.u}${anchor}`,
              title: sec.h,
              page: doc.p,
              snip: sec.t || doc.d,
              score
            });
          }
        });
      });
      hits.sort((a, b) => b.score - a.score);
    }

    const shown = hits.slice(0, 18);
    cmdkActive = 0;
    if (cmdkCount) cmdkCount.textContent = terms.length ? `匹配 ${hits.length} 条（显示前 ${shown.length} 条）` : `全站 ${idx.length} 篇条目`;

    if (shown.length === 0) {
      cmdkList.innerHTML = '<div class="cmdk-empty">未找到匹配章节或关键词（可尝试 507028、L2、Bitmask、PeerNorm、CTest、credit）</div>';
      return;
    }

    cmdkList.innerHTML = shown.map((h, i) => (
      `<a class="cmdk-item${i === 0 ? " active" : ""}" href="${escHtml(h.href)}" data-ci="${i}">` +
      `<div class="cmdk-item-top">` +
      `<span class="cmdk-item-title">${highlightTerms(h.title, terms)}</span>` +
      `<span class="cmdk-item-page">${escHtml(h.page)}</span>` +
      `</div>` +
      `<div class="cmdk-item-snip">${highlightTerms(h.snip, terms)}</div>` +
      `</a>`
    )).join("");

    cmdkList.querySelectorAll(".cmdk-item").forEach((el) => {
      el.addEventListener("mouseenter", () => {
        cmdkActive = Number(el.dataset.ci);
        syncCmdKActive();
      });
      el.addEventListener("click", () => { if (cmdkOverlay) cmdkOverlay.hidden = true; });
    });
  };

  const syncCmdKActive = () => {
    if (!cmdkList) return;
    const items = Array.from(cmdkList.querySelectorAll(".cmdk-item"));
    items.forEach((el, i) => {
      const on = i === cmdkActive;
      el.classList.toggle("active", on);
      if (on) el.scrollIntoView({ block: "nearest" });
    });
  };

  openCmdK = () => {
    if (!cmdkOverlay) {
      cmdkOverlay = document.createElement("div");
      cmdkOverlay.className = "cmdk-overlay";
      cmdkOverlay.innerHTML =
        '<div class="cmdk-box" role="dialog" aria-modal="true" aria-label="全站全文搜索">' +
        '  <div class="cmdk-head">' +
        '    <input type="search" class="cmdk-input" placeholder="全文检索章节、错误码、函数名（如 507028、Select、PeerNorm、credit）...">' +
        '    <button type="button" class="cmdk-esc">Esc</button>' +
        '  </div>' +
        '  <div class="cmdk-list"></div>' +
        '  <div class="cmdk-foot"><span class="cmdk-count">加载索引中...</span><span>↑↓ 选择 · Enter 直达</span></div>' +
        '</div>';
      cmdkInput = cmdkOverlay.querySelector(".cmdk-input");
      cmdkList = cmdkOverlay.querySelector(".cmdk-list");
      cmdkCount = cmdkOverlay.querySelector(".cmdk-count");

      cmdkOverlay.addEventListener("click", (e) => {
        if (e.target === cmdkOverlay) cmdkOverlay.hidden = true;
      });
      cmdkOverlay.querySelector(".cmdk-esc").addEventListener("click", () => {
        cmdkOverlay.hidden = true;
      });
      cmdkInput.addEventListener("input", renderCmdKResults);
      cmdkInput.addEventListener("keydown", (e) => {
        const items = cmdkList ? Array.from(cmdkList.querySelectorAll(".cmdk-item")) : [];
        if (e.key === "ArrowDown" && items.length) {
          e.preventDefault();
          cmdkActive = (cmdkActive + 1) % items.length;
          syncCmdKActive();
        } else if (e.key === "ArrowUp" && items.length) {
          e.preventDefault();
          cmdkActive = (cmdkActive - 1 + items.length) % items.length;
          syncCmdKActive();
        } else if (e.key === "Enter" && items[cmdkActive]) {
          e.preventDefault();
          items[cmdkActive].click();
          window.location.href = items[cmdkActive].getAttribute("href");
        } else if (e.key === "Escape") {
          cmdkOverlay.hidden = true;
        }
      });
      document.body.appendChild(cmdkOverlay);
    }
    cmdkOverlay.hidden = false;
    cmdkInput.focus();
    cmdkInput.select();
    ensureSearchIndex(renderCmdKResults);
  };

  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (openCmdK) openCmdK();
    } else if (e.key === "Escape" && cmdkOverlay && !cmdkOverlay.hidden) {
      cmdkOverlay.hidden = true;
    }
  });
})();
