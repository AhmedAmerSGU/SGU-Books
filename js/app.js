// شرح منهج الجامعة في سبعة أيام — v8.1 (TikTok/v1 look: dark paper hero, solid realistic books)
// المحتوى كله في js/data.js — عدّل هناك: ملفات، تلخيص، أسئلة.
(function () {
  "use strict";
  const DATA = window.SGU_DATA;
  const app = document.getElementById("app");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FB = "https://www.facebook.com/share/1FYCdbXanU/";
  const FB_OSMAN = "https://www.facebook.com/share/1AXDDEXJQa/";

  const store = {
    get(k, d) { try { const v = localStorage.getItem("sgu3:" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("sgu3:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  let lang = store.get("lang", "ar");
  if (lang !== "ar" && lang !== "en") lang = "ar";
  let curView = { type: "home" };
  let done = store.get("done", {});
  let last = store.get("last", null);
  let scores = store.get("scores", {});   // sid -> [{pct,score,total,when,label}]
  let weak = store.get("weak", {});       // sid -> [{q,options,answer,why,ch}]
  let bookState = null;                   // {sid, view:'contents'|'chapter'|'midterm', cid}
  let flipBusy = false;                   // guard against double-flip / opening
  let closingBook = false;                // close sequence running (cover -> descend -> home)
  let restoring = false, curRoute = "";
  // Clean, readable links only — never percent-encoded JSON in the address bar.
  // Home: /SGU-Books/ · Book: #/cs304 · Lecture: #/cs304/ch1/summary · Page: #/gpa
  const slug = v => String(v || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  function cleanRoute(state) {
    if (!state || state.v === "home") return location.pathname;
    if (state.v === "page") return "#/" + slug(state.page);
    if (state.v === "book") {
      let r = "#/" + slug(state.sid);
      if (state.view === "chapter" && state.cid) {
        r += "/" + slug(state.cid);
        if (state.panel) r += "/" + slug(state.panel);
      } else if (state.view && state.view !== "contents") {
        r += "/" + slug(state.view);
      }
      return r;
    }
    return location.pathname;
  }
  function stateFromHash() {
    const raw = location.hash.replace(/^#/, "");
    if (!raw || raw === "/" || raw === "books") return { v: "home" };
    // Old percent-encoded links still open, then get replaced by the clean form.
    if (raw.charAt(0) === "%" || raw.charAt(0) === "{") {
      try { const st = JSON.parse(decodeURIComponent(raw)); if (st && st.v) return st; } catch (e) {}
      return { v: "home" };
    }
    const parts = raw.replace(/^\//, "").split("/").filter(Boolean).map(slug);
    const pages = ["gpa", "weekly", "exams", "weak", "ask", "glossary", "compare", "tools", "settings", "daily", "studynow"];
    if (parts.length === 1 && pages.indexOf(parts[0]) >= 0) return { v: "page", page: parts[0] };
    const s = DATA.subjects.find(x => x.id === parts[0]);
    if (!s) return { v: "home" };
    if (parts.length === 1) return { v: "book", sid: s.id, view: "contents", cid: null, panel: null };
    if (parts[1] === "lectures" || parts[1] === "midterm" || parts[1] === "cover") return { v: "book", sid: s.id, view: parts[1], cid: null, panel: null };
    const ch = s.chapters.find(c => c.id === parts[1]);
    if (!ch) return { v: "book", sid: s.id, view: "contents", cid: null, panel: null };
    const panels = ["files", "summary", "important", "traps"];
    return { v: "book", sid: s.id, view: "chapter", cid: ch.id, panel: panels.indexOf(parts[2]) >= 0 ? parts[2] : "summary" };
  }
  function routePush(state) {
    const k = JSON.stringify(state);
    if (restoring || k === curRoute) return;
    curRoute = k;
    try { history.pushState(state, "", cleanRoute(state)); } catch (e) {}
  }
  function routeReplace(state) {
    curRoute = JSON.stringify(state);
    try { history.replaceState(state, "", cleanRoute(state)); } catch (e) {}
  }
  let flipTimers = [];

  const T = {
    ar: {
      title1: "شرح منهج الجامعة", title2: "في سبعة أيام",
      blessing: "بالتوفيق يا بطل",
      eyebrow: "منصّة شرح المقرّرات الجامعية",
      heroLead: "كل محاضرة في مكانها: ملفاتها، وتلخيصها بالعربي والإنجليزي، وأسئلتها المهمة المتوقعة، وامتحان تجريبي من أربعين سؤالًا — مرتّبة مادةً مادة، ومحاضرةً محاضرة.",
      browseBooks: "تصفّح الكتب",
      statSubjects: "مواد", statLectures: "محاضرة", statQuestions: "سؤال تجريبي", statImportant: "سؤال مهم متوقع",
      plan: "خطة الـ7 أيام",
      search: "ابحث عن مادة أو محاضرة…", progress: "تقدمك", of: "من", chapters: "محاضرة",
      continueWhere: "كمّل من حيث وقفت",
      contents: "محتويات الكتاب", contentsSearch: "ابحث جوه الكتاب…",
      files: "ملفات المحاضرة", summary: "تلخيص المحاضرة",
      important: "أسئلة مهمة متوقعة", exam: "امتحان تجريبي", midterm: "الميدتيرم",
      openFile: "افتح", download: "نزّل ⬇",
      summaryPdfBi: "تلخيص المحاضرة PDF — إنجليزي وتحته العربي",
      summaryPdfSub: "ملف كامل بكل النقط المهمة، نزّله على تليفونك أو اللاب.",
      downloadAll: "نزّل كل ملخصات المادة ⬇",
      startExam: "ابدأ الامتحان", questions: "سؤال",
      subjExam: "امتحان شامل على المحاضرات كاملة", subjExamSub: "٦٠ سؤال مختلط من كل محاضرات المادة، وكل إجابة معاها شرحها.",
      flashcards: "بطاقات أسئلة", flip: "دوس على البطاقة عشان تقلبها",
      next: "اللي بعده", prev: "اللي قبله", finish: "النتيجة", again: "امتحان تاني", close: "اقفل",
      correct: "صح! أحسنت", wrong: "مش دي الإجابة الصح",
      doneMark: "خلصتها", markDone: "علّم إنك خلصتها", doneOn: "خلصتها ✓",
      noResults: "مفيش نتائج مطابقة", midtermEmpty: "ملفات الميدتيرم هتظهر هنا.",
      footer: "شرح منهج الجامعة في سبعة أيام — بالتوفيق يا بطل", langBtn: "English",
      examOf: "امتحان", qOf: "سؤال", answer: "الإجابة",
      backContents: "محتويات الكتاب", backHome: "كل المواد",
      prevCh: "المحاضرة اللي قبلها", nextCh: "المحاضرة اللي بعدها",
      lastScores: "آخر نتائجك", weakTitle: "نقط ضعفك",
      weakSub: "الأسئلة اللي غلطت فيها قبل كده — راجعها وامتحن نفسك فيها تاني.",
      weakExam: "امتحان نقط الضعف", weakClear: "امسحها",
      time: "الوقت", kbdHint: "اختصارات: <kbd>Esc</kbd> اقفل الكتاب · <kbd>←</kbd><kbd>→</kbd> صفحة قبل/بعد · <kbd>1</kbd>–<kbd>5</kbd> أقسام المحاضرة",
      dlStarted: "بدأ التنزيل ⬇", dlAllNote: "لو المتصفح سألك، اسمح بتنزيل ملفات متعددة.",
      page: "صفحة", subjectsLabel: "مادة"
    },
    en: {
      title1: "University Syllabus", title2: "in Seven Days",
      blessing: "Good luck, champ",
      eyebrow: "University Course Platform",
      heroLead: "Every lecture in its place: its files, its summary in Arabic and English, its important expected questions, and a 40-question trial exam — organised subject by subject, lecture by lecture.",
      browseBooks: "Browse the books",
      statSubjects: "subjects", statLectures: "lectures", statQuestions: "trial questions", statImportant: "important questions",
      plan: "The 7-Day Plan",
      search: "Search a subject or lecture…", progress: "Your progress", of: "of", chapters: "lectures",
      continueWhere: "Continue where you left off",
      contents: "Book Contents", contentsSearch: "Search inside the book…",
      files: "Lecture Files", summary: "Lecture Summary",
      important: "Important Expected Questions", exam: "Trial Exam", midterm: "Midterm",
      openFile: "Open", download: "Download ⬇",
      summaryPdfBi: "Summary PDF — English with Arabic under each point",
      summaryPdfSub: "A complete file with every important point — download it to your phone or laptop.",
      downloadAll: "Download all subject summaries ⬇",
      startExam: "Start Exam", questions: "questions",
      subjExam: "Comprehensive Exam — All Lectures", subjExamSub: "60 mixed questions from every lecture in the subject, each answer explained.",
      flashcards: "Review Flashcards", flip: "Tap the card to flip it",
      next: "Next", prev: "Previous", finish: "Result", again: "Retake exam", close: "Close",
      correct: "Correct! Well done", wrong: "Not the right answer",
      doneMark: "Done", markDone: "Mark as done", doneOn: "Done ✓",
      noResults: "No matching results", midtermEmpty: "Midterm files will appear here.",
      footer: "University Syllabus in Seven Days — good luck, champ!", langBtn: "العربية",
      examOf: "Exam:", qOf: "Question", answer: "Answer",
      backContents: "Book contents", backHome: "All subjects",
      prevCh: "Previous lecture", nextCh: "Next lecture",
      lastScores: "Your last scores", weakTitle: "Your weak points",
      weakSub: "Questions you got wrong before — review them and test yourself again.",
      weakExam: "Weak-points exam", weakClear: "Clear",
      time: "Time", kbdHint: "Shortcuts: <kbd>Esc</kbd> close book · <kbd>←</kbd><kbd>→</kbd> prev/next page · <kbd>1</kbd>–<kbd>5</kbd> lecture sections",
      dlStarted: "Download started ⬇", dlAllNote: "If the browser asks, allow multiple downloads.",
      page: "Page", subjectsLabel: "subjects"
    }
  };
  const t = k => (T[lang] && T[lang][k]) || T.ar[k] || k;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Bidi isolation: Latin terms inside Arabic sentences keep their correct
  // position/order (e.g. «أحمد محمد specials علي محمد»), never scrambled.
  const LAT_RUN = /[A-Za-z0-9]+(?:[._+\-/][A-Za-z0-9]+)*(?:[ ]+[A-Za-z0-9]+(?:[._+\-/][A-Za-z0-9]+)*)*/g;
  const bidiText = txt => txt.replace(LAT_RUN, m => /[A-Za-z]/.test(m) ? `<bdi class="lat">${m}</bdi>` : m);
  const rich = s => {
    const html = esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
    // isolate Latin runs in text nodes only (never inside tags or <code>)
    return html.split(/(<[^>]+>)/g).map((part, i, arr) => {
      if (part.startsWith("<")) return part;
      if (i > 0 && arr[i - 1].startsWith("<code")) return part;
      return bidiText(part);
    }).join("");
  };
  const subjById = id => DATA.subjects.find(s => s.id === id);
  const setSubjClass = (el, s) => { if (!el || !s) return; el.className = el.className.replace(/\bsubj-\w+/g, "").trim() + " subj-" + s.id; };
  const key = (sid, cid) => sid + ":" + cid;
  const totalCh = () => DATA.subjects.reduce((a, s) => a + s.chapters.length, 0);
  const doneCount = () => Object.values(done).filter(Boolean).length;
  const subjDone = s => s.chapters.filter(c => done[key(s.id, c.id)]).length;
  const chTitle = c => lang === "ar" ? c.titleAr : c.titleEn;
  const sName = s => lang === "ar" ? s.nameAr : s.nameEn;
  const num = n => lang === "ar" ? String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]) : String(n);
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? "شرح منهج الجامعة في سبعة أيام" : "University Syllabus in Seven Days";
  }
  function setLang(next) {
    lang = next === "en" ? "en" : "ar";
    store.set("lang", lang);
    applyLang();
    const drawer = document.getElementById("sideMenuWrap");
    if (drawer) drawer.remove();
    if (bookState && document.getElementById("bookStage")) { renderBookStage(); return; }
    if (bookState) bookState = null;
    if (curView.type === "page") { gotoMenu(curView.page); return; }
    renderHome();
  }
  const toggleLang = () => setLang(lang === "ar" ? "en" : "ar");
  // ONE delegated handler for every language button (topbar, book toolbar,
  // settings). Survives every re-render; no per-button binding to lose.
  document.addEventListener("click", e => {
    const setBtn = e.target.closest("[data-lang-set]");
    if (setBtn) { e.preventDefault(); setLang(setBtn.dataset.langSet); return; }
    const btn = e.target.closest("[data-lang-toggle]");
    if (btn) { e.preventDefault(); toggleLang(); }
  });
  const creditHTML = () => `<div class="credit">Developed by <a href="${FB}" target="_blank" rel="noopener">Ahmed Amer</a> and <a href="${FB_OSMAN}" target="_blank" rel="noopener">Ahmed Osman</a></div>`;

  function icon(name) {
    const p = {
      target: '<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="24"/><circle cx="50" cy="50" r="9" class="dot"/>',
      layers: '<path d="M50 14 88 34 50 54 12 34Z"/><path d="M14 52 50 70 86 52"/><path d="M14 68 50 86 86 68"/>',
      brain: '<path d="M36 22a16 16 0 0 1 14 8 16 16 0 0 1 14-8 15 15 0 0 1 13 22 15 15 0 0 1-4 20 15 15 0 0 1-23 12 15 15 0 0 1-23-12 15 15 0 0 1-4-20 15 15 0 0 1 13-22Z"/><path d="M50 30v46"/>',
      gear: '<circle cx="50" cy="50" r="15"/><path d="M50 12v14M50 74v14M12 50h14M74 50h14M23 23l10 10M67 67l10 10M77 23 67 33M33 67 23 77"/>',
      cpu: '<rect x="28" y="28" width="44" height="44" rx="6"/><rect x="42" y="42" width="16" height="16" rx="3"/><path d="M38 28V14M50 28V14M62 28V14M38 86V72M50 86V72M62 86V72M28 38H14M28 50H14M28 62H14M86 38H72M86 50H72M86 62H72"/>',
      sigma: '<path d="M74 20H36l26 30-26 30h38"/>'
    };
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' + (p[name] || p.target) + "</svg>";
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg; el.classList.remove("hidden");
    clearTimeout(el._h); el._h = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  /* ---------------- HOME ---------------- */
  function topbarHTML(withLang) {
    return `<div class="uni-topbar">
      <button class="menu-btn" id="menuBtn" aria-label="${t("menu")}" aria-haspopup="true">☰</button>
      <div class="uni-brand">
        <span class="uni-emblem" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M50 28c-6-5-14-7-24-7v50c10 0 18 2 24 7 6-5 14-7 24-7V21c-10 0-18 2-24 7z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="M50 28v50" stroke="currentColor" stroke-width="6"/></svg></span>
        <span class="uni-brand-text"><b>${t("title1")}</b><small>${t("eyebrow")}</small></span>
      </div>
      <div class="uni-topbar-end">${creditHTML()}<button type="button" class="lang-btn" id="langBtn" data-lang-toggle aria-label="Language">🌐 ${t("langBtn")}</button></div>
    </div>`;
  }

  // Intro: subject chips fly out from the emblem to their orbit, then settle
  // into a gentle float. Pure CSS animation; content is visible regardless.
  function orbitHTML() {
    const chips = DATA.subjects.map((s, i) =>
      `<button class="orbit-chip subj-${s.id}" data-open="${s.id}" style="--a:${i * 60}deg;--od:${(0.15 + i * 0.13).toFixed(2)}s" aria-label="${esc(sName(s))}"><span class="orbit-chip-in"><b>${s.code}</b><small>${esc(sName(s))}</small></span></button>`).join("");
    const papers = DATA.subjects.map((x, i) =>
      `<span class="intro-paper subj-${x.id}" style="--a:${i * 60 + 30}deg;--pd:${(i * 0.12).toFixed(2)}s" aria-hidden="true"><i></i><i></i><i></i></span>`).join("");
    return `<div class="orbit" aria-hidden="false">${papers}
      <span class="orbit-ring orbit-ring-1" aria-hidden="true"></span>
      <span class="orbit-ring orbit-ring-2" aria-hidden="true"></span>
      <span class="orbit-core" aria-hidden="true">
        <svg viewBox="0 0 100 100"><path d="M50 28c-6-5-14-7-24-7v50c10 0 18 2 24 7 6-5 14-7 24-7V21c-10 0-18 2-24 7z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M50 28v50" stroke="currentColor" stroke-width="5"/></svg>
        <b>7</b>
      </span>${chips}</div>`;
  }

  function papersHTML() {
    const pos = [[4,8,-18,150],[16,62,12,120],[30,4,24,105],[46,74,-10,135],[62,10,16,115],[76,58,-22,145],[88,6,10,110],[10,34,28,95],[84,36,-14,100],[38,82,18,90],[58,40,-26,85],[24,86,-8,100]];
    return pos.map((q,i)=>`<span class="hero-paper" style="inset-inline-start:${q[0]}%;top:${q[1]}%;--rot:${q[2]}deg;--pw:${q[3]}px;--pd:${(-i*0.9).toFixed(1)}s"><i></i><i></i><i></i><i></i></span>`).join("");
  }
  function renderHome() {
    bookState = null;
    curView = { type: "home" };
    routePush({ v: "home" });
    applyLang();
    const total = totalCh(), dn = doneCount();
    const pct = total ? Math.round(dn / total * 100) : 0;
    const totalQ = DATA.subjects.reduce((a, x) => a + x.chapters.reduce((b, c) => b + c.quiz.length, 0), 0);
    const totalImp = DATA.subjects.reduce((a, x) => a + x.chapters.reduce((b, c) => b + (c.important || []).length, 0), 0);
    const lastSubj = last ? subjById(last.sid) : null;
    const lastCh = lastSubj && last.cid ? lastSubj.chapters.find(c => c.id === last.cid) : null;
    app.innerHTML = `
    ${topbarHTML(true)}
    <header class="hero">
      <div class="hero-papers" aria-hidden="true">${papersHTML()}</div>
      <div class="hero-center" id="heroInner">
        <h1 class="hero-title rise d1">${t("title1")}<span class="hero-gold">${t("title2")}</span></h1>
        <p class="hero-lead rise d2">${lang === "ar" ? "الكتب كلها بقت ستة كتب. لكل كتاب ملخص وامتحان." : "All the material in six books. Every book has a summary and an exam."}</p>
        <div class="hero-cta rise d3">
          <a class="btn hero-btn-yellow" href="#books">${lang === "ar" ? "افتح المواد" : "Open the subjects"}</a>
        </div>
        <p class="hero-blessing rise d3">${t("blessing")}</p>
      </div>
    </header>
    <main class="books-section" id="books">
      <h2 class="plan-title reveal">${lang === "ar" ? "تبدأ بإيه النهاردة؟" : "Where do you start today?"}</h2>
      <div class="books-row">
        ${DATA.subjects.map((s, i) => bookHTML(s, i)).join("")}
      </div>
    </main>
    <footer>${creditHTML()}<p class="footer-line">${t("footer")}</p></footer>`;
    bindHome();
    observeReveal();
    heroParallax();
    animateCounters(app);
    applyPrefs();
  }

  // Animated number counters (hero stats). Instant if reduced motion.
  function animateCounters(root) {
    (root || app).querySelectorAll("[data-count]").forEach(el => {
      const target = parseInt(el.dataset.count, 10) || 0;
      if (reduced || target === 0) { el.textContent = num(target); return; }
      const dur = 1100, t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = num(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function coverDecoHTML() {
    return `<span class="cover-deco" aria-hidden="true"><i class="cd-ring"></i><i class="cd-ring cd-ring2"></i><i class="cd-dots"></i><i class="cd-shine"></i></span>`;
  }

  function bookHTML(s, i) {
    const dn = subjDone(s), total = s.chapters.length;
    const pct = total ? Math.round(dn / total * 100) : 0;
    return `
    <button class="book reveal subj-${s.id}" data-open="${s.id}" style="--bob:${(i % 3) * -1.4}s;--d:${i * 0.08}s;--fill:${pct}%" aria-label="${esc(sName(s))}">
      <span class="book-shadow" aria-hidden="true"></span>
      <span class="book-3d">
        <span class="book-cover">
          ${coverDecoHTML()}
          <span class="book-spine" aria-hidden="true"><span class="spine-fill" style="height:${pct}%"></span></span>
          <span class="book-pages" aria-hidden="true"></span>
          <span class="book-pages-bottom" aria-hidden="true"></span>
          <span class="cover-frame" aria-hidden="true"></span>
          <span class="cover-top">
            <span class="cover-uni">${t("eyebrow")}</span>
            <span class="cover-dl book-dl-btn" data-dl-cover="${s.id}" title="${t("downloadAll")}" aria-hidden="true">⬇</span>
          </span>
          <span class="cover-center">
            <span class="b-icon">${icon(s.icon)}</span>
            <h3>${esc(sName(s))}</h3>
            <span class="cover-rule" aria-hidden="true"><i></i></span>
            <span class="code">${s.code}</span>
            <span class="cover-edition">${t("edition")}</span>
          </span>
          <span class="cover-bottom">
            <span class="status">${num(total)} ${t("chapters")} · ${num(dn)}/${num(total)} ✓ · ${num(pct)}%</span>
          </span>
          <span class="pbar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        </span>
      </span>
    </button>`;
  }

  function bindHome() {
    const cb = document.getElementById("continueBtn");
    if (cb) cb.onclick = () => openBook(last.sid, last.cid || null, last.panel || null);
    app.querySelectorAll("[data-open]").forEach(b => {
      b.addEventListener("click", e => {
        const dl = e.target.closest("[data-dl-cover]");
        if (dl) { e.preventDefault(); e.stopPropagation(); downloadAllSummaries(subjById(dl.dataset.dlCover)); return; }
        playSound("flip"); openBook(b.dataset.open, null);
      });
      if (b.classList.contains("book")) tilt(b);
    });
    bindMenuBtn();
    const input = document.getElementById("search");
    if (!input) return;
    const box = document.getElementById("searchResults");
    let searchTimer = null;
    input.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        const q = input.value.trim().toLowerCase();
        if (!q) { box.innerHTML = ""; return; }
        const hits = [];
        DATA.subjects.forEach(s => {
          if ((s.nameAr + s.nameEn + s.code).toLowerCase().includes(q)) hits.push({ s, c: null, label: sName(s), kind: t("booksTab") });
          s.chapters.forEach(c => {
            if ((c.titleAr + c.titleEn + c.code).toLowerCase().includes(q)) hits.push({ s, c, label: chTitle(c), kind: t("chapters") });
            (c.important || []).forEach((qq, qi) => {
              if ((qq.q + " " + qq.a).toLowerCase().includes(q)) hits.push({ s, c, panel: "important", idx: qi, label: qq.q, kind: t("important") });
            });
            ["ar", "en"].forEach(lg => ((c.summary && c.summary[lg]) || []).forEach((b, bi) => {
              if ((b.h + " " + b.points.join(" ")).toLowerCase().includes(q) && !hits.some(h => h.c === c && h.panel === "summary" && h.idx === bi))
                hits.push({ s, c, panel: "summary", idx: bi, label: b.h, kind: t("summary") });
            }));
          });
        });
        const shown = hits.slice(0, 20);
        box.innerHTML = shown.length
          ? shown.map((h, i) => `<div class="search-hit search-hit-rich" data-hit="${i}"><span>${esc(h.label)}</span><small>${esc(h.kind)} · ${esc(sName(h.s))} · ${h.s.code}${h.c ? " · " + esc(chTitle(h.c)) : ""}</small></div>`).join("")
          : `<div class="search-hit"><span>${t("noResults")}</span></div>`;
        box.querySelectorAll("[data-hit]").forEach(el => el.onclick = () => {
          const h = shown[+el.dataset.hit];
          openBook(h.s.id, h.c ? h.c.id : null, h.panel || null, h.panel ? { panel: h.panel, idx: h.idx } : null);
        });
      }, 120);
    });
  }

  /* ---------------- FLIPBOOK ----------------
     Spread model: index 0 = contents, 1..N = chapters, N+1 = midterm.
     Each spread = .page-start + .page-end, content scrolls in .page-scroll.
     Flip: .flip-leaf overlay, content swaps at midpoint (275ms of 550ms).
     Riffle: 3-7 .riffle-leaf staggered 70ms (opening + long jumps). */
  const pageCount = s => s.chapters.length + 3;
  function pageIndex(s) {
    if (!bookState) return 0;
    if (bookState.view === "cover") return -1;
    if (bookState.view === "contents") return 0;
    if (bookState.view === "lectures") return 1;
    if (bookState.view === "midterm") return s.chapters.length + 2;
    const i = s.chapters.findIndex(c => c.id === bookState.cid);
    return i < 0 ? 0 : i + 2;
  }
  function targetForIndex(s, i) {
    if (i < 0) return { view: "cover", cid: null };
    if (i === 0) return { view: "contents", cid: null };
    if (i === 1) return { view: "lectures", cid: null };
    if (i >= s.chapters.length + 2) return { view: "midterm", cid: null };
    return { view: "chapter", cid: s.chapters[i - 2].id };
  }
  function setView(s, target, silent) {
    bookState = { sid: s.id, view: target.view, cid: target.cid || null };
    if (silent) return; // mid-drag crossing: route/history only on release
    last = { sid: s.id, cid: target.view === "chapter" ? target.cid : null, panel: target.panel || (last && last.sid === s.id && last.cid === target.cid ? last.panel : null) };
    store.set("last", last);
    if (target.view === "chapter" && target.cid) pushRecent(s.id, target.cid, last.panel);
    routePush({ v: "book", sid: s.id, view: target.view, cid: target.cid || null, panel: target.view === "chapter" ? (target.panel || "summary") : null });
  }
  // Lightweight flip-leaf content: clone but strip ids, interactive
  // elements and heavy subtrees so the turning page paints cheaply.
  function lightCloneHTML(el) {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll("button,a,input,textarea,select,details,svg,img,iframe").forEach(x => x.remove());
    c.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
    let n = 0;
    c.querySelectorAll("*").forEach(x => { if (++n > 90) x.remove(); });
    return c.innerHTML;
  }
  const dirClass = dir => (dir === "next" ? "flip-dir-next" : "flip-dir-prev") + (lang === "ar" ? " flip-rtl" : " flip-ltr");

  /* ---- v9.6 REAL page leaf (Ahmed: "وقف في النص الورقة في النص") ----
     One physical leaf: front face = the page leaving, back face =
     the page it lands as, shading that moves with the angle, a
     slight flex/bend, and content underneath swaps exactly when
     the leaf passes edge-on (p=0.5) — and swaps back if the finger
     drags it back. Drag paints the EXACT finger progress (no
     smoothing lag), so wherever the finger stops, the paper stops. */
  const leafSign = dir => ((dir === "next") === (lang === "ar")) ? 1 : -1;
  const leafOnLeft = dir => (dir === "next") === (lang === "ar");
  function leavingEl(dir) { return document.getElementById(leafOnLeft(dir) ? "pageStart" : "pageEnd"); }
  function landingEl(dir) { return document.getElementById(leafOnLeft(dir) ? "pageEnd" : "pageStart"); }
  function makeLeaf(dir, cls) {
    const leaf = document.createElement("div");
    leaf.className = cls + " leaf96 " + dirClass(dir) + (leafOnLeft(dir) ? " leaf-left" : " leaf-right");
    leaf.setAttribute("aria-hidden", "true");
    leaf.innerHTML =
      '<div class="leaf-inner">' +
        '<div class="flip-face flip-front"><div class="flip-clone"></div><div class="flip-shade"></div></div>' +
        '<div class="flip-face flip-back"><div class="flip-clone"></div><div class="flip-shade"></div></div>' +
      "</div>";
    const front = leavingEl(dir);
    if (front) leaf.querySelector(".flip-front .flip-clone").innerHTML = lightCloneHTML(front);
    paintLeaf(leaf, dir, 0);
    return leaf;
  }
  function fillLeafBack(leaf, dir) {
    const back = landingEl(dir), slot = leaf.querySelector(".flip-back .flip-clone");
    if (back && slot && !slot.innerHTML) slot.innerHTML = lightCloneHTML(back);
  }
  function paintLeaf(leaf, dir, p) {
    const sign = leafSign(dir);
    const bend = Math.sin(p * Math.PI);            // 0 at rest, 1 edge-on
    leaf.style.setProperty("--p", p.toFixed(4));
    leaf.style.setProperty("--shade", bend.toFixed(4));
    leaf.style.setProperty("--bend", (-sign * bend * 7).toFixed(2) + "deg");
    leaf.style.transform =
      `translate3d(0,0,${(bend * 34).toFixed(1)}px) rotateY(${(sign * p * 180).toFixed(2)}deg)`;
  }
  const raf96 = window.requestAnimationFrame
    ? window.requestAnimationFrame.bind(window)
    : cb => setTimeout(() => cb(performance.now()), 16);
  // Gentle full-page turn driven by rAF; onCross fires at p=0.5.
  function animateLeaf(leaf, dir, from, to, dur, onCross, onDone) {
    const t0 = performance.now();
    let crossed = (from < 0.5) === (to < 0.5); // already on target side
    const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const step = now => {
      if (!leaf.isConnected) return;               // book closed mid-turn
      const t = Math.min(1, (now - t0) / dur);
      const p = from + (to - from) * ease(t);
      paintLeaf(leaf, dir, p);
      if (!crossed && ((from < 0.5 && p >= 0.5) || (from > 0.5 && p <= 0.5))) {
        crossed = true; if (onCross) onCross(p);
      }
      if (t < 1) raf96(step);
      else { paintLeaf(leaf, dir, to); if (onDone) onDone(); }
    };
    raf96(step);
  }
  function later(fn, ms) { flipTimers.push(setTimeout(fn, ms)); }
  function clearFlipTimers() { flipTimers.forEach(clearTimeout); flipTimers = []; }

  function openBook(sid, chapterId, panel, jump) {
    const s = subjById(sid);
    if (!s) return;
    pendingPanel = panel || null;
    pendingJump = jump || null;
    setView(s, chapterId ? { view: "chapter", cid: chapterId, panel: panel || "summary" } : { view: "contents", cid: null });
    routePush({ v: "book", sid: sid, view: bookState.view, cid: bookState.cid, panel: panel || (chapterId ? "summary" : null) });
    let stage = document.getElementById("bookStage");
    if (!stage) {
      stage = document.createElement("div");
      stage.id = "bookStage"; stage.className = "book-stage";
      document.body.appendChild(stage);
      document.body.style.overflow = "hidden";
    }
    document.body.classList.add("book-open");
    renderBookStage();
    if (!reduced && !chapterId && !panel && !jump) openingSequence(s);
  }

  // Opening v8.9: CLOSED leather book rises slowly from below in 3D
  // (~2.4s), stays shut, and only opens when Ahmed taps the cover:
  // cover turns around the spine, pages riffle, options page appears.
  function openingSequence(s) {
    const stage = document.getElementById("bookStage");
    const book = stage && stage.querySelector(".open-book");
    if (!book) return;
    flipBusy = true;
    book.classList.add("book-closed-wait");
    const cover = document.createElement("button");
    cover.type = "button";
    cover.className = "closed-book subj-" + s.id;
    cover.setAttribute("aria-label", lang === "ar" ? "افتح الكتاب" : "Open the book");
    cover.innerHTML = `
      <span class="closed-spine" aria-hidden="true"></span>
      <span class="closed-pages" aria-hidden="true"></span>
      <span class="cover-frame">
        <span class="code">${s.code}</span>
        <span class="b-icon">${icon(s.icon)}</span>
        <span class="opening-title">${esc(sName(s))}</span>
        <span class="closed-hint">${lang === "ar" ? "دوس على الغلاف عشان تفتح الكتاب" : "Tap the cover to open the book"}</span>
      </span>`;
    stage.appendChild(cover);
    let opened = false;
    const rtl = lang === "ar";
    // after the slow rise, the cover is grabbable: drag it and it follows
    // your finger around the spine, stopping wherever you stop.
    later(() => { if (!opened) cover.classList.add("cover-ready"); }, 2450);
    function doOpen(fromAngle) {
      if (opened) return; opened = true;
      playSound("flip");
      book.classList.remove("book-closed-wait");
      stage.classList.add("book-opened");
      // v9.5: cover swings away and disappears while the book
      // content rises up from below into place (Ahmed 22:44).
      book.classList.add("opening");
      cover.classList.remove("cover-ready", "cover-returning");
      if (fromAngle != null) {
        cover.classList.remove("cover-dragging");
        cover.style.transition = "transform .8s cubic-bezier(.3,.65,.35,1), opacity .8s";
        cover.style.transform = `translate(-50%,-50%) rotateY(${(rtl ? 172 : -172)}deg)`;
        cover.style.opacity = "0";
        cover.style.pointerEvents = "none";
      } else {
        cover.classList.add("cover-opening");
      }
      const leaves = [];
      for (let i = 0; i < 6; i++) {
        const leaf = document.createElement("div");
        leaf.className = "riffle-leaf " + dirClass("next");
        leaf.style.animationDelay = (220 + i * 55) + "ms";
        leaf.setAttribute("aria-hidden", "true");
        book.appendChild(leaf); leaves.push(leaf);
      }
      later(() => {
        cover.remove(); leaves.forEach(l => l.remove());
        book.classList.remove("opening");
        book.classList.add("book-settled");
        flipBusy = false;
      }, 1050);
    }
    let cdrag = null, coverW = 0, coverRaf = 0;
    cover.addEventListener("pointerdown", e => {
      if (opened) return;
      cover.classList.add("cover-ready");
      cdrag = { id: e.pointerId, x0: e.clientX, angle: 0, moved: false, t0: performance.now() };
      coverW = Math.max(200, cover.offsetWidth);
      try { cover.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cover.addEventListener("pointermove", e => {
      if (!cdrag || e.pointerId !== cdrag.id || opened) return;
      const dx = e.clientX - cdrag.x0;
      const w = coverW || 300;
      // RTL: drag left opens; LTR: drag right opens. Angle follows finger.
      let angle = ((rtl ? -dx : dx) / w) * 180;
      angle = Math.max(0, Math.min(172, angle));
      if (Math.abs(dx) > 8) cdrag.moved = true;
      cdrag.angle = angle;
      if (cdrag.moved) {
        cover.classList.add("cover-dragging");
        cover.style.transition = "none";
        if (!coverRaf) coverRaf = requestAnimationFrame(() => {
          coverRaf = 0;
          if (cdrag) cover.style.transform = `translate3d(-50%,-50%,0) rotateY(${(rtl ? cdrag.angle : -cdrag.angle).toFixed(1)}deg)`;
        });
        if (angle > 12) book.classList.remove("book-closed-wait");
        e.preventDefault();
      }
    });
    const coverRelease = e => {
      if (!cdrag || e.pointerId !== cdrag.id) return;
      const d = cdrag; cdrag = null;
      if (opened) return;
      if (!d.moved) return; // plain tap -> click opens
      if (d.angle > 55) { doOpen(d.angle); return; }
      // spring back shut, gently
      cover.classList.remove("cover-dragging");
      cover.style.transition = "transform .55s cubic-bezier(.2,1.2,.35,1)";
      cover.style.transform = "translate(-50%,-50%) rotateY(0deg)";
      later(() => { if (!opened) book.classList.add("book-closed-wait"); }, 300);
      const swallow = ev => { ev.preventDefault(); ev.stopPropagation(); };
      cover.addEventListener("click", swallow, true);
      setTimeout(() => cover.removeEventListener("click", swallow, true), 350);
    };
    cover.addEventListener("pointerup", coverRelease, { passive: true });
    cover.addEventListener("pointercancel", coverRelease, { passive: true });
    cover.onclick = () => doOpen(null);
  }

  // v9.3: the COVER is part of the page sequence. Flipping back past
  // the first spread closes the book onto its leather cover; flipping
  // forward (tap / drag / next) reopens it — riffing a real book.
  function makeCoverEl(s, hint) {
    const cover = document.createElement("button");
    cover.type = "button";
    cover.className = "closed-book cover-in-seq subj-" + s.id;
    cover.setAttribute("aria-label", lang === "ar" ? "افتح الكتاب" : "Open the book");
    cover.innerHTML = `
      <span class="closed-spine" aria-hidden="true"></span>
      <span class="closed-pages" aria-hidden="true"></span>
      <span class="cover-frame">
        <span class="code">${s.code}</span>
        <span class="b-icon">${icon(s.icon)}</span>
        <span class="opening-title">${esc(sName(s))}</span>
        <span class="closed-hint">${hint || (lang === "ar" ? "دوس على الغلاف عشان تفتح الكتاب" : "Tap the cover to open the book")}</span>
      </span>`;
    return cover;
  }
  function showCoverInSeq(s, animateIn) {
    const stage = document.getElementById("bookStage");
    if (!stage || stage.querySelector(".cover-in-seq")) return;
    const cover = makeCoverEl(s);
    if (animateIn && !reduced) cover.classList.add("cover-returning");
    else cover.classList.add("cover-ready");
    // v9.4: mark closed BEFORE the cover paints so the open spread
    // behind it is hidden completely (no open book behind the cover).
    stage.classList.remove("book-opened");
    stage.classList.add("cover-closed");
    stage.appendChild(cover);
    let opened = false;
    const rtl = lang === "ar";
    function doOpen(fromAngle) {
      if (opened) return; opened = true;
      playSound("flip");
      cover.classList.remove("cover-ready", "cover-returning");
      stage.classList.remove("cover-closed");
      stage.classList.add("book-opened");
      if (fromAngle != null) {
        cover.classList.remove("cover-dragging");
        cover.style.transition = "transform .8s cubic-bezier(.3,.65,.35,1), opacity .8s";
        cover.style.transform = `translate3d(-50%,-50%,0) rotateY(${(rtl ? 172 : -172)}deg)`;
        cover.style.opacity = "0"; cover.style.pointerEvents = "none";
      } else cover.classList.add("cover-opening");
      setView(s, { view: "contents", cid: null });
      updateSpreadContent(s);
      later(() => cover.remove(), 1050);
    }
    let cdrag = null, coverW = 0, coverRaf = 0;
    cover.addEventListener("pointerdown", e => {
      if (opened) return;
      cover.classList.add("cover-ready");
      cdrag = { id: e.pointerId, x0: e.clientX, angle: 0, moved: false };
      coverW = Math.max(200, cover.offsetWidth);
      try { cover.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cover.addEventListener("pointermove", e => {
      if (!cdrag || e.pointerId !== cdrag.id || opened) return;
      const dx = e.clientX - cdrag.x0, w = coverW || 300;
      let angle = Math.max(0, Math.min(172, ((rtl ? -dx : dx) / w) * 180));
      if (Math.abs(dx) > 8) cdrag.moved = true;
      cdrag.angle = angle;
      if (cdrag.moved) {
        cover.classList.add("cover-dragging");
        cover.style.transition = "none";
        if (!coverRaf) coverRaf = requestAnimationFrame(() => {
          coverRaf = 0;
          if (cdrag) cover.style.transform = `translate3d(-50%,-50%,0) rotateY(${(rtl ? cdrag.angle : -cdrag.angle).toFixed(1)}deg)`;
        });
        e.preventDefault();
      }
    });
    const rel = e => {
      if (!cdrag || e.pointerId !== cdrag.id) return;
      const d = cdrag; cdrag = null;
      if (opened || !d.moved) return;
      if (d.angle > 55) { doOpen(d.angle); return; }
      cover.classList.remove("cover-dragging");
      cover.style.transition = "transform .55s cubic-bezier(.2,1.2,.35,1)";
      cover.style.transform = "translate3d(-50%,-50%,0) rotateY(0deg)";
      const swallow = ev => { ev.preventDefault(); ev.stopPropagation(); };
      cover.addEventListener("click", swallow, true);
      setTimeout(() => cover.removeEventListener("click", swallow, true), 350);
    };
    cover.addEventListener("pointerup", rel, { passive: true });
    cover.addEventListener("pointercancel", rel, { passive: true });
    cover.onclick = () => doOpen(null);
  }
  function hideCoverInSeq() {
    const stage = document.getElementById("bookStage");
    if (!stage) return;
    stage.classList.remove("cover-closed");
    const c = stage.querySelector(".cover-in-seq");
    if (c) c.remove();
  }

  // v9.4 close sequence (Ahmed): the cover closes over the spread
  // (spread hidden completely behind it), then the closed book
  // descends down and exits, and only then home appears so he can
  // pick another book. Already on the cover -> just descend.
  function closeBook() {
    if (closingBook) return;
    stopTTS();
    const stage = document.getElementById("bookStage");
    if (!stage) { renderHome(); return; }
    const s = bookState ? subjById(bookState.sid) : null;
    const finish = () => {
      closingBook = false; flipBusy = false;
      stage.remove();
      document.body.style.overflow = "";
      document.body.classList.remove("book-open");
      bookState = null;
      renderHome();
    };
    if (reduced) { clearFlipTimers(); finish(); return; }
    closingBook = true;
    clearFlipTimers(); flipBusy = true;
    stage.classList.add("closing-book");
    playSound("flip");
    let cover = stage.querySelector(".cover-in-seq") || stage.querySelector(".closed-book");
    const descend = () => {
      if (cover) {
        cover.classList.remove("cover-returning", "cover-ready", "cover-dragging");
        cover.style.transition = "none";
        cover.classList.add("book-descending");
      }
      stage.classList.add("stage-exiting");
      setTimeout(finish, 900);
    };
    if (cover) {
      stage.classList.remove("book-opened");
      stage.classList.add("cover-closed");
      setTimeout(descend, 120);
    } else if (s) {
      cover = makeCoverEl(s, lang === "ar" ? "الكتاب بيتقفل…" : "Closing the book…");
      cover.classList.add("cover-returning", "cover-closing");
      stage.classList.remove("book-opened");
      stage.classList.add("cover-closed");
      stage.appendChild(cover);
      setTimeout(descend, 950);
    } else {
      setTimeout(finish, 350);
    }
  }

  // Navigate between spreads. mode: 'flip' | 'riffle' | 'instant' (auto by distance).
  function navigate(s, target, mode) {
    if (flipBusy || !bookState) return;
    stopTTS();
    const from = pageIndex(s);
    const to = target.view === "cover" ? -1
      : target.view === "contents" ? 0
      : target.view === "lectures" ? 1
      : target.view === "midterm" ? s.chapters.length + 2
      : s.chapters.findIndex(c => c.id === target.cid) + 2;
    if (to === from || to < -1) return;
    // v9.5 (Ahmed): flipping back to the cover closes the book too —
    // cover shuts, book descends, home appears. Same as tapping X.
    if (target.view === "cover") { closeBook(); return; }
    const dir = to > from ? "next" : "prev";
    if (!mode) mode = Math.abs(to - from) > 1 ? "riffle" : "flip";
    if (reduced || mode === "instant") { setView(s, target); updateSpreadContent(s); return; }
    const book = document.querySelector("#bookStage .open-book");
    if (!book) { setView(s, target); updateSpreadContent(s); return; }
    flipBusy = true;
    playSound("flip");
    if (mode === "riffle") {
      const n = Math.min(3, Math.max(2, Math.abs(to - from)));
      const leaves = [];
      for (let i = 0; i < n; i++) {
        const leaf = document.createElement("div");
        leaf.className = "riffle-leaf " + dirClass(dir);
        leaf.style.animationDelay = (i * 55) + "ms";
        leaf.setAttribute("aria-hidden", "true");
        book.appendChild(leaf); leaves.push(leaf);
      }
      later(() => { setView(s, target); updateSpreadContent(s); }, 260);
      later(() => { leaves.forEach(l => l.remove()); flipBusy = false; }, 260 + n * 55 + 300);
    } else {
      const leaf = makeLeaf(dir, "flip-leaf");
      book.appendChild(leaf);
      animateLeaf(leaf, dir, 0, 1, 980,
        () => { setView(s, target); updateSpreadContent(s); fillLeafBack(leaf, dir); },
        () => { leaf.remove(); flipBusy = false; });
    }
  }
  function goNext(s) { const i = pageIndex(s); if (i < pageCount(s) - 1) navigate(s, targetForIndex(s, i + 1), "flip"); }
  function goPrev(s) { const i = pageIndex(s); if (i > -1) navigate(s, targetForIndex(s, i - 1), "flip"); }
  function gotoChapter(s, cid, mode) { navigate(s, { view: "chapter", cid }, mode); }
  function gotoContents(s) { navigate(s, { view: "contents", cid: null }); }

  // Shell (toolbar / tabs / edge zones / pages) is built once per open;
  // updateSpreadContent swaps only the two pages so flip leaves survive.
  function renderBookStage() {
    const stage = document.getElementById("bookStage");
    if (!stage || !bookState) return;
    const s = subjById(bookState.sid);
    stage.innerHTML = `
      <div class="open-book spread subj-${s.id}">
        <div class="page page-start"><div class="page-scroll page-scroll-start" id="pageStart"></div></div>
        <div class="page page-end"><div class="page-scroll page-scroll-end" id="pageEnd"></div></div>
        <div class="page-stack stack-left" aria-hidden="true"></div>
        <div class="page-stack stack-right" aria-hidden="true"></div>
        <div class="spine-shade" aria-hidden="true"></div>
        <button class="edge-zone edge-prev" id="edgePrev" aria-label="${t("prev")}"><span class="page-corner corner-prev" aria-hidden="true"></span></button>
        <button class="edge-zone edge-next" id="edgeNext" aria-label="${t("next")}"><span class="page-corner corner-next" aria-hidden="true"></span></button>
      </div>
      <div class="book-toolbar">
        <button class="toolbar-btn tb-prev" id="tbPrev" aria-label="${t("prev")}">‹</button>
        <span class="page-num" id="pageNum"></span>
        <button class="toolbar-btn tb-next" id="tbNext" aria-label="${t("next")}">›</button>
        <button class="toolbar-btn tb-contents" id="tbContents">📖 ${t("contents")}</button>
        <span class="book-tools">
          <button class="toolbar-btn tb-night night-toggle" id="tbNight" title="${t("nightMode")}" aria-label="${t("nightMode")}">🌙</button>
          <button class="toolbar-btn tb-font font-btn" id="tbFontMinus" title="${t("fontSize")}" aria-label="A-">A-</button>
          <button class="toolbar-btn tb-font font-btn" id="tbFontPlus" title="${t("fontSize")}" aria-label="A+">A+</button>
        </span>
        <button type="button" class="toolbar-btn tb-lang" id="tbLang" data-lang-toggle aria-label="Language">🌐 ${t("langBtn")}</button>
        <button class="toolbar-btn tb-close book-close" id="bookClose" aria-label="${t("close")}">✕</button>
      </div>`;
    document.getElementById("bookClose").onclick = closeBook;
    document.getElementById("tbPrev").onclick = () => goPrev(s);
    document.getElementById("tbNext").onclick = () => goNext(s);
    document.getElementById("tbContents").onclick = () => gotoContents(s);
    document.getElementById("edgePrev").onclick = () => goPrev(s);
    document.getElementById("edgeNext").onclick = () => goNext(s);
    document.getElementById("tbNight").onclick = () => { prefs.night = !prefs.night; store.set("prefs", prefs); applyPrefs(); };
    document.getElementById("tbFontMinus").onclick = () => setFontScale(prefs.font - 0.1);
    document.getElementById("tbFontPlus").onclick = () => setFontScale(prefs.font + 0.1);
    applyPrefs();
    bindDragFlip(stage, s);
    updateSpreadContent(s);
  }

  /* ---- REAL drag-to-flip: the page follows your finger ----
     Pointer Events (touch + mouse + pen). Horizontal-intent detection:
     vertical movement = panel scroll (touch-action: pan-y), taps/clicks on
     chips, buttons, links, inputs, notes, stars, details are never hijacked.
     RTL book: drag right = next page, drag left = previous. LTR mirrored.
     Release past ~32% (or a fast flick) completes the flip; otherwise the
     page springs back. At the first/last page it rubber-bands. */
  function bindDragFlip(stage, s) {
    const book = stage.querySelector(".open-book");
    if (!book) return;
    let drag = null, bookW = 0, paintRaf = 0; // drag {id,x0,y0,t0,active,dir,leaf,p,canGo}
    const INTERACTIVE = "a, input, textarea, select, summary, label, [data-act], [data-play], .book-toolbar, .copy-btn, .chip, .toc-item, .btn, .tool-btn, .opt, .file-card a";
    const isMobile = () => window.matchMedia("(max-width: 820px)").matches;

    function leafFor(dir) {
      const leaf = makeLeaf(dir, "drag-leaf");
      book.appendChild(leaf);
      return leaf;
    }
    function paint(d) { paintLeaf(d.leaf, d.dir, d.p); }
    // Underneath content follows the leaf: past edge-on the new
    // spread is revealed; drag back below half and the old spread
    // returns — exactly like holding a real page mid-turn.
    function syncSwap(d) {
      if (!d.canGo || !d.target || d.target.view === "cover") return;
      if (d.p >= 0.5 && !d.swapped) {
        d.swapped = true;
        setView(s, d.target, true); updateSpreadContent(s);
        fillLeafBack(d.leaf, d.dir);
      } else if (d.p < 0.5 && d.swapped) {
        d.swapped = false;
        setView(s, d.origin, true); updateSpreadContent(s);
      }
    }
    function endDrag(d, complete) {
      const leaf = d.leaf;
      stage.classList.remove("dragging");
      if (!leaf) { flipBusy = false; return; }
      const dist = complete ? 1 - d.p : d.p;
      const dur = Math.max(340, Math.min(900, 360 + dist * 640));
      animateLeaf(leaf, d.dir, d.p, complete ? 1 : 0, dur,
        p => { d.p = p; syncSwap(d); },
        () => {
          d.p = complete ? 1 : 0; syncSwap(d);
          leaf.remove(); flipBusy = false;
          if (complete && d.target) {
            if (d.target.view === "cover") { closeBook(); return; }
            setView(s, d.target); // now push the clean route, once
          } else if (d.origin) setView(s, d.origin, true);
        });
    }

    book.addEventListener("pointerdown", e => {
      if (flipBusy || drag) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const edge = e.target.closest(".edge-zone");
      if (!edge && e.target.closest(INTERACTIVE)) return;
      if (e.target.closest("button") && !edge) return;
      bookW = Math.max(160, book.offsetWidth * 0.5); // drag one page-width = full turn
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(),
               active: false, dir: null, leaf: null, p: 0, canGo: false, lastX: e.clientX, lastT: performance.now(), vx: 0 };
    });

    book.addEventListener("pointermove", e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      const now = performance.now();
      if (now > drag.lastT) drag.vx = (e.clientX - drag.lastX) / (now - drag.lastT);
      drag.lastX = e.clientX; drag.lastT = now;
      if (!drag.active) {
        if (Math.abs(dx) < 14) return;                    // tap / click territory
        if (Math.abs(dy) > Math.abs(dx) * 0.9) { drag = null; return; } // vertical = scroll
        // horizontal intent confirmed -> start the real flip
        drag.active = true;
        drag.dir = (lang === "ar" ? dx > 0 : dx < 0) ? "next" : "prev";
        const i = pageIndex(s);
        drag.canGo = drag.dir === "next" ? i < pageCount(s) - 1 : i > -1;
        drag.origin = targetForIndex(s, i);
        drag.target = drag.canGo ? targetForIndex(s, drag.dir === "next" ? i + 1 : i - 1) : null;
        drag.swapped = false;
        drag.leaf = leafFor(drag.dir);
        flipBusy = true;
        stage.classList.add("dragging");
        try { book.setPointerCapture(e.pointerId); } catch (err) {}
        if (window.getSelection) window.getSelection().removeAllRanges();
      }
      // Finger back at the start and pushing the other way: turn
      // the other page instead, from zero, like a real book.
      const wantDir = (lang === "ar" ? dx > 0 : dx < 0) ? "next" : "prev";
      if (wantDir !== drag.dir && drag.p < 0.04) {
        if (drag.swapped) { drag.p = 0; syncSwap(drag); }
        drag.leaf.remove();
        drag.dir = wantDir;
        drag.x0 = e.clientX - (dx > 0 ? 8 : -8);
        const i = pageIndex(s);
        drag.canGo = drag.dir === "next" ? i < pageCount(s) - 1 : i > -1;
        drag.origin = targetForIndex(s, i);
        drag.target = drag.canGo ? targetForIndex(s, drag.dir === "next" ? i + 1 : i - 1) : null;
        drag.swapped = false;
        drag.leaf = leafFor(drag.dir);
      }
      const w = bookW || 300;
      const eff = Math.max(0, Math.abs(e.clientX - drag.x0) - 8);
      let p = Math.min(1, eff / w);
      if (!drag.canGo) p = Math.min(0.18, p * 0.35);    // rubber-band at the ends
      drag.p = p; // EXACT: stop in the middle, paper stays in the middle
      syncSwap(drag);
      if (!paintRaf) paintRaf = raf96(() => { paintRaf = 0; if (drag && drag.leaf) paint(drag); });
      e.preventDefault();
    });

    const release = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (!d.active) return;                              // plain tap: click proceeds
      const dx = e.clientX - d.x0;
      const flick = Math.abs(d.vx) > 0.5 && Math.abs(dx) > 80 && (performance.now() - d.t0) < 450 &&
        ((lang === "ar" ? d.vx > 0 : d.vx < 0) === (d.dir === "next"));
      const complete = d.canGo && (d.p > 0.32 || flick);
      // swallow the click that follows a real drag so chips/edges don't fire
      const swallow = ev => { if (ev.target.closest("[data-lang-toggle],[data-lang-set]")) return; ev.preventDefault(); ev.stopPropagation(); };
      stage.addEventListener("click", swallow, true);
      setTimeout(() => stage.removeEventListener("click", swallow, true), 350);
      endDrag(d, complete);
    };
    book.addEventListener("pointerup", release, { passive: true });
    book.addEventListener("pointercancel", e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (d.active) endDrag(d, false);
    });
  }


  function updateSpreadContent(s) {
    const startEl = document.getElementById("pageStart");
    const endEl = document.getElementById("pageEnd");
    if (!startEl || !endEl) return;
    let start = "", end = "";
    if (bookState.view === "cover" || bookState.view === "contents") { start = subjectStartHTML(s); end = subjectTitlePageHTML(s); }
    else if (bookState.view === "lectures") { start = contentsHTML(s); end = subjectTitlePageHTML(s); }
    else if (bookState.view === "midterm") { start = midtermStartHTML(s); end = midtermEndHTML(s); }
    else {
      const c = s.chapters.find(x => x.id === bookState.cid);
      if (!c) { start = subjectStartHTML(s); end = ""; }
      else { start = chapterStartHTML(s, c); end = `<div class="ch-panel" id="chPanel"></div>`; }
    }
    startEl.innerHTML = start;
    endEl.innerHTML = end;
    startEl.scrollTop = 0; endEl.scrollTop = 0;
    const book = document.querySelector("#bookStage .open-book");
    if (book) {
      book.dataset.view = bookState.view; book.removeAttribute("data-single");
      const total0 = pageCount(s), frac = total0 > 1 ? (pageIndex(s) + 1) / total0 : 0;
      const read = Math.round(10 + frac * 30), unread = Math.round(10 + (1 - frac) * 30);
      book.style.setProperty("--stack-right", (lang === "ar" ? read : unread) + "px");
      book.style.setProperty("--stack-left", (lang === "ar" ? unread : read) + "px");
    }
    // toolbar / edges state
    const i = pageIndex(s), total = pageCount(s);
    const pn = document.getElementById("pageNum");
    if (pn) pn.textContent = `${t("page")} ${num(i + 2)} ${t("of")} ${num(total + 1)}`;
    const setDis = (id, dis) => { const el = document.getElementById(id); if (el) { el.disabled = dis; el.classList.toggle("disabled", dis); } };
    setDis("tbPrev", i <= -1); setDis("edgePrev", i <= -1);
    setDis("tbNext", i >= total - 1); setDis("edgeNext", i >= total - 1);
    setDis("tbContents", bookState.view === "contents");
    bindSpreadContent(s);
    if (bookState.view === "cover") showCoverInSeq(s, true);
    else hideCoverInSeq();
  }

  function subjectStartHTML(s) {
    const block = (n, id, icon, title, sub) => `
      <button class="subj-block" id="${id}" style="--d:${n * 0.08}s">
        <span class="subj-block-num">${n}</span>
        <span class="subj-block-txt"><b>${icon} ${title}</b><small>${sub}</small></span>
        <span class="subj-block-arrow" aria-hidden="true">‹</span>
      </button>`;
    return `
      <div class="subj-menu">
        <span class="ch-code">${s.code}</span>
        <h1 class="subj-menu-title">${esc(sName(s))}</h1>
        <p class="subj-sub">${esc(lang === "ar" ? s.subtitleAr : s.subtitleEn)}</p>
        <div class="subj-blocks">
          ${block(1, "subjLecturesBtn", "📖", lang === "ar" ? "محتوى الكتاب" : "Book contents", (lang === "ar" ? "المحاضرات" : "Lectures") + " · " + s.chapters.length + " " + t("chapters"))}
          ${block(2, "subjExamBtn", "📝", t("subjExam"), t("subjExamSub") + " · 60")}
          ${block(3, "dlAllBtn", "⬇", t("downloadAll"), lang === "ar" ? "كل ملخصات المادة PDF" : "All subject summaries as PDF")}
          ${block(4, "backHomeBtn", "📚", t("backHome"), lang === "ar" ? "ارجع لكل المواد" : "Back to all subjects")}
        </div>
      </div>`;
  }

  function subjectTitlePageHTML(s) {
    return `
      <div class="title-page">
        <span class="title-page-frame">
          <span class="code-tag">${s.code}</span>
          <span class="b-icon">${icon(s.icon)}</span>
          <span class="title-page-name">${esc(sName(s))}</span>
          <span class="title-page-sub">${esc(lang === "ar" ? s.subtitleAr : s.subtitleEn)}</span>
          <span class="title-page-meta">${s.chapters.length} ${t("chapters")}</span>
        </span>
      </div>`;
  }

  function contentsHTML(s) {
    const items = s.chapters.map((c, i) => {
      const weakN = (weak[s.id] || []).filter(w => w.cid === c.id || w.ch === c.code).length;
      return `
      <button class="toc-item" data-ch="${c.id}" style="--d:${i * 0.045}s">
        <span class="toc-num">${i + 1}</span>
        <span>${esc(chTitle(c))}<small>${esc(c.code)} · ${c.quiz.length} ${t("questions")}</small></span>
        <span class="toc-status">
          ${done[key(s.id, c.id)] ? '<span class="toc-done toc-icon-done" title="✓">✓</span>' : ""}
          ${weakN ? `<span class="toc-weak toc-icon-weak" title="${t("weakTitle")}">⚠ ${weakN}</span>` : ""}
        </span>
      </button>`;
    }).join("");
    return `
      <div class="contents-head"><h2>📖 ${t("contents")}</h2><span class="ch-code">${s.code}</span></div>
      <input class="contents-search" id="tocSearch" type="search" placeholder="${t("contentsSearch")}" autocomplete="off">
      <div id="tocList">
        ${items}
        <button class="toc-item toc-midterm" data-midterm="1" style="--d:${s.chapters.length * 0.045}s">
          <span class="toc-num">🎯</span>
          <span>${t("midterm")}<small>${(s.midterm && s.midterm.files && s.midterm.files.length) ? s.midterm.files.length + " PDF" : "—"}</small></span>
        </button>
      </div>
      <div class="kbd-hint">${t("kbdHint")}</div>`;
  }

  function crumbHTML(s, label) {
    return `<div class="crumb">
      <button data-nav="home">📚 ${t("backHome")}</button><span>›</span>
      <button data-nav="contents">${esc(sName(s))}</button><span>›</span>
      <span>${esc(label)}</span></div>`;
  }

  function chapterStartHTML(s, c) {
    const idx = s.chapters.indexOf(c);
    const isDone = !!done[key(s.id, c.id)];
    return `
      ${crumbHTML(s, chTitle(c))}
      <span class="ch-code">${esc(c.code)} · ${idx + 1}/${s.chapters.length}</span>
      <h2 class="ch-title">${esc(chTitle(c))}</h2>
      <div class="ch-actions" id="chActions">
        <button class="chip" data-act="files"><span class="chip-num">1</span>📄 ${t("files")}</button>
        <button class="chip" data-act="summary"><span class="chip-num">2</span>✦ ${t("summary")}</button>
        <button class="chip" data-act="important"><span class="chip-num">3</span>★ ${t("important")}</button>
        <button class="chip" data-act="exam"><span class="chip-num">4</span>📝 ${t("exam")} (${c.quiz.length})</button>
        <button class="chip" data-act="traps"><span class="chip-num">5</span>🪤 ${t("traps")}</button>
      </div>
      <div class="nav-row">
        <button class="btn btn-soft" data-nav="contents">📖 ${t("backContents")}</button>
        <button class="btn btn-outline done-btn ${isDone ? "on" : ""}" id="doneBtn">${isDone ? t("doneOn") : "✓ " + t("markDone")}</button>
      </div>
      <div class="notes-box">
        <label class="notes-label" for="chapterNotes">✎ ${t("myNotes")}</label>
        <textarea class="notes-input" id="chapterNotes" rows="4" placeholder="${t("notesPlaceholder")}">${esc(notes[key(s.id, c.id)] || "")}</textarea>
        <small class="notes-saved" id="notesSaved"></small>
      </div>`;
  }

  function midtermStartHTML(s) {
    const m = s.midterm || { files: [] };
    return `
      ${crumbHTML(s, t("midterm"))}
      <span class="ch-code">${s.code}</span>
      <h2 class="ch-title">🎯 ${t("midterm")}</h2>
      <p class="empty-line">${esc(lang === "ar" ? (m.noteAr || t("midtermEmpty")) : (m.noteEn || t("midtermEmpty")))}</p>
      <div class="nav-row"><button class="btn btn-soft" data-nav="contents">📖 ${t("backContents")}</button></div>`;
  }

  function midtermEndHTML(s) {
    const m = s.midterm || { files: [] };
    const files = (m.files || []).map((f, fi) => fileCardHTML(`assets/files/${s.id}/${f.dest}`, f.label, "PDF")).join("");
    return `
      <div class="contents-head"><h2>🎯 ${t("midterm")}</h2><span class="ch-code">${s.code}</span></div>
      ${files ? `<div class="file-grid">${files}</div>` : `<p class="empty-line">${t("midtermEmpty")}</p>`}
`;
  }

  function fileCardHTML(href, label, sub) {
    const name = href.split("/").pop();
    return `<div class="file-card">
      <span class="fc-ic">📄</span>
      <span class="fc-name">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>
      <span class="fc-btns">
        <a class="fc-open" href="${esc(href)}" target="_blank" rel="noopener">${t("openFile")} ↗</a>
        <a class="fc-dl" href="${esc(href)}" download="${esc(name)}">${t("download")}</a>
      </span></div>`;
  }

  function bindSpreadContent(s) {
    const stage = document.getElementById("bookStage");
    if (!stage) return;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    on("backHomeBtn", closeBook);
    on("subjLecturesBtn", () => navigate(s, { view: "lectures", cid: null }, "flip"));
    on("subjExamBtn", () => riffleThen(() => startQuiz(s, null)));
    on("dlAllBtn", () => downloadAllSummaries(s));
    on("weakExamBtn", () => startWeakQuiz(s));
    on("weakClearBtn", () => { weak[s.id] = []; store.set("weak", weak); updateSpreadContent(s); });
    // contents jump = riffle, then land
    stage.querySelectorAll("[data-ch]").forEach(b =>
      b.onclick = () => gotoChapter(s, b.dataset.ch, "riffle"));
    const mid = stage.querySelector("[data-midterm]");
    if (mid) mid.onclick = () => navigate(s, { view: "midterm", cid: null }, "riffle");
    stage.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => {
      if (b.dataset.nav === "home") closeBook();
      else gotoContents(s);
    });
    const tocSearch = document.getElementById("tocSearch");
    if (tocSearch) tocSearch.addEventListener("input", () => {
      const q = tocSearch.value.trim().toLowerCase();
      stage.querySelectorAll(".toc-item[data-ch]").forEach(el => {
        const c = s.chapters.find(x => x.id === el.dataset.ch);
        el.style.display = (!q || (c.titleAr + c.titleEn + c.code).toLowerCase().includes(q)) ? "" : "none";
      });
    });
    const c = bookState.cid ? s.chapters.find(x => x.id === bookState.cid) : null;
    if (c && bookState.view === "chapter") {
      stage.querySelectorAll("[data-act]").forEach(b => b.onclick = () => showPanel(s, c, b.dataset.act, b));
      const db = document.getElementById("doneBtn");
      if (db) db.onclick = e => {
        const k = key(s.id, c.id);
        done[k] = !done[k]; store.set("done", done);
        db.classList.toggle("on", done[k]);
        db.textContent = done[k] ? t("doneOn") : "✓ " + t("markDone");
        if (done[k]) { playSound("done"); toast("✓ " + t("doneMark")); }
      };
      const notesEl = document.getElementById("chapterNotes");
      if (notesEl) {
        let notesTimer = null;
        notesEl.addEventListener("input", () => {
          clearTimeout(notesTimer);
          notesTimer = setTimeout(() => {
            notes[key(s.id, c.id)] = notesEl.value; store.set("notes", notes);
            const sv = document.getElementById("notesSaved"); if (sv) sv.textContent = t("savedLocally");
          }, 350);
        });
      }
      // summary panel default open on the chapter page (or the exact panel we left / jumped to)
      const wantPanel = (pendingJump && pendingJump.panel) || pendingPanel || null;
      pendingPanel = null;
      const panelBtn = wantPanel ? stage.querySelector(`[data-act="${wantPanel}"]`) : null;
      if (panelBtn) showPanel(s, c, panelBtn.dataset.act, panelBtn);
      else { const pp = document.getElementById("chPanel"); if (pp) pp.innerHTML = `<div class="panel-placeholder"><span aria-hidden="true">👈</span><p>${lang === "ar" ? "اختار من الخيارات اللي على الجنب، وكل اختيار هيفتح صفحته هنا." : "Pick an option from the side — each one opens its page here."}</p></div>`; }
      if (pendingJump) { const j = pendingJump; pendingJump = null; setTimeout(() => applyJumpHighlight(j), reduced ? 60 : 1850); }
    }
  }

  function riffleThen(fn) {
    const book = document.querySelector("#bookStage .open-book");
    if (!book || reduced) { fn(); return; }
    playSound("flip");
    const leaves = [];
    for (let i = 0; i < 3; i++) {
      const leaf = document.createElement("div");
      leaf.className = "riffle-leaf " + dirClass("next");
      leaf.style.animationDelay = (i * 60) + "ms";
      leaf.setAttribute("aria-hidden", "true");
      book.appendChild(leaf); leaves.push(leaf);
    }
    setTimeout(() => { leaves.forEach(l => l.remove()); fn(); }, 520);
  }
  function flipToSinglePage(which) {
    const book = document.querySelector("#bookStage .open-book");
    if (!book) return;
    playSound("flip");
    const leaf = document.createElement("div");
    leaf.className = "flip-leaf " + dirClass(which === "end" ? "next" : "prev");
    leaf.setAttribute("aria-hidden", "true");
    const leaving = document.getElementById(which === "end" ? "pageStart" : "pageEnd");
    leaf.innerHTML = '<div class="flip-face flip-front"><div class="flip-clone"></div></div><div class="flip-face flip-back"></div>';
    if (leaving) leaf.querySelector(".flip-clone").innerHTML = lightCloneHTML(leaving);
    book.appendChild(leaf);
    setTimeout(() => {
      book.dataset.single = which;
      const sc = document.getElementById(which === "end" ? "pageEnd" : "pageStart");
      if (sc) sc.scrollTop = 0; }, 360);
    setTimeout(() => leaf.remove(), 730);
  }
  function trapsHTML(s, c) {
    const traps = trapsFor(s, c).slice(0, 12);
    return `<p class="quiz-meta">${t("trapNote")}</p>
      <div class="trap-grid">${traps.map(x => trapCardHTML(x)).join("") || `<p class="empty-line">—</p>`}</div>`;
  }

  function showPanel(s, c, act, btn) {
    const panel = document.getElementById("chPanel");
    if (!panel) return;
    stopTTS();
    if (act === "exam") { startQuiz(s, c); return; }
    if (act === "flashcards") { startFlashcards(s, c); return; }
    if (act === "oneminute") { openOneMinute(s, c); return; }
    if (act === "print") { printCheatSheet(s, c); return; }
    document.querySelectorAll("#chActions .chip").forEach(x => x.classList.remove("active"));
    if (btn) btn.classList.add("active");
    const heads = { files: "📄 " + t("files"), summary: "✦ " + t("summary"), important: "★ " + t("important"), traps: "🪤 " + t("traps") };
    const head = `<div class="panel-head"><button class="btn btn-soft panel-back" id="panelBack">↩ ${lang === "ar" ? "اختيارات المحاضرة" : "Lecture options"}</button><span>${heads[act] || ""}</span><small>${esc(c.code)}</small></div>`;
    if (act === "files") panel.innerHTML = head + filesHTML(s, c);
    else if (act === "summary") panel.innerHTML = head + summaryHTML(s, c);
    else if (act === "important") panel.innerHTML = head + importantHTML(s, c);
    else if (act === "traps") panel.innerHTML = head + trapsHTML(s, c);
    last = { sid: s.id, cid: c.id, panel: act }; store.set("last", last);
    routePush({ v: "book", sid: s.id, view: "chapter", cid: c.id, panel: act });
    pushRecent(s.id, c.id, act);
    const endEl = document.getElementById("pageEnd");
    if (endEl) endEl.scrollTop = 0;
    panel.classList.remove("panel-in"); void panel.offsetWidth; panel.classList.add("panel-in");
    const pb = document.getElementById("panelBack");
    if (pb) pb.onclick = () => { const sc = document.getElementById("pageStart"); if (sc) sc.scrollTop = 0; };
    panel.querySelectorAll(".fc-dl").forEach(a => a.addEventListener("click", () => toast(t("dlStarted"))));
    bindCopyButtons(panel);
    const prBtn = panel.querySelector("[data-print]");
    if (prBtn) prBtn.onclick = () => printCheatSheet(s, c);
  }

  function filesHTML(s, c) {
    if (!c.files || !c.files.length) return `<p class="empty-line">—</p>`;
    return `<div class="file-grid">${c.files.map((f, fi) =>
      fileCardHTML(`assets/files/${s.id}/${f.dest}`, f.label, "PDF")).join("")}</div>`;
  }

  function summaryHTML(s, c) {
    // One bilingual version: English point, Arabic translation directly under it.
    const enBlocks = (c.summary && c.summary.en) || [];
    const arBlocks = (c.summary && c.summary.ar) || [];
    const pdf = c.summaryPdf || {};
    const pdfCards = pdf.bi ? `
      <div class="file-grid" style="margin-bottom:16px">
        ${fileCardHTML(pdf.bi, t("summaryPdfBi"), t("summaryPdfSub"))}
      </div>` : "";
    const toolbar = `<div class="panel-tools">
        <button class="tool-btn print-btn" data-print>🖨 ${t("printSheet")}</button>
      </div>`;
    return pdfCards + toolbar + `<div class="summary-blocks">${enBlocks.map((b, i) => {
      const ab = arBlocks[i] || { h: "", points: [] };
      const blockId = `sum:${s.id}:${c.id}:${i}`;
      return `
      <section class="sum-block" data-jump-target="${esc(blockId)}" style="--d:${i * 0.06}s">
        <h4 dir="ltr"><span class="sum-num">${i + 1}</span>${esc(b.h)}</h4>
        ${lang === "ar" && ab.h ? `<div class="sum-h-ar" dir="rtl">${esc(ab.h)}</div>` : ""}
        <ul class="sum-pairs">${b.points.map((p, pi) => {
          const pointId = `point:${s.id}:${c.id}:${i}:${pi}`;
          const arP = ab.points[pi] || "";
          return `<li class="sum-point" data-jump-target="${esc(pointId)}">
            <div class="sum-en" dir="ltr">${rich(p)}</div>
            ${lang === "ar" && arP ? `<div class="sum-ar" dir="rtl">${rich(arP)}</div>` : ""}
          </li>`;
        }).join("")}</ul>
      </section>`;
    }).join("")}</div>`;
  }

  function importantHTML(s, c) {
    return `<div class="important-list" dir="ltr">${(c.important || []).map((q, i) => {
      const qid = `imp:${s.id}:${c.id}:${i}`;
      return `
      <details class="imp-item" data-jump-target="${esc(qid)}" style="--d:${i * 0.04}s">
        <summary><span class="imp-num">Q${i + 1}</span>${esc(q.q)}</summary>
        <div class="imp-tools">
          <button class="copy-btn" data-copy="${esc(q.q + "\n" + t("answer") + ": " + q.a)}" title="${t("copyQ")}">⧉ ${t("copyQ")}</button>
        </div>
        <div class="imp-ans"><b>${t("answer")}:</b> ${rich(q.a)}${lang === "ar" && q.ar ? `<div class="imp-ar" dir="rtl" lang="ar">${rich(q.ar)}</div>` : ""}</div>
      </details>`;
    }).join("")}</div>`;
  }

  function downloadAllSummaries(s) {
    const files = [];
    s.chapters.forEach(c => {
      if (c.summaryPdf && c.summaryPdf.bi) files.push(c.summaryPdf.bi);
    });
    toast(t("dlAllNote"));
    files.forEach((href, i) => setTimeout(() => {
      const a = document.createElement("a");
      a.href = href; a.download = href.split("/").pop();
      document.body.appendChild(a); a.click(); a.remove();
    }, i * 450));
  }

  /* ---------- QUIZ: timer, score history, weak points ---------- */
  let quiz = null;
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = a[i]; a[i] = a[j]; a[j] = tmp; } return a; }

  function startQuiz(s, chapter, seed) {
    const all = s.chapters.flatMap(c => c.quiz.map(q => ({ ...q, _ch: c.code, _cid: c.id })));
    let pool;
    if (chapter) pool = chapter.quiz.map(q => ({ ...q, _ch: chapter.code, _cid: chapter.id }));
    else { // comprehensive subject exam: 60 mixed, balanced across lectures
      const per = Math.max(1, Math.floor(60 / s.chapters.length));
      pool = s.chapters.flatMap(c => shuffle(c.quiz.map(q => ({ ...q, _ch: c.code, _cid: c.id }))).slice(0, per));
      if (pool.length < 60) pool = pool.concat(shuffle(all.filter(q => !pool.includes(q))).slice(0, 60 - pool.length));
      pool = shuffle(pool).slice(0, 60);
    }
    beginQuiz(s, chapter ? chTitle(chapter) : t("subjExam"), pool, false, { cid: chapter ? chapter.id : null, seed: seed || Math.floor(Math.random() * 1e9) });
  }
  function startWeakQuiz(s) {
    const pool = shuffle((weak[s.id] || []).slice()).slice(0, 40);
    if (!pool.length) return;
    beginQuiz(s, t("weakTitle"), pool, true);
  }
  function beginQuiz(s, label, pool, isWeak, meta) {
    meta = meta || {};
    quiz = { s, label, pool: meta.seed ? seededShuffle(pool, meta.seed + 7) : shuffle(pool), i: 0, score: 0, answered: false,
             start: Date.now(), timer: null, isWeak: !!isWeak, wrongNow: [], answers: [], cid: meta.cid || null, seed: meta.seed || null };
    const card = document.querySelector("#quizModal .quiz-card");
    if (card) { card.classList.add("exam-paper"); setSubjClass(card, s); }
    document.getElementById("quizModal").classList.remove("hidden");
    renderQuizQ();
    quiz.timer = setInterval(() => {
      const el = document.getElementById("quizTimer");
      if (el) el.textContent = "⏱ " + fmtTime(Date.now() - quiz.start);
    }, 1000);
  }
  function fmtTime(ms) {
    const sec = Math.floor(ms / 1000);
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }
  function stopTimer() { if (quiz && quiz.timer) { clearInterval(quiz.timer); quiz.timer = null; } }

  function renderQuizQ() {
    const body = document.getElementById("quizBody");
    const s = quiz.s, pool = quiz.pool, i = quiz.i;
    if (i >= pool.length) {
      stopTimer();
      const pct = Math.round(quiz.score / pool.length * 100);
      const took = fmtTime(Date.now() - quiz.start);
      if (!quiz.saved) {
        quiz.saved = true;
        scores[s.id] = (scores[s.id] || []).concat([{
          label: quiz.label, score: quiz.score, total: pool.length, pct,
          when: new Date().toISOString().slice(0, 10)
        }]).slice(-12);
        store.set("scores", scores);
        // weak points: add wrong, remove ones now answered right in weak exam
        let w = weak[s.id] || [];
        quiz.wrongNow.forEach(q => {
          if (!w.some(x => x.q === q.q)) w.push({ q: q.q, options: q.options, answer: q.answer, why: q.why || "", ch: q._ch || q.ch || "", cid: q._cid || q.cid || "" });
          srsAdd({ id: "q:" + s.id + ":" + hashStr(q.q), kind: "question", sid: s.id, cid: q._cid || q.cid || "", front: q.q, back: (q.options[q.answer] || "") + (q.why ? " — " + q.why : ""), q: q.q, options: q.options, answer: q.answer, why: q.why || "" });
        });
        if (quiz.isWeak) {
          const wrongQs = new Set(quiz.wrongNow.map(q => q.q));
          w = w.filter(x => wrongQs.has(x.q) || !pool.some(p => p.q === x.q));
        }
        weak[s.id] = w.slice(-120); store.set("weak", weak);
        lastReview = { sid: s.id, label: quiz.label, score: quiz.score, total: pool.length, pct, when: new Date().toISOString().slice(0, 10), answers: quiz.answers };
        store.set("lastReview", lastReview);
      }
      body.innerHTML = `
        <h3>${t("finish")} — ${esc(quiz.label)}</h3>
        <div class="quiz-score" style="color:${pct >= 70 ? "#059669" : pct >= 50 ? "#d97706" : "#dc2626"}">${quiz.score}/${pool.length}</div>
        <p class="quiz-meta" style="text-align:center">${pct}% ${pct >= 85 ? "🏆" : pct >= 70 ? "🎉" : pct >= 50 ? "💪" : "📚"} · ⏱ ${took}</p>
        ${quiz.wrongNow.length ? `<p class="quiz-meta" style="text-align:center">🎯 ${t("weakTitle")}: ${quiz.wrongNow.length}</p>` : ""}
        <div class="btn-row quiz-result-actions" style="justify-content:center">
          <button class="btn btn-color" style="--c:${s.color};--cd:${s.dark}" id="qAgain">${t("again")}</button>
          <button class="btn btn-soft feat-btn" id="qReview">📝 ${t("reviewAnswers")}</button>
          <button class="btn btn-soft" id="qClose">${t("close")}</button>
        </div>`;
      document.getElementById("qAgain").onclick = () => beginQuiz(s, quiz.label, pool, quiz.isWeak, { cid: quiz.cid, seed: Math.floor(Math.random() * 1e9) });
      document.getElementById("qReview").onclick = () => { const snap = lastReview; closeQuiz(); closeBookToPage(() => renderExamReview(snap)); };
      document.getElementById("qClose").onclick = () => { closeQuiz(); if (bookState) updateSpreadContent(s); };
      return;
    }
    const q = pool[i];
    quiz.answered = false;
    body.innerHTML = `
      <h3>${esc(quiz.label)} <span class="quiz-timer" id="quizTimer">⏱ ${fmtTime(Date.now() - quiz.start)}</span></h3>
      <div class="quiz-meta">${t("qOf")} ${i + 1} ${t("of")} ${pool.length} · ✓ ${quiz.score}${q._ch ? " · " + esc(q._ch) : ""}</div>
      <div class="qbar"><i style="width:${i / pool.length * 100}%"></i></div>
      <div dir="ltr">
        <div class="quiz-q">${esc(q.q)} <button class="copy-btn copy-btn-quiz" data-copy="${esc(q.q + "\n" + q.options.map((o, oi) => "ABCD"[oi] + ". " + o).join("\n"))}" title="${t("copyQ")}">⧉</button></div>
        ${q.options.map((o, oi) => `<button class="opt" data-opt="${oi}">${"ABCD"[oi]}. ${esc(o)}</button>`).join("")}
        <div id="whyBox"></div>
      </div>
      <div class="btn-row" style="justify-content:flex-end;margin-top:8px">
        <button class="btn btn-color hidden" style="--c:${s.color};--cd:${s.dark}" id="qNext">${i === pool.length - 1 ? t("finish") : t("next")}</button>
      </div>`;
    body.querySelectorAll("[data-opt]").forEach(btn => btn.onclick = () => {
      if (quiz.answered) return;
      quiz.answered = true;
      const pick = +btn.dataset.opt;
      const right = pick === q.answer;
      if (right) quiz.score++; else quiz.wrongNow.push(q);
      quiz.answers.push({ q: q.q, options: q.options, answer: q.answer, pick, why: q.why || "", ch: q._ch || q.ch || "" });
      playSound(right ? "correct" : "wrong");
      bindCopyButtons(body);
      body.querySelectorAll("[data-opt]").forEach(x => {
        x.disabled = true;
        if (+x.dataset.opt === q.answer) x.classList.add("correct");
        else if (+x.dataset.opt === pick) x.classList.add("wrong");
      });
      document.getElementById("whyBox").innerHTML =
        `<div class="why"><b>${right ? "✅ " + t("correct") : "❌ " + t("wrong")}</b><br>${rich(q.why || "")}</div>`;
      document.getElementById("qNext").classList.remove("hidden");
    });
    bindCopyButtons(body);
    document.getElementById("qNext").onclick = () => { quiz.i++; renderQuizQ(); };
  }

  function closeQuiz() {
    stopTimer();
    const card = document.querySelector("#quizModal .quiz-card");
    if (card) card.classList.remove("exam-paper");
    document.getElementById("quizModal").classList.add("hidden");
    document.getElementById("quizBody").innerHTML = "";
    quiz = null;
  }

  function startFlashcards(s, chapter) {
    const src = chapter ? [chapter] : s.chapters;
    const cards = shuffle(src.flatMap(c => (c.important || []).map(q => ({ q: q.q, a: q.a, ch: c }))));
    if (!cards.length) { toast(t("noResults")); return; }
    const cardEl = document.querySelector("#quizModal .quiz-card");
    if (cardEl) { cardEl.classList.remove("exam-paper"); setSubjClass(cardEl, s); }
    let i = 0;
    const modal = document.getElementById("quizModal");
    const body = document.getElementById("quizBody");
    modal.classList.remove("hidden");
    const draw = () => {
      const c = cards[i];
      body.innerHTML = `
        <h3>${t("flashcards")} — ${esc(chapter ? chTitle(chapter) : sName(s))}</h3>
        <div class="quiz-meta">${i + 1} ${t("of")} ${cards.length} · ${esc(chTitle(c.ch))} · ${t("flip")}</div>
        <div class="flashcard" id="fc" dir="ltr" style="--c:${s.color};--cd:${s.dark}"><div class="fc-inner">
          <div class="fc-face fc-front">${esc(c.q)}</div>
          <div class="fc-face fc-back">${rich(c.a)}</div>
        </div></div>
        <div class="btn-row" style="justify-content:space-between;margin-top:18px">
          <button class="btn btn-soft" id="fcPrev">${t("prev")}</button>
          <button class="btn btn-color" style="--c:${s.color};--cd:${s.dark}" id="fcNext">${t("next")}</button>
        </div>`;
      const fc = document.getElementById("fc");
      fc.onclick = () => {
        const inner = fc.querySelector(".fc-inner");
        inner.style.transform = inner.style.transform ? "" : "rotateY(180deg)";
      };
      document.getElementById("fcNext").onclick = () => { i = (i + 1) % cards.length; draw(); };
      document.getElementById("fcPrev").onclick = () => { i = (i - 1 + cards.length) % cards.length; draw(); };
    };
    draw();
  }

  let revealObs = null;
  function observeReveal() {
    if (revealObs) revealObs.disconnect();
    const els = Array.from(app.querySelectorAll(".reveal"));
    // Content is visible by default. Only elements well below the fold are
    // pre-hidden for the scroll-in effect, and a fallback timer reveals
    // everything regardless — books can never stay blank.
    if (reduced || !("IntersectionObserver" in window)) { els.forEach(el => el.classList.add("in")); return; }
    revealObs = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); e.target.classList.remove("pre"); revealObs.unobserve(e.target); }
    }), { rootMargin: "0px 0px 60px 0px" });
    els.forEach(el => {
      if (el.getBoundingClientRect().top > window.innerHeight * 0.94) { el.classList.add("pre"); revealObs.observe(el); }
      else el.classList.add("in");
    });
    setTimeout(() => els.forEach(el => { el.classList.add("in"); el.classList.remove("pre"); }), 1600);
  }

  function tilt(el) {
    if (reduced || !window.matchMedia("(hover:hover)").matches) return;
    let raf = null;
    el.addEventListener("mousemove", e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--rx", (-y * 10) + "deg");
        el.style.setProperty("--ry", (x * 14) + "deg");
        el.style.setProperty("--mx", ((x + 0.5) * 100) + "%");
        el.style.setProperty("--my", ((y + 0.5) * 100) + "%");
      });
    });
    el.addEventListener("mouseleave", () => {
      el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg");
    });
  }

  function heroParallax() {
    const hero = app.querySelector(".hero");
    if (!hero || reduced) return;
    let raf = null;
    hero.addEventListener("mousemove", e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        hero.style.setProperty("--px", (e.clientX / window.innerWidth - 0.5).toFixed(3));
        hero.style.setProperty("--py", (e.clientY / window.innerHeight - 0.5).toFixed(3));
      });
    });
  }

  document.querySelectorAll("[data-close-quiz]").forEach(el => el.addEventListener("click", closeQuiz));
  document.addEventListener("keydown", e => {
    const quizOpen = !document.getElementById("quizModal").classList.contains("hidden");
    if (e.key === "Escape") {
      const sm = document.getElementById("sideMenu");
      if (sm && sm.classList.contains("open")) { closeMenu(); return; }
      const fm = document.getElementById("featModal");
      if (fm && !fm.classList.contains("hidden")) { closeFeatModal(); return; }
      if (quizOpen) { closeQuiz(); return; }
      if (bookState) closeBook();
      return;
    }
    if (!bookState || quizOpen || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const s = subjById(bookState.sid);
    const fwd = lang === "ar" ? "ArrowLeft" : "ArrowRight";
    const back = lang === "ar" ? "ArrowRight" : "ArrowLeft";
    if (e.key === fwd) { goNext(s); return; }
    if (e.key === back) { goPrev(s); return; }
    if (bookState.view === "chapter" && bookState.cid && ["1", "2", "3", "4", "5"].includes(e.key)) {
      const idx = s.chapters.findIndex(c => c.id === bookState.cid);
      const acts = ["files", "summary", "important", "exam", "traps"];
      const act = acts[+e.key - 1];
      const btn = document.querySelector(`#chActions [data-act="${act}"]`);
      showPanel(s, s.chapters[idx], act, btn);
    }
  });

  /* ================= FEATURES (curated, content only) =================
     Pages: books / GPA / schedules / tools / settings /
     weak notebook / SRS / exam review.
     Study tools: print cheat-sheet, PWA shell. */
  Object.assign(T.ar, {
    booksTab: "الكتب", tools: "أدوات المذاكرة", settings: "الإعدادات", weakNotebook: "دفتر نقط الضعف",
    
    
    recent: "آخر ما فتحته", oneMinute: "ملخص في دقيقة", traps: "فخاخ الامتحان", srs: "مراجعة متباعدة", 
    oral: "الدكتور يسألك", myNotes: "ملاحظاتي",
    notesPlaceholder: "اكتب ملاحظاتك هنا… بتتحفظ على جهازك", savedLocally: "اتحفظت ✓",
    copyQ: "انسخ", copied: "اتنسخ ✓", printSheet: "اطبع الملخص", voicePause: "إيقاف مؤقت", voiceResume: "كمّل", voiceStop: "وقف الصوت", voiceSpeed: "السرعة", voicePrev: "اللي قبله", voiceNext: "اللي بعده", noArVoice: "جهازك مفيهوش صوت عربي مثبت — هنحاول بصوت الجهاز الافتراضي، ولو الصوت مش واضح ثبّت صوت عربي من إعدادات الجهاز.", voiceUnsupported: "المتصفح ده مش بيدعم قراءة الصوت.",
    stopListen: "وقف الصوت", nightMode: "وضع الليل", fontSize: "حجم الخط", sound: "الأصوات",
    themePaper: "فاتح", themeNight: "ليلي", language: "اللغة", remove: "شيلها", know: "عرفتها", dontKnow: "معرفتهاش", halfKnow: "نص نص", revealAnswer: "ورّيني الإجابة",
    thinkTime: "فكّر…", 
    proposedSchedule: "حسب الجدول المقترح", daysLeft: "يوم على الامتحان",
    examToday: "الامتحان النهاردة!", examPassed: "معاد الامتحان عدّى حسب الجدول المقترح",
    reviewAnswers: "راجع إجاباتك", wrongOnly: "الغلط بس", allQuestions: "كل الأسئلة",
    yourAnswer: "إجابتك", correctAnswer: "الإجابة الصح", 
    start: "ابدأ", pause: "وقف", reset: "صفّر", work: "تركيز", breakTime: "راحة",
    dueToday: "مستحق النهاردة", upcoming: "جاي بعدين", showAnswer: "ورّيني الإجابة",
    topPoints: "أهم النقط", expectedQ: "أسئلة متوقعة", trapNote: "فخاخ متجمعة من شرح إجابات الأسئلة — ركّز فيها.",
    emptyWeak: "مفيش نقط ضعف — امتحن نفسك ولو غلطت هتتجمع هنا.",
    emptySrs: "مفيش مراجعة مستحقة النهاردة. غلطاتك هتظهر هنا في معادها.",
    toolsNote: "كل أداة في صفحتها، من غير زحمة.", startNow: "ابدأ", focusNote: "٢٥ دقيقة تركيز و٥ دقائق راحة، على إيقاع ثابت.", dailyQ: "سؤال اليوم", dailyQNote: "سؤال واحد من المنهج كل يوم — جرّب تجاوب قبل ما تشوف الشرح.", tryAgain: "حاول تاني", timed: "تدريب مؤقّت", timedNote: "١٠ أسئلة من كل المواد في ٥ دقائق، بتصحيح فوري وشرح لكل إجابة.", edition: "إصدار ٢٠٢٦", nearestExam: "أقرب امتحان", examAt: "الساعة ١:٠٠ ظهرًا",
    askTitle: "اسأل في المنهج", askNote: "اكتب سؤالك أو المصطلح عربي أو إنجليزي، وهنقولك الحتة دي موجودة فين في ملفات المحاضرات الأصلية: المحاضرة والصفحة.",
    askPlaceholder: "مثال: ما الفرق بين Process وThread؟", askBtn: "ابحث في المنهج", askEmpty: "اكتب كلمة أو سؤال من المنهج وهنبحث لك في ملفات المحاضرات الأصلية صفحة صفحة.",
    askNoResults: "ملقيناش نتيجة مطابقة — جرّب كلمات أبسط أو مصطلح بالإنجليزي.", sourceChapter: "المصدر", openSource: "افتح المصدر", listenAnswer: "اسمع الإجابة",
    glossary: "المصطلحات", glossaryNote: "مصطلحات كل مادة ومكانها في ملف المحاضرة الأصلي بالصفحة — دوس على المصطلح يوصلك لشرحه في الكتاب.",
    glossarySearch: "ابحث عن مصطلح…", comparisons: "المقارنات", comparisonsNote: "مقارنات مذكورة فعلًا في تلخيص المنهج، مجمّعة مادةً مادة.",
    gpaCalc: "احسب الـGPA بتاعك", gpaNote: "اكتب نسبتك المتوقعة في كل مادة (٣ ساعات معتمدة لكل مادة) وهيتحسب التقدير والمعدل الفصلي.",
    percent: "النسبة ٪", letter: "التقدير", gradePoints: "النقاط", semesterGpa: "المعدل الفصلي", creditHours: "٣ ساعات معتمدة",
    examSchedule: "جدول الامتحانات", weeklyTable: "جدول المحاضرات الأسبوعي", weeklyNote: "ضيف محاضراتك بنفسك — بتتحفظ على جهازك.",
    addLecture: "ضيف محاضرة", subject: "المادة", dayLabel: "اليوم", timeLabel: "الوقت", placeLabel: "المكان (اختياري)",
    icsBtn: "نزّل مواعيد الامتحانات (.ics)", subjectPacks: "حزم ملخصات المواد", subjectPacksNote: "نزّل كل ملخصات المادة مرة واحدة، أو افتح كتابها.",
    toolsAsk: "اسأل وراجع", toolsExam: "امتحانات وتدريب", toolsFocus: "حساب المعدل", gpaTarget: "هدف المعدل", gpaTargetNote: "اكتب المعدل اللي عايز توصله وهنوريك تركيبات تقديرات توصلك ليه (٦ مواد × ٣ ساعات).",
    targetCombos: "تركيبات توصلك لهدفك", noCombos: "الهدف ده محتاج تقديرات أعلى من التركيبات المعروضة.",
    studyNow: "ماذا أذاكر الآن؟", studyNowBtn: "ابدأ المذاكرة", notifyExam: "تنبيه قبل أقرب امتحان",
    notifyNote: "تنبيه من المتصفح قبل الامتحان بيومين — اختياري ومقفول افتراضيًا.", notifyDenied: "المتصفح رفض إذن التنبيهات.",
    progressLabel: "نسبة التقدم", menu: "القائمة", menuMyAccount: "حساب المعدل",
    menuSchedule: "الجداول", menuStudy: "المذاكرة والمراجعة", menuTools: "أدوات",
    addSubject: "ضيف مادة", subjectName: "اسم المادة", hours: "الساعات", totalPoints: "مجموع النقط",
    totalHours: "مجموع الساعات", subjectsCount: "عدد المواد", cumulativeGpa: "المعدل التراكمي",
    prevGpa: "المعدل السابق", prevHours: "الساعات السابقة", removeSubject: "احذف المادة", 
    
    oralNote: "سؤال مهم عشوائي، فكّر ٦٠ ثانية، وبعدين قيّم نفسك بصدق.",
    srsNote: "غلطاتك بترجعلك في معادها قبل ما تنساها.",
    weakNote: "كل غلطاتك من كل المواد في دفتر واحد.",
    oneMinuteNote: "أهم ١٠ نقط بس، على السريع.", settingsNote: "ظبّط القراءة على مزاجك — بتتحفظ على جهازك.",
    seconds: "ثانية",
    
    printBlocked: "المتصفح منع نافذة الطباعة",
    pomoDone: "خلصت جلسة تركيز", gradeHonest: "قيّم نفسك بصدق", nextQuestion: "السؤال اللي بعده", timeUp: "الوقت خلص",
    finalScore: "نتيجتك", lectureResults: "من ملفات المحاضرات الأصلية", summaryResults: "من التلخيص والأسئلة المهمة", inLecture: "في محاضرة", pageNum: "صفحة", openPage: "افتح الصفحة", openLectureBook: "افتح المحاضرة في الكتاب", fromSummary: "من التلخيص", lectureFile: "ملف المحاضرة"
  });
  Object.assign(T.en, {
    booksTab: "Books", tools: "Study Tools", settings: "Settings", weakNotebook: "Weak-Points Notebook",
    
    
    recent: "Recently opened", oneMinute: "One-Minute Summary", traps: "Exam Traps", srs: "Spaced Review", 
    oral: "The Doctor Asks You", myNotes: "My Notes",
    notesPlaceholder: "Write your notes here… saved on your device", savedLocally: "Saved ✓",
    copyQ: "Copy", copied: "Copied ✓", printSheet: "Print cheat-sheet", voicePause: "Pause", voiceResume: "Resume", voiceStop: "Stop voice", voiceSpeed: "Speed", voicePrev: "Previous", voiceNext: "Next", noArVoice: "No Arabic voice is installed on this device — trying the default voice. Install an Arabic voice in device settings for clear speech.", voiceUnsupported: "This browser does not support voice playback.",
    stopListen: "Stop audio", nightMode: "Night mode", fontSize: "Font size", sound: "Sounds",
    themePaper: "Light", themeNight: "Night", language: "Language", remove: "Remove", know: "I knew it", dontKnow: "Didn't know", halfKnow: "Halfway", revealAnswer: "Show model answer",
    thinkTime: "Think…", 
    proposedSchedule: "Per the proposed schedule", daysLeft: "days to the exam",
    examToday: "Exam is today!", examPassed: "Exam date passed per the proposed schedule",
    reviewAnswers: "Review answers", wrongOnly: "Wrong only", allQuestions: "All questions",
    yourAnswer: "Your answer", correctAnswer: "Correct answer", 
    start: "Start", pause: "Pause", reset: "Reset", work: "Focus", breakTime: "Break",
    dueToday: "Due today", upcoming: "Coming up", showAnswer: "Show answer",
    topPoints: "Top points", expectedQ: "Expected questions", trapNote: "Traps collected from answer explanations — watch these.",
    emptyWeak: "No weak points — take an exam and mistakes collect here.",
    emptySrs: "Nothing due today. Your mistakes resurface here on schedule.",
    toolsNote: "Every tool on its own page, no clutter.", startNow: "Start", focusNote: "25 minutes of focus, 5 minutes of rest, on a steady rhythm.", dailyQ: "Question of the Day", dailyQNote: "One curriculum question each day — try to answer before reading the explanation.", tryAgain: "Try again", timed: "Timed Practice", timedNote: "10 questions from all subjects in 5 minutes, with instant correction and explanations.", edition: "2026 Edition", nearestExam: "Nearest exam", examAt: "at 1:00 PM",
    askTitle: "Ask the Syllabus", askNote: "Type a question or term in Arabic or English and we will show exactly where it is in the original lecture files: lecture and page.",
    askPlaceholder: "e.g. difference between process and thread", askBtn: "Search the syllabus", askEmpty: "Type a word or question and we will search the original lecture files page by page.",
    askNoResults: "No matching result — try simpler words or the English term.", sourceChapter: "Source", openSource: "Open source", listenAnswer: "Listen to answer",
    glossary: "Glossary", glossaryNote: "Terms for every subject with their page in the original lecture file — tap a term to jump to its explanation in the book.",
    glossarySearch: "Search a term…", comparisons: "Comparisons", comparisonsNote: "Comparisons actually stated in the syllabus summaries, grouped by subject.",
    gpaCalc: "Calculate Your GPA", gpaNote: "Enter your expected percentage per subject (3 credit hours each) to get letters and semester GPA.",
    percent: "Percent %", letter: "Letter", gradePoints: "Points", semesterGpa: "Semester GPA", creditHours: "3 credit hours",
    examSchedule: "Exam Schedule", weeklyTable: "Weekly Lecture Timetable", weeklyNote: "Add your own lectures — saved on your device.",
    addLecture: "Add lecture", subject: "Subject", dayLabel: "Day", timeLabel: "Time", placeLabel: "Place (optional)",
    icsBtn: "Download exam dates (.ics)", subjectPacks: "Subject Summary Packs", subjectPacksNote: "Download all summaries of a subject at once, or open its book.",
    toolsAsk: "Ask & Review", toolsExam: "Exams & Practice", toolsFocus: "GPA", gpaTarget: "GPA target", gpaTargetNote: "Enter the GPA you want and see grade combinations that reach it (6 courses × 3 hours).",
    targetCombos: "Combinations that reach your target", noCombos: "That target needs higher grades than the combinations shown.",
    studyNow: "What should I study now?", studyNowBtn: "Start studying", notifyExam: "Remind me before the nearest exam",
    notifyNote: "A browser notification two days before the exam — optional, off by default.", notifyDenied: "The browser denied notification permission.",
    progressLabel: "Completion", menu: "Menu", menuMyAccount: "GPA",
    menuSchedule: "Schedules", menuStudy: "Study & Review", menuTools: "Tools",
    addSubject: "Add subject", subjectName: "Subject name", hours: "Hours", totalPoints: "Total points",
    totalHours: "Total hours", subjectsCount: "Subjects", cumulativeGpa: "Cumulative GPA",
    prevGpa: "Previous GPA", prevHours: "Previous hours", removeSubject: "Remove subject", 
    
    oralNote: "A random important question, 60 seconds to think, then grade yourself honestly.",
    srsNote: "Your mistakes come back before you forget them.",
    weakNote: "All your mistakes from every subject in one notebook.",
    oneMinuteNote: "Just the top 10 points, fast.", settingsNote: "Tune reading your way — saved on your device.",
    seconds: "seconds",
    
    printBlocked: "Browser blocked the print window",
    pomoDone: "Focus session done", gradeHonest: "Grade yourself honestly", nextQuestion: "Next question", timeUp: "Time up",
    finalScore: "Your score", lectureResults: "From the original lecture files", summaryResults: "From summaries & important questions", inLecture: "in lecture", pageNum: "page", openPage: "Open page", openLectureBook: "Open lecture in book", fromSummary: "from summary", lectureFile: "Lecture file"
  });

  let notes = store.get("notes", {});
  let recent = store.get("recent", []);
  let prefs = Object.assign({ night: false, font: 1, sound: true }, store.get("prefs", {}));
  let srs = store.get("srs", {});
  Object.keys(srs).forEach(k => { if (srs[k] && srs[k].kind === "star") delete srs[k]; });
  let lastReview = store.get("lastReview", null);
  let pendingPanel = null, pendingJump = null;
  const EXAM_ORDER = ["it312", "cs304", "cs301", "cs303", "cs412", "cs302"];
  const EXAM_DATES = { it312: "2027-01-03", cs304: "2027-01-06", cs301: "2027-01-10", cs303: "2027-01-13", cs412: "2027-01-17", cs302: "2027-01-20" };
  const hashStr = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  function seededShuffle(a, seed) {
    a = a.slice(); let s = (seed >>> 0) || 1;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
    return a;
  }
  const stripMd = s => String(s || "").replace(/\*\*/g, "").replace(/`/g, "");
  const todayKey = () => new Date().toISOString().slice(0, 10);
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const dateKey = d => d.toISOString().slice(0, 10);

  /* ---- sound (tiny, off by default) ---- */
  let audioCtx = null;
  function playSound(kind) {
    if (!prefs.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      if (kind === "flip") {
        // synthesized paper page-flip: filtered noise whoosh, no audio file
        const dur = 0.38, buf = audioCtx.createBuffer(1, audioCtx.sampleRate * dur, audioCtx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const x = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * x) * (1 - x * 0.35); }
        const src = audioCtx.createBufferSource(); src.buffer = buf;
        const bp = audioCtx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.9;
        bp.frequency.setValueAtTime(650, now);
        bp.frequency.exponentialRampToValueAtTime(2600, now + dur * 0.55);
        bp.frequency.exponentialRampToValueAtTime(900, now + dur);
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.22, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(bp); bp.connect(g); g.connect(audioCtx.destination);
        src.start(now); src.stop(now + dur);
        return;
      }
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      const f = { click: 620, correct: 880, wrong: 220, done: 990 }[kind] || 520;
      o.frequency.value = f; o.type = "sine";
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      o.start(); o.stop(now + 0.15);
    } catch (e) {}
  }

  /* ---- prefs: night + font ---- */
  function applyPrefs() {
    document.body.classList.toggle("night", !!prefs.night);
    document.body.classList.toggle("night-mode", !!prefs.night);
    document.documentElement.style.setProperty("--font-scale", prefs.font);
    const stage = document.getElementById("bookStage");
    if (stage) { stage.classList.toggle("night", !!prefs.night); stage.style.setProperty("--font-scale", prefs.font); }
    const nb = document.getElementById("tbNight");
    if (nb) nb.classList.toggle("active", !!prefs.night);
  }
  function setFontScale(v) {
    prefs.font = Math.min(1.4, Math.max(0.8, Math.round(v * 10) / 10));
    store.set("prefs", prefs); applyPrefs();
    document.querySelectorAll(".font-scale-val").forEach(el => el.textContent = Math.round(prefs.font * 100) + "%");
  }

  function copyText(text) {
    const doneMsg = () => toast("⧉ " + t("copied"));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(doneMsg).catch(() => fallbackCopy(text, doneMsg));
    else fallbackCopy(text, doneMsg);
  }
  function fallbackCopy(text, doneMsg) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); doneMsg(); } catch (e) {}
    ta.remove();
  }
  function bindCopyButtons(root) {
    (root || document).querySelectorAll("[data-copy]").forEach(btn => {
      if (btn._copyBound) return; btn._copyBound = true;
      btn.onclick = e => { e.preventDefault(); e.stopPropagation(); copyText(btn.dataset.copy); };
    });
  }
  function pushRecent(sid, cid, panel) {
    recent = [{ sid, cid, panel: panel || null, when: Date.now() }].concat(recent.filter(r => !(r.sid === sid && r.cid === cid))).slice(0, 12);
    store.set("recent", recent);
  }
  function applyJumpHighlight(jump) {
    let el = null;
    if (jump.id) el = document.querySelector(`[data-jump-target="${CSS.escape(jump.id)}"]`);
    if (!el && jump.panel === "summary") el = document.querySelectorAll(".sum-block")[jump.idx || 0];
    if (!el && jump.panel === "important") el = document.querySelectorAll(".imp-item")[jump.idx || 0];
    if (!el) return;
    if (el.tagName === "DETAILS") el.open = true;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    el.classList.add("highlight-flash");
    setTimeout(() => el.classList.remove("highlight-flash"), 2400);
  }

  /* ---- SRS (Leitner) ---- */
  const SRS_INTERVALS = [1, 2, 4, 7, 15, 30];
  function srsAdd(item) {
    if (srs[item.id]) return;
    srs[item.id] = Object.assign({ box: 0, due: dateKey(addDays(new Date(), 1)) }, item);
    store.set("srs", srs);
  }
  function srsGrade(id, known) {
    const it = srs[id]; if (!it) return;
    it.box = known ? Math.min(SRS_INTERVALS.length - 1, it.box + 1) : 0;
    it.due = dateKey(addDays(new Date(), SRS_INTERVALS[it.box]));
    store.set("srs", srs);
  }
  const srsDue = () => Object.values(srs).filter(x => x.due <= todayKey());

  /* ---- voice explanation (TTS): queue + highlight + floating player ---- */
  const voice = { items: [], idx: 0, playing: false, paused: false, rate: prefs.voiceRate || 1, gen: 0, label: "" };
  const VOICE_RATES = [0.85, 1, 1.15, 1.3];
  function pickVoice() {
    if (!window.speechSynthesis || !speechSynthesis.getVoices) return null;
    const vs = speechSynthesis.getVoices() || [];
    const want = lang === "ar" ? "ar" : "en";
    const cands = vs.filter(v => (v.lang || "").toLowerCase().startsWith(want));
    if (!cands.length) return null;
    const score = v => {
      const n = (v.name || "").toLowerCase();
      let sc = 0;
      if (/natural|neural|premium|enhanced/.test(n)) sc += 4;
      if (/google|microsoft/.test(n)) sc += 3;
      if ((v.lang || "").toLowerCase() === (lang === "ar" ? "ar-eg" : "en-us")) sc += 2;
      if (v.default) sc += 1;
      return sc;
    };
    return cands.sort((a, b) => score(b) - score(a))[0];
  }
  function voicePlayerEl() {
    let el = document.getElementById("voicePlayer");
    if (el) return el;
    el = document.createElement("div");
    el.id = "voicePlayer"; el.className = "voice-player hidden"; el.setAttribute("role", "region");
    el.setAttribute("aria-label", t("listenSummary"));
    el.innerHTML = `
      <span class="voice-ic" aria-hidden="true">🔊</span>
      <span class="voice-meta"><b id="voiceLabel"></b><small id="voiceProgress"></small></span>
      <span class="voice-controls">
        <button class="voice-ctl" id="voicePrev" aria-label="${t("voicePrev")}">⏮</button>
        <button class="voice-ctl voice-main-ctl" id="voiceToggle" aria-label="${t("voicePause")}">⏸</button>
        <button class="voice-ctl" id="voiceNext" aria-label="${t("voiceNext")}">⏭</button>
        <button class="voice-ctl voice-rate" id="voiceRate" aria-label="${t("voiceSpeed")}">1×</button>
        <button class="voice-ctl" id="voiceStop" aria-label="${t("voiceStop")}">✕</button>
      </span>`;
    document.body.appendChild(el);
    el.querySelector("#voiceToggle").onclick = () => {
      if (!voice.playing) return;
      if (voice.paused) { voice.paused = false; try { speechSynthesis.resume(); } catch (e) {} }
      else { voice.paused = true; try { speechSynthesis.pause(); } catch (e) {} }
      paintVoicePlayer();
    };
    el.querySelector("#voiceStop").onclick = stopTTS;
    el.querySelector("#voiceRate").onclick = () => {
      const i = VOICE_RATES.indexOf(voice.rate);
      voice.rate = VOICE_RATES[(i + 1) % VOICE_RATES.length];
      paintVoicePlayer();
      if (voice.playing && !voice.paused) speakCurrent(); // restart block at new speed
    };
    el.querySelector("#voicePrev").onclick = () => { if (voice.idx > 0) { voice.idx--; voice.paused = false; speakCurrent(); } };
    el.querySelector("#voiceNext").onclick = () => { if (voice.idx < voice.items.length - 1) { voice.idx++; voice.paused = false; speakCurrent(); } else stopTTS(); };
    return el;
  }
  function paintVoicePlayer() {
    const el = document.getElementById("voicePlayer");
    if (!el) return;
    el.classList.toggle("hidden", !voice.playing);
    const lab = el.querySelector("#voiceLabel"); if (lab) lab.textContent = voice.label;
    const pr = el.querySelector("#voiceProgress");
    if (pr) pr.textContent = voice.items.length ? (voice.idx + 1) + " / " + voice.items.length : "";
    const tg = el.querySelector("#voiceToggle");
    if (tg) { tg.textContent = voice.paused ? "▶" : "⏸"; tg.setAttribute("aria-label", voice.paused ? t("voiceResume") : t("voicePause")); }
    const rt = el.querySelector("#voiceRate"); if (rt) rt.textContent = voice.rate + "×";
    el.classList.toggle("voice-paused", voice.paused);
  }
  function clearVoiceHighlight() {
    document.querySelectorAll(".speaking-now").forEach(x => x.classList.remove("speaking-now"));
  }
  function chunkText(text) {
    // Short chunks avoid long-utterance cutoffs on mobile browsers.
    const clean = stripMd(String(text || "")).replace(/\s+/g, " ").trim();
    if (!clean) return [];
    const parts = clean.match(/[^.!؟?؛:]+[.!؟?؛:]?/g) || [clean];
    const out = []; let cur = "";
    parts.forEach(p => {
      if ((cur + " " + p).length > 220 && cur) { out.push(cur.trim()); cur = p; }
      else cur = (cur + " " + p).trim();
    });
    if (cur) out.push(cur.trim());
    return out;
  }
  function speakItems(items, label) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") { toast(t("voiceUnsupported")); return; }
    const queue = (items || []).filter(it => it && chunkText(it.text).length);
    if (!queue.length) { toast(t("noResults")); return; }
    stopTTS();
    if (lang === "ar" && !pickVoice()) toast(t("noArVoice"));
    voice.items = queue; voice.idx = 0; voice.playing = true; voice.paused = false;
    voice.label = label || t("listenSummary");
    voicePlayerEl();
    speakCurrent();
  }
  function speakCurrent() {
    const gen = ++voice.gen;
    const item = voice.items[voice.idx];
    if (!item) { stopTTS(); return; }
    clearVoiceHighlight();
    if (item.el) {
      if (item.open && item.el.tagName === "DETAILS") item.el.open = true;
      item.el.classList.add("speaking-now");
      try { item.el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" }); } catch (e) {}
    }
    paintVoicePlayer();
    const chunks = chunkText(item.text);
    let ci = 0;
    const speakChunk = () => {
      if (gen !== voice.gen || !voice.playing) return;
      if (ci >= chunks.length) {
        if (voice.idx < voice.items.length - 1) { voice.idx++; speakCurrent(); }
        else stopTTS();
        return;
      }
      const u = new SpeechSynthesisUtterance(chunks[ci]);
      u.lang = lang === "ar" ? "ar-EG" : "en-US";
      const v = pickVoice(); if (v) u.voice = v;
      u.rate = voice.rate;
      u.onend = () => { if (gen === voice.gen) { ci++; speakChunk(); } };
      u.onerror = e => {
        if (gen !== voice.gen) return;
        if (e && (e.error === "canceled" || e.error === "interrupted")) return;
        ci++; speakChunk();
      };
      try { speechSynthesis.cancel(); } catch (e) {}
      // Small delay: cancel()+speak() in the same tick drops the utterance on some Android browsers.
      setTimeout(() => { if (gen === voice.gen && voice.playing) speechSynthesis.speak(u); }, 40);
    };
    speakChunk();
  }
  function speakChapterSummary(s, c) {
    // Make sure the summary panel is showing so blocks can highlight.
    const panel = document.getElementById("chPanel");
    if (panel && !panel.querySelector(".sum-block")) {
      const btn = document.querySelector('#chActions [data-act="summary"]');
      showPanel(s, c, "summary", btn);
    }
    const blocks = (c.summary && c.summary[lang]) || [];
    const els = document.querySelectorAll("#chPanel .sum-block");
    speakItems(blocks.map((b, i) => ({
      text: b.h + ". " + b.points.map(stripMd).join(". "),
      el: els[i] || null
    })), t("listenSummary") + " — " + chTitle(c));
  }
  function stopTTS() {
    voice.gen++;
    voice.playing = false; voice.paused = false; voice.items = []; voice.idx = 0;
    if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) {} }
    clearVoiceHighlight();
    paintVoicePlayer();
  }
  if (window.speechSynthesis && speechSynthesis.addEventListener)
    speechSynthesis.addEventListener("voiceschanged", () => { /* voices ready for next play */ });

  /* ---- print cheat-sheet ---- */
  function printCheatSheet(s, c) {
    const blocks = (c.summary && c.summary[lang]) || [];
    const w = window.open("", "_blank");
    if (!w) { toast(t("printBlocked")); return; }
    const dir = lang === "ar" ? "rtl" : "ltr";
    w.document.write(`<!DOCTYPE html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8">
      <title>${esc(chTitle(c))}</title><style>
      body{font-family:Georgia,'Times New Roman',serif;margin:32px;color:#1c1917;line-height:1.7}
      h1{font-size:24px;border-bottom:3px double #444;padding-bottom:8px} h2{font-size:18px;margin:20px 0 6px}
      ul{margin:4px 0 12px} .meta{color:#555;font-size:13px} .q{margin:10px 0}.a{color:#333}
      @media print{body{margin:14px}}</style></head><body>
      <h1>${esc(chTitle(c))}</h1>
      <p class="meta">${esc(sName(s))} · ${s.code} · ${esc(c.code)}</p>
      ${blocks.map(b => `<h2>${esc(b.h)}</h2><ul>${b.points.map(p => `<li>${rich(p)}</li>`).join("")}</ul>`).join("")}
      <h2>${t("important")}</h2>
      ${(c.important || []).map((q, i) => `<div class="q" dir="ltr"><b>Q${i + 1}. ${esc(q.q)}</b><div class="a">${rich(q.a)}</div></div>`).join("")}
      </body></html>`);
    w.document.close(); w.focus();
    setTimeout(() => { try { w.print(); } catch (e) {} }, 350);
  }

  /* ---- top nav + page shell ---- */
  /* ---- side menu (drawer) ---- */
  function menuItems() {
    return [
      [t("booksTab"), [
        ["books", "📚", t("booksTab")]
      ]],
      [t("menuMyAccount"), [
        ["gpa", "🧮", t("gpaCalc")]
      ]],
      [t("menuSchedule"), [
        ["weekly", "🗓", t("weeklyTable")],
        ["exams", "📅", t("examSchedule")]
      ]],
      [t("menuStudy"), [
        ["weak", "🎯", t("weakNotebook")],
        ["ask", "🔎", t("askTitle")],
        ["glossary", "📖", t("glossary")],
        ["compare", "⚖️", t("comparisons")],
        ["daily", "📖", t("dailyQ")],
        ["studynow", "🧭", t("studyNow")]
      ]],
      [t("menuTools"), [
        ["tools", "🧰", t("tools")],
        ["settings", "⚙", t("settings")]
      ]]
    ];
  }
  function ensureDrawer() {
    let wrap = document.getElementById("sideMenuWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "sideMenuWrap";
      document.body.appendChild(wrap);
    }
    wrap.innerHTML = `<div class="menu-overlay hidden" id="menuOverlay"></div>
      <aside class="side-menu" id="sideMenu" aria-label="${t("menu")}" aria-hidden="true">
        <div class="side-menu-head">
          <span class="uni-emblem" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M50 28c-6-5-14-7-24-7v50c10 0 18 2 24 7 6-5 14-7 24-7V21c-10 0-18 2-24 7z" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="M50 28v50" stroke="currentColor" stroke-width="6"/></svg></span>
          <span class="uni-brand-text"><b>${t("title1")}</b><small>${t("eyebrow")}</small></span>
          <button class="menu-close" id="menuClose" aria-label="${t("close")}">✕</button>
        </div>
        <nav class="side-menu-nav">${menuItems().map(([title, items]) => `
          <div class="menu-group"><h4>${title}</h4>
            ${items.map(([id, icon, label]) =>
              `<button class="menu-item" data-menu="${id}"><span aria-hidden="true">${icon}</span>${label}</button>`).join("")}
          </div>`).join("")}
        </nav>
      </aside>`;
    wrap.querySelector("#menuOverlay").onclick = closeMenu;
    wrap.querySelector("#menuClose").onclick = closeMenu;
    wrap.querySelectorAll("[data-menu]").forEach(b => b.onclick = () => { closeMenu(); gotoMenu(b.dataset.menu); });
    return wrap;
  }
  function openMenu() {
    ensureDrawer();
    document.getElementById("menuOverlay").classList.remove("hidden");
    const m = document.getElementById("sideMenu");
    m.classList.add("open"); m.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeMenu() {
    const m = document.getElementById("sideMenu");
    const ov = document.getElementById("menuOverlay");
    if (m) { m.classList.remove("open"); m.setAttribute("aria-hidden", "true"); }
    if (ov) ov.classList.add("hidden");
    if (!document.getElementById("bookStage")) document.body.style.overflow = "";
  }
  function bindMenuBtn() {
    const b = document.getElementById("menuBtn");
    if (b) b.onclick = openMenu;
    // hero CTA + home action cards still use data-page
    app.querySelectorAll("[data-page]").forEach(el => {
      if (el._pageBound) return; el._pageBound = true;
      el.onclick = () => gotoPage(el.dataset.page);
    });
  }
  function gotoMenu(id) {
    curView = id === "books" ? { type: "home" } : { type: "page", page: id };
    if (id !== "books") routePush({ v: "page", page: id });
    const scrollTo = sel => setTimeout(() => {
      const el = document.querySelector(sel);
      if (el) el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }, 80);
    if (id === "books") renderHome();
    else if (id === "gpa") renderGPA();
    else if (id === "weekly") { renderSchedulePage(); scrollTo("#weeklySec"); }
    else if (id === "exams") { renderSchedulePage(); scrollTo("#examScheduleSec"); }
    else if (id === "weak") renderWeakPage();
    else if (id === "ask") renderAsk();
    else if (id === "glossary") renderGlossary();
    else if (id === "compare") renderComparisons();
    else if (id === "tools") renderTools();
    else if (id === "settings") renderSettings();
    else if (id === "daily") { pageShell("tools", "❓ " + t("dailyQ"), "", dailyQuestionHTML()); bindFeatHome(); }
    else if (id === "studynow") { pageShell("tools", "🧭 " + t("studyNow"), "", studyNowHTML() + nearestExamHTML()); bindFeatHome(); }
    if (!["daily", "studynow", "weekly", "exams"].includes(id)) window.scrollTo({ top: 0 });
  }
  function gotoPage(page) {
    curView = page === "books" ? { type: "home" } : { type: "page", page: page };
    if (page !== "books") routePush({ v: "page", page: page });
    if (page === "books") renderHome();
    else if (page === "gpa") renderGPA();
    else if (page === "exams") renderSchedulePage();
    else if (page === "weekly") renderSchedulePage();
    else if (page === "tools") renderTools();
    else if (page === "settings") renderSettings();
    const books = document.getElementById("books");
    if (books && page === "books") books.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  }
  function closeBookToPage(fn) {
    const stage = document.getElementById("bookStage");
    stopTTS();
    if (stage) stage.remove();
    document.body.style.overflow = "";
    bookState = null;
    fn();
    window.scrollTo({ top: 0 });
  }
  function pageShell(active, title, note, bodyHTML) {
    stopTTS();
    applyLang();
    app.innerHTML = `${topbarHTML(true)}<section class="feat-page page-view page-${active}">
      <header class="page-head"><h2 class="page-title">${title}</h2><p class="page-note">${note}</p></header>
      <div class="page-body">${bodyHTML}</div>
      <footer>${creditHTML()}</footer></section>`;
    bindMenuBtn();
    animateCounters(app);
    observeReveal();
    requestAnimationFrame(() => { const p = app.querySelector(".feat-page"); if (p) p.classList.add("page-in"); });
    applyPrefs();
  }

  /* ---- generic feature modal ---- */
  function openFeatModal(html, cls) {
    let modal = document.getElementById("featModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "featModal"; modal.className = "modal hidden";
      modal.innerHTML = `<div class="modal-backdrop" data-close-feat></div>
        <div class="modal-card feat-card"><button class="modal-x" data-close-feat aria-label="${t("close")}">✕</button><div id="featBody"></div></div>`;
      document.body.appendChild(modal);
      modal.querySelectorAll("[data-close-feat]").forEach(el => el.addEventListener("click", closeFeatModal));
    }
    const card = modal.querySelector(".feat-card");
    card.className = "modal-card feat-card " + (cls || "");
    document.getElementById("featBody").innerHTML = html;
    modal.classList.remove("hidden");
    return document.getElementById("featBody");
  }
  function closeFeatModal() {
    stopOralTimer(); stopTimed(); stopTTS();
    const modal = document.getElementById("featModal");
    if (modal) { modal.classList.add("hidden"); document.getElementById("featBody").innerHTML = ""; }
  }

  function nearestExamHTML() {
    const today = new Date(todayKey() + "T00:00:00");
    const upcoming = EXAM_ORDER.map(id => ({ s: subjById(id), d: EXAM_DATES[id] }))
      .filter(x => x.s && x.d)
      .map(x => ({ ...x, days: Math.round((new Date(x.d + "T00:00:00") - today) / 86400000) }))
      .filter(x => x.days >= 0)
      .sort((a, b) => a.days - b.days);
    if (!upcoming.length) return "";
    const n = upcoming[0];
    const when = n.days === 0 ? t("examToday") : num(n.days) + " " + t("daysLeft");
    return `<section class="nearest-exam subj-${n.s.id} reveal">
      <span class="nearest-ic" aria-hidden="true">🗓</span>
      <span class="nearest-text"><b>${t("nearestExam")}: ${esc(sName(n.s))} (${n.s.code})</b>
      <small>${n.d} · ${t("examAt")} · ${t("proposedSchedule")}</small></span>
      <span class="nearest-days">${when}</span>
      <button class="btn btn-soft feat-btn" data-nearest-open="${n.s.id}">📖 ${t("contents")}</button>
    </section>`;
  }

  /* ---- home extras: question of the day + shortcuts + recently opened ---- */
  function dailyQuestion() {
    const pool = DATA.subjects.flatMap(s => s.chapters.flatMap(c =>
      c.quiz.map(q => ({ ...q, _sid: s.id, _cid: c.id, _ch: c.code }))));
    const seed = parseInt(hashStr(todayKey()), 36);
    return pool[seed % pool.length];
  }
  function studyNowHTML() {
    const today = new Date(todayKey() + "T00:00:00");
    const upcoming = EXAM_ORDER.map(id => ({ s: subjById(id), d: EXAM_DATES[id] }))
      .filter(x => x.s && x.d && new Date(x.d + "T00:00:00") >= today)
      .sort((a, b) => a.d.localeCompare(b.d));
    const s = upcoming.length ? upcoming[0].s
      : DATA.subjects.slice().sort((a, b) => (weak[b.id] || []).length - (weak[a.id] || []).length)[0];
    const weakOf = c => (weak[s.id] || []).filter(w => w.cid === c.id || w.ch === c.code).length;
    const unfinished = s.chapters.filter(c => !done[key(s.id, c.id)]);
    const pool = unfinished.length ? unfinished : s.chapters;
    const c = pool.slice().sort((a, b) => weakOf(b) - weakOf(a))[0];
    const days = upcoming.length
      ? Math.round((new Date(upcoming[0].d + "T00:00:00") - today) / 86400000) : null;
    const reason = [
      days != null ? `${t("nearestExam")}: ${sName(s)} — ${days === 0 ? t("examToday") : num(days) + " " + t("daysLeft")}` : sName(s),
      weakOf(c) ? `${t("weakTitle")}: ${num(weakOf(c))}` : `${t("progressLabel")}: ${num(Math.round(subjDone(s) / s.chapters.length * 100))}%`
    ].join(" · ");
    return `<section class="study-now subj-${s.id}">
      <span class="nearest-ic" aria-hidden="true">🧭</span>
      <span class="nearest-text"><b>${t("studyNow")} ${esc(chTitle(c))}</b><small>${esc(reason)}</small></span>
      <button class="btn hero-btn-main study-now-btn" data-study-now="${s.id}:${c.id}">▶ ${t("studyNowBtn")}</button>
    </section>`;
  }
  function dailyQuestionHTML() {
    const dq = dailyQuestion();
    const ds = subjById(dq._sid);
    return `<section class="daily-q-card subj-${ds.id}">
      <div class="daily-q-head"><b>📖 ${t("dailyQ")}</b>
        <small>${esc(sName(ds))} · ${esc(dq._ch)}</small></div>
      <p class="daily-q-note">${t("dailyQNote")}</p>
      <div dir="ltr"><p class="daily-q-text">${esc(dq.q)}</p>
        <div class="daily-q-options">${dq.options.map((o, oi) =>
          `<button class="opt" data-daily-opt="${oi}">${"ABCD"[oi]}. ${esc(o)}</button>`).join("")}</div>
        <div id="dailyWhy"></div>
      </div>
      <div class="btn-row"><button class="btn btn-soft feat-btn hidden" id="dailyRetry">↻ ${t("tryAgain")}</button>
      <button class="btn btn-soft feat-btn" id="dailyOpen">📚 ${esc(sName(ds))}</button></div>
    </section>`;
  }
  function featHomeHTML() {
    const recentItems = recent.slice(0, 5).map(r => {
      const s = subjById(r.sid); const c = s && s.chapters.find(x => x.id === r.cid);
      return s && c ? `<button class="recent-item" data-recent="${r.sid}:${r.cid}:${r.panel || ""}"><span>${esc(chTitle(c))}</span><small>${esc(sName(s))}</small></button>` : "";
    }).join("");
    const weakTotal = Object.values(weak).reduce((a, w) => a + w.length, 0);
    return `<div class="feat-home">
      ${studyNowHTML()}
      ${dailyQuestionHTML()}
      <div class="feat-actions">
        <button class="feat-btn action-card" data-page="exams"><b>📅 ${t("examSchedule")}</b><small>${t("proposedSchedule")}</small></button>
        <button class="feat-btn action-card" id="weakNotebookBtn"><b>🎯 ${t("weakNotebook")}${weakTotal ? ` (${num(weakTotal)})` : ""}</b><small>${t("weakNote")}</small></button>
        <button class="feat-btn action-card" data-page="tools"><b>🧰 ${t("tools")}</b><small>${t("toolsNote")}</small></button>
      </div>
      ${recentItems ? `<div class="recent-box"><b>🕘 ${t("recent")}</b><div class="recent-list">${recentItems}</div></div>` : ""}
    </div>`;
  }
  function bindFeatHome() {
    const wb = document.getElementById("weakNotebookBtn");
    if (wb) wb.onclick = () => renderWeakPage();
    const dq = dailyQuestion();
    app.querySelectorAll("[data-daily-opt]").forEach(btn => btn.onclick = () => {
      const pick = +btn.dataset.dailyOpt, right = pick === dq.answer;
      app.querySelectorAll("[data-daily-opt]").forEach(x => {
        x.disabled = true;
        if (+x.dataset.dailyOpt === dq.answer) x.classList.add("correct");
        else if (+x.dataset.dailyOpt === pick) x.classList.add("wrong");
      });
      const why = document.getElementById("dailyWhy");
      if (why) why.innerHTML = `<div class="why"><b>${right ? "✅ " + t("correct") : "❌ " + t("wrong")}</b><br>${rich(dq.why || "")}</div>`;
      const rt = document.getElementById("dailyRetry");
      if (rt) rt.classList.remove("hidden");
      playSound(right ? "correct" : "wrong");
    });
    const dr = document.getElementById("dailyRetry");
    if (dr) dr.onclick = () => {
      app.querySelectorAll("[data-daily-opt]").forEach(x => { x.disabled = false; x.classList.remove("correct", "wrong"); });
      const why = document.getElementById("dailyWhy"); if (why) why.innerHTML = "";
      dr.classList.add("hidden");
    };
    app.querySelectorAll("[data-study-now]").forEach(b => b.onclick = () => {
      const [sid, cid] = b.dataset.studyNow.split(":");
      openBook(sid, cid, "summary");
    });
    app.querySelectorAll("[data-nearest-open]").forEach(b => b.onclick = () => openBook(b.dataset.nearestOpen, null));
    const dop = document.getElementById("dailyOpen");
    if (dop) dop.onclick = () => openBook(dq._sid, dq._cid, "summary");
    app.querySelectorAll("[data-recent]").forEach(b => b.onclick = () => {
      const [sid, cid, panel] = b.dataset.recent.split(":");
      openBook(sid, cid, panel || null);
    });
  }

  /* ---- weak notebook page ---- */

  /* ---- weak notebook page ---- */
  function renderWeakPage() {
    const groups = DATA.subjects.map(s => {
      const items = weak[s.id] || [];
      if (!items.length) return "";
      return `<section class="weak-group subj-${s.id}">
        <div class="weak-group-head"><h3>${esc(sName(s))} <small>${s.code} · ${items.length}</small></h3>
          <span class="btn-row">
            <button class="btn btn-color feat-btn" data-weak-exam="${s.id}">🎯 ${t("weakExam")}</button>
            <button class="btn btn-outline feat-btn" data-weak-clear="${s.id}">${t("weakClear")}</button>
          </span></div>
        <div class="weak-list">${items.slice(0, 50).map((w, i) => `
          <details class="weak-item" dir="ltr"><summary><span class="imp-num">${i + 1}</span>${esc(w.q)}${w.ch ? ` <small>${esc(w.ch)}</small>` : ""}</summary>
            <div class="imp-ans"><b>${t("correctAnswer")}:</b> ${esc(w.options[w.answer] || "")}${w.why ? `<br>${rich(w.why)}` : ""}</div>
          </details>`).join("")}</div>
        ${items.length > 50 ? `<p class="empty-line">+${items.length - 50}…</p>` : ""}
      </section>`;
    }).join("");
    pageShell("tools", "🎯 " + t("weakNotebook"), t("weakNote"),
      groups || `<div class="empty-page"><div class="empty-ic">🎯</div><p>${t("emptyWeak")}</p></div>`);
    app.querySelectorAll("[data-weak-exam]").forEach(b => b.onclick = () => startWeakQuiz(subjById(b.dataset.weakExam)));
    app.querySelectorAll("[data-weak-clear]").forEach(b => b.onclick = () => { weak[b.dataset.weakClear] = []; store.set("weak", weak); renderWeakPage(); });
  }

  /* ---- settings page ---- */
  function renderSettings() {
    const body = `<div class="settings-list">
      <div class="setting-row"><span>🎨 ${t("nightMode")}</span>
        <span class="setting-btns">
          <button class="tool-btn setting-btn${!prefs.night ? " active" : ""}" data-theme="paper">${t("themePaper")}</button>
          <button class="tool-btn setting-btn${prefs.night ? " active" : ""}" data-theme="night">${t("themeNight")}</button>
        </span></div>
      <div class="setting-row"><span>🔤 ${t("fontSize")}</span>
        <span class="setting-btns">
          <button class="tool-btn font-btn" id="setFontMinus">A-</button>
          <span class="font-scale-val">${Math.round(prefs.font * 100)}%</span>
          <button class="tool-btn font-btn" id="setFontPlus">A+</button>
        </span></div>
      <div class="setting-row"><span>🔊 ${t("sound")}</span>
        <button class="tool-btn setting-btn sound-toggle${prefs.sound ? " active" : ""}" id="soundToggle">${prefs.sound ? "✓" : "✕"}</button></div>
      <div class="setting-row"><span>🔔 ${t("notifyExam")}<small class="setting-note">${t("notifyNote")}</small></span>
        <button class="tool-btn setting-btn${prefs.notifyExam ? " active" : ""}" id="notifyToggle">${prefs.notifyExam ? "✓" : "✕"}</button></div>
      <div class="setting-row"><span>🌐 ${t("language")}</span>
        <span class="setting-btns">
          <button type="button" class="tool-btn setting-btn${lang === "ar" ? " active" : ""}" id="setLangAr" data-lang-set="ar">العربية</button>
          <button type="button" class="tool-btn setting-btn${lang === "en" ? " active" : ""}" id="setLangEn" data-lang-set="en">English</button>
        </span></div>
    </div>`;
    pageShell("settings", "⚙ " + t("settings"), t("settingsNote"), body);
    app.querySelectorAll("[data-theme]").forEach(b => b.onclick = () => {
      prefs.night = b.dataset.theme === "night"; store.set("prefs", prefs); applyPrefs(); renderSettings();
    });
    document.getElementById("setFontMinus").onclick = () => setFontScale(prefs.font - 0.1);
    document.getElementById("setFontPlus").onclick = () => setFontScale(prefs.font + 0.1);
    document.getElementById("soundToggle").onclick = e => {
      prefs.sound = !prefs.sound; store.set("prefs", prefs);
      e.currentTarget.classList.toggle("active", prefs.sound);
      e.currentTarget.textContent = prefs.sound ? "✓" : "✕";
      playSound("correct");
    };
    document.getElementById("notifyToggle").onclick = async e => {
      if (!prefs.notifyExam) {
        if (!("Notification" in window)) { toast(t("notifyDenied")); return; }
        const perm = await Notification.requestPermission().catch(() => "denied");
        if (perm !== "granted") { toast(t("notifyDenied")); return; }
        prefs.notifyExam = true;
      } else prefs.notifyExam = false;
      store.set("prefs", prefs);
      e.currentTarget.classList.toggle("active", prefs.notifyExam);
      e.currentTarget.textContent = prefs.notifyExam ? "✓" : "✕";
      maybeNotifyExam();
    };
  }

  /* ---- tools page ---- */
  function renderTools() {
    const weakTotal = Object.values(weak).reduce((a, w) => a + w.length, 0);
    const sections = [
      [t("toolsAsk"), [
        ["ask", "🔎", t("askTitle"), t("askNote"), ""],
        ["glossary", "📖", t("glossary"), t("glossaryNote"), ""],
        ["compare", "⚖️", t("comparisons"), t("comparisonsNote"), ""],
        ["weak", "🎯", t("weakNotebook"), t("weakNote"), weakTotal],
        ["srs", "🔁", t("srs"), t("srsNote"), srsDue().length]
      ]],
      [t("toolsExam"), [
        ["oral", "🎓", t("oral"), t("oralNote"), ""],
        ["timed", "⏱", t("timed"), t("timedNote"), ""]
      ]],
      [t("toolsFocus"), [
        ["gpa", "🧮", t("gpaCalc"), t("gpaNote"), ""]
      ]]
    ];
    const card = ([id, icon, title, note, count]) => `
      <button class="tool-card" data-tool="${id}">
        <span class="tool-icon">${icon}</span><b>${title}</b><small>${note}</small>
        ${count !== "" && count !== 0 ? `<span class="tool-count">${count}</span>` : ""}
        <span class="tool-start">${t("startNow")} ←</span>
      </button>`;
    const packs = `<section class="packs-section">
      <h3 class="page-subtitle">⬇ ${t("subjectPacks")}</h3>
      <p class="page-note">${t("subjectPacksNote")}</p>
      <div class="pack-list">${DATA.subjects.map(s => `
        <div class="pack-row subj-${s.id}">
          <span class="pack-name"><b>${esc(sName(s))}</b><small>${s.code} · ${num(s.chapters.length)} ${t("chapters")}</small></span>
          <span class="btn-row">
            <button class="btn btn-color feat-btn" data-pack-dl="${s.id}">⬇ ${t("downloadAll")}</button>
            <button class="btn btn-soft feat-btn" data-pack-open="${s.id}">📖 ${t("contents")}</button>
          </span>
        </div>`).join("")}</div>
    </section>`;
    const body = sections.map(([title, tools]) =>
      `<h3 class="page-subtitle">${title}</h3><div class="tool-grid">${tools.map(card).join("")}</div>`).join("") + packs;
    pageShell("tools", "🧰 " + t("tools"), t("toolsNote"), body);
    app.querySelectorAll("[data-tool]").forEach(b => b.onclick = () => {
      const id = b.dataset.tool;
      if (id === "weak") renderWeakPage();
      else if (id === "srs") renderSRS();
        else if (id === "oral") openOral();
      else if (id === "timed") openTimedPractice();
      else if (id === "ask") renderAsk();
      else if (id === "glossary") renderGlossary();
      else if (id === "compare") renderComparisons();
      else if (id === "gpa") renderGPA();
    });
    app.querySelectorAll("[data-pack-dl]").forEach(b => b.onclick = () => downloadAllSummaries(subjById(b.dataset.packDl)));
    app.querySelectorAll("[data-pack-open]").forEach(b => b.onclick = () => openBook(b.dataset.packOpen, null));
  }

  /* ---- اسأل في المنهج: locate in ORIGINAL lecture files (page-level index),
     summaries/important only as a labeled fallback ---- */
  const normText = s => String(s || "").toLowerCase()
    .replace(/[ً-ٰٟ]/g, "").replace(/ـ/g, "")
    .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const stemWord = w => {
    if (/^[a-z]+$/.test(w) && w.length > 4)
      return w.replace(/(ing|edly|ed|es|ly|s)$/, "");
    return w;
  };
  const ASK_STOP = new Set(["ما", "ماذا", "هو", "هي", "في", "من", "الى", "إلى", "على", "عن", "ان", "أن",
    "the", "a", "an", "is", "are", "of", "to", "in", "what", "how", "why", "between", "and", "or"]);
  const AR_EN = {
    "الذاكره": ["memory"], "افتراضيه": ["virtual"], "الافتراضيه": ["virtual"],
    "العمليات": ["process"], "عمليه": ["process"], "الخيوط": ["thread"], "خيط": ["thread"],
    "الجدوله": ["scheduling"], "جدوله": ["scheduling"], "البحث": ["search"],
    "الذكاء": ["artificial", "intelligence"], "الشبكات": ["network"], "شبكه": ["network"],
    "التعلم": ["learning"], "المعالج": ["processor", "cpu"], "البيانات": ["data"],
    "الخوارزميه": ["algorithm"], "خوارزميات": ["algorithm"], "الامتحان": ["exam"],
    "المحاضره": ["lecture"], "الملف": ["file"], "الملفات": ["file"],
    "الصفحات": ["page", "paging"], "صفحه": ["page"], "التخزين": ["storage", "cache"],
    "الكاش": ["cache"], "المدخلات": ["input"], "المخرجات": ["output"],
    "البرمجه": ["programming"], "التطبيق": ["application"], "الموبايل": ["mobile"],
    "الواجهه": ["interface"], "المستخدم": ["user"], "القواعد": ["grammar", "rule"],
    "اللغه": ["language"], "اللغات": ["language"], "الاتوماتا": ["automata"],
    "المعماريه": ["architecture"], "الحاسوب": ["computer"],
    "البرمجيات": ["software"], "الهندسه": ["engineering"], "المتطلبات": ["requirement"],
    "الاختبار": ["testing"], "التصميم": ["design"], "النظام": ["system"],
    "التشغيل": ["operating"], "الوكيل": ["agent"], "الوكلاء": ["agent"],
    "المشكله": ["problem"], "الحل": ["solution"], "الشجره": ["tree"],
    "الرسم": ["graph"], "العقد": ["node"], "الحالات": ["state"], "حاله": ["state"]
  };
  const queryWords = q => {
    const base = normText(q).split(/[^\p{L}\p{N}]+/u)
      .filter(w => w.length > 2 && !ASK_STOP.has(w));
    const expanded = base.flatMap(w => [w, ...(Array.isArray(AR_EN[w]) ? AR_EN[w] : [])]);
    return [...new Set(expanded.map(stemWord))];
  };
  let lectureNormCache = null;
  function lecturePagesNorm() {
    const idx = window.LECTURE_INDEX;
    if (!idx || !idx.pages) return [];
    if (!lectureNormCache)
      lectureNormCache = idx.pages.map(p => ({ fi: p[0], page: p[1], text: p[2], norm: normText(p[2]) }));
    return lectureNormCache;
  }
  function lectureSearch(query, limit) {
    const idx = window.LECTURE_INDEX;
    const words = queryWords(query);
    if (!idx || !words.length) return [];
    const phrase = normText(query).trim();
    const hits = [];
    lecturePagesNorm().forEach(pg => {
      let sc = 0, matched = 0;
      words.forEach(w => {
        let n = 0, at = pg.norm.indexOf(w);
        while (at !== -1 && n < 6) { n++; at = pg.norm.indexOf(w, at + w.length); }
        if (n) { matched++; sc += 3 + Math.min(n, 5); }
      });
      if (!matched) return;
      if (matched === words.length && words.length > 1) sc += 8;
      if (phrase.length > 4 && pg.norm.includes(phrase)) sc += 15;
      const file = idx.files[pg.fi];
      if (file && normText(file.t || "").includes(words[0])) sc += 2;
      hits.push({ sc, matched, file, page: pg.page, text: pg.text, norm: pg.norm });
    });
    return hits.sort((a, b) => b.sc - a.sc).slice(0, limit || 10);
  }
  function snippetHTML(hit, query) {
    const words = queryWords(query);
    let at = -1;
    words.forEach(w => { const i = hit.norm.indexOf(w); if (i !== -1 && (at === -1 || i < at)) at = i; });
    const start = Math.max(0, (at === -1 ? 0 : at) - 110);
    const raw = hit.text.slice(start, start + 340);
    let html = esc((start > 0 ? "… " : "") + raw + (start + 340 < hit.text.length ? " …" : ""));
    words.forEach(w => {
      if (w.length < 3) return;
      const re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\p{L}*)", "giu");
      html = html.replace(re, "<mark>$1</mark>");
    });
    return html;
  }
  function lectureHitHTML(h, i, query) {
    const s = subjById(h.file.s);
    const c = s && h.file.c ? s.chapters.find(x => x.id === h.file.c) : null;
    const fileName = h.file.f.split("/").pop();
    return `<article class="ask-hit lecture-hit subj-${h.file.s}" dir="auto">
      <div class="lecture-loc">📄 <b>${s ? esc(sName(s)) : esc(h.file.s)}</b> · ${t("inLecture")}:
        <b>${c ? esc(chTitle(c)) : esc(h.file.t || fileName)}</b> · ${t("pageNum")} <b>${num(h.page)}</b>
        <small dir="ltr">${esc(fileName)}</small></div>
      <p class="lecture-snippet">${snippetHTML(h, query)}</p>
      <div class="ask-source">
        <a class="btn btn-color feat-btn" href="${esc(h.file.f)}#page=${h.page}" target="_blank" rel="noopener">📖 ${t("openPage")} ${num(h.page)} ↗</a>
        ${c ? `<button class="btn btn-soft feat-btn" data-lecture-book="${i}">📚 ${t("openLectureBook")}</button>` : ""}
      </div>
    </article>`;
  }
  function askSearch(query) {
    const words = queryWords(query);
    if (!words.length) return [];
    const hits = [];
    const scoreText = (text, weight) => {
      const low = normText(text);
      let sc = 0;
      words.forEach(w => { if (low.includes(w)) sc += weight; });
      return sc;
    };
    DATA.subjects.forEach(s => s.chapters.forEach(c => {
      (c.important || []).forEach((q, qi) => {
        const sc = scoreText(q.q, 4) + scoreText(q.a, 2);
        if (sc >= 4) hits.push({ sc, s, c, panel: "important", idx: qi, title: q.q, text: stripMd(q.a) });
      });
      ["ar", "en"].forEach(lg => ((c.summary && c.summary[lang]) || []).forEach((b, bi) => {
        const sc = scoreText(b.h, 4) + b.points.reduce((a, p) => a + scoreText(p, 1), 0);
        if (sc >= 4) hits.push({ sc: sc + (lg === lang ? 2 : 0), s, c, panel: "summary", idx: bi, title: b.h, text: b.points.map(stripMd).join(" ") });
      }));
    }));
    const seen = new Set();
    return hits.sort((a, b) => b.sc - a.sc).filter(h => {
      const k = h.s.id + h.c.id + h.panel + h.idx;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).slice(0, 6);
  }
  function renderAsk() {
    const body = `<div class="ask-box">
        <div class="search-wrap ask-search">
          <span class="s-icon" aria-hidden="true">⌕</span>
          <input id="askInput" type="search" placeholder="${t("askPlaceholder")}" autocomplete="off">
        </div>
        <div class="btn-row"><button class="btn btn-color feat-btn" id="askBtn">🔎 ${t("askBtn")}</button></div>
        <div id="askResults"><p class="empty-line">${t("askEmpty")}</p></div>
      </div>`;
    pageShell("tools", "🔎 " + t("askTitle"), t("askNote"), body);
    const input = document.getElementById("askInput");
    const run = () => {
      const q = input.value.trim();
      const box = document.getElementById("askResults");
      if (!q) { box.innerHTML = `<p class="empty-line">${t("askEmpty")}</p>`; return; }
      const lectureHits = lectureSearch(q, 10);
      const hits = askSearch(q);
      if (!lectureHits.length && !hits.length) { box.innerHTML = `<p class="empty-line">${t("askNoResults")}</p>`; return; }
      box.innerHTML =
        (lectureHits.length ? `<h3 class="page-subtitle">📄 ${t("lectureResults")}</h3>` +
          lectureHits.map((h, i) => lectureHitHTML(h, i, q)).join("") : "") +
        (hits.length ? `<h3 class="page-subtitle">✦ ${t("summaryResults")}</h3>
` +
          hits.map((h, i) => `<article class="ask-hit subj-${h.s.id}" dir="auto">
            <h4>${esc(h.title)}</h4>
            <p>${esc(h.text.slice(0, 420))}${h.text.length > 420 ? "…" : ""}</p>
            <div class="ask-source"><small>${t("fromSummary")}: ${esc(sName(h.s))} · ${esc(chTitle(h.c))} (${esc(h.c.code)})</small>
            <button class="btn btn-soft feat-btn" data-ask-jump="${i}">↩ ${t("openSource")}</button></div>
          </article>`).join("") : "");
      box.querySelectorAll("[data-lecture-book]").forEach(b => b.onclick = () => {
        const h = lectureHits[+b.dataset.lectureBook];
        openBook(h.file.s, h.file.c, "files");
      });
      box.querySelectorAll("[data-ask-jump]").forEach(b => b.onclick = () => {
        const h = hits[+b.dataset.askJump];
        openBook(h.s.id, h.c.id, h.panel, { panel: h.panel, idx: h.idx });
      });
    };
    document.getElementById("askBtn").onclick = run;
    input.addEventListener("keydown", e => { if (e.key === "Enter") run(); });
    let deb = null;
    input.addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(run, 350); });
    input.focus();
  }

  /* ---- glossary: terms + their page in the ORIGINAL lecture file ---- */
  const glossLocCache = {};
  function termLocation(term, sid, cid) {
    const cacheKey = sid + ":" + cid + ":" + term.toLowerCase();
    if (cacheKey in glossLocCache) return glossLocCache[cacheKey];
    const hits = lectureSearch(term, 12);
    const loc = hits.find(h => h.file.s === sid && h.file.c === cid) ||
                hits.find(h => h.file.s === sid) || hits[0] || null;
    glossLocCache[cacheKey] = loc;
    return loc;
  }
  function renderGlossary() {
    const groups = DATA.subjects.map(s => {
      const terms = [];
      const seen = new Set();
      s.chapters.forEach(c => ((c.summary && c.summary[lang]) || []).forEach((b, bi) => {
        const term = stripMd(b.h).trim();
        if (!term || seen.has(term.toLowerCase())) return;
        seen.add(term.toLowerCase());
        terms.push({ term, c, bi });
      }));
      return { s, terms };
    });
    const body = `<div class="search-wrap ask-search">
        <span class="s-icon" aria-hidden="true">⌕</span>
        <input id="glossSearch" type="search" placeholder="${t("glossarySearch")}" autocomplete="off">
      </div>
      <div id="glossBody">${groups.map(({ s, terms }) => `
        <section class="gloss-group subj-${s.id}" data-gloss-group>
          <h3 class="group-title">${esc(sName(s))} <small>${s.code} · ${num(terms.length)}</small></h3>
          <div class="gloss-list">${terms.map(x => {
            const loc = termLocation(x.term, s.id, x.c.id);
            return `<div class="gloss-item">
              <button class="gloss-term" data-gloss="${s.id}:${x.c.id}:${x.bi}" data-term="${esc(normText(x.term))}">
                <span>${esc(x.term)}</span><small>${esc(chTitle(x.c))}</small></button>
              ${loc ? `<a class="gloss-loc" href="${esc(loc.file.f)}#page=${loc.page}" target="_blank" rel="noopener"
                  title="${esc(loc.file.f.split("/").pop())}">📄 ${t("lectureFile")} · ${t("pageNum")} ${num(loc.page)} ↗</a>`
                : `<span class="gloss-loc gloss-loc-none">✦ ${t("fromSummary")}</span>`}
            </div>`;
          }).join("")}
          </div>
        </section>`).join("")}</div>`;
    pageShell("tools", "📖 " + t("glossary"), t("glossaryNote"), body);
    app.querySelectorAll("[data-gloss]").forEach(b => b.onclick = () => {
      const [sid, cid, bi] = b.dataset.gloss.split(":");
      openBook(sid, cid, "summary", { panel: "summary", idx: +bi });
    });
    document.getElementById("glossSearch").addEventListener("input", e => {
      const q = normText(e.target.value.trim());
      app.querySelectorAll(".gloss-item").forEach(el => {
        const btn = el.querySelector(".gloss-term");
        el.style.display = (!q || btn.dataset.term.includes(q)) ? "" : "none";
      });
      app.querySelectorAll("[data-gloss-group]").forEach(g => {
        g.style.display = [...g.querySelectorAll(".gloss-item")].some(el => el.style.display !== "none") ? "" : "none";
      });
    });
  }

  /* ---- comparisons actually stated in summaries ---- */
  function renderComparisons() {
    const pat = /\bvs\.?\b|compar|difference between|الفرق بين|مقارنة/i;
    const groups = DATA.subjects.map(s => {
      const items = [];
      const seen = new Set();
      s.chapters.forEach(c => ((c.summary && c.summary[lang]) || []).forEach((b, bi) => {
        b.points.forEach(p => {
          const clean = stripMd(p).trim();
          if (clean.length < 40 || !pat.test(clean) || seen.has(clean)) return;
          seen.add(clean);
          items.push({ text: clean, head: b.h, c, bi });
        });
      }));
      return { s, items: items.slice(0, 30) };
    }).filter(g => g.items.length);
    const body = groups.length ? groups.map(({ s, items }) => `
      <section class="gloss-group subj-${s.id}">
        <h3 class="group-title">${esc(sName(s))} <small>${s.code} · ${num(items.length)}</small></h3>
        <div class="compare-list">${items.map(x => `
          <article class="compare-item" dir="auto">
            <p>${esc(x.text)}</p>
            <div class="ask-source"><small>${esc(x.head)} · ${esc(chTitle(x.c))}</small>
            <button class="btn btn-soft feat-btn" data-compare-jump="${s.id}:${x.c.id}:${x.bi}">↩ ${t("openSource")}</button></div>
          </article>`).join("")}</div>
      </section>`).join("")
      : `<p class="empty-line">${t("askNoResults")}</p>`;
    pageShell("tools", "⚖️ " + t("comparisons"), t("comparisonsNote"), body);
    app.querySelectorAll("[data-compare-jump]").forEach(b => b.onclick = () => {
      const [sid, cid, bi] = b.dataset.compareJump.split(":");
      openBook(sid, cid, "summary", { panel: "summary", idx: +bi });
    });
  }

  /* ---- GPA calculator (SGU bands, 3 credit hours each) + target ---- */
  const GPA_BANDS = [[96, "A+", 4.0], [92, "A", 3.7], [88, "A-", 3.4], [84, "B+", 3.2],
    [80, "B", 3.0], [76, "B-", 2.8], [72, "C+", 2.6], [68, "C", 2.4], [64, "C-", 2.2],
    [60, "D+", 2.0], [55, "D", 1.5], [50, "D-", 1.0], [0, "F", 0]];
  const gradeOf = pct => GPA_BANDS.find(b => pct >= b[0]);
  function gpaSubjects() {
    const saved = store.get("gpaSubjects", null);
    if (saved && saved.length) return saved;
    const old = store.get("gpaInputs", {});
    return DATA.subjects.map(s => ({ name: sName(s), code: s.code, hours: 3, pct: old[s.id] != null ? old[s.id] : "" }));
  }
  function gpaHTML() {
    const subjects = gpaSubjects();
    const cum = store.get("gpaCumulative", { prevGpa: "", prevHours: "" });
    return `<div class="gpa-box">
      <div class="gpa-head gpa-head-full"><span>${t("subjectName")}</span><span>${t("hours")}</span><span>${t("percent")}</span><span>${t("letter")}</span><span>${t("gradePoints")}</span><span></span></div>
      <div id="gpaRows">${subjects.map((sub, i) => `<div class="gpa-row gpa-row-full">
        <input class="gpa-input gpa-name-input" data-gpa-name="${i}" value="${esc(sub.name)}" aria-label="${t("subjectName")}">
        <input class="gpa-input" type="number" min="0" step="0.5" inputmode="decimal" data-gpa-hours="${i}" value="${sub.hours}" aria-label="${t("hours")}">
        <input class="gpa-input" type="number" min="0" max="100" step="0.5" inputmode="decimal" data-gpa-pct="${i}" value="${sub.pct}" placeholder="0–100" aria-label="${t("percent")}">
        <span class="gpa-letter" data-gpa-letter="${i}">—</span>
        <span class="gpa-points" data-gpa-points="${i}">—</span>
        <button class="gpa-remove" data-gpa-remove="${i}" aria-label="${t("removeSubject")}">✕</button>
      </div>`).join("")}</div>
      <div class="btn-row"><button class="btn btn-soft feat-btn" id="gpaAdd">＋ ${t("addSubject")}</button></div>
      <div class="gpa-totals">
        <span>${t("subjectsCount")}: <b id="gpaCount">—</b></span>
        <span>${t("totalHours")}: <b id="gpaHoursTotal">—</b></span>
        <span>${t("totalPoints")}: <b id="gpaPointsTotal">—</b></span>
      </div>
      <div class="gpa-result"><span>${t("semesterGpa")}</span><b id="gpaValue">—</b></div>
      <div class="gpa-cumulative">
        <label>${t("prevGpa")} <input class="gpa-input" id="gpaPrev" type="number" min="0" max="4" step="0.01" inputmode="decimal" value="${cum.prevGpa}"></label>
        <label>${t("prevHours")} <input class="gpa-input" id="gpaPrevHours" type="number" min="0" step="1" inputmode="decimal" value="${cum.prevHours}"></label>
        <div class="gpa-result gpa-result-cum"><span>${t("cumulativeGpa")}</span><b id="gpaCumValue">—</b></div>
      </div>
      <div class="gpa-target">
        <label>${t("gpaTarget")} <input class="gpa-input gpa-target-input" id="gpaTarget" type="number"
          min="0" max="4" step="0.05" inputmode="decimal" value="${store.get("gpaTarget", 3.6)}"></label>
        <p class="page-note">${t("gpaTargetNote")}</p>
        <div id="gpaCombos"></div>
      </div>
    </div>`;
  }
  function targetCombosHTML(target) {
    const letters = [["A+", 4.0], ["A", 3.7], ["A-", 3.4], ["B+", 3.2], ["B", 3.0]];
    const combos = [];
    const rec = (i, left, counts, sum) => {
      if (i === letters.length - 1) {
        const c = counts.concat([left]);
        const avg = (sum + left * letters[i][1]) / 6;
        if (avg >= target && avg < target + 0.16) combos.push({ c, avg });
        return;
      }
      for (let n = left; n >= 0; n--) rec(i + 1, left - n, counts.concat([n]), sum + n * letters[i][1]);
    };
    rec(0, 6, [], 0);
    combos.sort((a, b) => a.avg - b.avg);
    if (!combos.length) return `<p class="empty-line">${t("noCombos")}</p>`;
    return `<b class="gpa-combos-title">${t("targetCombos")} (${target.toFixed(2)}):</b>
      <div class="gpa-combos">${combos.slice(0, 6).map(({ c, avg }) =>
        `<span class="gpa-combo" dir="ltr">${c.map((n, i) => n ? n + "×" + letters[i][0] : "").filter(Boolean).join(" + ")}
          <small>= ${avg.toFixed(2)}</small></span>`).join("")}</div>`;
  }
  function bindGPA(rerender) {
    const readSubjects = () => [...app.querySelectorAll("[data-gpa-name]")].map((nameEl, i) => ({
      name: nameEl.value,
      hours: +app.querySelector(`[data-gpa-hours="${i}"]`).value || 0,
      pct: app.querySelector(`[data-gpa-pct="${i}"]`).value
    }));
    const calc = () => {
      const subjects = readSubjects();
      store.set("gpaSubjects", subjects);
      let totalPoints = 0, totalHours = 0, counted = 0;
      subjects.forEach((sub, i) => {
        const letterEl = app.querySelector(`[data-gpa-letter="${i}"]`);
        const pointsEl = app.querySelector(`[data-gpa-points="${i}"]`);
        const pct = sub.pct === "" ? null : Math.min(100, Math.max(0, +sub.pct));
        if (pct == null || isNaN(pct) || !sub.hours) { letterEl.textContent = "—"; pointsEl.textContent = "—"; return; }
        const [, letter, points] = gradeOf(pct);
        letterEl.textContent = letter;
        pointsEl.textContent = (points * sub.hours).toFixed(2);
        totalPoints += points * sub.hours;
        totalHours += sub.hours;
        counted++;
      });
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set("gpaCount", counted || "—");
      set("gpaHoursTotal", totalHours || "—");
      set("gpaPointsTotal", totalHours ? totalPoints.toFixed(2) : "—");
      const sem = totalHours ? totalPoints / totalHours : null;
      set("gpaValue", sem != null ? sem.toFixed(2) : "—");
      const prevGpa = +document.getElementById("gpaPrev").value;
      const prevHours = +document.getElementById("gpaPrevHours").value;
      store.set("gpaCumulative", { prevGpa: document.getElementById("gpaPrev").value, prevHours: document.getElementById("gpaPrevHours").value });
      const cum = (sem != null && prevHours > 0 && prevGpa >= 0)
        ? (prevGpa * prevHours + totalPoints) / (prevHours + totalHours) : null;
      set("gpaCumValue", cum != null ? cum.toFixed(2) : "—");
    };
    app.querySelectorAll("[data-gpa-name],[data-gpa-hours],[data-gpa-pct],#gpaPrev,#gpaPrevHours")
      .forEach(inp => inp.addEventListener("input", calc));
    calc();
    const add = document.getElementById("gpaAdd");
    if (add) add.onclick = () => {
      const subjects = readSubjects();
      subjects.push({ name: "", hours: 3, pct: "" });
      store.set("gpaSubjects", subjects);
      if (rerender) rerender();
    };
    app.querySelectorAll("[data-gpa-remove]").forEach(b => b.onclick = () => {
      const subjects = readSubjects();
      subjects.splice(+b.dataset.gpaRemove, 1);
      store.set("gpaSubjects", subjects.length ? subjects : [{ name: "", hours: 3, pct: "" }]);
      if (rerender) rerender();
    });
    const targetEl = document.getElementById("gpaTarget");
    const paintCombos = () => {
      const target = Math.min(4, Math.max(0, +targetEl.value || 0));
      store.set("gpaTarget", target);
      document.getElementById("gpaCombos").innerHTML = targetCombosHTML(target);
    };
    if (targetEl) { targetEl.addEventListener("input", paintCombos); paintCombos(); }
  }
  function renderGPA() {
    pageShell("gpa", "🧮 " + t("gpaCalc"), t("gpaNote"), gpaHTML());
    bindGPA(renderGPA);
  }


  /* ---- exam schedule + weekly timetable ---- */
  function examScheduleHTML() {
    const today = new Date(todayKey() + "T00:00:00");
    const rows = EXAM_ORDER.map(id => {
      const s = subjById(id), d = EXAM_DATES[id];
      const days = Math.round((new Date(d + "T00:00:00") - today) / 86400000);
      const weekday = new Date(d + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { weekday: "long" });
      const when = days > 0 ? num(days) + " " + t("daysLeft") : days === 0 ? t("examToday") : t("examPassed");
      return `<tr class="subj-${s.id}"><td><b>${esc(sName(s))}</b><small>${s.code}</small></td>
        <td>${weekday}</td><td dir="ltr">${d}</td><td>${t("examAt")}</td><td>${when}</td></tr>`;
    }).join("");
    return `<section class="plan-section" id="examScheduleSec">
      <div class="plan-head"><h3 class="page-subtitle">🗓 ${t("examSchedule")}</h3>
        <button class="btn btn-color feat-btn" id="icsBtn">⬇ ${t("icsBtn")}</button></div>
      <p class="page-note">${t("proposedSchedule")}</p>
      <div class="table-wrap"><table class="exam-table"><tbody>${rows}</tbody></table></div>
    </section>`;
  }
  function downloadICS() {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const events = EXAM_ORDER.map(id => {
      const s = subjById(id), d = EXAM_DATES[id].replace(/-/g, "");
      return ["BEGIN:VEVENT", "UID:exam-" + id + "@sgu-books", "DTSTAMP:" + stamp,
        "DTSTART:" + d + "T130000", "DTEND:" + d + "T150000",
        "SUMMARY:" + t("examOf") + " " + sName(s) + " (" + s.code + ")",
        "DESCRIPTION:" + t("proposedSchedule"),
        "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + s.code, "END:VALARM",
        "END:VEVENT"].join("\r\n");
    }).join("\r\n");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SGU Books//Exams//AR", events, "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "exam-schedule.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const WEEK_DAYS = { ar: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"],
                      en: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] };
  function weeklyTableHTML() {
    const items = store.get("weeklyTimetable", []);
    const days = WEEK_DAYS[lang];
    const list = days.map((day, di) => {
      const dayItems = items.filter(x => x.day === di).sort((a, b) => a.time.localeCompare(b.time));
      if (!dayItems.length) return "";
      return `<section class="plan-day"><h4 class="plan-day-title">${day}</h4>
        <ul class="plan-list">${dayItems.map(x => {
          const s = subjById(x.sid);
          return `<li class="plan-item"><span class="weekly-time" dir="ltr">${esc(x.time)}</span>
            <span class="plan-link"><span>${s ? esc(sName(s)) : esc(x.sid)}</span>
            <small>${s ? s.code : ""}${x.place ? " · " + esc(x.place) : ""}</small></span>
            <button class="btn btn-outline feat-btn" data-weekly-del="${x.id}">${t("remove")}</button></li>`;
        }).join("")}</ul></section>`;
    }).join("");
    return `<section class="plan-section" id="weeklySec">
      <h3 class="page-subtitle">🗓 ${t("weeklyTable")}</h3>
      <p class="page-note">${t("weeklyNote")}</p>
      <div class="timetable-form weekly-form">
        <label>${t("subject")} <select id="wkSubject">${DATA.subjects.map(s =>
          `<option value="${s.id}">${esc(sName(s))} (${s.code})</option>`).join("")}</select></label>
        <label>${t("dayLabel")} <select id="wkDay">${days.map((d, i) =>
          `<option value="${i}">${d}</option>`).join("")}</select></label>
        <label>${t("timeLabel")} <input type="time" id="wkTime" value="09:00"></label>
        <label>${t("placeLabel")} <input type="text" id="wkPlace" placeholder="—"></label>
        <button class="btn btn-color feat-btn" id="wkAdd">${t("addLecture")}</button>
      </div>
      <div class="plan-days" id="weeklyList">${list || `<p class="empty-line">${t("weeklyNote")}</p>`}</div>
    </section>`;
  }
  function bindWeeklyTable() {
    const add = document.getElementById("wkAdd");
    if (add) add.onclick = () => {
      const items = store.get("weeklyTimetable", []);
      items.push({ id: Date.now() + "", sid: document.getElementById("wkSubject").value,
        day: +document.getElementById("wkDay").value,
        time: document.getElementById("wkTime").value || "09:00",
        place: document.getElementById("wkPlace").value.trim() });
      store.set("weeklyTimetable", items);
      renderSchedulePage();
    };
    app.querySelectorAll("[data-weekly-del]").forEach(b => b.onclick = () => {
      store.set("weeklyTimetable", store.get("weeklyTimetable", []).filter(x => x.id !== b.dataset.weeklyDel));
      renderSchedulePage();
    });
    const ics = document.getElementById("icsBtn");
    if (ics) ics.onclick = downloadICS;
  }
  function renderSchedulePage() {
    const body = examScheduleHTML() + weeklyTableHTML();
    pageShell("exams", "📅 " + t("examSchedule"), t("proposedSchedule"), body);
    bindWeeklyTable();
  }

  /* ---- exam review page ---- */
  function renderExamReview(review) {
    if (!review) { renderHome(); return; }
    const s = subjById(review.sid);
    let wrongOnly = false;
    const draw = () => {
      const answers = review.answers.filter(a => !wrongOnly || a.pick !== a.answer);
      const body = `
        <div class="review-head">
          <div class="quiz-score review-score">${review.score}/${review.total} · ${review.pct}%</div>
          <p class="quiz-meta">${esc(review.label)}${s ? " · " + esc(sName(s)) : ""} · ${review.when || ""}</p>
          <div class="btn-row review-filters">
            <button class="tool-btn review-filter${!wrongOnly ? " active" : ""}" data-review-filter="all">${t("allQuestions")} (${review.answers.length})</button>
            <button class="tool-btn review-filter${wrongOnly ? " active" : ""}" data-review-filter="wrong">${t("wrongOnly")} (${review.answers.filter(a => a.pick !== a.answer).length})</button>
          </div>
        </div>
        <div class="review-list" dir="ltr">${answers.map((a, i) => {
          const right = a.pick === a.answer;
          return `<article class="review-item ${right ? "review-right" : "review-wrong"}">
            <h4>${right ? "✅" : "❌"} Q${i + 1}. ${esc(a.q)}${a.ch ? ` <small>${esc(a.ch)}</small>` : ""}</h4>
            <p class="review-your"><b>${t("yourAnswer")}:</b> ${"ABCD"[a.pick]}. ${esc(a.options[a.pick] || "")}</p>
            ${right ? "" : `<p class="review-correct"><b>${t("correctAnswer")}:</b> ${"ABCD"[a.answer]}. ${esc(a.options[a.answer] || "")}</p>`}
            ${a.why ? `<p class="review-why">${rich(a.why)}</p>` : ""}
          </article>`;
        }).join("") || `<p class="empty-line">🎉</p>`}</div>`;
      pageShell("tools", "📝 " + t("reviewAnswers"), esc(review.label), body);
      app.querySelectorAll("[data-review-filter]").forEach(b => b.onclick = () => { wrongOnly = b.dataset.reviewFilter === "wrong"; draw(); });
    };
    draw();
  }

  /* ---- exam traps ---- */
  function trapsFor(s, chapter) {
    // Genuine traps only: exclude pointer-style whys ("Paging slide."),
    // prefer whys that state a real contrast / common mistake.
    const chapters = chapter ? [chapter] : s.chapters;
    const pointer = /(slide|lecture|bank|figure|table|list|example|model answer|diagram|notes?)\.?$/i;
    const contrast = /(trap|not |never|only|unlike|instead|but |however|avoid|wrong|mistake|differ|vs\.?|rather|⚠)/i;
    const scored = [];
    chapters.forEach(c => {
      c.quiz.forEach(q => {
        const why = (q.why || "").trim();
        if (!why || why.length < 60 || pointer.test(why)) return;
        let score = Math.min(why.length, 300) / 10;
        if (contrast.test(why)) score += 40;
        if (/^(correct:|the lecture|lecture)/i.test(why)) score += 5;
        scored.push({ score, ch: c, q: q.q, trap: why, answer: q.options[q.answer] });
      });
      // summary ⚠️ points are authored traps — surface them too
      ((c.summary && c.summary[lang]) || []).forEach(b => (b.points || []).forEach(pt => {
        if (/⚠|trap|فخ/i.test(pt) && pt.length >= 40)
          scored.push({ score: 90, ch: c, q: b.h, trap: pt, answer: "" });
      }));
    });
    return scored.sort((a, b) => b.score - a.score);
  }
  function trapCardHTML(x) {
    return `<article class="trap-card" dir="ltr">
      <small class="trap-ch">${esc(x.ch.code)}</small>
      <p class="trap-q">${esc(x.q)}</p>
      <p class="trap-answer">✅ ${esc(x.answer || "")}</p>
      <p class="trap-why">🪤 ${rich(x.trap)}</p></article>`;
  }

  /* ---- one-minute + traps (chapter modals) ---- */
  function openOneMinute(s, c) {
    const blocks = (c.summary && c.summary[lang]) || [];
    const points = [];
    let round = 0;
    while (points.length < 10 && blocks.some(b => b.points[round])) {
      blocks.forEach(b => { if (points.length < 10 && b.points[round] && !points.includes(stripMd(b.points[round]))) points.push(b.points[round]); });
      round++;
    }
    const body = openFeatModal(`<h3>⏱ ${t("oneMinute")} — ${esc(chTitle(c))}</h3>
      <p class="quiz-meta">${t("oneMinuteNote")}</p>
      <ol class="one-minute-list">${points.slice(0, 10).map(p => `<li>${rich(p)}</li>`).join("")}</ol>`, "one-minute-card");
  }
  function openTraps(s, c) {
    const traps = trapsFor(s, c).slice(0, 12);
    const body = openFeatModal(`<h3>🪤 ${t("traps")} — ${esc(chTitle(c))}</h3>
      <p class="quiz-meta">${t("trapNote")}</p>
      <div class="trap-grid trap-grid-modal">${traps.map(x => trapCardHTML(x)).join("") || `<p class="empty-line">—</p>`}</div>`, "traps-card");
  }

  /* ---- SRS page ---- */
  function renderSRS() {
    const due = srsDue();
    const upcoming = Object.values(srs).filter(x => x.due > todayKey()).length;
    let idx = 0, revealed = false;
    const draw = () => {
      const item = due[idx];
      const body = !item
        ? `<div class="empty-page"><div class="empty-ic">🔁</div><p>${t("emptySrs")}</p>
             <p class="quiz-meta">${t("upcoming")}: ${upcoming}</p></div>`
        : `<div class="srs-card">
             <p class="quiz-meta">${t("dueToday")}: ${due.length - idx} · ${t("upcoming")}: ${upcoming} · Box ${item.box + 1}</p>
             <div class="srs-front" dir="auto">${esc(stripMd(item.front))}</div>
             ${item.options ? `<div class="srs-options" dir="ltr">${item.options.map((o, oi) => `<div class="srs-option${revealed && oi === item.answer ? " correct" : ""}">${"ABCD"[oi]}. ${esc(o)}</div>`).join("")}</div>` : ""}
             ${revealed ? `<div class="srs-back" dir="auto">${rich(item.back || "")}</div>
               <div class="btn-row srs-grade">
                 <button class="btn btn-color feat-btn" id="srsKnow">✅ ${t("know")}</button>
                 <button class="btn btn-outline feat-btn" id="srsDont">❌ ${t("dontKnow")}</button>
               </div>`
               : `<div class="btn-row"><button class="btn btn-color feat-btn" id="srsReveal">${t("showAnswer")}</button></div>`}
           </div>`;
      pageShell("tools", "🔁 " + t("srs"), t("srsNote"), body);
      const rv = document.getElementById("srsReveal");
      if (rv) rv.onclick = () => { revealed = true; draw(); };
      const know = document.getElementById("srsKnow"), dont = document.getElementById("srsDont");
      if (know) know.onclick = () => { srsGrade(item.id, true); idx++; revealed = false; draw(); };
      if (dont) dont.onclick = () => { srsGrade(item.id, false); idx++; revealed = false; draw(); };
    };
    draw();
  }

  /* ---- timed practice: 10 questions / 5 minutes, instant correction ---- */
  let timedTimer = null;
  function stopTimed() { if (timedTimer) { clearInterval(timedTimer); timedTimer = null; } }
  function openTimedPractice() {
    const pool = shuffle(DATA.subjects.flatMap(s => s.chapters.flatMap(c =>
      c.quiz.map(q => ({ ...q, _sid: s.id, _cid: c.id, _ch: c.code }))))).slice(0, 10);
    let i = 0, score = 0, left = 300, answered = false;
    const wrong = [];
    const finish = () => {
      stopTimed();
      wrong.forEach(q => {
        const w = weak[q._sid] || (weak[q._sid] = []);
        if (!w.some(x => x.q === q.q)) w.push({ q: q.q, options: q.options, answer: q.answer, why: q.why || "", ch: q._ch, cid: q._cid });
        srsAdd({ id: "q:" + q._sid + ":" + hashStr(q.q), kind: "question", sid: q._sid, cid: q._cid, front: q.q, back: (q.options[q.answer] || "") + (q.why ? " — " + q.why : ""), q: q.q, options: q.options, answer: q.answer, why: q.why || "" });
      });
      store.set("weak", weak);
      const body = openFeatModal(`
        <h3>⏱ ${t("timed")} — ${t("finish")}</h3>
        <div class="quiz-score" style="color:${score >= 7 ? "#059669" : score >= 5 ? "#d97706" : "#dc2626"}">${score}/${pool.length}</div>
        <p class="quiz-meta" style="text-align:center">${Math.round(score / pool.length * 100)}%${wrong.length ? ` · 🎯 ${t("weakTitle")}: ${wrong.length}` : ""}</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn btn-color feat-btn" id="timedAgain">${t("again")}</button>
          <button class="btn btn-soft feat-btn" id="timedClose">${t("close")}</button>
        </div>`, "timed-card");
      body.querySelector("#timedAgain").onclick = openTimedPractice;
      body.querySelector("#timedClose").onclick = closeFeatModal;
    };
    const draw = () => {
      if (i >= pool.length) { finish(); return; }
      answered = false;
      const q = pool[i], s = subjById(q._sid);
      const body = openFeatModal(`
        <h3>⏱ ${t("timed")} <span class="quiz-timer" id="timedClock">⏱ ${fmtTime(left * 1000)}</span></h3>
        <div class="quiz-meta">${t("qOf")} ${i + 1} ${t("of")} ${pool.length} · ✓ ${score} · ${esc(sName(s))} · ${esc(q._ch)}</div>
        <div class="qbar"><i style="width:${i / pool.length * 100}%"></i></div>
        <div dir="ltr"><div class="quiz-q">${esc(q.q)}</div>
        ${q.options.map((o, oi) => `<button class="opt" data-timed-opt="${oi}">${"ABCD"[oi]}. ${esc(o)}</button>`).join("")}
        <div id="timedWhy"></div></div>
        <div class="btn-row" style="justify-content:flex-end;margin-top:8px">
          <button class="btn btn-color hidden" id="timedNext">${i === pool.length - 1 ? t("finish") : t("next")}</button>
        </div>`, "timed-card");
      body.querySelectorAll("[data-timed-opt]").forEach(btn => btn.onclick = () => {
        if (answered) return;
        answered = true;
        const pick = +btn.dataset.timedOpt, right = pick === q.answer;
        if (right) score++; else wrong.push(q);
        body.querySelectorAll("[data-timed-opt]").forEach(x => {
          x.disabled = true;
          if (+x.dataset.timedOpt === q.answer) x.classList.add("correct");
          else if (+x.dataset.timedOpt === pick) x.classList.add("wrong");
        });
        body.querySelector("#timedWhy").innerHTML =
          `<div class="why"><b>${right ? "✅ " + t("correct") : "❌ " + t("wrong")}</b><br>${rich(q.why || "")}</div>`;
        body.querySelector("#timedNext").classList.remove("hidden");
        playSound(right ? "correct" : "wrong");
      });
      body.querySelector("#timedNext").onclick = () => { i++; draw(); };
    };
    draw();
    stopTimed();
    timedTimer = setInterval(() => {
      left--;
      const el = document.getElementById("timedClock");
      if (el) el.textContent = "⏱ " + fmtTime(Math.max(0, left) * 1000);
      if (left <= 0) finish();
    }, 1000);
  }

  /* ---- oral simulator: الدكتور يسألك ---- */
  let oralTimer = null;
  function stopOralTimer() { if (oralTimer) { clearInterval(oralTimer); oralTimer = null; } }
  function openOral() {
    const pool = DATA.subjects.flatMap(s => s.chapters.flatMap(c => (c.important || []).map(q => ({ s, c, q }))));
    const draw = () => {
      stopOralTimer();
      const { s, c, q } = pool[Math.floor(Math.random() * pool.length)];
      let left = 60;
      const body = openFeatModal(`
        <h3>🎓 ${t("oral")}</h3>
        <p class="quiz-meta">${esc(sName(s))} · ${esc(chTitle(c))}</p>
        <div class="oral-card">
          <p class="oral-q" dir="ltr">${esc(q.q)}</p>
          <div class="oral-timer" id="oralTimer">⏱ ${left} ${t("seconds")} · ${t("thinkTime")}</div>
          <div id="oralAnswer"></div>
          <div class="btn-row oral-actions">
            <button class="btn btn-color feat-btn" id="oralReveal">${t("revealAnswer")}</button>
            <button class="btn btn-soft feat-btn" id="oralNext">${t("nextQuestion")}</button>
          </div>
        </div>`, "oral-card-modal");
      oralTimer = setInterval(() => {
        left--;
        const el = document.getElementById("oralTimer");
        if (el) el.textContent = left > 0 ? `⏱ ${left} ${t("seconds")} · ${t("thinkTime")}` : "⏱ " + t("timeUp");
        if (left <= 0) stopOralTimer();
      }, 1000);
      body.querySelector("#oralNext").onclick = draw;
      body.querySelector("#oralReveal").onclick = () => {
        stopOralTimer();
        body.querySelector("#oralAnswer").innerHTML = `
          <div class="oral-model" dir="ltr"><b>${t("answer")}:</b> ${rich(q.a)}</div>
          <p class="quiz-meta">${t("gradeHonest")}</p>
          <div class="btn-row oral-grade">
            <button class="btn btn-color feat-btn" data-oral-grade="know">✅ ${t("know")}</button>
            <button class="btn btn-soft feat-btn" data-oral-grade="half">🌓 ${t("halfKnow")}</button>
            <button class="btn btn-outline feat-btn" data-oral-grade="dont">❌ ${t("dontKnow")}</button>
          </div>`;
        body.querySelectorAll("[data-oral-grade]").forEach(b => b.onclick = () => {
          const g = b.dataset.oralGrade;
          if (g !== "know")
            srsAdd({ id: "oral:" + s.id + ":" + hashStr(q.q), kind: "oral", sid: s.id, cid: c.id, front: q.q, back: q.a });
          draw();
        });
      };
    };
    draw();
  }

  function maybeNotifyExam() {
    if (!prefs.notifyExam || !("Notification" in window) || Notification.permission !== "granted") return;
    const today = new Date(todayKey() + "T00:00:00");
    const upcoming = EXAM_ORDER.map(id => ({ s: subjById(id), d: EXAM_DATES[id] }))
      .filter(x => x.s && x.d)
      .map(x => ({ ...x, days: Math.round((new Date(x.d + "T00:00:00") - today) / 86400000) }))
      .filter(x => x.days >= 0 && x.days <= 2)
      .sort((a, b) => a.days - b.days);
    if (!upcoming.length) return;
    const n = upcoming[0];
    const flag = "notified:" + n.s.id + ":" + todayKey();
    if (store.get(flag, false)) return;
    store.set(flag, true);
    try {
      new Notification(t("nearestExam") + ": " + sName(n.s) + " (" + n.s.code + ")",
        { body: n.d + " · " + t("examAt") + " · " + (n.days === 0 ? t("examToday") : n.days + " " + t("daysLeft")) });
    } catch (e) {}
  }

  /* ---- init features ---- */
  applyPrefs();
  maybeNotifyExam();
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  function restoreState(st) {
    restoring = true; curRoute = JSON.stringify(st);
    try {
      const stage = document.getElementById("bookStage");
      if (st.v === "book" && subjById(st.sid)) {
        if (stage && bookState && bookState.sid === st.sid) {
          const s = subjById(st.sid);
          setView(s, { view: st.view, cid: st.cid, panel: st.panel });
          updateSpreadContent(s);
        } else {
          if (stage) stage.remove();
          document.body.style.overflow = "";
          openBook(st.sid, st.view === "chapter" ? st.cid : null, st.panel || null);
          if (st.view === "midterm" || st.view === "lectures") { const s = subjById(st.sid); setView(s, { view: st.view, cid: null }); updateSpreadContent(s); }
        }
      } else if (st.v === "page") {
        if (stage) stage.remove();
        document.body.style.overflow = ""; bookState = null;
        gotoMenu(st.page);
      } else {
        if (stage) stage.remove();
        document.body.style.overflow = "";
        renderHome();
      }
    } finally { restoring = false; }
  }
  window.addEventListener("popstate", e => restoreState(e.state || stateFromHash()));
  // Open straight from a clean shared link (or an old percent link, cleaned up).
  const initialState = stateFromHash();
  routeReplace(initialState);
  if (initialState.v === "home") renderHome();
  else restoreState(initialState);
})();
