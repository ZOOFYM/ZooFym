/* Portal shell: sign-in check, top navigation with drop-down menus, unread counters and page switching. */
(function () {
  const Z = window.Zoo, h = Z.h;
  Z.portalHeader = true;   // tells ui.js that this page draws its own header
  const host = Z.$("#portal");
  const ROLE = { student: "Student", instructor: "Lecturer", admin: "Admin" };
  const BASE_TITLE = document.title;

  /* [key, label, icon] */
  const ACADEMIC = [["lectures", "Lectures", "book"], ["quizzes", "Quizzes", "quiz"], ["timetable", "Timetable", "calendar"]];
  const NAV = {
    student: [
      { key: "home", label: "Home", icon: "home" },
      { label: "Academics", icon: "book", items: ACADEMIC },
      { key: "contact", label: "Contact administration", icon: "support", badge: "support" }
    ],
    instructor: [
      { key: "home", label: "Home", icon: "home" },
      { label: "Academics", icon: "book", items: [ACADEMIC[0], ACADEMIC[1], ["results", "Results", "bars"], ACADEMIC[2]] },
      { key: "messages", label: "Messages", icon: "chat", badge: "chat" },
      { key: "assistant", label: "Research assistant", icon: "flask" },
      { key: "contact", label: "Contact administration", icon: "support", badge: "support" }
    ],
    admin: [
      { key: "home", label: "Home", icon: "home" },
      { label: "Academics", icon: "book", items: [ACADEMIC[0], ACADEMIC[1], ["results", "Results", "bars"], ACADEMIC[2]] },
      { key: "messages", label: "Messages", icon: "chat", badge: "chat" },
      { key: "assistant", label: "Research assistant", icon: "flask" },
      { label: "Administration", icon: "sliders", badge: "support", items: [["courses", "Courses", "layers"], ["accounts", "Accounts", "users"],
        ["logins", "New logins", "key"], ["announcements", "Announcements", "megaphone"], ["support", "Support inbox", "inbox", "support"]] }
    ]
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
      Z.field(url ? "Change photo" : "Add a photo", file, "It appears on the public People page and next to your messages."),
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

  /* ---------- drop-down menus ---------- */
  const drops = [];
  function closeDrops(except) {
    drops.forEach((d) => { if (d !== except) d.set(false); });
  }
  function makeDrop(root, button, panel) {
    const d = { set(open) { panel.hidden = !open; button.setAttribute("aria-expanded", String(open)); root.classList.toggle("open", open); } };
    d.set(false);
    button.addEventListener("click", (e) => { e.stopPropagation(); const open = panel.hidden; closeDrops(d); d.set(open); });
    panel.addEventListener("click", (e) => { if (e.target.closest("a, button")) closeDrops(); });
    drops.push(d);
    return d;
  }
  document.addEventListener("click", () => closeDrops());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = document.querySelector(".has-drop.open");
    if (!open) return;
    closeDrops();
    const button = open.querySelector("button");
    if (button) button.focus();
  });

  const badgeEl = (kind) => h("span", { class: "nav-badge", "data-badge": kind, hidden: true, "aria-live": "polite" });

  function buildHeader(me, api) {
    const nav = NAV[me.role];
    const links = [];   // every link to a page, to mark the current one

    const items = nav.map((n) => {
      if (n.items) {
        const button = h("button", { type: "button", class: "pnav-link", "aria-haspopup": "true", "aria-expanded": "false" },
          Z.icon(n.icon, 18), h("span", null, n.label), n.badge ? badgeEl(n.badge) : null, Z.icon("down", 14));
        const panel = h("ul", { class: "drop" }, n.items.map(([key, label, icon, badge]) => {
          const a = h("a", { href: "#" + key }, Z.icon(icon, 18), h("span", null, label), badge ? badgeEl(badge) : null);
          links.push({ key, a, group: button });
          return h("li", null, a);
        }));
        const li = h("li", { class: "has-drop" }, button, panel);
        makeDrop(li, button, panel);
        return li;
      }
      const a = h("a", { class: "pnav-link", href: "#" + n.key }, Z.icon(n.icon, 18), h("span", null, n.label), n.badge ? badgeEl(n.badge) : null);
      links.push({ key: n.key, a });
      return h("li", null, a);
    });

    const signOut = async () => { await api.signOut(); location.href = "index.html"; };
    const userButton = h("button", { type: "button", class: "user-btn", "aria-haspopup": "true", "aria-expanded": "false", "aria-label": "Your account menu" },
      Z.avatarFor(me, "ava-sm"), h("span", { class: "user-name" }, Z.firstName(me.full_name)), Z.icon("down", 14));
    const userPanel = h("div", { class: "drop drop-right" },
      h("div", { class: "drop-head" }, Z.avatarFor(me), h("div", null, h("strong", null, me.full_name),
        h("span", { class: "muted small" }, ROLE[me.role] + (me.login_id ? " · " + me.login_id : "")))),
      h("a", { href: "#account" }, Z.icon("user", 18), h("span", null, "Account and password")),
      h("a", { href: "index.html" }, Z.icon("globe", 18), h("span", null, "Public website")),
      h("button", { type: "button", onclick: signOut }, Z.icon("logout", 18), h("span", null, "Sign out")));
    const userMenu = h("div", { class: "has-drop user-menu" }, userButton, userPanel);
    makeDrop(userMenu, userButton, userPanel);

    const menu = h("nav", { class: "pnav", id: "pnav", "aria-label": "Portal" }, h("ul", null, items));
    const toggle = h("button", { type: "button", class: "menu-toggle pnav-toggle", "aria-expanded": "false", "aria-controls": "pnav",
      onclick: () => {
        const open = menu.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
      } }, Z.icon("menu", 20), h("span", null, "Menu"), badgeEl("all"));
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) { menu.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });

    const header = Z.$("#site-header");
    Z.clear(header).append(
      h("a", { class: "skip", href: "#main" }, "Skip to content"),
      h("div", { class: "ptop" }, h("div", { class: "wrap-wide ptop-row" },
        h("span", null, "Fayoum University · Faculty of Science"),
        h("a", { href: "index.html" }, "Public website"))),
      h("div", { class: "pbar" }, h("div", { class: "wrap-wide pbar-row" },
        h("a", { class: "brand", href: "#home" },
          h("img", { src: "assets/img/zoology-logo-small.png", alt: "", width: 44, height: 44 }),
          h("span", { class: "brand-text" }, h("strong", null, "Department of Zoology"), h("span", null, "Student and staff portal"))),
        toggle, menu, userMenu)));

    return (key) => {
      links.forEach(({ key: k, a, group }) => {
        a.setAttribute("aria-current", k === key ? "page" : "false");
        if (group) group.classList.toggle("active", links.some((l) => l.group === group && l.key === key));
      });
    };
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

    const markCurrent = buildHeader(me, api);
    const routes = new Set(["account"]);
    NAV[me.role].forEach((n) => (n.items ? n.items.forEach((i) => routes.add(i[0])) : routes.add(n.key)));
    const main = h("div", { class: "view" });
    host.className = "wrap-wide portal-main";
    Z.clear(host).append(main);

    /* unread counters on the menu: chat messages and replies from the administration */
    const counts = { chat: 0, support: 0 };
    function paintBadges() {
      const total = counts.chat + counts.support;
      document.querySelectorAll("[data-badge]").forEach((el) => {
        const n = el.dataset.badge === "all" ? total : counts[el.dataset.badge];
        el.textContent = n > 99 ? "99+" : String(n);
        el.hidden = !n;
      });
      document.title = (total ? `(${total}) ` : "") + BASE_TITLE;
    }
    async function refreshBadges() {
      if (me.role !== "student") counts.chat = (await api.chatInbox()).reduce((sum, c) => sum + Number(c.unread || 0), 0);
      const list = await api.supportList();
      counts.support = list.filter((r) => (me.role === "admin" ? r.admin_unread : r.user_unread)).length;
      paintBadges();
      return { ...counts };
    }
    refreshBadges().catch((e) => console.warn(e));
    Z.every(30000, refreshBadges);
    if (me.role !== "student") api.chatSubscribe(() => refreshBadges().catch(() => {}));

    let cleanups = [], turn = 0;
    async function draw() {
      cleanups.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } });
      cleanups = [];
      const [wanted, ...rest] = location.hash.slice(1).split("/");
      const key = routes.has(wanted) ? wanted : "home";
      markCurrent(key);
      const mine = ++turn;
      const view = h("div", { class: "view-inner" });
      const ctx = {
        api, me, arg: rest.join("/"), refresh: draw, badges: refreshBadges,
        reload: async () => { Object.assign(me, await api.me()); await draw(); },
        onLeave: (fn) => { if (mine === turn) cleanups.push(fn); else fn(); }
      };
      try {
        const make = key === "account" ? account : Z.views[me.role][key];
        if (!make) throw new Error("This page is not available for your account.");
        await make(view, ctx);
      } catch (e) {
        console.error(e);
        view.append(Z.empty(Z.errorText(e)));
      }
      if (mine === turn) Z.clear(main).append(view);   // ignore a slower earlier page
    }
    window.addEventListener("hashchange", () => { closeDrops(); window.scrollTo(0, 0); draw(); });
    await draw();
  }

  // wait until every script of this page has run, so that all views are registered
  const parsed = document.readyState === "loading" ? new Promise((r) => document.addEventListener("DOMContentLoaded", r)) : Promise.resolve();
  Promise.all([Z.ready, parsed]).then(([api]) => start(api)).catch((e) => { console.error(e); Z.clear(host).append(Z.empty(Z.errorText(e))); });
})();
