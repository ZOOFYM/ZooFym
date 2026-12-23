(function () {
  const Z = window.Zoo, C = window.ZOO_CONTENT, h = Z.h;
  const host = Z.$("#pubs");
  const DATA = window.ZOO_PUBLICATIONS || { items: [], meta: {} };

  /* Where a record came from: PubMed by default, or the "src" tag of the record. */
  const SOURCES = {
    ekb: "Egyptian Knowledge Bank journal",
    crossref: "Crossref"
  };

  /* Staff lookup: id -> { id, en, rank, page } */
  const staff = {};
  C.people.forEach((g) => g.members.forEach((p) => { staff[p.id] = Object.assign({ rank: g.rank }, p); }));

  /* Prepare records once: sort newest first, count papers per member, build a search string. */
  const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  /* PubMed records have a numeric id (the PMID); records from other sources have ids like "doi:10.1234/x". */
  const isPmid = (r) => /^\d+$/.test(String(r.id));
  const pmidNum = (r) => (isPmid(r) ? Number(r.id) : 0);
  const items = DATA.items.slice().sort((a, b) =>
    (b.y - a.y) || ((b.m || 0) - (a.m || 0)) || ((b.d || 0) - (a.d || 0)) || (pmidNum(b) - pmidNum(a)) || String(a.id).localeCompare(String(b.id)));
  const counts = {};
  items.forEach((r) => {
    r.members = Array.from(new Set(Object.values(r.me)));
    r.members.forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
    r.hay = fold([r.t, r.j, r.y, r.au.join(" "), (r.src && SOURCES[r.src]) || "", r.members.map((id) => staff[id] && staff[id].en).join(" ")].join(" "));
  });
  const memberIds = Object.keys(counts).filter((id) => staff[id])
    .sort((a, b) => (counts[b] - counts[a]) || staff[a].en.localeCompare(staff[b].en));
  const years = Array.from(new Set(items.map((r) => r.y))).sort((a, b) => b - a);

  const state = { q: "", member: "", year: "" };
  const readHash = () => {
    const p = new URLSearchParams(location.hash.slice(1));
    state.member = staff[p.get("member")] ? p.get("member") : "";
    state.year = years.includes(Number(p.get("year"))) ? p.get("year") : "";
    state.q = p.get("q") || "";
  };
  const writeHash = () => {
    const p = new URLSearchParams();
    if (state.member) p.set("member", state.member);
    if (state.year) p.set("year", state.year);
    if (state.q.trim()) p.set("q", state.q.trim());
    const s = p.toString();
    history.replaceState(null, "", location.pathname + location.search + (s ? "#" + s : ""));
  };

  /* ---------- pieces ---------- */
  const citation = (r) => {
    const vol = r.v ? r.v + (r.i ? "(" + r.i + ")" : "") : "";
    const tail = [vol, r.p].filter(Boolean).join(":");
    return [h("em", null, r.j), " ", r.y + (tail ? ";" + tail : "")];
  };
  const doiUrl = (r) => (r.doi ? "https://doi.org/" + r.doi : "");
  const pubmedUrl = (r) => "https://pubmed.ncbi.nlm.nih.gov/" + r.id + "/";
  const FOLD_AT = 8;

  /* Long author lists are folded, but members of the department always stay visible. */
  function authorLine(r) {
    const parts = [], hiddenBits = [];
    r.au.forEach((name, i) => {
      const id = r.me[String(i)];
      const person = id && staff[id];
      const node = person
        ? h("button", { type: "button", class: "pub-me", title: person.en + ": show this member's publications", onclick: () => setMember(id) }, name)
        : h("span", null, name);
      const sep = i ? ", " : "";
      if (r.au.length > FOLD_AT && i >= 6 && !person) {
        const bit = h("span", { class: "pub-rest", hidden: true }, sep, node);
        hiddenBits.push(bit); parts.push(bit);
      } else parts.push(sep, node);
    });
    if (!hiddenBits.length) return h("p", { class: "pub-authors" }, parts);
    const more = h("button", { type: "button", class: "linklike pub-more", "aria-expanded": "false",
      onclick: () => {
        const open = more.getAttribute("aria-expanded") !== "true";
        hiddenBits.forEach((el) => { el.hidden = !open; });
        more.setAttribute("aria-expanded", String(open));
        more.textContent = open ? "show fewer" : "and " + hiddenBits.length + " more";
      } }, "and " + hiddenBits.length + " more");
    return h("p", { class: "pub-authors" }, parts, " ", more);
  }

  function pubItem(r) {
    return h("li", { class: "pub" },
      h("h3", { class: "pub-title" }, r.doi ? h("a", { href: doiUrl(r), target: "_blank", rel: "noopener" }, r.t) : r.t),
      authorLine(r),
      h("p", { class: "pub-cite" }, citation(r), r.type && h("span", { class: "badge" }, r.type),
        r.src && SOURCES[r.src] && h("span", { class: "badge badge-src", title: "This record is not in PubMed. Its details were checked against Crossref." }, SOURCES[r.src])),
      h("p", { class: "pub-links" },
        r.doi && h("a", { href: doiUrl(r), target: "_blank", rel: "noopener" }, "DOI"),
        isPmid(r) && h("a", { href: pubmedUrl(r), target: "_blank", rel: "noopener" }, "PubMed"),
        r.pmc && h("a", { href: "https://pmc.ncbi.nlm.nih.gov/articles/" + r.pmc + "/", target: "_blank", rel: "noopener" }, "Free full text")));
  }

  const find = (name) => ({
    scholar: "https://scholar.google.com/scholar?q=" + encodeURIComponent('"' + name + '" Fayoum'),
    gate: "https://www.researchgate.net/search/researcher?q=" + encodeURIComponent(name),
    orcid: "https://orcid.org/orcid-search/search?searchQuery=" + encodeURIComponent(name)
  });

  function personCard(id) {
    const p = staff[id], links = find(p.en);
    return h("div", { class: "pub-person" },
      h("div", null, h("strong", null, p.en), h("span", { class: "muted" }, p.rank.replace(/s$/, "") + " · " + counts[id] + (counts[id] === 1 ? " publication" : " publications") + " listed")),
      h("p", { class: "pub-find" }, "Find more: ",
        p.page && h("a", { href: C.staffProfileBase + p.page, target: "_blank", rel: "noopener" }, "University profile"),
        h("a", { href: links.scholar, target: "_blank", rel: "noopener" }, "Google Scholar"),
        h("a", { href: links.gate, target: "_blank", rel: "noopener" }, "ResearchGate"),
        h("a", { href: links.orcid, target: "_blank", rel: "noopener" }, "ORCID")));
  }

  /* ---------- page ---------- */
  const stats = h("dl", { class: "pub-stats" });
  const search = h("input", { id: "pub-q", type: "search", placeholder: "Title, author or journal", autocomplete: "off",
    oninput: (e) => { state.q = e.target.value; update(); } });
  const memberSel = h("select", { id: "pub-member", onchange: (e) => { state.member = e.target.value; update(); } },
    h("option", { value: "" }, "All members"),
    memberIds.map((id) => h("option", { value: id }, staff[id].en + " (" + counts[id] + ")")));
  const yearSel = h("select", { id: "pub-year", onchange: (e) => { state.year = e.target.value; update(); } },
    h("option", { value: "" }, "All years"), years.map((y) => h("option", { value: String(y) }, String(y))));
  const clearBtn = h("button", { type: "button", class: "btn btn-sm", onclick: () => { state.q = ""; state.member = ""; state.year = ""; update(); } }, "Clear filters");
  const summary = h("p", { class: "pub-count", "aria-live": "polite" });
  const person = h("div", null);
  const list = h("div", { class: "pub-list" });

  function setMember(id) { state.member = id; update(); window.scrollTo({ top: Z.$(".pub-tools").getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" }); }

  function update() {
    const q = fold(state.q).split(/\s+/).filter(Boolean);
    const shown = items.filter((r) =>
      (!state.member || r.members.includes(state.member)) &&
      (!state.year || String(r.y) === state.year) &&
      q.every((w) => r.hay.includes(w)));
    search.value = state.q; memberSel.value = state.member; yearSel.value = state.year;
    clearBtn.hidden = !(state.q || state.member || state.year);
    summary.textContent = (shown.length === items.length ? shown.length + " publications" : shown.length + " of " + items.length + " publications") + ", newest first";
    Z.clear(person); if (state.member) person.append(personCard(state.member));
    Z.clear(list);
    if (!shown.length) {
      list.append(h("div", { class: "empty" }, h("p", null, "No publications match these filters."),
        h("button", { type: "button", class: "btn btn-sm", onclick: () => { state.q = ""; state.member = ""; state.year = ""; update(); } }, "Clear filters")));
    } else {
      const byYear = new Map();
      shown.forEach((r) => { if (!byYear.has(r.y)) byYear.set(r.y, []); byYear.get(r.y).push(r); });
      byYear.forEach((rows, y) => list.append(
        h("section", { class: "pub-year" },
          h("h2", null, String(y), h("span", { class: "pub-year-n" }, rows.length + (rows.length === 1 ? " article" : " articles"))),
          h("ol", { class: "pubs" }, rows.map(pubItem)))));
    }
    writeHash();
  }

  function draw() {
    if (!items.length) { Z.clear(host).append(h("div", { class: "empty" }, h("p", null, "The publication list could not be loaded."))); return; }
    const journals = new Set(items.map((r) => r.j)).size;
    const stat = (n, label) => h("div", null, h("dt", null, label), h("dd", null, String(n)));
    stats.append(stat(items.length, "Publications"), stat(memberIds.length, "Members with listed work"),
      stat(years[years.length - 1] + "\u2013" + years[0], "Years covered"), stat(journals, "Journals"));
    const retrieved = DATA.meta && DATA.meta.retrieved ? new Date(DATA.meta.retrieved + "T12:00:00") : null;
    Z.clear(host).append(
      stats,
      h("div", { class: "pub-tools" },
        h("div", { class: "field" }, h("label", { class: "field-label", for: "pub-q" }, "Search"), search),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "pub-member" }, "Member"), memberSel),
        h("div", { class: "field" }, h("label", { class: "field-label", for: "pub-year" }, "Year"), yearSel),
        clearBtn),
      summary, person, list,
      h("aside", { class: "pub-note" },
        h("h2", null, "About this list"),
        h("p", null, "Most records come from PubMed (US National Library of Medicine). A PubMed article is listed when its author list names a member of this department with a Zoology Department, Fayoum University affiliation."),
        h("p", null, "Papers in journals that PubMed does not index, such as the Egyptian Knowledge Bank journals, come from Crossref. They were found through the publication lists on the members' university profile pages. Each one was matched to its Crossref record, and one of its authors had to be a member of this department. These records carry a source label instead of a PubMed link. Older papers in regional journals that have no DOI, books and theses are not shown here yet."),
        h("p", null, "For a member's complete record, use the links under their name: the university profile, Google Scholar, ResearchGate and ORCID.",
          retrieved && " Last updated " + Z.date(retrieved.toISOString()) + ".")));
    readHash(); update();
  }

  window.addEventListener("hashchange", () => { readHash(); update(); });
  draw();
})();
