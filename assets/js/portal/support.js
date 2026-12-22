/* Contact the administration: a request form with a private thread for everyone, and the admin's inbox. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const KINDS = [["question", "A question"], ["problem", "A problem with the site"], ["account", "My account or password"],
    ["content", "Lectures, quizzes or timetable"], ["other", "Something else"]];
  const KIND = Object.fromEntries(KINDS);
  const STATUS = { open: ["Open", "warn"], answered: ["Answered", "ok"], closed: ["Closed", ""] };
  const ROLE = { instructor: "Lecturer", admin: "Admin", student: "Student" };
  const statusBadge = (s) => Z.badge(STATUS[s][0], STATUS[s][1]);

  /* One component for both sides: `admin` switches between "my requests" and "everybody's requests". */
  async function support(view, ctx, admin) {
    const { api, me } = ctx;
    let list = await api.supportList();
    let active = null, request = null, thread = [], mode = "list", filter = admin ? "open" : "all";

    const unread = (r) => (admin ? r.admin_unread : r.user_unread);
    const sig = (items) => items.length + ":" + (items.length ? items[items.length - 1].id : "");

    const side = h("aside", { class: "chat-side" });
    const main = h("section", { class: "chat-main", "aria-label": "Request" });
    const root = h("div", { class: "chat" }, side, main);
    const listBox = h("ul", { class: "conv-list", "aria-label": "Requests" });

    function drawSide() {
      const counts = { open: 0, answered: 0, closed: 0 };
      list.forEach((r) => counts[r.status]++);
      Z.clear(side).append(
        h("div", { class: "chat-side-head" },
          h("h1", null, admin ? "Support inbox" : "Contact administration"),
          !admin && h("div", { class: "actions" }, h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: compose }, Z.icon("plus", 16), "New request")),
          admin && h("div", { class: "chips", role: "group", "aria-label": "Show" }, [["open", "Open"], ["answered", "Answered"], ["closed", "Closed"], ["all", "All"]].map(([key, label]) =>
            h("button", { type: "button", class: "chip", "aria-pressed": String(filter === key), onclick: () => { filter = key; drawSide(); } },
              label, key !== "all" ? h("span", { class: "chip-n" }, counts[key]) : null)))),
        listBox);
      Z.clear(listBox);
      const shown = list.filter((r) => filter === "all" || r.status === filter);
      if (!shown.length) {
        listBox.append(h("li", { class: "conv-none" }, admin
          ? (list.length ? "Nothing here." : "No requests yet. When someone writes to the administration, it appears here.")
          : "You have not written to the administration yet. Choose New request to start."));
        return;
      }
      shown.forEach((r) => listBox.append(h("li", null,
        h("button", { type: "button", class: "conv" + (unread(r) ? " unread" : ""), "aria-current": r.id === active && mode === "thread" ? "true" : "false", onclick: () => open(r.id) },
          admin ? Z.avatarFor({ full_name: r.requester ? r.requester.full_name : "?" }) : h("span", { class: "ava ava-group", "aria-hidden": "true" }, Z.icon("support", 22)),
          h("span", { class: "conv-text" },
            h("span", { class: "conv-top" }, h("strong", null, admin && r.requester ? r.requester.full_name : r.subject), h("span", { class: "conv-time" }, Z.shortWhen(r.updated_at))),
            h("span", { class: "conv-bottom" }, h("span", { class: "conv-last" }, admin ? r.subject : KIND[r.category] || ""),
              unread(r) ? h("span", { class: "nav-badge", "aria-label": "New" }, "new") : statusBadge(r.status)))))));
    }

    /* ----- new request (not the admin) ----- */
    function compose() {
      mode = "new"; active = request = null;
      root.classList.add("show-thread");
      history.replaceState(null, "", "#contact");
      drawSide();
      const category = Z.select(KINDS, "question");
      const subject = h("input", { required: true, minlength: 3, maxlength: 140, placeholder: "In a few words" });
      const body = h("textarea", { required: true, maxlength: 4000, rows: 7, placeholder: "Tell us what you need. Include names, course titles or screenshots' details if they help." });
      const button = h("button", { type: "submit", class: "btn btn-primary" }, Z.icon("send", 18), "Send to the administration");
      Z.clear(main).append(
        h("header", { class: "chat-head" },
          h("button", { type: "button", class: "icon-btn chat-back", "aria-label": "Back to requests", onclick: back }, Z.icon("back")),
          h("div", { class: "chat-title" }, h("strong", null, "New request"), h("span", { class: "muted small" }, "Only you and the administration can read it"))),
        h("form", { class: "chat-form", onsubmit: (e) => {
          e.preventDefault();
          Z.run(button, async () => {
            const id = await api.supportCreate({ category: category.value, subject: subject.value.trim(), body: body.value.trim() });
            Z.toast("Sent. The administration will reply here.");
            list = await api.supportList();
            await open(id);
            ctx.badges().catch(() => {});
          });
        } }, h("div", { class: "form-grid" }, Z.field("What is it about?", category), Z.field("Subject", subject)),
          Z.field("Message", body), button));
      Z.autofocus(subject);
    }

    /* ----- one request ----- */
    let scroller = null, shownStatus = null;
    const nearBottom = () => !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
    const personOf = (id) => {
      if (id === me.id) return me;
      if (admin && request && request.requester && id === request.user_id) return { id, ...request.requester };
      return { id, full_name: "Administration", role: "admin", photo_path: null };
    };
    function drawThread() {
      const box = Z.thread(thread, { meId: me.id, person: personOf, showNames: true });
      const fresh = h("div", { class: "chat-scroll" }, box);
      if (scroller && scroller.isConnected) scroller.replaceWith(fresh);
      scroller = fresh;
      return fresh;
    }
    function drawRequest() {
      scroller = null;
      const r = request;
      shownStatus = r.status;
      const closed = r.status === "closed";
      const who = admin && r.requester ? r.requester : null;
      const info = who ? [ROLE[who.role], who.login_id && "ID " + who.login_id, who.student_no && "No. " + who.student_no, who.level && "Level " + who.level].filter(Boolean).join(" · ") : "";
      const composer = Z.composer({ placeholder: closed && !admin ? "This request is closed" : "Write a reply…", label: "Reply", disabled: closed && !admin, onSend: reply });
      Z.clear(main).append(...[
        h("header", { class: "chat-head" },
          h("button", { type: "button", class: "icon-btn chat-back", "aria-label": "Back to requests", onclick: back }, Z.icon("back")),
          who ? Z.avatarFor(who) : h("span", { class: "ava ava-group", "aria-hidden": "true" }, Z.icon("support", 22)),
          h("div", { class: "chat-title" }, h("strong", null, r.subject),
            h("span", { class: "muted small" }, (who ? who.full_name + " · " : "") + (KIND[r.category] || "") + " · " + Z.date(r.created_at))),
          statusBadge(r.status),
          admin && h("button", { type: "button", class: "btn btn-sm", onclick: () => setStatus(closed ? "open" : "closed") }, closed ? "Reopen" : "Close request")),
        info && h("p", { class: "chat-info small muted" }, info),
        closed && !admin && h("p", { class: "chat-info small" }, "This request is closed. If you still need help, send a new request."),
        drawThread(), composer].filter(Boolean));
      scroller.scrollTop = scroller.scrollHeight;
      if (!composer.area.disabled) Z.autofocus(composer.area);
    }

    async function open(id) {
      active = id; mode = "thread";
      request = list.find((x) => x.id === id);
      if (!request) return;
      root.classList.add("show-thread");
      history.replaceState(null, "", (admin ? "#support/" : "#contact/") + id);
      thread = await api.supportThread(id);
      drawSide(); drawRequest();
      await markRead();
    }
    async function markRead() {
      if (!request || !unread(request)) return;
      await api.supportMarkRead(request.id);
      list = await api.supportList();
      request = list.find((x) => x.id === active) || request;
      drawSide();
      ctx.badges().catch(() => {});
    }
    function back() {
      active = request = null; mode = "list"; thread = [];
      root.classList.remove("show-thread");
      history.replaceState(null, "", admin ? "#support" : "#contact");
      drawSide(); drawEmpty();
    }
    async function reply(text) {
      await api.supportReply(active, text);
      thread = await api.supportThread(active);
      list = await api.supportList();
      request = list.find((x) => x.id === active) || request;
      drawSide(); drawRequest();
      ctx.badges().catch(() => {});
    }
    async function setStatus(status) {
      await Z.run(null, async () => {
        await api.supportSetStatus(active, status);
        list = await api.supportList();
        request = list.find((x) => x.id === active);
        drawSide(); drawRequest();
        Z.toast(status === "closed" ? "Request closed" : "Request reopened");
      });
    }

    function drawEmpty() {
      Z.clear(main).append(h("div", { class: "chat-empty" }, Z.icon("support", 44),
        h("h2", null, admin ? "Select a request" : "How can we help?"),
        h("p", { class: "muted" }, admin ? "Replies are private to the person who wrote." : "Ask a question, report a problem or request a change. The administration replies here, and you will see a number on the menu when there is an answer."),
        !admin && h("button", { type: "button", class: "btn btn-primary", onclick: compose }, Z.icon("plus", 18), "New request")));
    }

    async function sync() {
      list = await api.supportList();
      if (request) {
        request = list.find((x) => x.id === active) || request;
        const latest = await api.supportThread(active);
        if (mode === "thread" && request.status !== shownStatus) { thread = latest; drawRequest(); }
        else if (sig(latest) !== sig(thread)) {
          const stick = nearBottom();
          thread = latest;
          if (mode === "thread") { const fresh = drawThread(); if (stick) fresh.scrollTop = fresh.scrollHeight; }
        }
        if (mode === "thread" && unread(request)) await markRead();
      }
      drawSide();
      ctx.badges().catch(() => {});
    }
    ctx.onLeave(Z.every(15000, sync));

    view.append(root);
    drawSide();
    const wanted = ctx.arg && list.find((x) => x.id === ctx.arg);
    if (wanted) await open(wanted.id);
    else if (!admin && !list.length) compose();
    else drawEmpty();
  }

  Z.views.student.contact = (v, c) => support(v, c, false);
  Z.views.instructor.contact = (v, c) => support(v, c, false);
  Z.views.admin.support = (v, c) => support(v, c, true);
})();
