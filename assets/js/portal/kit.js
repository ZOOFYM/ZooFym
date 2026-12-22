/* Small building blocks shared by the portal pages: icons, avatars, dialogs, times and message bubbles. */
(function () {
  const Z = window.Zoo, h = Z.h;

  /* ---------- icons (24 x 24 line drawings) ---------- */
  const ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 7h6"/>',
    quiz: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8l1.5 1.5L12 7"/><path d="M8 14l1.5 1.5L12 13"/><path d="M14.5 9h3M14.5 15h3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    support: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.3c2.2.7 3.5 2.6 3.5 5.7"/>',
    megaphone: '<path d="M3 10v4h4l8 5V5L7 10z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    logout: '<path d="M9 4H5v16h4"/><path d="M16 8l4 4-4 4M20 12H9"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    pin: '<path d="M9 3h6l-1 6 3 3H7l3-3z"/><path d="M12 12v9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    bars: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    paper: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 15.5h7M9 8.5h3"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'
  };
  Z.icon = function (name, size = 20) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", size); svg.setAttribute("height", size);
    svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "icon");
    svg.innerHTML = ICONS[name] || "";   // fixed strings from this file only
    return svg;
  };

  /* ---------- names and pictures ---------- */
  const TITLES = /^(prof|professor|dr|assoc|assist|asst|lecturer|mr|mrs|ms|eng|engineer)\.?$/i;
  Z.initials = (name) => {
    const words = String(name || "?").split(/\s+/).filter((w) => w && !TITLES.test(w));
    const pick = words.length ? words : [String(name || "?")];
    return ((pick[0][0] || "") + (pick.length > 1 ? pick[pick.length - 1][0] : "")).toUpperCase();
  };
  const hue = (s) => { let n = 0; for (const c of String(s || "")) n = (n * 31 + c.charCodeAt(0)) % 997; return n % 5; };
  Z.avatarFor = function (person, size = "") {
    const name = person && person.full_name;
    const url = person && person.photo_path ? Z.imageSrc(Z.api.photoUrl(person.photo_path)) : "";
    if (url) return h("img", { class: "ava " + size, src: url, alt: "", loading: "lazy" });
    return h("span", { class: `ava ava-${hue(name)} ${size}`, "aria-hidden": "true" }, Z.initials(name));
  };
  Z.firstName = (name) => {
    const words = String(name || "").split(/\s+/).filter((w) => w && !TITLES.test(w));
    return words[0] || String(name || "");
  };

  /* ---------- times ---------- */
  const hm = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
  const dm = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  const full = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysAgo = (iso) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 864e5);
  Z.clock = (iso) => (iso ? hm.format(new Date(iso)) : "");
  Z.dayLabel = (iso) => { const n = daysAgo(iso); return n === 0 ? "Today" : n === 1 ? "Yesterday" : full.format(new Date(iso)); };
  Z.sameDay = (a, b) => daysAgo(a) === daysAgo(b);
  Z.shortWhen = (iso) => {
    if (!iso) return "";
    const n = daysAgo(iso);
    return n === 0 ? Z.clock(iso) : n === 1 ? "Yesterday" : n < 7 ? new Date(iso).toLocaleDateString("en-GB", { weekday: "short" }) : dm.format(new Date(iso));
  };

  /* ---------- text with links ---------- */
  Z.linkify = function (text) {
    const out = [];
    String(text).split(/(https?:\/\/[^\s<>"']+)/g).forEach((part, i) => {
      if (i % 2 === 0) { if (part) out.push(part); return; }
      const trail = (part.match(/[.,;:!?)\]]+$/) || [""])[0];
      const url = trail ? part.slice(0, -trail.length) : part;
      out.push(h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, url));
      if (trail) out.push(trail);
    });
    return out;
  };

  /* ---------- dialog ---------- */
  Z.modal = function (title, body, { onClose } = {}) {
    const dialog = h("dialog", { class: "modal", "aria-labelledby": "modal-title" });
    const close = () => { if (dialog.open) dialog.close(); };
    dialog.append(
      h("div", { class: "modal-head" },
        h("h2", { id: "modal-title" }, title),
        h("button", { type: "button", class: "icon-btn", "aria-label": "Close", onclick: close }, Z.icon("close"))),
      h("div", { class: "modal-body" }, body));
    dialog.addEventListener("close", () => { dialog.remove(); if (onClose) onClose(); });
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });   // click on the dim backdrop
    document.body.append(dialog);
    dialog.showModal();
    return { close, el: dialog };
  };

  /* ---------- message bubbles ---------- */
  /* messages: oldest first, each { id, sender_id, body, created_at, deleted_at, from_admin? }
     opts: meId, person(id) -> { full_name, photo_path }, showNames, onRemove(message) */
  Z.thread = function (messages, { meId, person, showNames = false, onRemove } = {}) {
    const box = h("div", { class: "thread", role: "log", "aria-live": "polite", "aria-label": "Messages" });
    let last = null;
    messages.forEach((m) => {
      if (!last || !Z.sameDay(last.created_at, m.created_at)) box.append(h("div", { class: "day-sep" }, h("span", null, Z.dayLabel(m.created_at))));
      const mine = m.sender_id === meId;
      const first = !last || last.sender_id !== m.sender_id || !Z.sameDay(last.created_at, m.created_at)
        || Date.parse(m.created_at) - Date.parse(last.created_at) > 5 * 60e3;
      const who = person(m.sender_id);
      const gone = Boolean(m.deleted_at);
      box.append(h("div", { class: `msg ${mine ? "mine" : "theirs"}${first ? " first" : ""}` },
        !mine && showNames ? (first ? Z.avatarFor(who, "ava-sm") : h("span", { class: "ava-gap" })) : null,
        h("div", { class: "bubble" },
          !mine && showNames && first ? h("div", { class: "msg-name" }, who.full_name) : null,
          h("div", { class: "msg-text" + (gone ? " gone" : "") }, gone ? "This message was removed" : Z.linkify(m.body)),
          h("div", { class: "msg-meta" }, Z.clock(m.created_at),
            mine && !gone && onRemove ? h("button", { type: "button", class: "linklike", onclick: () => onRemove(m) }, "Remove") : null))));
      last = m;
    });
    return box;
  };

  /* A textarea that sends on Enter (Shift+Enter makes a new line). */
  Z.composer = function ({ placeholder, label, onSend, disabled }) {
    const area = h("textarea", { rows: 1, maxlength: 4000, placeholder, "aria-label": label, disabled: Boolean(disabled) });
    const send = h("button", { type: "submit", class: "btn btn-primary send", "aria-label": "Send", disabled: Boolean(disabled) }, Z.icon("send"), h("span", null, "Send"));
    const fit = () => { area.style.height = "auto"; area.style.height = Math.min(area.scrollHeight, 160) + "px"; };
    area.addEventListener("input", fit);
    area.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    });
    const form = h("form", { class: "composer", onsubmit: (e) => {
      e.preventDefault();
      const text = area.value.trim();
      if (!text) return;
      Z.run(send, async () => { await onSend(text); area.value = ""; fit(); area.focus(); });
    } }, area, send);
    form.area = area;
    return form;
  };

  /* Keep a view fresh: run `fn` every `ms` while the page is visible, and when it becomes visible again. */
  // do not pop up the on-screen keyboard on phones when a conversation opens
  Z.autofocus = (el) => { if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) el.focus({ preventScroll: true }); };

  Z.every = function (ms, fn) {
    let busy = false;
    const tick = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try { await fn(); } catch (e) { console.warn(e); } finally { busy = false; }
    };
    const timer = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  };
})();
