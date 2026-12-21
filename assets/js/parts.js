/* Pieces used on more than one page: lecture rows, quiz rows, timetable. */
(function () {
  const Z = window.Zoo;
  const h = Z.h;

  Z.courseMeta = (c) => [c.code, c.level && "Level " + c.level, c.term && "Term " + c.term,
    c.credit_hours && c.credit_hours + " credit hours"].filter(Boolean).join(", ");

  Z.openMaterial = async function (material) {
    const win = window.open("", "_blank");   // opened now so the browser does not block it
    try {
      const url = Z.safeUrl(await Z.api.materialUrl(material));
      if (!url) throw new Error("This link is not valid.");
      if (win) { win.opener = null; win.location.replace(url); }
      else location.assign(url);
    } catch (e) { if (win) win.close(); throw e; }
  };

  Z.materialItem = (m, course, extra) =>
    h("li", { "data-accent": course && course.accent },
      Z.isImage(m) && Z.thumb(() => Z.api.materialUrl(m), m.title),
      h("div", { class: "grow" },
        h("strong", null, m.title),
        h("span", null, [Z.KINDS[m.kind], course && course.title, Z.date(m.created_at)].filter(Boolean).join(", "))),
      h("div", { class: "actions" },
        h("button", { class: "btn btn-sm", type: "button",
          onclick: (e) => Z.run(e.currentTarget, () => Z.openMaterial(m)) }, m.url ? "Open link" : "Open file"),
        extra));

  Z.quizState = function (quiz, attempt) {
    const t = Date.now();
    if (attempt && attempt.submitted_at) return { key: "done", label: `Score ${attempt.score} of ${attempt.max_score}`, tone: "ok" };
    if (attempt) return t > Date.parse(attempt.deadline)
      ? { key: "expired", label: "Time is up", tone: "warn" }
      : { key: "progress", label: "In progress", tone: "warn" };
    if (quiz.opens_at && t < Date.parse(quiz.opens_at)) return { key: "soon", label: "Opens " + Z.dateTime(quiz.opens_at) };
    if (quiz.closes_at && t >= Date.parse(quiz.closes_at)) return { key: "closed", label: "Closed", tone: "bad" };
    return { key: "open", label: "Open", tone: "ok" };
  };

  const ACTION = { open: "Take quiz", progress: "Resume", expired: "See result", done: "Review" };
  Z.quizItem = function (quiz, attempt, course, isStudent) {
    const state = Z.quizState(quiz, attempt);
    return h("li", { "data-accent": course && course.accent },
      h("div", { class: "grow" },
        h("strong", null, quiz.title),
        h("span", null, [course && course.title, `${quiz.question_count} questions`, `${quiz.duration_min} minutes`,
          quiz.closes_at && "closes " + Z.dateTime(quiz.closes_at)].filter(Boolean).join(", "))),
      isStudent && h("div", { class: "actions" },
        Z.badge(state.label, state.tone),
        ACTION[state.key] && h("a", { class: "btn btn-sm" + (state.key === "done" ? "" : " btn-primary"),
          href: "quiz.html?id=" + encodeURIComponent(quiz.id) }, ACTION[state.key])));
  };

  Z.timetableView = function (entries, actions) {
    if (!entries.length) return Z.empty("No classes have been added for this level yet.");
    const headers = ["Time", "Course", "Type", "Room", "Lecturer", ...(actions ? [""] : [])];
    return h("div", null, Z.DAYS.map((day, i) => {
      const list = entries.filter((e) => e.day === i);
      return list.length > 0 && h("div", { class: "day" }, h("h3", null, day),
        Z.table(headers, list.map((e) => [
          `${e.start_time.slice(0, 5)} to ${e.end_time.slice(0, 5)}`, e.course_title, Z.KINDS[e.kind], e.room, e.lecturer,
          ...(actions ? [actions(e)] : [])])));
    }));
  };

  Z.levelOptions = [["1", "Level 1"], ["2", "Level 2"], ["3", "Level 3"], ["4", "Level 4"]];
})();
