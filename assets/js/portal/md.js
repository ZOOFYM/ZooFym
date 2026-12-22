/* A small, safe Markdown reader for the research assistant: headings, lists, paragraphs, bold, italic,
   citation markers [@PMID] and highlight marks. It returns a tree; nothing here builds HTML from text. */
(function () {
  const Z = window.Zoo;

  /* inline text -> tokens */
  const INLINE_SOURCE = "(\\[@\\d+\\](?:\\s*\\[@\\d+\\])*)|\\*\\*([^*]+?)\\*\\*|\\*([^*\\s][^*]*?)\\*|\\u0001(\\d+)\\u0002|\\u0003";
  function inline(src) {
    const out = [];
    const INLINE = new RegExp(INLINE_SOURCE, "g");   // a fresh one each time: the function calls itself
    let last = 0, m;
    while ((m = INLINE.exec(src))) {
      if (m.index > last) out.push({ k: "text", s: src.slice(last, m.index) });
      if (m[1]) out.push({ k: "cite", pmids: [...m[1].matchAll(/\[@(\d+)\]/g)].map((x) => x[1]) });
      else if (m[2]) out.push({ k: "b", c: inline(m[2]) });
      else if (m[3]) out.push({ k: "i", c: inline(m[3]) });
      else if (m[4]) out.push({ k: "mark", open: true, i: Number(m[4]) });
      else out.push({ k: "mark", open: false });
      last = INLINE.lastIndex;
    }
    if (last < src.length) out.push({ k: "text", s: src.slice(last) });
    return out;
  }

  /* markdown -> blocks */
  function parse(md) {
    const blocks = [];
    let para = [], list = null;
    const flushPara = () => { if (para.length) { blocks.push({ t: "p", inl: inline(para.join(" ")) }); para = []; } };
    const flushList = () => { if (list) { blocks.push(list); list = null; } };
    for (const raw of String(md || "").replace(/\r/g, "").split("\n")) {
      const line = raw.trimEnd();
      let m;
      if (!line.trim()) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^\s*(#{1,4})\s+(.*)$/))) { flushPara(); flushList(); blocks.push({ t: "h", level: m[1].length, inl: inline(m[2]) }); continue; }
      if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) {
        flushPara();
        if (!list || list.t !== "ul") { flushList(); list = { t: "ul", items: [] }; }
        list.items.push(inline(m[1])); continue;
      }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
        flushPara();
        if (!list || list.t !== "ol") { flushList(); list = { t: "ol", items: [] }; }
        list.items.push(inline(m[1])); continue;
      }
      flushList();
      para.push(line.trim());
    }
    flushPara(); flushList();
    return blocks;
  }

  /* every pmid cited in the text, in order of first appearance */
  const order = (...texts) => {
    const seen = [];
    for (const t of texts) for (const m of String(t || "").matchAll(/\[@(\d+)\]/g)) if (!seen.includes(m[1])) seen.push(m[1]);
    return seen;
  };

  /* [1, 3-5] for a group of numbers */
  function label(nums) {
    const n = [...new Set(nums)].sort((a, b) => a - b);
    const parts = [];
    for (let i = 0; i < n.length;) {
      let j = i;
      while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
      parts.push(j - i >= 2 ? `${n[i]}\u2013${n[j]}` : n.slice(i, j + 1).join(", "));
      i = j + 1;
    }
    return parts.join(", ");
  }

  /* put highlight marks around the sentence that starts with each flagged claim */
  function markClaims(md, issues) {
    let text = md, n = 0;
    const used = [];
    (issues || []).forEach((it, idx) => {
      const claim = (it.claim || "").replace(/[….]+$/, "").trim();
      if (claim.length < 12) return;
      const at = text.indexOf(claim);
      if (at < 0) return;
      let end = at + claim.length;
      const rest = text.slice(end);
      const stop = rest.search(/(?<=[.!?؟](?:\[@\d+\])*)\s|\n/);
      end = stop < 0 ? text.length : end + stop;
      text = text.slice(0, at) + "\u0001" + idx + "\u0002" + text.slice(at, end) + "\u0003" + text.slice(end);
      used.push(idx); n++;
    });
    return { text, marked: used };
  }

  Z.md = { parse, inline, order, label, markClaims };
})();
