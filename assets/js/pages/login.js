(function () {
  const Z = window.Zoo, h = Z.h;
  const host = Z.$("#auth");
  const next = () => {
    const n = Z.param("next") || "";
    return /^quiz\.html\?id=[\w-]+$/.test(n) ? n : "portal.html";
  };

  function signInForm(api) {
    const id = h("input", { required: true, autocomplete: "username", autocapitalize: "none", spellcheck: "false" });
    const password = h("input", { type: "password", required: true, autocomplete: "current-password" });
    const button = h("button", { class: "btn btn-primary btn-block", type: "submit" }, "Sign in");
    return h("form", { onsubmit: (e) => {
      e.preventDefault();
      Z.run(button, async () => { await api.signIn(id.value, password.value); location.href = next(); });
    } }, Z.field("Login ID", id), Z.field("Password", password), button);
  }

  const feature = (icon, text) => h("li", null, h("span", { class: "feat-icon" }, Z.icon(icon, 20)), h("span", null, text));

  Z.ready.then(async (api) => {
    if (await api.me()) return location.replace(next());
    host.className = "wrap auth";
    Z.clear(host).append(
      h("aside", { class: "auth-aside" },
        h("img", { src: "assets/img/zoology-logo.png", alt: "", width: 104, height: 104 }),
        h("h2", null, "Department portal"),
        h("p", null, "Faculty of Science, Fayoum University"),
        h("ul", { class: "feats" },
          feature("book", "Lectures and practical notes for each course"),
          feature("quiz", "Timed quizzes with your score at once"),
          feature("calendar", "The weekly timetable for your level"),
          feature("chat", "Messages between teaching staff"),
          feature("support", "Contact the site administration"))),
      h("div", { class: "auth-main" },
        h("div", { class: "panel" },
          h("h1", null, "Sign in"),
          h("p", { class: "muted" }, "Use the login ID and password that the department gave you."),
          signInForm(api),
          h("p", { class: "muted small" }, "Forgotten your login or password? Ask the department admin."),
          api.mode === "demo" && h("div", { class: "sample-entry" },
            h("p", null, "This is a preview. To see what a student sees:"),
            h("button", { class: "btn btn-block", type: "button",
              onclick: async () => { await api.signInAsSample(); location.href = next(); } }, "Enter as a sample student"))),
        h("p", { class: "auth-back" }, h("a", { href: "index.html" }, "Back to the public website"))));
  }).catch((e) => { console.error(e); Z.clear(host).append(Z.empty("The sign-in service could not be reached. Please try again later.")); });
})();
