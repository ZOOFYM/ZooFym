(function () {
  const Z = window.Zoo, C = window.ZOO_CONTENT, h = Z.h;
  const host = Z.$("#people");

  function draw(photos) {
    const src = (p) => Z.imageSrc(photos[p.id]) || p.photo || "";
    const withPhotos = C.people.some((g) => g.members.some((p) => src(p)));
    const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
    Z.clear(host).append(...C.people.map((group) =>
      h("section", { class: "rank" },
        h("h2", null, group.rank),
        h("ul", { class: "people" }, group.members.map((p) =>
          h("li", null,
            withPhotos && (src(p) ? h("img", { class: "avatar", src: src(p), alt: "", loading: "lazy" })
              : h("span", { class: "avatar", "aria-hidden": "true" }, initials(p.en))),
            p.page ? h("a", { href: C.staffProfileBase + p.page, target: "_blank", rel: "noopener" }, p.en)
              : h("span", null, p.en)))))));
  }

  draw({});
  Z.ready.then((api) => api.staffPhotos()).then((photos) => { if (Object.keys(photos).length) draw(photos); })
    .catch((e) => console.warn(e));
})();
