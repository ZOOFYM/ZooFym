(function () {
  const Z = window.Zoo, h = Z.h, K = window.ZOO_CURRICULUM;
  const host = Z.$("#plan");
  const state = { level: 1, q: "", kind: "all" };
  let linkFor = () => null;

  const levelName = (n) => "Level " + n;
  const hours = (c) => (c.theory == null ? "–" : c.theory + (c.practical ? " + " + c.practical : "")) ;
  const hoursTitle = "Weekly hours: lectures + practical";
  const kindBadge = (c) => c.kind === "core" ? Z.badge("Compulsory", "ok") : Z.badge(c.pool + " elective");

  function nameCell(c) {
    const slug = linkFor(c.code);
    return slug ? h("a", { href: "course.html?c=" + encodeURIComponent(slug) }, c.title) : c.title;
  }
  /* the emblem of a Zoology or Entomology course; other rows get a blank of the same size so the codes line up */
  const codeCell = (c) => h("span", { class: "plan-code" },
    Z.courseLogo(c, { compact: true }) || h("span", { class: "plan-ico", "aria-hidden": "true" }),
    h("strong", null, c.code));
  const row = (c, withType) => [
    codeCell(c),
    nameCell(c),
    h("span", { title: hoursTitle }, hours(c)),
    String(c.credits),
    c.prereq || "–"
  ].concat(withType ? [kindBadge(c)] : []);
  const heads = (withType) => ["Code", "Course", "Hours a week", "Credit hours", "Prerequisite"].concat(withType ? ["Type"] : []);

  function termPanel(level, term) {
    const core = K.courses.filter((c) => c.level === level && c.term === term && c.kind === "core" && matches(c));
    const slots = K.slots.filter((s) => s.level === level && s.term === term);
    const pools = ["Zoology", "Chemistry"].map((p) => [p, K.courses.filter((c) => c.level === level && c.term === term && c.pool === p && matches(c))])
      .filter(([, list]) => list.length);
    const total = K.termCredits(level, term);
    const box = h("section", { class: "plan-term" },
      h("div", { class: "plan-term-head" },
        h("h2", null, "Term " + term),
        h("p", { class: "muted" }, total + " credit hours")));
    if (core.length) box.append(Z.table(heads(false), core.map((c) => row(c, false))));
    else if (!state.q && state.kind !== "elective") box.append(Z.empty("No compulsory courses are listed for this term."));
    if (slots.length && state.kind !== "core" && !state.q) {
      box.append(h("p", { class: "plan-slots" }, h("strong", null, "You also choose: "),
        slots.map((s) => s.label + ": " + s.credits + " credit hours").join("; ") + "."));
    }
    if (pools.length && state.kind !== "core") {
      pools.forEach(([pool, list]) => box.append(h("details", { class: "plan-electives", open: state.q ? "" : null },
        h("summary", null, pool + " electives you can choose from (" + list.length + ")"),
        Z.table(heads(false), list.map((c) => row(c, false))))));
    }
    return box;
  }

  function matches(c) {
    if (state.kind === "core" && c.kind !== "core") return false;
    if (state.kind === "elective" && c.kind !== "elective") return false;
    if (!state.q) return true;
    const q = state.q.toLowerCase();
    return (c.code + " " + c.title + " " + c.dept + " " + c.prereq).toLowerCase().includes(q);
  }

  const view = h("div", { id: "plan-view" });
  function draw() {
    Z.clear(view);
    if (state.q) {
      const found = K.courses.filter(matches);
      view.append(h("p", { class: "pub-count", "aria-live": "polite" }, found.length + (found.length === 1 ? " course matches" : " courses match") + " “" + state.q + "”."));
      if (!found.length) { view.append(Z.empty("No course matches. Try a code such as Zoo201 or a word from the title.")); return; }
      view.append(Z.table(["Code", "Course", "Level", "Term", "Hours a week", "Credit hours", "Prerequisite", "Type"],
        found.map((c) => [codeCell(c), nameCell(c), String(c.level), String(c.term), h("span", { title: hoursTitle }, hours(c)), String(c.credits), c.prereq || "–", kindBadge(c)])));
      return;
    }
    view.append(termPanel(state.level, 1), termPanel(state.level, 2));
  }

  /* ---------- controls ---------- */
  const levelBar = h("div", { class: "chips", role: "group", "aria-label": "Level" });
  const drawLevels = () => {
    Z.clear(levelBar).append(...[1, 2, 3, 4].map((n) =>
      h("button", { type: "button", class: "chip", "aria-pressed": String(!state.q && state.level === n),
        onclick: () => { state.level = n; state.q = ""; search.value = ""; drawLevels(); draw(); } },
        levelName(n))));
  };
  const search = h("input", { id: "plan-q", type: "search", placeholder: "Code or name, e.g. Zoo201", autocomplete: "off",
    oninput: () => { state.q = search.value.trim(); drawLevels(); draw(); } });
  const kindSel = Z.select([["all", "All courses"], ["core", "Compulsory only"], ["elective", "Electives only"]], "all",
    { id: "plan-kind", onchange: () => { state.kind = kindSel.value; draw(); } });

  const count = (kind) => K.courses.filter((c) => c.kind === kind && c.code !== "Gps400").length;
  const allCredits = [1, 2, 3, 4].reduce((n, l) => n + K.termCredits(l, 1) + K.termCredits(l, 2), 0);

  /* ---------- notes ---------- */
  const marksTable = Z.table(["Part of the mark", "Course with practical work", "Lecture-only course"], [
    ["Final written exam", "60", "60"], ["Continuous assessment", "10", "10"], ["Midterm exam", "10", "20"],
    ["Practical exam", "15", "–"], ["Oral exam", "5", "10"], [h("strong", null, "Total"), h("strong", null, "100"), h("strong", null, "100")]]);
  const unknown = K.unknownPrereqs();
  const notes = h("section", { class: "plan-notes" },
    h("h2", null, "Good to know"),
    h("div", { class: "plan-notes-grid" },
      h("div", { class: "panel" }, h("h3", null, "How the marks of a course are divided"), marksTable,
        h("p", { class: "muted small" }, "Every course is marked out of 100. A course with a practical part uses the first scheme; a lecture-only course, including English, uses the second.")),
      h("div", { class: "panel" }, h("h3", null, "Field training"),
        h("p", null, K.fieldTraining.text),
        h("h3", null, "Graduation project"),
        h("p", null, "Gps400 is registered in both terms of level 4 (1 credit hour in term 1 and 2 in term 2)."),
        h("h3", null, "Reading the table"),
        h("p", null, "Hours a week are lecture hours plus practical hours. In the course code, the first digit is the level and the number is odd in term 1 and even in term 2. “Zoo” is Zoology, “Chm” Chemistry, “Bot” Botany, “Phy” Physics, “Mat” Mathematics, “Ent” Entomology, “Com” Computer, “Uni” a university requirement."),
        unknown.length ? h("p", { class: "muted small" }, "Some prerequisites in the programme document (" + unknown.join(", ") + ") point to codes that are not in the printed plan. They are shown as printed. Check them with the department before you register.") : null)),
    h("p", { class: "muted small" }, "Source: the programme document of Zoology and Chemistry (double major), credit-hour system. Credit-hour totals add up the printed terms. Compulsory and elective courses of other departments are taught by those departments."));

  Z.clear(host).append(
    h("dl", { class: "pub-stats", "aria-label": "Programme summary" },
      ...[["4", "Levels, two terms each"], [String(count("core")), "Compulsory courses"], [String(count("elective")), "Elective courses"], [String(allCredits), "Credit hours in the printed terms"]]
        .map(([n, label]) => h("div", null, h("dd", null, n), h("dt", null, label)))),
    h("div", { class: "plan-tools" },
      h("div", { class: "field" }, h("span", { class: "field-label" }, "Level"), levelBar),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "plan-q" }, "Search all courses"), search),
      h("div", { class: "field" }, h("label", { class: "field-label", for: "plan-kind" }, "Show"), kindSel)),
    view, notes);
  drawLevels(); draw();

  /* courses that exist in the portal get a link to their page */
  Z.publicCourses().then((courses) => {
    const bySlug = new Map(courses.filter((c) => c.code).map((c) => [String(c.code).toLowerCase(), c.slug]));
    linkFor = (code) => bySlug.get(code.toLowerCase()) || null;
    draw();
  }).catch(() => {});
})();
