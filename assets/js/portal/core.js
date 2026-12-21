/* Portal shell: sign-in check, side menu and page switching. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const host = Z.$("#portal");
  const ROLE = { student: "Student", instructor: "Lecturer", admin: "Admin" };
  const MENU = {
    student: [["overview", "Overview"], ["lectures", "Lectures"], ["quizzes", "Quizzes"], ["timetable", "Timetable"], ["account", "Account"]],
    instructor: [["lectures", "Lectures"], ["quizzes", "Quizzes"], ["results", "Results"], ["timetable", "Timetable"], ["account", "Account"]],
    admin: [["courses", "Courses"], ["accounts", "Accounts"], ["logins", "New logins"], ["lectures", "Lectures"],
      ["quizzes", "Quizzes"], ["results", "Results"], ["timetable", "Timetable"], ["account", "Account"]]
  };
  Z.views = { student: {}, instructor: {}, admin: {} };

  function passwordForm(api, done) {
    const first = h("input", { type: "password", minlength: 8, required: true, autocomplete: "new-password" });
    const again = h("input", { type: "password", minlength: 8, required: true, autocomplete: "new-password" });
    const button = h("button", { class: "btn btn-primary", type: "submit" }, "Save new password");
    return h("form", { onsubmit: (e) => {
      e.preventDefault();
      Z.run(button, async () => {
        if (first.value !== again.value) throw new Error("The two passwords are not the same.");
        await api.updatePassword(first.value);
        first.value = again.value = "";
        Z.toast("Password changed");
        if (done) done();
      });
    } }, Z.field("New password", first, "At least 8 characters"), Z.field("Type it again", again), button);
  }

  function photoPanel({ api, me, reload }) {
    const file = h("input", { type: "file", accept: "image/*", onchange: () => file.files[0] && Z.run(null, async () => {
      await api.setMyPhoto(await Z.resizeImage(file.files[0], { max: 480, square: true }));
      Z.toast("Photo saved");
      await reload();
    }) });
    const url = Z.imageSrc(api.photoUrl(me.photo_path));
    return h("div", { class: "panel" }, h("h2", null, "Your photo"),
      url && h("img", { class: "avatar avatar-lg", src: url, alt: "Your photo" }),
      Z.field(url ? "Change photo" : "Add a photo", file, "It appears next to your name on the public People page."),
      url && h("button", { type: "button", class: "btn btn-sm btn-danger", onclick: (e) => Z.run(e.currentTarget, async () => {
        await api.removeMyPhoto(); Z.toast("Photo removed"); await reload();
      }) }, "Remove photo"));
  }

  function account(view, ctx) {
    const { api, me } = ctx;
    const rows = [["Name", me.full_name], me.login_id ? ["Login ID", me.login_id] : ["E-mail", me.email], ["Role", ROLE[me.role]],
      me.role === "student" && ["Student number", me.student_no || "Not set"],
      me.role === "student" && ["Level", me.level || "Not set"]].filter(Boolean);
    view.append(h("h1", null, "Account"),
      h("div", { class: "panel" }, rows.map(([k, v]) => h("p", null, h("strong", null, k + ": "), v)),
        h("p", { class: "muted small" }, "To correct your name, number or level, ask the department admin.")));
    if (me.role !== "student") view.append(photoPanel(ctx));
    view.append(h("div", { class: "panel" }, h("h2", null, "Password"), passwordForm(api)));
  }

  async function start(api) {
    const me = await api.me();
    if (!me) return location.replace("login.html");
    const signOut = h("button", { class: "btn btn-sm", type: "button",
      onclick: async () => { await api.signOut(); location.href = "index.html"; } }, "Sign out");

    if (me.status !== "approved") {
      host.className = "narrow";
      Z.clear(host).append(h("div", { class: "panel" },
        h("h1", null, "Account not active"),
        h("p", null, "This account cannot open the portal. Ask the department admin to switch it on."),
        signOut));
      return;
    }

    if (me.must_change) {
      host.className = "narrow";
      Z.clear(host).append(h("div", { class: "panel" },
        h("h1", null, "Choose your own password"),
        h("p", null, `Welcome, ${me.full_name}. Replace the password you were given before you continue.`),
        passwordForm(api, () => location.reload()),
        h("p", null, signOut)));
      return;
    }

    const menu = MENU[me.role];
    const links = menu.map(([key, label]) => h("a", { href: "#" + key }, label));
    const main = h("div", { class: "view" });
    Z.clear(host).append(
      h("aside", { class: "side" },
        h("div", { class: "side-user" }, h("strong", null, me.full_name), h("span", { class: "muted small" }, ROLE[me.role])),
        h("nav", { class: "side-nav", "aria-label": "Portal" }, links),
        signOut),
      main);

    let turn = 0;
    async function draw() {
      const wanted = location.hash.slice(1);
      const key = menu.some((m) => m[0] === wanted) ? wanted : menu[0][0];
      links.forEach((a) => a.setAttribute("aria-current", a.hash === "#" + key ? "page" : "false"));
      const mine = ++turn;
      const view = h("div");
      const ctx = { api, me, refresh: draw, reload: async () => { Object.assign(me, await api.me()); await draw(); } };
      try {
        if (key === "account") account(view, ctx);
        else await Z.views[me.role][key](view, ctx);
      } catch (e) {
        console.error(e);
        view.append(Z.empty(Z.errorText(e)));
      }
      if (mine === turn) Z.clear(main).append(view);   // ignore a slower earlier page
    }
    window.addEventListener("hashchange", () => { window.scrollTo(0, 0); draw(); });
    await draw();
  }

  Z.ready.then(start).catch((e) => { console.error(e); Z.clear(host).append(Z.empty(Z.errorText(e))); });
})();
