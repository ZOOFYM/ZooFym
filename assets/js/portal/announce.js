/* Announcements: the list everyone sees on the home page, and the admin's editor. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const AUDIENCE = [["all", "Everyone"], ["staff", "Teaching staff only"], ["students", "Students only"]];
  const AUDIENCE_NAME = Object.fromEntries(AUDIENCE);

  /* Pinned announcements come first. Each one opens to show its text. */
  Z.announcementList = function (items, { showAudience = false } = {}) {
    if (!items.length) return h("p", { class: "muted" }, "No announcements at the moment.");
    return h("ul", { class: "news" }, items.map((a, i) => h("li", { class: a.pinned ? "pinned" : "" },
      h("details", { open: i === 0 && Boolean(a.body) },
        h("summary", null,
          a.pinned && h("span", { class: "news-pin", title: "Pinned" }, Z.icon("pin", 16)),
          h("span", { class: "news-title" }, a.title),
          h("span", { class: "news-date" }, Z.date(a.created_at)),
          showAudience && Z.badge(AUDIENCE_NAME[a.audience] || a.audience)),
        a.body && h("div", { class: "news-body" }, Z.linkify(a.body))))));
  };

  Z.views.admin.announcements = async (view, ctx) => {
    const { api } = ctx;
    const items = await api.announcements();
    let editing = null;

    const title = h("input", { required: true, maxlength: 140, placeholder: "For example: Exam schedule published" });
    const body = h("textarea", { maxlength: 2000, rows: 5, placeholder: "Optional details. Web links become clickable." });
    const audience = Z.select(AUDIENCE, "all");
    const pinned = h("input", { type: "checkbox" });
    const button = h("button", { type: "submit", class: "btn btn-primary" }, "Post announcement");
    const cancel = h("button", { type: "button", class: "btn", hidden: true, onclick: reset }, "Cancel");
    const heading = h("h2", null, "New announcement");

    function reset() {
      editing = null;
      title.value = body.value = ""; audience.value = "all"; pinned.checked = false;
      button.textContent = "Post announcement"; heading.textContent = "New announcement"; cancel.hidden = true;
    }
    function edit(a) {
      editing = a.id;
      title.value = a.title; body.value = a.body || ""; audience.value = a.audience; pinned.checked = Boolean(a.pinned);
      button.textContent = "Save changes"; heading.textContent = "Edit announcement"; cancel.hidden = false;
      title.scrollIntoView({ block: "center", behavior: "smooth" }); title.focus({ preventScroll: true });
    }

    view.append(h("h1", null, "Announcements"),
      h("p", { class: "muted" }, "Announcements appear on every home page, newest first. Pinned ones stay on top."),
      h("form", { class: "panel news-form", onsubmit: (e) => {
        e.preventDefault();
        Z.run(button, async () => {
          await api.announcementSave({ id: editing, title: title.value, body: body.value, audience: audience.value, pinned: pinned.checked });
          Z.toast(editing ? "Changes saved" : "Announcement posted");
          await ctx.refresh();
        });
      } }, heading, Z.field("Title", title), Z.field("Text", body),
        h("div", { class: "form-grid" }, Z.field("Who sees it", audience),
          h("label", { class: "check news-check" }, pinned, "Pin to the top")),
        h("div", { class: "actions" }, button, cancel)),
      h("h2", null, "Posted announcements"),
      items.length ? h("ul", { class: "list" }, items.map((a) => h("li", null,
        h("div", { class: "grow" }, h("strong", null, a.title),
          h("span", null, [AUDIENCE_NAME[a.audience], a.pinned && "pinned", Z.date(a.created_at)].filter(Boolean).join(", "))),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => edit(a) }, "Edit"),
          h("button", { type: "button", class: "btn btn-sm btn-danger", onclick: (e) => {
            if (!window.confirm(`Remove "${a.title}"?`)) return;
            Z.run(e.currentTarget, async () => { await api.announcementRemove(a.id); Z.toast("Announcement removed"); await ctx.refresh(); });
          } }, "Remove")))))
        : Z.empty("Nothing posted yet. Write the first announcement above."));
  };
})();
