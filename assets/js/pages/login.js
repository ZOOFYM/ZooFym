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

  Z.ready.then(async (api) => {
    if (await api.me()) return location.replace(next());
    Z.clear(host).append(h("div", { class: "panel" },
      h("img", { class: "panel-seal", src: "assets/img/zoology-logo.png", alt: "", width: 112, height: 112 }),
      h("h1", null, "Department portal"),
      signInForm(api),
      h("p", { class: "muted small" }, "The department gives you your login ID and password. If you forget them, ask the department admin."),
      api.mode === "demo" && h("div", { class: "sample-entry" },
        h("p", null, "This is a preview. To see what a student sees:"),
        h("button", { class: "btn btn-block", type: "button",
          onclick: async () => { await api.signInAsSample(); location.href = next(); } }, "Enter as a sample student"))));
  }).catch((e) => { console.error(e); Z.clear(host).append(Z.empty("The sign-in service could not be reached. Please try again later.")); });
})();
