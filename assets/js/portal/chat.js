/* Messages: one-to-one and group chat between teaching staff (lecturers and the admin). */
(function () {
  const Z = window.Zoo, h = Z.h;
  const ROLE = { instructor: "Lecturer", admin: "Admin", student: "Student" };

  /* A searchable list of people to pick from: one person (click) or several (tick boxes). */
  function picker(people, { multi = false, onPick, onChange } = {}) {
    const chosen = new Set();
    const search = h("input", { type: "search", placeholder: "Search by name", "aria-label": "Search by name", oninput: draw });
    const list = h("ul", { class: "picker-list" });
    function row(p) {
      const body = [Z.avatarFor(p, "ava-sm"), h("span", { class: "pick-name" }, p.full_name), h("span", { class: "muted small" }, ROLE[p.role] || "")];
      if (!multi) return h("li", null, h("button", { type: "button", class: "pick", onclick: () => onPick(p) }, body));
      const box = h("input", { type: "checkbox", checked: chosen.has(p.id), onchange: () => {
        box.checked ? chosen.add(p.id) : chosen.delete(p.id);
        if (onChange) onChange(chosen.size);
      } });
      return h("li", null, h("label", { class: "pick" }, box, body));
    }
    function draw() {
      const needle = search.value.trim().toLowerCase();
      const shown = people.filter((p) => p.full_name.toLowerCase().includes(needle));
      Z.clear(list).append(...(shown.length ? shown.map(row) : [h("li", { class: "muted small pick-none" }, "Nobody matches.")]));
    }
    draw();
    return { el: h("div", { class: "picker" }, h("div", { class: "picker-search" }, Z.icon("search", 18), search), list), selected: () => [...chosen] };
  }

  const snippet = (t) => (t.length > 70 ? t.slice(0, 70) + "…" : t);
  /* What the conversation list shows for the latest message. */
  const preview = (c) => {
    const n = Number(c.last_files || 0), pics = Number(c.last_images || 0);
    const label = !n ? "" : pics === n ? (n === 1 ? "Photo" : n + " photos") : (n === 1 ? "File" : n + " files");
    return c.last_body ? (label ? label + ": " : "") + snippet(c.last_body) : label || "No messages yet";
  };
  /* Big pictures are reduced before they are sent; everything else is sent as it is. */
  const prepare = async (files) => Promise.all(files.map(async (f) => {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size <= 2.5 * 1048576) return f;
    try {
      const blob = await Z.resizeImage(f, { max: 2200, quality: 0.88 });
      return blob.size < f.size ? new File([blob], f.name.replace(/\.[A-Za-z0-9]+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
    } catch { return f; }
  }));

  async function messages(view, ctx) {
    const { api, me } = ctx;
    const directory = await api.staffDirectory();
    const people = new Map(directory.map((p) => [p.id, p]));
    const who = (id) => people.get(id) || { id, full_name: "Former colleague", role: "instructor", photo_path: null };
    const others = directory.filter((p) => p.id !== me.id);

    let inbox = await api.chatInbox();
    let active = null, conv = null, thread = [], members = [], needle = "";

    const nameOf = (c) => (c.kind === "group" ? c.title : who(c.other_user).full_name);
    const signature = (list) => list.length + ":" + (list.length ? list[list.length - 1].id : "") + ":" + list.filter((m) => m.deleted_at).length;

    /* ----- left: conversation list ----- */
    const search = h("input", { type: "search", placeholder: "Search conversations", "aria-label": "Search conversations",
      oninput: () => { needle = search.value.trim().toLowerCase(); drawList(); } });
    const list = h("ul", { class: "conv-list", "aria-label": "Conversations" });
    const side = h("aside", { class: "chat-side" },
      h("div", { class: "chat-side-head" },
        h("h1", null, "Messages"),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: newDirect }, Z.icon("plus", 16), "New message"),
          h("button", { type: "button", class: "btn btn-sm", onclick: newGroup }, Z.icon("users", 16), "New group")),
        h("div", { class: "picker-search" }, Z.icon("search", 18), search)),
      list);
    const main = h("section", { class: "chat-main", "aria-label": "Conversation" });
    const root = h("div", { class: "chat" }, side, main);

    function drawList() {
      const shown = inbox.filter((c) => !needle || nameOf(c).toLowerCase().includes(needle) || (c.last_body || "").toLowerCase().includes(needle));
      Z.clear(list);
      if (!shown.length) {
        list.append(h("li", { class: "conv-none" }, inbox.length ? "No conversation matches." : "No conversations yet. Choose New message to write to a colleague, or New group to talk to several."));
        return;
      }
      shown.forEach((c) => {
        const direct = c.kind === "direct";
        const last = c.last_deleted ? "Message removed" : (c.last_body || c.last_files)
          ? (c.last_sender === me.id ? "You: " : !direct ? Z.firstName(who(c.last_sender).full_name) + ": " : "") + preview(c)
          : "No messages yet";
        list.append(h("li", null,
          h("button", { type: "button", class: "conv" + (c.unread ? " unread" : ""), "aria-current": c.conversation_id === active ? "true" : "false",
            onclick: () => open(c.conversation_id) },
            direct ? Z.avatarFor(who(c.other_user)) : h("span", { class: "ava ava-group", "aria-hidden": "true" }, Z.icon("users", 22)),
            h("span", { class: "conv-text" },
              h("span", { class: "conv-top" }, h("strong", null, nameOf(c)), h("span", { class: "conv-time" }, Z.shortWhen(c.last_at))),
              h("span", { class: "conv-bottom" }, h("span", { class: "conv-last" }, last),
                c.unread ? h("span", { class: "nav-badge", "aria-label": `${c.unread} unread` }, c.unread > 99 ? "99+" : c.unread) : null)))));
      });
    }

    /* ----- right: one conversation ----- */
    let scroller = null, composerEl = null, stickUntil = 0;
    const nearBottom = () => !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
    function drawThread(stick) {
      const box = Z.thread(thread, { meId: me.id, person: who, showNames: conv.kind === "group", onRemove: remove,
        fileUrl: (f, forDownload) => api.chatFileUrl(f, { download: forDownload }) });
      if (!thread.length) box.append(h("p", { class: "chat-hint" }, conv.kind === "group" ? "No messages yet. Say hello to the group." : "No messages yet. Say hello."));
      const fresh = h("div", { class: "chat-scroll" }, box);
      if (scroller && scroller.isConnected) scroller.replaceWith(fresh);
      scroller = fresh;
      if (stick) stickUntil = Date.now() + 4000;   // pictures load after the first draw: stay at the newest message
      return fresh;
    }
    function drawPane() {
      Z.clear(main);
      scroller = null;
      if (!conv) {
        main.append(h("div", { class: "chat-empty" }, Z.icon("chat", 44),
          h("h2", null, "Select a conversation"),
          h("p", { class: "muted" }, "Write to one colleague, or start a group for a committee, a course team or the whole department.")));
        return;
      }
      const direct = conv.kind === "direct";
      const other = direct ? who(conv.other_user) : null;
      const subtitle = direct ? ROLE[other.role] : `${conv.member_count} ${conv.member_count === 1 ? "member" : "members"}`;
      const header = h("header", { class: "chat-head" },
        h("button", { type: "button", class: "icon-btn chat-back", "aria-label": "Back to conversations", onclick: close }, Z.icon("back")),
        direct ? Z.avatarFor(other) : h("span", { class: "ava ava-group", "aria-hidden": "true" }, Z.icon("users", 22)),
        h("div", { class: "chat-title" }, h("strong", null, nameOf(conv)), h("span", { class: "muted small" }, subtitle)),
        !direct && h("button", { type: "button", class: "btn btn-sm", onclick: showMembers }, Z.icon("users", 16), "Members"));
      const composer = Z.composer({ placeholder: "Write a message…", label: "Message", onSend: send, attach: true });
      composerEl = composer;
      main.append(header, drawThread(true), composer);
      scroller.scrollTop = scroller.scrollHeight;
      Z.autofocus(composer.area);
    }

    async function open(id, { fromUrl } = {}) {
      const c = inbox.find((x) => x.conversation_id === id);
      if (!c) { if (!fromUrl) Z.toast("This conversation is no longer available.", "error"); return; }
      active = id; conv = c;
      root.classList.add("show-thread");
      history.replaceState(null, "", "#messages/" + id);
      [thread, members] = await Promise.all([api.chatMessages(id), c.kind === "group" ? api.chatMembers(id) : []]);
      await api.chatPrefetch(thread.flatMap((m) => m.files || [])).catch(() => {});   // one request for all pictures
      drawList(); drawPane();
      await markRead();
    }
    function close() {
      active = conv = null; thread = []; members = [];
      root.classList.remove("show-thread");
      history.replaceState(null, "", "#messages");
      drawList(); drawPane();
    }
    async function markRead() {
      if (!active) return;
      await api.chatMarkRead(active);
      inbox = await api.chatInbox();
      conv = inbox.find((x) => x.conversation_id === active) || conv;
      drawList();
      ctx.badges().catch(() => {});
    }

    async function send(text, files, progress) {
      const m = await api.chatSend(active, text, await prepare(files), progress);
      thread = [...thread, m];
      const fresh = drawThread(true);
      fresh.scrollTop = fresh.scrollHeight;
      inbox = await api.chatInbox();
      drawList();
    }
    async function remove(m) {
      if (!window.confirm("Remove this message for everyone in the conversation?")) return;
      await Z.run(null, async () => {
        await api.chatRemove(m.id, m.files || []);
        thread = await api.chatMessages(active);
        drawThread();
        inbox = await api.chatInbox(); drawList();
      });
    }

    /* ----- dialogs ----- */
    function newDirect() {
      const p = picker(others, { onPick: (person) => Z.run(null, async () => {
        const id = await api.chatStartDirect(person.id);
        modal.close();
        inbox = await api.chatInbox();
        await open(id);
      }) });
      const modal = Z.modal("New message", [h("p", { class: "muted small" }, "Choose a colleague. Only teaching staff can be messaged here."), p.el]);
    }
    function newGroup() {
      const name = h("input", { required: true, maxlength: 80, placeholder: "For example: Exams committee" });
      const count = h("span", { class: "muted small" }, "Nobody selected");
      const p = picker(others, { multi: true, onChange: (n) => { count.textContent = n ? `${n} selected` : "Nobody selected"; } });
      const button = h("button", { type: "submit", class: "btn btn-primary" }, "Create group");
      const form = h("form", { onsubmit: (e) => {
        e.preventDefault();
        Z.run(button, async () => {
          const chosen = p.selected();
          if (!chosen.length) throw new Error("Choose at least one person for the group.");
          const id = await api.chatCreateGroup(name.value.trim(), chosen);
          modal.close();
          inbox = await api.chatInbox();
          await open(id);
        });
      } }, Z.field("Group name", name), h("div", { class: "field" }, h("span", { class: "field-label" }, "Members"), count, p.el),
        h("p", { class: "muted small" }, "You will be the owner of the group and can add people later. New members only see messages written after they join."), button);
      const modal = Z.modal("New group", form);
    }
    async function showMembers() {
      members = await api.chatMembers(active);
      const owner = conv.is_owner;
      const rows = h("ul", { class: "member-list" }, members.map((p) => h("li", null, Z.avatarFor(p, "ava-sm"),
        h("span", { class: "pick-name" }, p.full_name + (p.user_id === me.id ? " (you)" : "")),
        p.is_owner ? Z.badge("Owner") : h("span", { class: "muted small" }, ROLE[p.role] || ""))));
      const body = [rows];
      const inGroup = new Set(members.map((p) => p.user_id));
      const candidates = others.filter((p) => !inGroup.has(p.id));
      if (owner && candidates.length) {
        const p = picker(candidates, { multi: true });
        const add = h("button", { type: "button", class: "btn btn-primary btn-sm", onclick: () => Z.run(add, async () => {
          const chosen = p.selected();
          if (!chosen.length) throw new Error("Choose at least one person to add.");
          await api.chatAddMembers(active, chosen);
          modal.close();
          inbox = await api.chatInbox();
          conv = inbox.find((x) => x.conversation_id === active) || conv;
          members = await api.chatMembers(active);
          drawList(); drawPane();
          Z.toast(chosen.length === 1 ? "Person added" : `${chosen.length} people added`);
        }) }, "Add to group");
        body.push(h("h3", null, "Add people"), p.el, add);
      }
      body.push(h("div", { class: "modal-foot" }, h("button", { type: "button", class: "btn btn-danger btn-sm", onclick: () => {
        if (!window.confirm("Leave this group? You will stop seeing its messages.")) return;
        Z.run(null, async () => {
          await api.chatLeave(active);
          modal.close();
          inbox = await api.chatInbox();
          close();
          ctx.badges().catch(() => {});
          Z.toast("You left the group");
        });
      } }, "Leave group")));
      const modal = Z.modal(conv.title, body);
    }

    /* ----- keep it fresh: new messages arrive at once, and every 10 s as a fallback ----- */
    async function sync() {
      inbox = await api.chatInbox();
      if (active) {
        const c = inbox.find((x) => x.conversation_id === active);
        if (!c) { close(); return; }
        conv = c;
        const latest = await api.chatMessages(active);
        if (signature(latest) !== signature(thread)) {
          const stick = nearBottom();
          thread = latest;
          await api.chatPrefetch(thread.flatMap((x) => x.files || [])).catch(() => {});
          const fresh = drawThread(stick);
          if (stick) fresh.scrollTop = fresh.scrollHeight;
          if (c.unread) { await api.chatMarkRead(active); inbox = await api.chatInbox(); }
        } else if (c.unread) { await api.chatMarkRead(active); inbox = await api.chatInbox(); }
      }
      drawList();
      ctx.badges().catch(() => {});
    }
    let queued = null;
    const soon = () => { clearTimeout(queued); queued = setTimeout(() => sync().catch((e) => console.warn(e)), 250); };
    ctx.onLeave(api.chatSubscribe(soon));
    ctx.onLeave(Z.every(10000, sync));
    ctx.onLeave(() => clearTimeout(queued));

    main.addEventListener("load", () => { if (scroller && Date.now() < stickUntil) scroller.scrollTop = scroller.scrollHeight; }, true);
    /* drop files anywhere on the conversation */
    const dragging = (e) => composerEl && e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    main.addEventListener("dragover", (e) => { if (dragging(e)) { e.preventDefault(); main.classList.add("dropping"); } });
    main.addEventListener("dragleave", (e) => { if (!main.contains(e.relatedTarget)) main.classList.remove("dropping"); });
    main.addEventListener("drop", (e) => {
      if (!dragging(e)) return;
      e.preventDefault(); main.classList.remove("dropping");
      composerEl.addFiles(e.dataTransfer.files);
    });

    view.append(root);
    drawList(); drawPane();
    if (ctx.arg) await open(ctx.arg, { fromUrl: true });
  }

  Z.views.instructor.messages = messages;
  Z.views.admin.messages = messages;
})();
