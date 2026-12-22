/* Home page of the portal: announcements, a to-do list and shortcuts. One layout for everyone. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const C = window.ZOO_CONTENT;

  const TOOLS = {
    student: [["lectures", "Lectures", "book"], ["quizzes", "Quizzes", "quiz"], ["timetable", "Timetable", "calendar"],
      ["contact", "Contact administration", "support", "support"], ["account", "Account", "user"]],
    instructor: [["lectures", "Lectures", "book"], ["quizzes", "Quizzes", "quiz"], ["results", "Results", "bars"], ["timetable", "Timetable", "calendar"],
      ["messages", "Messages", "chat", "chat"], ["assistant", "Research assistant", "flask"], ["contact", "Contact administration", "support", "support"]],
    admin: [["courses", "Courses", "layers"], ["accounts", "Accounts", "users"], ["logins", "New logins", "key"], ["announcements", "Announcements", "megaphone"],
      ["support", "Support inbox", "inbox", "support"], ["messages", "Messages", "chat", "chat"], ["assistant", "Research assistant", "flask"], ["results", "Results", "bars"], ["timetable", "Timetable", "calendar"]]
  };
  const EXTERNAL = [["Fayoum University", C.contact.website, "globe", true], ["Department public website", "index.html", "home"], ["Academic staff", "people.html", "users"]];

  const todoItem = ({ icon, title, sub, href }) => h("li", null,
    h("a", { class: "todo", href },
      h("span", { class: "todo-icon" }, Z.icon(icon, 20)),
      h("span", { class: "todo-text" }, h("strong", null, title), sub && h("span", null, sub)),
      Z.icon("down", 16)));

  const caughtUp = () => h("li", { class: "todo-done" }, Z.icon("check", 20), h("span", null, "You are all caught up."));

  function tools(role) {
    return h("div", { class: "panel" }, h("h2", null, "Top tools"),
      h("ul", { class: "tiles" }, TOOLS[role].map(([key, label, icon, badge]) => h("li", null,
        h("a", { class: "tile", href: "#" + key }, Z.icon(icon, 26), h("span", null, label),
          badge && h("span", { class: "nav-badge", "data-badge": badge, hidden: true }))))),
      h("h3", { class: "ext-title" }, "Around the university"),
      h("ul", { class: "ext" }, EXTERNAL.map(([label, href, icon, out]) => h("li", null,
        h("a", { href, target: out ? "_blank" : null, rel: out ? "noopener" : null }, Z.icon(icon, 18), label)))));
  }

  function newsPanel(items, role, extra) {
    return h("div", { class: "panel" },
      h("div", { class: "panel-head" }, h("h2", null, "Announcements"),
        role === "admin" && h("a", { class: "btn btn-sm", href: "#announcements" }, Z.icon("plus", 16), "Manage")),
      Z.announcementList(items, { showAudience: role === "admin" }), extra);
  }

  const contactBox = () => h("div", { class: "panel help" },
    h("h2", null, "Need help?"),
    h("p", { class: "muted" }, "Ask a question, report a problem or request a change. The administration replies privately."),
    h("a", { class: "btn btn-primary", href: "#contact" }, Z.icon("support", 18), "Contact administration"));

  const frame = (me, role, columns) => [
    h("div", { class: "welcome" },
      h("h1", null, "Welcome, " + Z.firstName(me.full_name)),
      h("p", { class: "muted" }, new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()) + " · " + { student: "Student", instructor: "Lecturer", admin: "Admin" }[role])),
    h("div", { class: "dash" }, columns)];

  /* ---------- student ---------- */
  Z.views.student.home = async (view, { api, me }) => {
    const [news, courses, materials, quizzes, attempts, timetable, requests] = await Promise.all(
      [api.announcements(), api.courses(), api.materials(), api.quizzes(), api.myAttempts(), api.timetable(), api.supportList()]);
    const course = new Map(courses.map((c) => [c.id, c]));
    const todo = [];
    quizzes.forEach((q) => {
      const state = Z.quizState(q, attempts.find((a) => a.quiz_id === q.id));
      if (state.key === "open" || state.key === "progress") todo.push(todoItem({ icon: "quiz", href: "quiz.html?id=" + encodeURIComponent(q.id),
        title: (state.key === "progress" ? "Resume: " : "Take: ") + q.title,
        sub: [course.get(q.course_id)?.title, `${q.duration_min} minutes`, q.closes_at && "closes " + Z.dateTime(q.closes_at)].filter(Boolean).join(", ") }));
    });
    const replies = requests.filter((r) => r.user_unread).length;
    if (replies) todo.push(todoItem({ icon: "support", href: "#contact", title: replies === 1 ? "A reply from the administration" : `${replies} replies from the administration`, sub: "Open Contact administration" }));

    const today = (new Date().getDay() + 1) % 7;   // the week starts on Saturday
    const classes = timetable.filter((e) => e.day === today && e.level === (me.level || 1));
    view.append(...frame(me, "student", [
      h("div", { class: "dash-col col-news" }, newsPanel(news, "student"), contactBox()),
      h("div", { class: "dash-col col-todo" },
        h("div", { class: "panel" }, h("h2", null, "To do"), h("ul", { class: "todos" }, todo.length ? todo : caughtUp())),
        h("div", { class: "panel" }, h("h2", null, "Today's classes"),
          classes.length ? h("ul", { class: "agenda" }, classes.map((e) => h("li", null,
            h("span", { class: "agenda-time" }, e.start_time.slice(0, 5) + " to " + e.end_time.slice(0, 5)),
            h("span", null, h("strong", null, e.course_title), h("span", { class: "muted small" }, [Z.KINDS[e.kind], e.room].filter(Boolean).join(", "))))))
            : h("p", { class: "muted" }, "No classes today.")),
        h("div", { class: "panel" }, h("h2", null, "Latest lectures"),
          materials.length ? h("ul", { class: "list" }, materials.slice(0, 4).map((m) => Z.materialItem(m, course.get(m.course_id))))
            : h("p", { class: "muted" }, "No lectures have been uploaded yet."))),
      h("div", { class: "dash-col col-tools" }, tools("student"))]));
  };

  /* ---------- lecturers and the admin ---------- */
  async function staffHome(view, { api, me }) {
    const admin = me.role === "admin";
    const [news, inbox, requests, mine, pending, directory] = await Promise.all([
      api.announcements(), api.chatInbox(), api.supportList(), admin ? Promise.resolve([]) : api.managedCourses(),
      admin ? api.pendingCount() : Promise.resolve(0), api.staffDirectory()]);
    const people = new Map(directory.map((p) => [p.id, p.full_name]));
    const unread = inbox.reduce((n, c) => n + Number(c.unread || 0), 0);
    const todo = [];
    if (admin && pending) todo.push(todoItem({ icon: "users", href: "#accounts", title: pending === 1 ? "1 account is waiting for approval" : `${pending} accounts are waiting for approval`, sub: "Open Accounts" }));
    if (admin) {
      const fresh = requests.filter((r) => r.admin_unread).length;
      if (fresh) todo.push(todoItem({ icon: "inbox", href: "#support", title: fresh === 1 ? "1 request needs a reply" : `${fresh} requests need a reply`, sub: "Open the Support inbox" }));
    } else {
      const replies = requests.filter((r) => r.user_unread).length;
      if (replies) todo.push(todoItem({ icon: "support", href: "#contact", title: replies === 1 ? "A reply from the administration" : `${replies} replies from the administration`, sub: "Open Contact administration" }));
    }
    if (unread) {
      const talking = inbox.filter((c) => c.unread).length;
      todo.push(todoItem({ icon: "chat", href: "#messages", title: unread === 1 ? "1 unread message" : `${unread} unread messages`, sub: `In ${talking} ${talking === 1 ? "conversation" : "conversations"}` }));
    }
    if (!admin && !mine.length) todo.push(todoItem({ icon: "book", href: "#contact", title: "No course is assigned to you yet", sub: "Ask the administration to assign your courses" }));

    const recent = inbox.slice(0, 4);
    const columns = [
      h("div", { class: "dash-col col-news" }, newsPanel(news, me.role), admin ? null : contactBox()),
      h("div", { class: "dash-col col-todo" },
        h("div", { class: "panel" }, h("h2", null, "To do"), h("ul", { class: "todos" }, todo.length ? todo : caughtUp())),
        !admin && h("div", { class: "panel" }, h("h2", null, "Your courses"),
          mine.length ? h("ul", { class: "mini" }, mine.map((c) => h("li", null, h("strong", null, c.title),
            h("span", { class: "actions" }, h("a", { class: "btn btn-sm", href: "#lectures" }, "Lectures"), h("a", { class: "btn btn-sm", href: "#quizzes" }, "Quizzes")))))
            : h("p", { class: "muted" }, "No course is assigned to your account yet.")),
        h("div", { class: "panel" }, h("div", { class: "panel-head" }, h("h2", null, "Recent conversations"), h("a", { class: "btn btn-sm", href: "#messages" }, "Open Messages")),
          recent.length ? h("ul", { class: "mini" }, recent.map((c) => h("li", null,
            h("a", { href: "#messages/" + c.conversation_id }, c.kind === "group" ? c.title : people.get(c.other_user) || "Colleague"),
            c.unread ? h("span", { class: "nav-badge" }, c.unread) : h("span", { class: "muted small" }, Z.shortWhen(c.last_at)))))
            : h("p", { class: "muted" }, "No conversations yet. Write to a colleague or start a group in Messages."))),
      h("div", { class: "dash-col col-tools" }, tools(me.role))];
    view.append(...frame(me, me.role, columns));
  }
  Z.views.instructor.home = staffHome;
  Z.views.admin.home = staffHome;
})();
