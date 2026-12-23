(function () {
  const Z = window.Zoo, h = Z.h;
  const host = Z.$("#course");

  /* What the programme document says about this course, matched by its code. */
  function programmeDetails(course) {
    const K = window.ZOO_CURRICULUM, c = K && course.code && K.byCode(course.code);
    if (!c) return null;
    const m = c.marks;
    const rows = [
      ["Programme", K.programme],
      ["Type", c.kind === "core" ? "Compulsory" : c.pool + " elective"],
      ["Weekly hours", c.theory == null ? "Not listed" : c.theory + " lecture" + (c.theory === 1 ? "" : "s") + (c.practical ? " + " + c.practical + " practical" : "")],
      ["Credit hours", String(c.credits)],
      ["Prerequisite", c.prereq || "None"],
      m && ["Marks out of 100", "Final exam " + m.theory + ", continuous " + m.coursework + ", midterm " + m.midterm + (m.practical ? ", practical " + m.practical : "") + ", oral " + m.oral]
    ].filter(Boolean);
    return h("div", { class: "course-facts" }, h("h2", null, "In the study plan"),
      h("dl", null, rows.map(([k, v]) => h("div", null, h("dt", null, k), h("dd", null, v)))),
      h("p", null, h("a", { href: "studyplan.html" }, "See the whole study plan")));
  }

  async function show() {
    const courses = await Z.publicCourses();
    const course = courses.find((c) => c.slug === Z.param("c"));
    if (!course) {
      Z.clear(host).append(h("div", { class: "narrow" }, h("h1", null, "Course not found"),
        h("p", null, h("a", { href: "index.html#courses" }, "See all courses"))));
      return;
    }
    document.title = course.title + " | Department of Zoology";
    const work = h("div", null, h("p", { class: "muted" }, "Loading lectures and quizzes…"));
    const logo = Z.courseLogo(course);
    Z.clear(host).append(h("div", { "data-accent": Z.courseAccent(course) },
      h("div", { class: "page-head" }, h("div", { class: "wrap course-head" },
        h("div", null,
          h("h1", null, course.title),
          Z.courseMeta(course) && h("p", { class: "course-meta" }, Z.courseMeta(course)),
          h("p", null, course.summary)),
        h("figure", { class: "scope" },
          h("div", { class: "scope-field" }, logo || Z.specimen(course.specimen)),
          h("figcaption", null, logo ? "Course emblem: " + Z.courseLogoAlt(course).replace(/^./, (m) => m.toLowerCase()) : Z.specimenCaption(course.specimen))))),
      h("div", { class: "wrap course-body" },
        work,
        h("aside", null,
          programmeDetails(course),
          (course.topics || []).length ? h("div", null, h("h2", null, "Indicative topics"),
            h("ul", { class: "topics" }, course.topics.map((t) => h("li", null, t)))) : null))));

    const api = await Z.ready;
    const me = await api.me();
    if (!me || me.status !== "approved") {
      Z.clear(work).append(h("h2", null, "Lectures and quizzes"),
        Z.empty(me ? "This account is not active. Ask the department admin."
          : "Sign in with your department account to open the lectures and quizzes of this course.",
          !me && h("a", { class: "btn btn-primary", href: "login.html" }, "Sign in")));
      return;
    }
    const [materials, quizzes, attempts] = await Promise.all([api.materials(course.id), api.quizzes(course.id), api.myAttempts()]);
    const visible = quizzes.filter((q) => q.published);
    Z.clear(work).append(
      h("h2", null, "Lectures"),
      materials.length ? h("ul", { class: "list" }, materials.map((m) => Z.materialItem(m, course))) : Z.empty("No lectures have been uploaded yet."),
      h("h2", null, "Quizzes"),
      visible.length ? h("ul", { class: "list" }, visible.map((q) =>
        Z.quizItem(q, attempts.find((a) => a.quiz_id === q.id), course, me.role === "student")))
        : Z.empty("No quizzes have been published yet."));
  }
  show().catch((e) => { console.error(e); Z.toast(Z.errorText(e), "error"); });
})();
