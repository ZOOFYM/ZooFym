/* Shared helpers: DOM building, header and footer, formatting, CSV, start-up. */
(function () {
  const Z = (window.Zoo = window.Zoo || {});
  const C = window.ZOO_CONTENT;
  const CFG = window.ZOO_CONFIG || {};

  /* Build elements. Text is always inserted as text, never as HTML. */
  Z.h = function (tag, attrs, ...children) {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "value") value = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    if (value !== undefined) el.value = value;
    return el;
  };
  const h = Z.h;
  Z.$ = (sel, root = document) => root.querySelector(sel);
  Z.clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };
  Z.param = (name) => new URLSearchParams(location.search).get(name);

  Z.DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  Z.KINDS = { lecture: "Lecture", lab: "Practical", reference: "Reference", video: "Video", section: "Section" };

  const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const timeFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  Z.date = (iso) => (iso ? dateFmt.format(new Date(iso)) : "");
  Z.dateTime = (iso) => (iso ? timeFmt.format(new Date(iso)) : "");
  Z.toLocalInput = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  Z.fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

  Z.safeUrl = (u) => (/^(https?:|blob:)/i.test(u || "") ? u : null);

  Z.toast = function (message, type = "ok") {
    let box = Z.$("#toasts");
    if (!box) { box = h("div", { id: "toasts", "aria-live": "polite" }); document.body.append(box); }
    const t = h("div", { class: "toast toast-" + type, role: type === "error" ? "alert" : "status" }, message);
    box.append(t);
    setTimeout(() => t.remove(), type === "error" ? 7000 : 3500);
  };
  Z.errorText = (e) => (e && e.message) || "Something went wrong. Please try again.";

  /* Run an async action from a button: block double clicks and show errors. */
  Z.run = async function (button, fn) {
    if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }
    try { return await fn(); }
    catch (e) { console.error(e); Z.toast(Z.errorText(e), "error"); }
    finally { if (button) { button.disabled = false; button.removeAttribute("aria-busy"); } }
  };

  let fieldCount = 0;
  Z.field = (label, control, hint) => {
    if (!control.id) control.id = "field-" + ++fieldCount;
    const note = hint && h("small", { id: control.id + "-hint" }, hint);
    if (note) control.setAttribute("aria-describedby", note.id);
    return h("div", { class: "field" }, h("label", { class: "field-label", for: control.id }, label), control, note);
  };
  Z.select = (options, value, attrs) =>
    h("select", { ...attrs, value: value ?? "" }, options.map(([v, t]) => h("option", { value: v }, t)));
  Z.empty = (text, action) => h("div", { class: "empty" }, h("p", null, text), action);
  Z.badge = (text, tone) => h("span", { class: "badge" + (tone ? " badge-" + tone : "") }, text);
  Z.table = (headers, rows) =>
    h("div", { class: "table-wrap" },
      h("table", { class: "data" },
        h("thead", null, h("tr", null, headers.map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", null, rows.map((r) => h("tr", null, r.map((c, i) => h("td", { "data-label": headers[i] }, c)))))));

  /* ---------- logins ---------- */
  Z.LOGIN_DOMAIN = "id.zoology.local";   // must match create_login() in database/schema.sql
  Z.normalizeId = (v) => String(v || "").trim().toLowerCase().replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x0660);
  Z.validId = (id) => /^[a-z0-9][a-z0-9._-]{1,39}$/.test(id);

  /* ---------- pictures ---------- */
  Z.imageSrc = (u) => (/^(https?:|blob:|data:image\/(jpeg|png|webp|gif);)/i.test(u || "") ? u : "");
  Z.isImage = (m) => /^data:image\//.test(m.storage_path || "") || /\.(jpe?g|png|gif|webp)$/i.test(m.storage_path || "");

  /* Shrink a chosen picture to a JPEG before it is uploaded. */
  Z.resizeImage = async function (file, { max = 1600, square = false, quality = 0.86 } = {}) {
    let bitmap;
    try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { throw new Error("This picture could not be read. Use a JPG or PNG file."); }
    let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
    if (square) { const side = Math.min(sw, sh); sx = (sw - side) / 2; sy = (sh - side) / 2; sw = sh = side; }
    const scale = Math.min(1, max / Math.max(sw, sh));
    const canvas = h("canvas", { width: Math.round(sw * scale), height: Math.round(sh * scale) });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("The picture could not be prepared."))), "image/jpeg", quality));
  };
  Z.toDataUrl = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("The file could not be read."));
    r.readAsDataURL(blob);
  });

  /* Full-size view of a picture, over the page. */
  Z.zoom = function (src, alt) {
    const dialog = h("dialog", { class: "zoom", "aria-label": alt },
      h("img", { src, alt }),
      h("button", { type: "button", class: "btn btn-sm", onclick: () => dialog.close() }, "Close"));
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  };

  /* A small picture that opens full size. getUrl may be slow (signed links). */
  Z.thumb = function (getUrl, alt, className = "thumb") {
    const img = h("img", { alt, loading: "lazy" });
    const button = h("button", { type: "button", class: className, "aria-label": "Enlarge: " + alt,
      onclick: () => img.getAttribute("src") && Z.zoom(img.src, alt) }, img);
    Promise.resolve().then(getUrl).then((url) => { if (Z.imageSrc(url)) img.src = url; })
      .catch((e) => { console.warn(e); button.replaceWith(h("span", { class: "muted small" }, "Picture not available")); });
    return button;
  };

  /* ---------- CSV ---------- */
  Z.parseCsv = function (text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    text = text.replace(/^\uFEFF/, "");
    const firstLine = text.split(/\r?\n/)[0];
    const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"' && cell === "") quoted = true;
      else if (ch === sep) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
  };
  /* Header row becomes object keys (lower case, spaces to underscores). */
  Z.csvObjects = function (text) {
    const [head, ...rest] = Z.parseCsv(text);
    if (!head) return [];
    const keys = head.map((k) => k.trim().toLowerCase().replace(/\s+/g, "_"));
    return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || "").trim()])));
  };
  Z.download = function (filename, rows) {
    const esc = (v) => {
      let s = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;   // stop spreadsheet formula injection
      return /[",;\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = h("a", { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  Z.readFile = (file) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("The file could not be read."));
    r.readAsText(file);
  });

  /* ---------- Header and footer ---------- */
  /* Same two-tier header as the portal: a thin university strip above the department bar. */
  const NAV = [
    ["home", "Home", "index.html"],
    ["studyplan", "Study plan", "studyplan.html"],
    ["courses", "Courses", "index.html#courses"],
    ["timetable", "Timetable", "timetable.html"],
    ["guide", "Student guide", "guide.html"],
    ["people", "Academic staff", "people.html"],
    ["publications", "Publications", "publications.html"]
  ];

  Z.renderHeader = function (user) {
    const host = Z.$("#site-header");
    if (!host || Z.portalHeader) return;   // the portal page draws its own header
    const active = document.body.dataset.page;
    const menu = h("nav", { id: "pnav", class: "pnav", "aria-label": "Main" },
      h("ul", null, NAV.map(([key, label, href]) =>
        h("li", null, h("a", { class: "pnav-link", href, "aria-current": key === active ? "page" : null }, label)))));
    const toggle = h("button", { class: "menu-toggle pnav-toggle", type: "button", "aria-expanded": "false", "aria-controls": "pnav",
      onclick: () => {
        const open = menu.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
      } }, "Menu");
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) { menu.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
    });
    Z.clear(host).append(
      h("a", { class: "skip", href: "#main" }, "Skip to content"),
      h("div", { class: "ptop" }, h("div", { class: "wrap ptop-row" },
        h("a", { href: C.contact.website, target: "_blank", rel: "noopener" }, "Fayoum University · Faculty of Science"),
        h("span", { class: "ptop-links" },
          h("a", { href: user ? "portal.html" : "login.html" }, "Student and staff portal"),
          h("a", { href: "portal.html#contact" }, "Contact the administration")))),
      h("div", { class: "pbar" }, h("div", { class: "wrap pbar-row" },
        h("a", { class: "brand", href: "index.html" },
          h("img", { src: "assets/img/zoology-logo-small.png", alt: "", width: 44, height: 44 }),
          h("span", { class: "brand-text" }, h("strong", null, "Department of Zoology"), h("span", null, "Faculty of Science, Fayoum University"))),
        toggle, menu,
        h("a", { class: "btn btn-primary btn-sm pbar-cta", href: user ? "portal.html" : "login.html" }, user ? "My portal" : "Sign in"))));
  };

  Z.renderFooter = function () {
    const host = Z.$("#site-footer");
    if (!host) return;
    const c = C.contact;
    const list = (items) => h("ul", null, items.map(([label, href, external]) =>
      h("li", null, h("a", Object.assign({ href }, external ? { target: "_blank", rel: "noopener" } : {}), label))));
    Z.clear(host).append(
      h("div", { class: "wrap footer-grid", id: "contact" },
        h("div", { class: "footer-about" },
          h("div", { class: "footer-brand" },
            h("img", { src: "assets/img/zoology-logo.png", alt: "Department of Zoology emblem", width: 96, height: 96, loading: "lazy" }),
            h("div", null, h("strong", null, "Department of Zoology"), h("p", null, "Faculty of Science, Fayoum University"))),
          h("div", { class: "footer-logos" },
            h("img", { src: "assets/img/fayoum-university.png", alt: "Fayoum University", width: 115, height: 44 }),
            h("img", { src: "assets/img/faculty-of-science.png", alt: "Faculty of Science", width: 44, height: 44 }))),
        h("div", null, h("h2", null, "The department"),
          list([["About the department", "index.html#about"], ["Programmes", "index.html#programmes"], ["Study plan", "studyplan.html"], ["Courses", "index.html#courses"], ["Student guide", "guide.html"], ["Academic staff", "people.html"], ["Scientific publications", "publications.html"], ["Weekly timetable", "timetable.html"]])),
        h("div", null, h("h2", null, "Students and staff"),
          list([["Sign in to the portal", "login.html"], ["Contact the administration", "portal.html#contact"], ["Fayoum University website", c.website, true]])),
        h("div", null, h("h2", null, "Contact"),
          h("p", null, c.address),
          c.phone && h("p", null, "Phone: ", h("a", { href: "tel:" + c.phone.replace(/\s/g, "") }, c.phone)),
          c.email && h("p", null, "E-mail: ", h("a", { href: "mailto:" + c.email }, c.email)))),
      h("div", { class: "wrap footer-note" }, `© ${new Date().getFullYear()} Department of Zoology, Faculty of Science, Fayoum University`));
  };

  /* ---------- Start-up ---------- */
  /* Bump this (and the ?v= in the pages) whenever files change, so browsers do not keep old copies. */
  Z.version = "20261223f";
  const loadScript = (src) => new Promise((res, rej) => {
    const s = h("script", { src: /^assets\//.test(src) ? src + "?v=" + Z.version : src });
    s.onload = res;
    s.onerror = () => rej(new Error("Could not load " + src + ". Check your internet connection."));
    document.head.append(s);
  });

  Z.isLive = Boolean(CFG.supabaseUrl && CFG.supabaseKey);

  async function start() {
    if (Z.isLive) {
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js");
      await loadScript("assets/js/api-live.js");
    } else {
      await loadScript("assets/js/preview-logins.js").catch((e) => console.warn(e));
      await loadScript("assets/js/api-demo.js");
    }
    Z.api = Z.createApi(CFG);
    return Z.api;
  }

  /* Courses for public pages: the built-in list is used only if the database is unreachable,
     so that courses the admin deleted stay deleted. */
  Z.publicCourses = async function () {
    try {
      const api = await Z.ready;
      return await api.courses();
    } catch (e) { console.warn(e); }
    return C.courses.map((c, i) => ({ ...c, id: c.slug, sort: i }));
  };

  /* The emblem of a course: its own drawing when its code is known, otherwise null (callers then use the specimen picture). */
  Z.courseAccent = (c) => (window.ZOO_LOGOS && c.code && window.ZOO_LOGOS.accent(c.code)) || c.accent;
  Z.courseLogoAlt = (c) => (window.ZOO_LOGOS && c.code && window.ZOO_LOGOS.alt(c.code)) || "";
  Z.courseLogo = (c, opts) => {
    const markup = window.ZOO_LOGOS && c.code ? window.ZOO_LOGOS.svg(c.code, { title: c.title, compact: Boolean(opts && opts.compact) }) : null;
    if (!markup) return null;
    const t = document.createElement("template");
    t.innerHTML = markup;
    return t.content.firstElementChild;
  };

  Z.renderHeader(null);
  Z.renderFooter();
  Z.ready = start();
  Z.ready.then(async (api) => {
    if (api.mode === "demo") {
      document.body.prepend(h("div", { class: "demo-bar" },
        h("div", { class: "wrap" }, "Preview mode: sample data, saved only in this browser. ",
          h("button", { type: "button", class: "linklike", onclick: () => { api.reset(); location.reload(); } }, "Reset sample data"))));
    }
    const user = await api.me();
    Z.renderHeader(user);
  }).catch((e) => { console.error(e); Z.toast(Z.errorText(e), "error"); });
})();
