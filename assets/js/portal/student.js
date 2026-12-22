(function () {
  const Z = window.Zoo, h = Z.h;
  const views = Z.views.student;
  const byId = (courses) => new Map(courses.map((c) => [c.id, c]));

  views.lectures = async (view, { api }) => {
    const [courses, materials] = await Promise.all([api.courses(), api.materials()]);
    const course = byId(courses);
    const out = h("div");
    const draw = (id) => {
      const list = materials.filter((m) => !id || m.course_id === id);
      Z.clear(out).append(list.length ? h("ul", { class: "list" }, list.map((m) => Z.materialItem(m, course.get(m.course_id))))
        : Z.empty("No lectures have been uploaded yet."));
    };
    const select = Z.select([["", "All courses"], ...courses.map((c) => [c.id, c.title])], "", { onchange: () => draw(select.value) });
    draw("");
    view.append(h("h1", null, "Lectures"), h("div", { class: "toolbar" }, Z.field("Course", select)), out);
  };

  views.quizzes = async (view, { api }) => {
    const [courses, quizzes, attempts] = await Promise.all([api.courses(), api.quizzes(), api.myAttempts()]);
    view.append(h("h1", null, "Quizzes"));
    let shown = 0;
    courses.forEach((c) => {
      const list = quizzes.filter((q) => q.course_id === c.id);
      if (!list.length) return;
      shown++;
      view.append(h("h2", null, c.title),
        h("ul", { class: "list" }, list.map((q) => Z.quizItem(q, attempts.find((a) => a.quiz_id === q.id), c, true))));
    });
    if (!shown) view.append(Z.empty("No quizzes have been published yet."));
  };

  views.timetable = async (view, { api, me }) => {
    const entries = await api.timetable();
    const out = h("div");
    const draw = (level) => Z.clear(out).append(Z.timetableView(entries.filter((e) => String(e.level) === level)));
    const select = Z.select(Z.levelOptions, String(me.level || 1), { onchange: () => draw(select.value) });
    draw(select.value);
    view.append(h("h1", null, "Timetable"), h("div", { class: "toolbar" }, Z.field("Level", select)), out);
  };

  // staff see the timetable read-only; the admin replaces this view with an editor
  Z.views.instructor.timetable = views.timetable;
})();
