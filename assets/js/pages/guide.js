(function () {
  const Z = window.Zoo, h = Z.h, G = window.ZOO_GUIDE, L = window.ZOO_CONTENT.leadership;
  const host = Z.$("#guide");

  const block = (b) => {
    if (b.type === "p") return h("p", null, b.text);
    if (b.type === "list") return h("ul", { class: "ticks guide-list" }, b.items.map((t) => h("li", null, t)));
    if (b.type === "table") return Z.table(b.head, b.rows);
    if (b.type === "note") return h("p", { class: "guide-note" }, b.text);
    return null;
  };

  const duo = (title, items, tone) => h("div", { class: "guide-duo-col", "data-tone": tone },
    h("h2", null, title),
    h("ul", null, items.map(([head, text]) => h("li", null, h("strong", null, head), h("span", null, text)))));

  const person = (p) => h("div", { class: "leader" },
    h("p", { class: "leader-role" }, p.role),
    h("p", { class: "leader-name" }, p.name),
    h("p", { class: "leader-ar", lang: "ar", dir: "rtl" }, p.arabic),
    h("p", { class: "muted small" }, p.note, " ", h("a", { href: p.source, target: "_blank", rel: "noopener" }, "Source")));

  const leadership = h("section", { class: "guide-sec", id: "leaders" },
    h("h2", null, "Who leads the university and the faculty"),
    h("div", { class: "leaders" }, person(L.president), person(L.dean)),
    h("p", { class: "muted small" }, "Checked on " + L.checked + ". The names of vice presidents, vice deans and department heads change often, so they are not listed here. Ask the Student Affairs office or see the university website for the current ones."));

  const sections = G.sections.map((s) => h("section", { class: "guide-sec", id: s.id },
    h("h2", null, s.title), s.blocks.map(block)));

  const contactSec = h("section", { class: "guide-sec", id: "help" },
    h("h2", null, "Where to ask"),
    h("ul", { class: "ticks guide-list" },
      h("li", null, h("strong", null, "Your academic advisor: "), "for study plans, difficulties with courses and decisions about registration."),
      h("li", null, h("strong", null, "The Student Affairs office of the faculty: "), "for attendance records, warnings, excuses, exam schedules and results."),
      h("li", null, h("strong", null, "The Youth Welfare office: "), "for financial help, meal vouchers and student activities.")),
    h("p", null, "Questions about this site or its courses: ", h("a", { href: "portal.html#contact" }, "contact the administration"),
      ". The university website is ", h("a", { href: window.ZOO_CONTENT.contact.website, target: "_blank", rel: "noopener" }, "fayoum.edu.eg"), "."));

  const toc = [["rights", "Your rights and duties"], ...G.sections.map((s) => [s.id, s.title]), ["leaders", "Who leads the university"], ["help", "Where to ask"]];
  const nav = h("nav", { class: "guide-toc", "aria-label": "On this page" },
    h("details", { open: window.matchMedia("(min-width: 901px)").matches ? "" : null },
      h("summary", null, "On this page"),
      h("ol", null, toc.map(([id, t]) => h("li", null, h("a", { href: "#" + id }, t))))));

  Z.clear(host).append(
    h("p", { class: "guide-banner", role: "note" }, h("strong", null, "Please note. "), G.basis + " " + G.caution),
    h("div", { class: "guide-layout" },
      nav,
      h("div", { class: "guide-body" },
        h("section", { class: "guide-sec", id: "rights" },
          h("div", { class: "guide-duo" }, duo("What you are entitled to", G.rights, "rights"), duo("What is expected of you", G.duties, "duties"))),
        sections, leadership, contactSec,
        h("p", { class: "muted small" }, "Study plan of the active programme: ", h("a", { href: "studyplan.html" }, "see every course and its prerequisites"), "."))));

  if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
})();
