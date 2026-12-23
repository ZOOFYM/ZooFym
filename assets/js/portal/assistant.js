/* Research assistant: questions answered from PubMed, and complete review articles.
   The AI and the PubMed search run in the Edge Function "research-assistant". Every reference shown here is built
   from PubMed's own record, and every cited claim is checked against the abstract of the paper it cites. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const YEAR = new Date().getFullYear();
  const LENGTHS = [["auto", "Auto (the assistant decides)"], ["brief", "Brief (2 to 4 sentences)"], ["standard", "Standard (1 to 3 paragraphs)"], ["detailed", "Detailed (structured, up to 800 words)"]];
  const LANGS = [["auto", "Same as my question"], ["en", "English"], ["ar", "Arabic"]];
  const SINCE = [["", "Any year"], [String(YEAR - 4), `Since ${YEAR - 4}`], [String(YEAR - 9), `Since ${YEAR - 9}`], [String(YEAR - 14), `Since ${YEAR - 14}`], [String(YEAR - 24), `Since ${YEAR - 24}`]];
  const REVIEW_SIZES = [
    { words: 1500, label: "Short", sub: "About 1,500 words, 4 sections", credits: 12 },
    { words: 3000, label: "Standard", sub: "About 3,000 words, 6 sections", credits: 16 },
    { words: 5000, label: "Long", sub: "About 5,000 words, 8 sections", credits: 20 }
  ];
  const EXAMPLES = [
    "How do African catfish tolerate low oxygen?",
    "What is known about metallothionein as a biomarker of heavy-metal pollution in fish?",
    "ما هي آليات مقاومة الطفيليات الخارجية في الأسماك؟",
    "Compare the effects of cadmium and lead on the liver histology of Nile tilapia."
  ];
  const DISCLAIMER = "This text was prepared by an AI assistant from PubMed titles and abstracts only. It has not been peer reviewed. Check every statement against the cited papers before you use it, and follow your journal's rules on AI-assisted writing.";

  /* ---------- state kept while the person moves around the portal ---------- */
  const S = {
    status: null, statusError: null, turns: [], seq: 0, history: null, listeners: new Set(),
    form: { length: "auto", lang: "auto", since: "", reviewsOnly: false, text: "" },
    review: { status: "idle", steps: [], doc: null, error: null, abort: null, started: 0, savedId: null,
      form: { topic: "", words: 3000, lang: "en", since: "", notes: "" }, decide: null }
  };
  const notify = () => S.listeners.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } });
  const spent = (left) => { if (S.status && typeof left === "number") { S.status.remaining = left; S.status.used = S.status.daily - left; notify(); } };

  /* ---------- small helpers ---------- */
  const pubmedUrl = (pmid) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
  const searchUrl = (term) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(term)}`;
  const isArabic = (s) => /[\u0600-\u06FF]/.test(s || "");
  const fileName = (s, ext) => ((String(s).replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 70)) || "Research assistant") + "." + ext;
  const when = (iso) => Z.dateTime(iso);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); Z.toast("Copied"); }
    catch {
      const t = h("textarea", { style: "position:fixed;opacity:0" }, text);
      document.body.append(t); t.select();
      try { document.execCommand("copy"); Z.toast("Copied"); } catch { Z.toast("Your browser did not allow copying.", "error"); }
      t.remove();
    }
  }
  function printNode(node) {
    const root = h("div", { id: "ai-print-root" });
    root.append(node.cloneNode(true));
    document.body.append(root);
    document.body.classList.add("ai-printing");
    let gone = false;
    const done = () => { if (gone) return; gone = true; document.body.classList.remove("ai-printing"); root.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 80);
    setTimeout(done, 5 * 60 * 1000);
  }

  /* ---------- text with citations: numbers by first appearance ---------- */
  function numbering(...texts) {
    return new Map(Z.md.order(...texts).map((p, i) => [p, i + 1]));
  }
  function inlineNodes(tokens, cx) {
    const root = [];
    const stack = [{ list: root }];
    const top = () => stack[stack.length - 1];
    const flag = (f) => {
      const note = ((cx.issues || [])[f.issue] || {}).note;
      return h("mark", { class: "ai-flag", tabindex: "0", title: note || "Check this claim against the cited abstract" }, f.list);
    };
    for (const t of tokens) {
      if (t.k === "text") top().list.push(document.createTextNode(t.s));
      else if (t.k === "b") top().list.push(h("strong", null, inlineNodes(t.c, cx)));
      else if (t.k === "i") top().list.push(h("em", null, inlineNodes(t.c, cx)));
      else if (t.k === "cite") {
        const nums = [...new Set(t.pmids.map((p) => cx.num.get(p)).filter(Boolean))].sort((x, y) => x - y);
        if (!nums.length) continue;
        const links = [];
        nums.forEach((n, i) => {
          if (i) links.push(", ");
          links.push(h("button", { type: "button", class: "cite-link", "aria-label": "Reference " + n, onclick: () => cx.goto(n) }, String(n)));
        });
        top().list.push(h("sup", { class: "cite" }, "[", links, "]"));
      } else if (t.k === "mark") {
        if (t.open) stack.push({ list: [], issue: t.i });
        else if (stack.length > 1) { const f = stack.pop(); top().list.push(flag(f)); }
      }
    }
    while (stack.length > 1) { const f = stack.pop(); top().list.push(flag(f)); }
    return root;
  }
  function blockNodes(md, cx) {
    const marked = cx.issues && cx.issues.length ? Z.md.markClaims(md, cx.issues) : { text: md, marked: [] };
    cx.marked = (cx.marked || []).concat(marked.text === md ? [] : marked.marked);
    const out = [];
    for (const b of Z.md.parse(marked.text)) {
      if (b.t === "h") out.push(h("h" + Math.min(5, b.level + (cx.hOffset || 0)), { dir: "auto" }, inlineNodes(b.inl, cx)));
      else if (b.t === "p") out.push(h("p", { dir: "auto" }, inlineNodes(b.inl, cx)));
      else out.push(h(b.t, { dir: "auto" }, b.items.map((it) => h("li", null, inlineNodes(it, cx)))));
    }
    return out;
  }

  /* ---------- the list of references ---------- */
  function refItem(ref, n) {
    const links = [];
    if (!ref.sample) {
      links.push(h("a", { href: pubmedUrl(ref.pmid), target: "_blank", rel: "noopener" }, "PubMed"));
      if (ref.doi) links.push(h("a", { href: "https://doi.org/" + ref.doi, target: "_blank", rel: "noopener" }, "DOI"));
      if (ref.pmc) links.push(h("a", { href: "https://pmc.ncbi.nlm.nih.gov/articles/" + ref.pmc + "/", target: "_blank", rel: "noopener" }, "Free full text"));
    }
    return h("li", { id: "ai-ref-" + n, value: n, class: "ai-ref" },
      h("span", { class: "ref-text" }, ref.citation), " ",
      ref.type && ref.type !== "Journal Article" && ref.type !== "Article" ? h("span", { class: "badge" }, ref.type) : null,
      links.length ? h("span", { class: "ref-links" }, links.flatMap((l, i) => (i ? [" · ", l] : [l]))) : null);
  }
  function refList(refs, num) {
    const items = [...num.entries()].filter(([p]) => refs[p]).map(([p, n]) => refItem(refs[p], n));
    return items.length ? h("ol", { class: "ai-refs" }, items) : null;
  }
  const goto = (root) => (n) => {
    const el = root.querySelector("#ai-ref-" + n);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  };

  /* ---------- plain text, Word ---------- */
  const numberedText = (md, num) => md.replace(/(?:\[@\d+\])+/g, (g) => {
    const nums = [...g.matchAll(/\[@(\d+)\]/g)].map((m) => num.get(m[1])).filter(Boolean);
    return nums.length ? " [" + Z.md.label(nums) + "]" : "";
  }).replace(/ +([.,;:])/g, "$1");
  function refTexts(refs, num) { return [...num.entries()].filter(([p]) => refs[p]).map(([p, n]) => `${n}. ${refs[p].citation}`); }
  function runsOf(tokens, num, style = {}) {
    const out = [];
    for (const t of tokens) {
      if (t.k === "text") out.push({ t: t.s, ...style });
      else if (t.k === "b") out.push(...runsOf(t.c, num, { ...style, b: true }));
      else if (t.k === "i") out.push(...runsOf(t.c, num, { ...style, i: true }));
      else if (t.k === "cite") { const n = t.pmids.map((p) => num.get(p)).filter(Boolean); if (n.length) out.push({ t: " [" + Z.md.label(n) + "]", ...style }); }
    }
    return out;
  }
  function wordBlocks(md, num) {
    const out = [];
    for (const b of Z.md.parse(md)) {
      if (b.t === "h") out.push({ type: b.level >= 4 ? "h3" : "h2", runs: runsOf(b.inl, num) });
      else if (b.t === "p") out.push({ type: "p", runs: runsOf(b.inl, num) });
      else b.items.forEach((it, i) => out.push({ type: "li", runs: [...(b.t === "ol" ? [{ t: i + 1 + ". " }] : []), ...runsOf(it, num)] }));
    }
    return out;
  }

  /* ---------- one answer ---------- */
  function searchedBox(searches, read) {
    if (!searches || !searches.length) return null;
    return h("details", { class: "ai-how" },
      h("summary", null, "How this was searched"),
      h("p", { class: "muted small" }, `PubMed was searched with ${plural(searches.length, "query", "queries")} and the assistant read ${plural(read, "abstract", "abstracts")}. Retracted papers and errata are left out, and only titles and abstracts are read.`),
      h("ul", { class: "ai-queries" }, searches.map((s) => h("li", null, h("code", null, s.query), " ",
        h("a", { href: searchUrl(s.query), target: "_blank", rel: "noopener" }, `${Number(s.count).toLocaleString("en-GB")} on PubMed`)))));
  }
  function issueList(issues, num) {
    if (!issues || !issues.length) return null;
    return h("div", { class: "ai-warn", role: "note" },
      h("strong", null, issues.length === 1 ? "1 claim may not be fully supported by the paper it cites." : `${issues.length} claims may not be fully supported by the papers they cite.`),
      " They are highlighted in the text. Open the reference and read the abstract before you rely on them.",
      h("ul", null, issues.map((i) => h("li", null, h("em", null, `\u201c${i.claim}\u2026\u201d`), " ", i.note || i.problem, num.get(i.pmid) ? ` (reference ${num.get(i.pmid)})` : ""))));
  }
  const checkLine = (d) => h("p", { class: "ai-check muted small" },
    d.checked == null ? "The citations could not be checked automatically this time. Read the abstracts of the references that matter."
      : !d.issues.length ? `Citation check: ${plural(d.checked, "cited claim", "cited claims")} compared with the abstracts, none flagged.`
      : `Citation check: ${plural(d.checked, "cited claim", "cited claims")} compared with the abstracts, ${d.issues.length} flagged.`,
    d.repaired ? " One round of corrections was made automatically." : "");

  function answerBody(d) {
    const root = h("div", { class: "ai-answer" });
    if (d.noRecords) return h("div", { class: "ai-answer" }, h("p", null, "PubMed returned no usable papers for this question."),
      h("p", { class: "muted" }, "Try different or fewer words, remove the year or review filter, or ask about one concept at a time. The assistant only answers from papers that PubMed holds with an abstract."), searchedBox(d.searches, 0));
    if (d.offTopic) return h("div", { class: "ai-answer" }, h("p", { dir: "auto" }, d.answer));
    const num = numbering(d.answer);
    const cx = { num, issues: d.issues || [], goto: goto(root), hOffset: 1 };
    root.append(h("div", { class: "ai-text" }, blockNodes(d.answer, cx)));
    if (d.notes && d.notes.length) root.append(h("p", { class: "ai-warn" }, d.notes.join(" ")));
    root.append(issueList(d.issues, num), checkLine({ checked: d.checked ?? null, issues: d.issues || [], repaired: d.repaired }));
    const refs = refList(d.refs || {}, num);
    if (refs) root.append(h("h4", { class: "ai-refs-title" }, "References (from PubMed)"), refs);
    root.append(searchedBox(d.searches, d.read));
    return root;
  }
  function answerText(prompt, d) {
    const num = numbering(d.answer);
    return [`Question: ${prompt}`, "", numberedText(d.answer, num), "", "References (PubMed)", ...refTexts(d.refs || {}, num)].join("\n");
  }
  function answerWord(prompt, d) {
    const num = numbering(d.answer);
    return [{ type: "title", text: prompt }, ...wordBlocks(d.answer, num),
      { type: "h1", text: "References" }, ...refTexts(d.refs || {}, num).map((t) => ({ type: "ref", text: t })),
      { type: "small", text: DISCLAIMER }];
  }
  function actions(node, { text, blocks, title }) {
    return h("div", { class: "ai-actions" },
      h("button", { type: "button", class: "btn btn-sm", onclick: () => copyText(text()) }, Z.icon("copy", 16), "Copy"),
      h("button", { type: "button", class: "btn btn-sm", onclick: () => download(Z.docx.blob(blocks()), fileName(title, "docx")) }, Z.icon("download", 16), "Word"),
      h("button", { type: "button", class: "btn btn-sm", onclick: () => printNode(node) }, Z.icon("print", 16), "Print or PDF"));
  }

  /* ---------- one review article ---------- */
  const T = {
    en: { abstract: "Abstract", keywords: "Keywords", search: "Literature search", refs: "References", note: "Note" },
    ar: { abstract: "الملخص", keywords: "الكلمات المفتاحية", search: "البحث في الأدبيات", refs: "المراجع", note: "ملاحظة" }
  };
  function methodsText(d, citedCount) {
    const read = (d.sections || []).reduce((n, s) => n + (s.read || 0), 0), queries = (d.searches || []).length;
    const since = d.since ? (d.lang === "ar" ? ` للأبحاث المنشورة منذ ${d.since}` : `, limited to papers published since ${d.since}`) : "";
    const date = new Intl.DateTimeFormat(d.lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(d.date));
    return d.lang === "ar"
      ? `تم البحث في قاعدة PubMed (المكتبة الوطنية الأمريكية للطب) بتاريخ ${date} باستخدام ${queries} استعلامات${since}، لكل قسم من أقسام المراجعة. قرأ المساعد الذكي ${read} ملخصاً (بعضها تكرر في أكثر من قسم) واستُشهد بـ ${citedCount} منها. استُبعدت الأبحاث المسحوبة والتصويبات، وقُرئت العناوين والملخصات فقط.`
      : `PubMed (US National Library of Medicine) was searched on ${date} with ${plural(queries, "query", "queries")}, in sets for each section of this review${since}. The AI assistant read ${plural(read, "abstract", "abstracts")} (some appear in more than one section) and cited ${citedCount} of them. Retracted papers and errata were excluded. Only titles and abstracts were read.`;
  }
  function reviewDoc(d) {
    const L = T[d.lang === "ar" ? "ar" : "en"];
    const root = h("article", { class: "ai-doc", lang: d.lang === "ar" ? "ar" : "en" });
    const num = numbering(...d.sections.map((s) => s.markdown));
    const go = goto(root);
    const allIssues = d.sections.flatMap((s) => (s.issues || []).map((i) => ({ ...i })));
    root.append(h("h1", { dir: "auto" }, d.title));
    if (d.keywords && d.keywords.length) root.append(h("p", { class: "ai-keywords", dir: "auto" }, h("strong", null, L.keywords + ": "), d.keywords.join(d.lang === "ar" ? "، " : ", ")));
    if (d.abstract) root.append(h("section", { class: "ai-abstract" }, h("h2", { dir: "auto" }, L.abstract), ...blockNodes(d.abstract, { num, goto: go, hOffset: 0 })));
    for (const s of d.sections) {
      const cx = { num, issues: s.issues || [], goto: go, hOffset: 0 };
      root.append(h("section", null, h("h2", { dir: "auto" }, s.heading), s.markdown ? blockNodes(s.markdown, cx) : h("p", { class: "muted" }, "No PubMed papers were found for this section, so nothing was written.")));
    }
    root.append(h("section", null, h("h2", { dir: "auto" }, L.search), h("p", { dir: "auto" }, methodsText(d, num.size))));
    const refs = refList(d.refs || {}, num);
    if (refs) root.append(h("section", null, h("h2", { dir: "auto" }, L.refs), refs));
    root.append(h("p", { class: "ai-disclaimer" }, DISCLAIMER));
    root.__issues = allIssues;
    return root;
  }
  function reviewIssues(d) {
    const num = numbering(...d.sections.map((s) => s.markdown));
    const all = d.sections.flatMap((s) => (s.issues || []).map((i) => ({ ...i, section: s.heading })));
    if (!all.length) return null;
    return h("div", { class: "ai-warn", role: "note" },
      h("strong", null, all.length === 1 ? "1 claim may not be fully supported by the paper it cites." : `${all.length} claims may not be fully supported by the papers they cite.`),
      " They are highlighted in the text. Open the reference and read the abstract before you rely on them.",
      h("ul", null, all.map((i) => h("li", null, h("strong", null, i.section + ": "), h("em", null, `\u201c${i.claim}\u2026\u201d`), " ", i.note || i.problem, num.get(i.pmid) ? ` (reference ${num.get(i.pmid)})` : ""))));
  }
  function reviewText(d) {
    const L = T[d.lang === "ar" ? "ar" : "en"], num = numbering(...d.sections.map((s) => s.markdown));
    return [d.title, "", d.keywords && d.keywords.length ? `${L.keywords}: ${d.keywords.join(", ")}` : "", "", d.abstract ? `${L.abstract}\n${d.abstract.replace(/\*\*/g, "")}\n` : "",
      ...d.sections.map((s) => `${s.heading}\n\n${numberedText(s.markdown || "", num).replace(/^#+\s*/gm, "").replace(/\*\*/g, "").replace(/\*/g, "")}\n`),
      `${L.search}\n${methodsText(d, num.size)}\n`, L.refs, ...refTexts(d.refs || {}, num), "", DISCLAIMER].join("\n");
  }
  function reviewWord(d) {
    const L = T[d.lang === "ar" ? "ar" : "en"], num = numbering(...d.sections.map((s) => s.markdown));
    const out = [{ type: "title", text: d.title }];
    if (d.keywords && d.keywords.length) out.push({ type: "p", runs: [{ t: L.keywords + ": ", b: true }, { t: d.keywords.join(d.lang === "ar" ? "، " : ", ") }] });
    if (d.abstract) out.push({ type: "h1", text: L.abstract }, ...wordBlocks(d.abstract, num));
    for (const s of d.sections) out.push({ type: "h1", text: s.heading }, ...wordBlocks(s.markdown || "", num));
    out.push({ type: "h1", text: L.search }, { type: "p", text: methodsText(d, num.size) }, { type: "h1", text: L.refs },
      ...refTexts(d.refs || {}, num).map((t) => ({ type: "ref", text: t })), { type: "small", text: DISCLAIMER });
    return out;
  }

  /* ---------- talking to the function ---------- */
  const FATAL = new Set(["signin", "staff_only", "limit", "not_configured", "not_installed", "ai_key", "ai_billing", "ai_quota", "ai_model", "too_big", "bad_action"]);
  const aborted = (e) => e && (e.name === "AbortError" || e.code === "aborted");
  async function call(api, action, body, signal) {
    const out = await api.aiCall(action, body, { signal });
    if (typeof out.remaining === "number") spent(out.remaining);
    return out;
  }
  async function loadStatus(api) {
    try { S.status = await api.aiCall("status", {}); S.statusError = null; }
    catch (e) { S.status = null; S.statusError = e; }
    notify();
  }
  const plainAnswer = (md) => String(md || "").replace(/\[@\d+\]/g, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

  /* ---------- asking ---------- */
  async function sendQuestion(api) {
    const f = S.form, q = f.text.trim();
    if (q.length < 4) { Z.toast("Write your question first.", "error"); return; }
    const history = S.turns.filter((t) => t.state === "done" && t.data && t.data.answer && !t.data.offTopic).slice(-3)
      .map((t) => ({ q: t.q, a: plainAnswer(t.data.answer).slice(0, 1500) }));
    const turn = { id: ++S.seq, q, opts: { length: f.length, lang: f.lang, since: f.since, reviewsOnly: f.reviewsOnly }, state: "loading", started: Date.now(), abort: new AbortController() };
    S.turns.push(turn); f.text = ""; notify();
    try {
      const data = await call(api, "ask", { question: q, length: f.length, lang: f.lang, since: f.since ? Number(f.since) : undefined, reviewsOnly: f.reviewsOnly, history }, turn.abort.signal);
      turn.data = data; turn.state = "done";
      if (data.answer && !data.offTopic && !data.noRecords) {
        try { const saved = await api.aiSave({ kind: "answer", title: q.slice(0, 140), prompt: q, body: { ...data, opts: turn.opts } }); turn.saved = saved && saved.id; S.history = null; }
        catch (e) { console.warn("History not saved", e); turn.saveError = Z.errorText(e); }
      }
    } catch (e) {
      if (aborted(e)) { S.turns = S.turns.filter((t) => t !== turn); }
      else { turn.state = "error"; turn.error = e; if (e.code === "limit" || e.code === "not_configured") loadStatus(api); }
    }
    notify();
  }

  function turnNode(t, api) {
    if (t.node && t.state === t.nodeState) return t.node;
    const bubble = h("div", { class: "ai-q", dir: "auto" }, t.q);
    const card = h("div", { class: "ai-card" });
    if (t.state === "loading") {
      const sec = h("span", { class: "ai-secs" }, "0 s");
      const tick = setInterval(() => { if (!sec.isConnected && t.state !== "loading") clearInterval(tick); sec.textContent = Math.round((Date.now() - t.started) / 1000) + " s"; }, 1000);
      card.append(h("div", { class: "ai-working", role: "status" }, h("span", { class: "ai-spin", "aria-hidden": "true" }),
        h("div", null, h("strong", null, "Searching PubMed and checking every citation"),
          h("p", { class: "muted small" }, "This usually takes 20 to 60 seconds. ", sec))),
        h("button", { type: "button", class: "btn btn-sm", onclick: () => t.abort.abort() }, Z.icon("stop", 16), "Stop"));
    } else if (t.state === "error") {
      card.append(h("div", { class: "ai-error", role: "alert" }, h("strong", null, Z.errorText(t.error)),
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-sm", onclick: () => { S.form.text = t.q; Object.assign(S.form, t.opts); S.turns = S.turns.filter((x) => x !== t); notify(); } }, "Edit and try again"))));
    } else {
      const d = t.data, body = answerBody(d);
      card.append(body);
      if (d.answer && !d.offTopic && !d.noRecords) {
        card.append(actions(body, { text: () => answerText(t.q, d), blocks: () => answerWord(t.q, d), title: t.q }));
        if (t.saveError) card.append(h("p", { class: "muted small" }, "This answer could not be saved to your history: " + t.saveError));
      }
    }
    t.node = h("div", { class: "ai-turn" }, bubble, card); t.nodeState = t.state;
    return t.node;
  }

  function askPanel(ctx, redrawFns) {
    const { api } = ctx, f = S.form;
    const thread = h("div", { class: "ai-thread", "aria-live": "polite" });
    const text = h("textarea", { id: "ai-question", rows: 3, maxlength: 1500, placeholder: "Ask a scientific question, for example: How do African catfish cope with low oxygen?", dir: "auto", "aria-label": "Your question",
      oninput: () => { f.text = text.value; }, onkeydown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); send(); } } });
    text.value = f.text;
    const length = Z.select(LENGTHS, f.length, { onchange: () => { f.length = length.value; cost(); } });
    const lang = Z.select(LANGS, f.lang, { onchange: () => { f.lang = lang.value; } });
    const since = Z.select(SINCE, f.since, { onchange: () => { f.since = since.value; } });
    const reviews = h("input", { type: "checkbox", onchange: () => { f.reviewsOnly = reviews.checked; } });
    reviews.checked = f.reviewsOnly;
    const costNote = h("span", { class: "muted small" });
    const button = h("button", { type: "button", class: "btn btn-primary", onclick: send }, Z.icon("send", 16), "Ask");
    const cost = () => { costNote.textContent = f.length === "detailed" ? "Costs 2 credits" : "Costs 1 credit"; };
    cost();
    function send() {
      if (S.turns.some((t) => t.state === "loading")) { Z.toast("Wait for the current answer, or stop it first."); return; }
      f.text = text.value; sendQuestion(api).catch(console.error);
    }
    const examples = h("div", { class: "ai-examples" }, h("p", { class: "muted" }, "Try one of these, or write your own:"),
      h("div", { class: "chips" }, EXAMPLES.map((x) => h("button", { type: "button", class: "chip", dir: "auto", onclick: () => { text.value = f.text = x; text.focus(); } }, x))));

    function drawThread() {
      Z.clear(thread);
      if (!S.turns.length) thread.append(examples);
      S.turns.forEach((t) => thread.append(turnNode(t, api)));
      button.disabled = S.turns.some((t) => t.state === "loading");
    }
    redrawFns.push(() => {
      const last = thread.lastElementChild;
      const before = S.turns.length;
      drawThread();
      if (S.turns.length && S.turns.length >= before && thread.lastElementChild !== last) thread.lastElementChild.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    drawThread();

    return h("div", { class: "ai-ask" }, thread,
      h("div", { class: "ai-composer panel" }, text,
        h("div", { class: "ai-options" },
          Z.field("Length", length), Z.field("Language", lang), Z.field("Published", since),
          h("label", { class: "check" }, reviews, "Review articles only")),
        h("div", { class: "actions ai-send" }, button, costNote,
          S.turns.length ? h("button", { type: "button", class: "btn btn-sm btn-quiet", onclick: () => { if (S.turns.some((t) => t.state === "loading")) return; S.turns = []; notify(); } }, "Clear conversation") : null)));
  }

  /* ---------- writing a review ---------- */
  const sizeOf = (w) => REVIEW_SIZES.find((x) => x.words === Number(w)) || REVIEW_SIZES[1];
  const stepIcon = { wait: "clock", run: "flask", done: "check", skip: "close", fail: "close" };

  function finishReview(R, extra = {}) {
    const done = R.steps.filter((s) => s.kind === "section" && s.out && s.out.markdown);
    const refs = {};
    done.forEach((s) => Object.assign(refs, s.out.refs || {}));
    R.doc = {
      title: R.plan.title, keywords: R.plan.keywords, lang: R.plan.lang, since: R.form.since || "", date: new Date().toISOString(), words: R.plan.words,
      abstract: R.abstract || "", refs, partial: extra.partial || null,
      sections: R.steps.filter((s) => s.kind === "section").map((s) => ({ heading: s.label, markdown: (s.out && s.out.markdown) || "", issues: (s.out && s.out.issues) || [], read: (s.out && s.out.read) || 0, skipped: s.state === "skip" })),
      searches: R.steps.flatMap((s) => (s.out && s.out.searches) || [])
    };
    R.doc.sections = R.doc.sections.filter((s) => s.markdown || !s.skipped);
  }

  async function saveReview(api, R, topic) {
    try {
      const saved = await api.aiSave({ kind: "review", title: R.doc.title.slice(0, 160), prompt: topic, body: R.doc });
      R.savedId = saved && saved.id; S.history = null;
    } catch (e) { console.warn("History not saved", e); R.saveError = Z.errorText(e); }
  }

  async function runReview(api) {
    const R = S.review, f = { ...R.form };
    R.status = "running"; R.doc = null; R.error = null; R.plan = null; R.abstract = ""; R.savedId = null; R.started = Date.now();
    R.abort = new AbortController(); R.steps = [{ id: "plan", kind: "plan", label: "Planning the outline", state: "run" }];
    notify();
    const signal = R.abort.signal;
    try {
      const plan = await call(api, "review_plan", { topic: f.topic, words: f.words, lang: f.lang, notes: f.notes }, signal);
      R.plan = plan; R.steps[0].state = "done"; R.steps[0].label = "Outline ready: " + plan.sections.length + " sections";
      plan.sections.forEach((s) => R.steps.push({ id: s.id, kind: "section", label: s.heading, state: "wait", section: s }));
      R.steps.push({ id: "abstract", kind: "abstract", label: "Abstract", state: "wait" });
      notify();

      const cited = new Set();
      let fatal = null;
      for (const st of R.steps.filter((s) => s.kind === "section")) {
        if (fatal) break;
        st.state = "run"; notify();
        for (;;) {
          try {
            const previous = st.section.kind === "conclusion" ? R.steps.filter((s) => s.out && s.out.markdown).map((s) => "## " + s.label + "\n" + s.out.markdown.replace(/\[@\d+\]/g, "")).join("\n\n") : "";
            const reuse = st.section.kind === "conclusion" ? [...cited] : [];
            st.out = await call(api, "review_section", {
              section: st.section, title: plan.title, topic: f.topic, lang: f.lang, since: f.since ? Number(f.since) : undefined,
              outline: plan.sections.map((s) => ({ heading: s.heading, brief: s.brief })), previous, reuse
            }, signal);
            for (const m of (st.out.markdown || "").matchAll(/\[@(\d+)\]/g)) cited.add(m[1]);
            st.state = st.out.markdown ? "done" : "skip";
            if (!st.out.markdown) st.note = "PubMed returned no usable papers for this section.";
            break;
          } catch (e) {
            if (aborted(e)) throw e;
            if (FATAL.has(e.code)) { st.state = "fail"; st.error = Z.errorText(e); fatal = e; break; }
            st.state = "fail"; st.error = Z.errorText(e); notify();
            const choice = await new Promise((resolve) => { R.decide = resolve; signal.addEventListener("abort", () => resolve("stop"), { once: true }); notify(); });
            R.decide = null;
            if (choice === "stop") throw Object.assign(new Error("Stopped"), { code: "aborted" });
            if (choice === "skip") { st.state = "skip"; st.note = "Skipped after an error."; break; }
            st.state = "run"; st.error = null; notify();
          }
        }
        notify();
      }
      const written = R.steps.filter((s) => s.kind === "section" && s.out && s.out.markdown);
      if (!written.length) throw fatal || new Error("No section could be written. Try again with different words for the topic.");
      const abs = R.steps.find((s) => s.kind === "abstract");
      if (!fatal) {
        abs.state = "run"; notify();
        try {
          const text = written.map((s) => s.out.markdown.replace(/\[@\d+\]/g, "")).join("\n\n");
          const out = await call(api, "review_abstract", { title: plan.title, text }, signal);
          R.abstract = out.abstract; if (out.keywords && out.keywords.length) R.plan.keywords = out.keywords;
          abs.state = "done";
        } catch (e) { if (aborted(e)) throw e; abs.state = "skip"; abs.note = "The abstract could not be written. You can write it from the text."; }
      } else { abs.state = "skip"; abs.note = "Not written."; }
      finishReview(R, { partial: fatal ? Z.errorText(fatal) : null });
      R.status = fatal ? "partial" : "done";
      notify();
      await saveReview(api, R, f.topic);
    } catch (e) {
      if (aborted(e)) {
        R.status = R.steps.some((s) => s.out && s.out.markdown) ? "partial" : "idle";
        if (R.status === "partial") { finishReview(R, { partial: "You stopped the review before it was finished." }); R.decide = null; notify(); await saveReview(api, R, f.topic); }
      } else { R.status = "error"; R.error = e; }
    }
    R.decide = null; notify();
    loadStatus(api).catch(() => {});
  }

  function reviewPanel(ctx, redrawFns) {
    const { api } = ctx, R = S.review, f = R.form;
    const box = h("div", { class: "ai-review" });

    function formView() {
      const topic = h("textarea", { rows: 3, maxlength: 400, dir: "auto", placeholder: "For example: Heavy-metal toxicity and oxidative stress in Nile tilapia (Oreochromis niloticus)", oninput: () => { f.topic = topic.value; update(); } });
      topic.value = f.topic;
      const notes = h("textarea", { rows: 2, maxlength: 600, dir: "auto", placeholder: "Optional: an angle to take, subtopics to include, or species to focus on", oninput: () => { f.notes = notes.value; } });
      notes.value = f.notes;
      const lang = Z.select([["en", "English"], ["ar", "Arabic"]], f.lang, { onchange: () => { f.lang = lang.value; } });
      const since = Z.select(SINCE, f.since, { onchange: () => { f.since = since.value; } });
      const sizes = h("div", { class: "ai-sizes", role: "radiogroup", "aria-label": "Length of the review" }, REVIEW_SIZES.map((s) => {
        const input = h("input", { type: "radio", name: "ai-size", value: s.words, onchange: () => { f.words = s.words; update(); } });
        input.checked = f.words === s.words;
        return h("label", { class: "ai-size" }, input, h("strong", null, s.label), h("span", null, s.sub), h("span", { class: "muted small" }, s.credits + " credits"));
      }));
      const start = h("button", { type: "button", class: "btn btn-primary", onclick: () => { if (f.topic.trim().length < 6) { Z.toast("Describe the topic of the review first.", "error"); topic.focus(); return; } runReview(api).catch(console.error); } }, Z.icon("flask", 16), "Write the review");
      const note = h("p", { class: "muted small" });
      function update() {
        const s = sizeOf(f.words), left = S.status ? S.status.remaining : null;
        note.textContent = `This review will use about ${s.credits} of your daily credits and takes roughly ${s.words === 1500 ? "3 to 5" : s.words === 3000 ? "6 to 10" : "10 to 15"} minutes. Keep this page open while it runs.` +
          (left !== null && left < s.credits ? ` You have ${left} left today, so the review may stop part-way and keep what was written.` : "");
      }
      update();
      return h("div", { class: "panel ai-form" },
        h("h2", null, "Write a review article"),
        h("p", { class: "muted" }, "The assistant plans an outline, searches PubMed for each section, writes it only from the papers it found, checks every citation against the abstract, and ends with a numbered reference list."),
        Z.field("Topic of the review", topic), sizes,
        h("div", { class: "form-grid" }, Z.field("Language", lang), Z.field("Published", since)),
        Z.field("Notes for the assistant", notes), note, h("div", { class: "actions" }, start));
    }

    function progressView() {
      const total = R.steps.length, doneN = R.steps.filter((s) => ["done", "skip"].includes(s.state)).length;
      const sec = h("span", null, "");
      const upd = () => { const s = Math.round((Date.now() - R.started) / 1000); sec.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
      upd(); const tick = setInterval(() => { if (!sec.isConnected) clearInterval(tick); else upd(); }, 1000);
      const failed = R.steps.find((s) => s.state === "fail" && R.decide);
      return h("div", { class: "panel ai-progress", role: "status" },
        h("h2", null, R.plan ? R.plan.title : "Preparing the review"),
        h("p", { class: "muted" }, "Time so far ", sec, ". Please keep this page open."),
        h("progress", { max: Math.max(total, 4), value: doneN, "aria-label": "Progress" }),
        h("ol", { class: "ai-steps" }, R.steps.map((s) => h("li", { class: "step-" + s.state },
          h("span", { class: "step-icon" }, Z.icon(stepIcon[s.state] || "clock", 16)),
          h("span", { class: "step-label", dir: "auto" }, s.label),
          s.state === "run" ? h("span", { class: "ai-spin small", "aria-hidden": "true" }) : null,
          s.note ? h("small", { class: "muted" }, s.note) : null,
          s.error ? h("small", { class: "step-error" }, s.error) : null))),
        failed ? h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-primary", onclick: () => R.decide && R.decide("retry") }, "Try this section again"),
          h("button", { type: "button", class: "btn", onclick: () => R.decide && R.decide("skip") }, "Skip it and continue")) : null,
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-sm", onclick: () => { if (window.confirm("Stop writing the review? Sections already written are kept.")) { R.abort.abort(); } } }, Z.icon("stop", 16), "Stop")));
    }

    function doneView() {
      const d = R.doc, doc = reviewDoc(d);
      const again = h("button", { type: "button", class: "btn btn-sm", onclick: () => { R.status = "idle"; R.doc = null; R.steps = []; notify(); } }, "Write another review");
      return h("div", null,
        d.partial ? h("div", { class: "ai-warn", role: "note" }, h("strong", null, "This draft is incomplete. "), d.partial, " Sections that were not written are missing, and there is no conclusion unless it appears below. Your credits renew at midnight (Cairo time), so you can write the rest then.") : null,
        reviewIssues(d),
        h("div", { class: "ai-actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => copyText(reviewText(d)) }, Z.icon("copy", 16), "Copy"),
          h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => download(Z.docx.blob(reviewWord(d)), fileName(d.title, "docx")) }, Z.icon("download", 16), "Download Word"),
          h("button", { type: "button", class: "btn btn-sm", onclick: () => printNode(doc) }, Z.icon("print", 16), "Print or PDF"), again),
        R.saveError ? h("p", { class: "muted small" }, "This review could not be saved to your history: " + R.saveError) : h("p", { class: "muted small" }, "Saved to your History."),
        doc);
    }

    function errorView() {
      return h("div", { class: "panel" }, h("div", { class: "ai-error", role: "alert" }, h("strong", null, Z.errorText(R.error))),
        h("div", { class: "actions" }, h("button", { type: "button", class: "btn", onclick: () => { R.status = "idle"; notify(); } }, "Back to the form")));
    }

    const draw = () => {
      Z.clear(box);
      box.append(R.status === "running" ? progressView() : R.status === "done" || R.status === "partial" ? doneView() : R.status === "error" ? errorView() : formView());
    };
    redrawFns.push(() => { if (box.__stamp !== keyOf()) { box.__stamp = keyOf(); draw(); } else if (R.status === "running") draw(); });
    const keyOf = () => [R.status, R.steps.length, R.steps.map((s) => s.state).join(""), R.decide ? 1 : 0, R.savedId || "", R.saveError || ""].join("|");
    box.__stamp = keyOf(); draw();
    return box;
  }

  /* ---------- history ---------- */
  function historyPanel(ctx, redrawFns) {
    const { api } = ctx;
    const box = h("div", { class: "ai-history" });
    let openItem = null, failed = null;

    async function draw() {
      Z.clear(box);
      if (openItem) return drawOpen();
      if (S.history === null) {
        box.append(h("p", { class: "muted", role: "status" }, "Loading your history\u2026"));
        try { S.history = await api.aiList(); failed = null; } catch (e) { failed = e; }
        Z.clear(box);
      }
      if (failed) { box.append(Z.empty(Z.errorText(failed), h("button", { type: "button", class: "btn btn-sm", onclick: () => { S.history = null; failed = null; draw(); } }, "Try again"))); return; }
      if (!S.history.length) { box.append(Z.empty("Your answers and reviews are saved here automatically. Only you can see them.")); return; }
      box.append(h("ul", { class: "list ai-list" }, S.history.map((it) => h("li", null,
        h("span", { class: "ai-kind" }, Z.icon(it.kind === "review" ? "paper" : "search", 18)),
        h("div", { class: "grow" }, h("button", { type: "button", class: "link-btn", dir: "auto", onclick: () => open(it.id) }, it.title),
          h("div", { class: "muted small" }, (it.kind === "review" ? "Review article" : "Answer") + " \u00b7 " + when(it.created_at))),
        h("button", { type: "button", class: "icon-btn", "aria-label": "Delete " + it.title, onclick: () => remove(it) }, Z.icon("trash", 18))))));
      if (S.history.length >= 300) box.append(h("p", { class: "muted small" }, "Your history is full (300 items). Delete some to save new ones."));
    }
    async function open(id) {
      try { openItem = await api.aiGet(id); } catch (e) { Z.toast(Z.errorText(e), "error"); return; }
      draw();
    }
    function drawOpen() {
      const it = openItem, d = it.body || {};
      box.append(h("button", { type: "button", class: "btn btn-sm", onclick: () => { openItem = null; draw(); } }, Z.icon("back", 16), "Back to history"));
      if (it.kind === "review") {
        const doc = reviewDoc(d);
        box.append(reviewIssues(d), h("div", { class: "ai-actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => copyText(reviewText(d)) }, Z.icon("copy", 16), "Copy"),
          h("button", { type: "button", class: "btn btn-sm", onclick: () => download(Z.docx.blob(reviewWord(d)), fileName(d.title, "docx")) }, Z.icon("download", 16), "Download Word"),
          h("button", { type: "button", class: "btn btn-sm", onclick: () => printNode(doc) }, Z.icon("print", 16), "Print or PDF")), doc);
      } else {
        const body = answerBody(d);
        box.append(h("div", { class: "ai-q", dir: "auto" }, it.prompt), h("div", { class: "ai-card" }, body,
          d.answer ? actions(body, { text: () => answerText(it.prompt, d), blocks: () => answerWord(it.prompt, d), title: it.prompt }) : null));
      }
      window.scrollTo(0, 0);
    }
    async function remove(it) {
      if (!window.confirm(`Delete "${it.title}" from your history?`)) return;
      try { await api.aiDelete(it.id); S.history = (S.history || []).filter((x) => x.id !== it.id); Z.toast("Deleted"); draw(); } catch (e) { Z.toast(Z.errorText(e), "error"); }
    }
    redrawFns.push(() => { if (S.history === null && !openItem && box.isConnected && !box.hidden) draw(); });
    box.__show = () => { if (!openItem || S.history === null) draw(); };
    return box;
  }

  /* ---------- the page ---------- */
  const TABS = [["ask", "Ask a question"], ["review", "Write a review"], ["history", "History"]];
  const view = async (page, ctx) => {
    const { api, me } = ctx;
    if (!S.status) await loadStatus(api); else loadStatus(api).catch(() => {});

    const pill = h("div", { class: "ai-credits", role: "status" });
    const banner = h("div");
    const redrawFns = [];
    const panels = { ask: askPanel(ctx, redrawFns), review: reviewPanel(ctx, redrawFns), history: historyPanel(ctx, redrawFns) };
    const startTab = TABS.some(([k]) => k === ctx.arg) ? ctx.arg : S.tab || "ask";
    const tabButtons = {};
    function show(key) {
      S.tab = key;
      for (const [k] of TABS) { panels[k].hidden = k !== key; tabButtons[k].setAttribute("aria-selected", String(k === key)); tabButtons[k].tabIndex = k === key ? 0 : -1; }
      if (key === "history" && panels.history.__show) panels.history.__show();
    }
    const tabs = h("div", { class: "tabs", role: "tablist", "aria-label": "Research assistant" }, TABS.map(([k, label]) => {
      const b = h("button", { type: "button", role: "tab", id: "ai-tab-" + k, "aria-controls": "ai-panel-" + k, onclick: () => show(k),
        onkeydown: (e) => { const i = TABS.findIndex(([x]) => x === k), j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1; if (j >= 0 && j < TABS.length) { e.preventDefault(); show(TABS[j][0]); tabButtons[TABS[j][0]].focus(); } } }, label);
      tabButtons[k] = b; return b;
    }));
    for (const [k] of TABS) { panels[k].setAttribute("role", "tabpanel"); panels[k].id = "ai-panel-" + k; panels[k].setAttribute("aria-labelledby", "ai-tab-" + k); }

    function drawHead() {
      const st = S.status;
      Z.clear(pill);
      if (st) {
        pill.append(Z.icon("flask", 16), h("span", null, h("strong", null, st.remaining), ` of ${st.daily} credits left today`));
        pill.classList.toggle("low", st.remaining < 5);
        pill.title = "Credits renew at midnight, Cairo time. A short answer costs 1, a detailed answer 2, a full review 12 to 20.";
      }
      pill.hidden = !st;
      Z.clear(banner);
      const isAdmin = me.role === "admin";
      if (S.statusError) {
        const missing = S.statusError.code === "not_installed";
        banner.append(h("div", { class: "ai-warn", role: "alert" }, h("strong", null, missing ? "The research assistant is not installed on the server yet. " : Z.errorText(S.statusError) + " "),
          missing ? (isAdmin ? "Deploy the Edge Function named research-assistant to the Supabase project (see the README), then reload this page." : "Please tell the site administrator.") : null,
          h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-sm", onclick: () => loadStatus(api) }, "Check again"))));
      } else if (st && !st.configured) {
        banner.append(h("div", { class: "ai-warn", role: "alert" }, h("strong", null, "The AI part is not switched on yet. "),
          isAdmin ? h("span", null, "To switch it on: create a free API key in Google AI Studio (aistudio.google.com), then in Supabase open Edge Functions, Secrets, and add a secret named GEMINI_API_KEY with that key. (A Claude key also works: name the secret ANTHROPIC_API_KEY.) Reload this page afterwards. Never paste the key into the website or into a chat.")
            : "Please ask the site administrator to switch it on. Until then questions cannot be answered."));
      }
    }
    function refresh() { drawHead(); redrawFns.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } }); }
    S.listeners.add(refresh);
    ctx.onLeave(() => S.listeners.delete(refresh));

    const about = h("details", { class: "ai-about" }, h("summary", null, "How the assistant works, and its limits"),
      h("ul", null,
        h("li", null, "Every answer starts with a PubMed search. The assistant writes only from the papers it found, and each reference is copied from PubMed's own record, so it cannot invent a paper."),
        h("li", null, "After writing, a second pass compares each cited statement with the abstract it cites. Statements that may not be supported are highlighted for you."),
        h("li", null, "It reads titles and abstracts only, not full texts. Details that appear only in a paper's methods, tables or figures can be missed."),
        h("li", null, "Retracted papers, corrections and records without an abstract are left out."),
        h("li", null, "Your question and the abstracts it finds are sent to an outside AI service to write the answer. Do not type unpublished results, patient data or anything confidential."),
        h("li", null, "It is a drafting aid. Read the key papers yourself, and follow your journal's rules on AI-assisted writing before you submit anything.")));

    page.append(h("div", { class: "ai-head" }, h("div", null, h("h1", null, "Research assistant"),
      h("p", { class: "muted" }, "Ask a scientific question or write a complete review article. Answers are built from papers on PubMed, with a numbered reference list you can open.")), pill),
      banner, tabs, panels.ask, panels.review, panels.history, about);
    drawHead(); show(startTab);
  };

  Z.views.instructor.assistant = view;
  Z.views.admin.assistant = view;
})();
