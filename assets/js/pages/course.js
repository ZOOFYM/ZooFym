(function () {
  const Z = window.Zoo, h = Z.h;
  const host = Z.$("#course");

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
    Z.clear(host).append(h("div", { "data-accent": course.accent },
      h("div", { class: "page-head" }, h("div", { class: "wrap course-head" },
        h("div", null,
          h("h1", null, course.title),
          Z.courseMeta(course) && h("p", { class: "course-meta" }, Z.courseMeta(course)),
          h("p", null, course.summary)),
        h("figure", { class: "scope" },
          h("div", { class: "scope-field" }, Z.specimen(course.specimen)),
          h("figcaption", null, Z.specimenCaption(course.specimen))))),
      h("div", { class: "wrap course-body" },
        work,
        h("aside", null, h("h2", null, "Indicative topics"),
          h("ul", { class: "topics" }, (course.topics || []).map((t) => h("li", null, t)))))));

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
