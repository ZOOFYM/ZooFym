(function () {
  const Z = window.Zoo, C = window.ZOO_CONTENT, h = Z.h;
  Z.$("#hero-lead").textContent = C.lead;
  C.about.forEach((text) => Z.$("#about-text").append(h("p", null, text)));

  const field = Z.$("#field"), caption = Z.$("#caption"), bar = Z.$("#slides");
  const show = (kind) => {
    Z.clear(field).append(Z.specimen(kind));
    caption.textContent = Z.specimenCaption(kind);
    bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
  };
  [["tissue", "Tissue", "eosin"], ["medusa", "Moon jelly", "alcian"], ["nerve", "Nerve", "green"]]
    .forEach(([kind, label, accent]) =>
      bar.append(h("button", { type: "button", "data-kind": kind, "data-accent": accent, onclick: () => show(kind) }, label)));
  show("tissue");

  Z.publicCourses().then((courses) => {
    if (!courses.length) return Z.clear(Z.$("#course-list")).append(Z.empty("No courses yet."));
    Z.clear(Z.$("#course-list")).append(...courses.map((c) => {
      const href = "course.html?c=" + encodeURIComponent(c.slug);
      return h("article", { class: "course-row", "data-accent": c.accent },
        h("div", { class: "course-thumb", "aria-hidden": "true" }, Z.specimen(c.specimen)),
        h("div", null,
          h("h3", null, h("a", { href }, c.title)),
          Z.courseMeta(c) && h("p", { class: "course-meta" }, Z.courseMeta(c)),
          h("p", null, c.summary)),
        h("a", { class: "btn", href }, "Open course"));
    }));
  });

  /* The admin gets a shortcut from the public list to the screen that adds and deletes courses. */
  Z.ready.then(async (api) => {
    const me = await api.me();
    if (me && me.role === "admin" && me.status === "approved") {
      Z.$("#course-list").before(h("p", null, h("a", { class: "btn btn-primary", href: "portal.html#courses" }, "Add or delete courses")));
    }
  }).catch((e) => console.warn(e));
})();
