(function () {
  const Z = window.Zoo, C = window.ZOO_CONTENT, h = Z.h;
  Z.$("#hero-lead").textContent = C.lead;
  C.about.forEach((text) => Z.$("#about-text").append(h("p", null, text)));

  /* ---------- the word Zoology, spelled by animals ---------- */
  const HA = window.ZOO_HERO, art = Z.$("#wordmark"), caption = Z.$("#caption"), bar = Z.$("#slides");
  const intro = "ZOOLOGY, spelled by the animals the department studies. Tap a letter to see what it stands for.";
  const tpl = document.createElement("template");
  tpl.innerHTML = HA.svg().trim();
  const artSvg = tpl.content.firstElementChild;
  Z.clear(art).append(artSvg);
  let current = -1;
  const pick = (i) => {
    current = i === current ? -1 : i;
    artSvg.classList.toggle("has-active", current >= 0);
    artSvg.querySelectorAll(".ha-letter").forEach((g) => g.classList.toggle("on", Number(g.dataset.letter) === current));
    bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.i) === current)));
    const L = HA.letters[current];
    caption.textContent = L ? L.ch + " is " + L.noun + ". " + L.note + ". Courses: " + L.courses + "." : intro;
  };
  const accents = ["green", "eosin", "alcian", "green", "eosin", "hema", "alcian"];
  HA.letters.forEach((L, i) => {
    bar.append(h("button", { type: "button", "data-i": i, "data-accent": accents[i], "aria-pressed": "false", onclick: () => pick(i) }, h("b", null, L.ch), " " + L.name));
  });
  artSvg.querySelectorAll(".ha-letter").forEach((g) => g.addEventListener("click", () => pick(Number(g.dataset.letter))));
  caption.textContent = intro;

  /* ---------- quick links ---------- */
  const staffCount = C.people.reduce((n, g) => n + g.members.length, 0);
  const tiles = (signedIn) => [
    ["user", signedIn ? "My portal" : "Portal sign in", "Lectures, quizzes and messages", signedIn ? "portal.html" : "login.html"],
    ["flask", "Programmes", "Which programmes are active", "#programmes"],
    ["layers", "Study plan", "Every course by level and term", "studyplan.html"],
    ["book", "Courses", "What each course covers", "#courses"],
    ["calendar", "Timetable", "The weekly schedule by level", "timetable.html"],
    ["quiz", "Student guide", "Your rights, duties and the rules", "guide.html"],
    ["users", "Academic staff", staffCount + " members of the department", "people.html"],
    ["paper", "Publications", "Research articles, newest first", "publications.html"],
    ["support", "Contact us", "Ask the site administrators", "portal.html#contact"]
  ];
  const drawTiles = (signedIn) => Z.clear(Z.$("#quick")).append(...tiles(signedIn).map(([icon, title, sub, href]) =>
    h("li", null, h("a", { class: "quick-tile", href }, h("span", { class: "quick-icon" }, Z.icon(icon, 24)),
      h("span", null, h("strong", null, title), h("span", null, sub))))));
  drawTiles(false);

  /* ---------- programmes ---------- */
  Z.$("#programme-list").append(...C.programmes.map((pr) =>
    h("li", { class: "programme-card", "data-active": String(pr.active) },
      h("h3", null, pr.name),
      h("p", { class: "status" }, h("span", { class: "dot", "aria-hidden": "true" }), pr.active ? "Active" : "Not active"))));

  /* ---------- courses ---------- */
  const facts = { staff: staffCount };
  const drawFacts = () => Z.clear(Z.$("#facts")).append(...[
    [facts.staff, "Academic staff"],
    facts.courses != null && [facts.courses, facts.courses === 1 ? "Course" : "Courses"],
    facts.classes != null && [facts.classes, "Classes each week"]
  ].filter(Boolean).map(([n, label]) => h("div", null, h("dt", null, String(n)), h("dd", null, label))));
  drawFacts();

  const PAGE = 9;
  Z.publicCourses().then((courses) => {
    facts.courses = courses.length; drawFacts();
    const list = Z.$("#course-list"), bar = Z.$("#course-levels");
    if (!courses.length) return Z.clear(list).append(Z.empty("No courses yet."));
    const state = { level: "all", all: false };
    const card = (c) => {
      const href = "course.html?c=" + encodeURIComponent(c.slug);
      return h("article", { class: "course-card", "data-accent": Z.courseAccent(c) },
        h("div", { class: "course-thumb", "aria-hidden": "true" }, Z.courseLogo(c) || Z.specimen(c.specimen)),
        h("p", { class: "course-meta" }, Z.courseMeta(c) || "\u00a0"),
        h("h3", null, h("a", { href }, c.title)),
        h("p", { class: "course-summary" }, c.summary),
        h("a", { class: "card-link", href }, "Open course"));
    };
    const draw = () => {
      const shown = courses.filter((c) => state.level === "all" || String(c.level) === state.level);
      const part = state.all ? shown : shown.slice(0, PAGE);
      Z.clear(list).append(...part.map(card));
      if (shown.length > part.length) list.append(h("p", { class: "course-more" },
        h("button", { type: "button", class: "btn", onclick: () => { state.all = true; draw(); } }, "Show all " + shown.length + " courses")));
      Z.clear(bar).append(...[["all", "All levels"], ["1", "Level 1"], ["2", "Level 2"], ["3", "Level 3"], ["4", "Level 4"]]
        .filter(([v]) => v === "all" || courses.some((c) => String(c.level) === v))
        .map(([v, label]) => h("button", { type: "button", class: "chip", "aria-pressed": String(state.level === v),
          onclick: () => { state.level = v; state.all = false; draw(); } }, label)));
    };
    draw();
  });

  /* ---------- classes today (the timetable is public) ---------- */
  const todayBox = Z.$("#today");
  const startOfWeek = (d) => (d.getDay() + 1) % 7;   // the week starts on Saturday
  function setupToday(entries, level) {
    const title = h("h2", null, "Classes today"), body = h("div", null);
    const select = Z.select([["", "All levels"], ...Z.levelOptions], level, { onchange: () => draw() });
    function draw() {
      const list = entries.filter((e) => !select.value || String(e.level) === select.value);
      const first = startOfWeek(new Date());
      let day = first, rows = list.filter((e) => e.day === day);
      for (let i = 1; !rows.length && i < 7; i++) {
        day = (first + i) % 7;
        rows = list.filter((e) => e.day === day);
      }
      const isToday = day === first;
      title.textContent = isToday || !rows.length ? "Classes today" : "Next classes";
      Z.clear(body).append(
        rows.length
          ? h("div", null,
              !isToday && h("p", { class: "muted" }, "No classes today. The next ones are on " + Z.DAYS[day] + "."),
              h("ul", { class: "agenda" }, rows.sort((a, b) => a.start_time.localeCompare(b.start_time)).map((e) => h("li", null,
                h("span", { class: "agenda-time" }, e.start_time.slice(0, 5) + " to " + e.end_time.slice(0, 5)),
                h("span", null, h("strong", null, e.course_title),
                  h("span", { class: "muted small" }, [select.value ? null : "Level " + e.level, Z.KINDS[e.kind], e.room].filter(Boolean).join(", ")))))))
          : h("p", { class: "muted" }, "No classes are listed yet."),
        h("p", null, h("a", { href: "timetable.html" }, "See the full weekly timetable")));
    }
    Z.clear(todayBox).append(
      h("div", { class: "panel-head" }, title, h("label", { class: "level-pick" }, h("span", { class: "muted small" }, "Level"), select)), body);
    select.value = level;
    draw();
  }

  Z.ready.then(async (api) => {
    const [me, entries] = await Promise.all([api.me(), api.timetable().catch(() => [])]);
    const signedIn = Boolean(me && me.status === "approved");
    drawTiles(signedIn);
    if (signedIn) ["#hero-cta", "#portal-cta"].forEach((id) => { Z.$(id).href = "portal.html"; Z.$(id).textContent = "Open my portal"; });
    facts.classes = entries.length || null; drawFacts();
    setupToday(entries, me && me.role === "student" && me.level ? String(me.level) : "");

    /* The admin gets a shortcut from the public list to the screen that adds and deletes courses. */
    if (me && me.role === "admin" && me.status === "approved") {
      Z.$("#course-list").before(h("p", null, h("a", { class: "btn btn-primary", href: "portal.html#courses" }, "Add or delete courses")));
    }
  }).catch((e) => { console.warn(e); Z.clear(todayBox).append(h("h2", null, "Classes today"), Z.empty("The timetable could not be loaded.")); });
})();
