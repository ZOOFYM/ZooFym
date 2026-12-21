/* Admin only: logins, accounts, courses and the timetable. */
(function () {
  const Z = window.Zoo, h = Z.h;
  const views = Z.views.admin;

  const C = window.ZOO_CONTENT;
  const ROLES = { student: "Student", instructor: "Lecturer", admin: "Admin" };
  let made = [], saved = true;   // new logins stay here until the page is closed
  window.addEventListener("beforeunload", (e) => { if (!saved) e.preventDefault(); });

  function madePanel() {
    if (!made.length) return null;
    return h("div", { class: "panel creds" },
      h("h2", null, `${made.length} new ${made.length === 1 ? "password" : "passwords"}`),
      h("p", { class: "warn-text" }, "Download this list now. Passwords cannot be shown again after you close the page."),
      h("p", null, h("button", { type: "button", class: "btn btn-primary", onclick: () => {
        Z.download("zoology-logins.csv", [["Name", "Login ID", "Password"], ...made.map((x) => [x.full_name, x.login_id, x.password])]);
        saved = true;
      } }, "Download list (opens in Excel)")),
      Z.table(["Name", "Login ID", "Password"], made.map((x) => [x.full_name, h("code", null, x.login_id), h("code", null, x.password)])));
  }

  function studentRows(text) {
    return Z.csvObjects(text).map((r, i) => {
      const number = Z.normalizeId(r.number || r.student_number);
      const login_id = Z.normalizeId(r.login_id) || number;
      const level = Z.normalizeId(r.level);
      if (!r.name || !Z.validId(login_id) || (level && !/^[1-4]$/.test(level))) {
        throw new Error(`Row ${i + 2}: it needs a name, a student number and a level from 1 to 4.`);
      }
      return { full_name: r.name, login_id, student_no: number || null, level: level ? Number(level) : null, role: "student" };
    });
  }

  views.logins = async (view, { api, refresh }) => {
    const users = await api.users();
    const taken = new Set(users.map((u) => u.login_id).filter(Boolean));
    const staff = C.people.flatMap((g) => g.members).filter((p) => p.id);
    const missing = staff.filter((p) => !taken.has(p.id));

    async function create(list) {
      let count = 0;
      try {
        // small batches: each password takes the database a moment
        for (let i = 0; i < list.length; i += 30) {
          const batch = await api.createLogins(list.slice(i, i + 30));
          made.push(...batch); count += batch.length;
          if (batch.length) saved = false;
        }
        const skipped = list.length - count;
        Z.toast(`Created ${count} ${count === 1 ? "login" : "logins"}.` +
          (skipped ? ` ${skipped} already existed and were not changed.` : ""));
      } finally {
        await refresh();
        window.scrollTo(0, 0);
      }
    }

    const staffButton = h("button", { type: "button", class: "btn btn-primary", disabled: !missing.length, onclick: () => {
      if (!window.confirm(`Create ${missing.length} lecturer logins?`)) return;
      Z.run(staffButton, () => create(missing.map((p) => ({ login_id: p.id, full_name: p.en, role: "instructor" }))));
    } }, missing.length ? `Create ${missing.length} staff logins` : "All staff have logins");

    const csv = h("input", { type: "file", accept: ".csv,text/csv", onchange: async () => {
      try {
        const rows = studentRows(await Z.readFile(csv.files[0]));
        if (!rows.length) throw new Error("The file has no students.");
        if (window.confirm(`Create logins for ${rows.length} students?`)) await create(rows);
      } catch (e) { Z.toast(Z.errorText(e), "error"); }
      csv.value = "";
    } });

    const name = h("input", { required: true, maxlength: 120 });
    const loginId = h("input", { required: true, maxlength: 40, autocapitalize: "none", spellcheck: "false" });
    const role = Z.select([["student", "Student"], ["instructor", "Lecturer"]], "student");
    const level = Z.select([["", "Not set"], ...Z.levelOptions], "1");
    const one = h("button", { class: "btn btn-primary", type: "submit" }, "Create login");

    view.append(...[h("h1", null, "New logins"), madePanel(),
      h("div", { class: "panel" }, h("h2", null, "Teaching staff"),
        h("p", null, `${staff.length} staff are listed on the People page, with IDs ${staff[0].id} to ${staff[staff.length - 1].id}. ` +
          (missing.length ? `${missing.length} have no login yet.` : "They all have a login. To give someone a new password, use Accounts.")),
        staffButton),
      h("div", { class: "panel" }, h("h2", null, "Students from a spreadsheet"),
        h("p", { class: "muted small" }, "Columns: name, number, level. Each student's number becomes their login ID. In Excel, save as CSV (UTF-8)."),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => Z.download("students-template.csv",
            [["name", "number", "level"], ["Student Name", "2026001", "1"]]) }, "Download template"),
          csv)),
      h("form", { class: "panel", onsubmit: (e) => {
        e.preventDefault();
        Z.run(one, async () => {
          const id = Z.normalizeId(loginId.value);
          if (!Z.validId(id)) throw new Error("The login ID needs 2 to 40 English letters, digits, dots or dashes.");
          if (taken.has(id)) throw new Error("This login ID is already used.");
          const student = role.value === "student";
          await create([{ login_id: id, full_name: name.value.trim(), role: role.value,
            student_no: student ? id : null, level: student && level.value ? Number(level.value) : null }]);
        });
      } }, h("h2", null, "One person"),
        h("div", { class: "form-grid" }, Z.field("Full name", name), Z.field("Login ID", loginId, "For a student, the student number"),
          Z.field("Role", role), Z.field("Level", level)),
        one)].filter(Boolean));
  };

  views.accounts = async (view, { api, me }) => {
    const users = await api.users();
    const out = h("div"), notice = h("div", { "aria-live": "polite" });
    const change = (u, field) => async (e) => {
      const control = e.target;
      try {
        const value = field === "level" ? (control.value ? Number(control.value) : null) : control.value.trim();
        await api.updateUser(u.id, { [field]: value });
        u[field] = value;
        Z.toast("Saved");
      } catch (err) { control.value = u[field] ?? ""; Z.toast(Z.errorText(err), "error"); }
    };
    const reset = (u) => (e) => {
      const b = e.currentTarget;
      if (!window.confirm(`Give ${u.full_name} a new password? The old one stops working.`)) return;
      Z.run(b, async () => {
        const password = await api.resetPassword(u.id);
        Z.clear(notice).append(h("div", { class: "panel creds" }, h("h2", null, "New password"),
          h("p", null, `${u.full_name}, login ID `, h("code", null, u.login_id || u.email), ", password ", h("code", null, password)),
          h("p", { class: "warn-text" }, "Write it down now. It cannot be shown again.")));
        window.scrollTo(0, 0);
      });
    };
    const draw = (text) => {
      const q = Z.normalizeId(text);
      const list = users.filter((u) => !q || [u.full_name, u.login_id, u.email, u.student_no].some((v) => String(v || "").toLowerCase().includes(q)));
      const shown = list.slice(0, 100);
      Z.clear(out).append(...[
        shown.length ? Z.table(["Name", "Number", "Level", "Role", "Status", ""], shown.map((u) => [
          h("div", null, h("input", { value: u.full_name, "aria-label": "Name", onchange: change(u, "full_name") }),
            h("div", { class: "muted small" }, u.login_id ? "ID: " + u.login_id : u.email)),
          h("input", { value: u.student_no || "", "aria-label": "Student number", onchange: change(u, "student_no") }),
          Z.select([["", "None"], ...Z.levelOptions], u.level ? String(u.level) : "", { "aria-label": "Level", onchange: change(u, "level") }),
          Z.select(Object.entries(ROLES), u.role, { "aria-label": "Role", disabled: u.id === me.id, onchange: change(u, "role") }),
          Z.select([...(u.status === "pending" ? [["pending", "Waiting"]] : []), ["approved", "Active"], ["rejected", "Blocked"]], u.status,
            { "aria-label": "Status", disabled: u.id === me.id, onchange: change(u, "status") }),
          u.id !== me.id && h("button", { type: "button", class: "btn btn-sm", onclick: reset(u) }, "Reset password")
        ])) : Z.empty("No account matches."),
        list.length > shown.length && h("p", { class: "muted small" }, `Showing 100 of ${list.length}. Search to find the others.`)
      ].filter(Boolean));
    };
    const search = h("input", { type: "search", placeholder: "Name, login ID or number", oninput: () => draw(search.value) });
    draw("");
    view.append(h("h1", null, "Accounts"), notice,
      h("p", { class: "muted" }, "Block an account to stop it signing in to the portal. Lecturers can upload only to the courses you assign under Courses."),
      h("div", { class: "toolbar" }, Z.field("Search", search)), out);
  };

  const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  views.courses = async (view, ctx) => {
    const { api, refresh } = ctx;
    const [courses, users, links] = await Promise.all([api.courses(), api.users(), api.assignments()]);
    const lecturers = users.filter((u) => u.role === "instructor" && u.status === "approved");
    const names = (c) => links.filter((l) => l.course_id === c.id)
      .map((l) => (lecturers.find((u) => u.id === l.instructor_id) || {}).full_name).filter(Boolean).join(", ");
    const open = (c) => { Z.clear(view).append(courseForm(ctx, c, courses, lecturers, links)); window.scrollTo(0, 0); };

    view.append(h("h1", null, "Courses"),
      h("div", { class: "toolbar" }, h("button", { class: "btn btn-primary", type: "button", onclick: () => open() }, "Add course")),
      courses.length ? h("ul", { class: "list" }, courses.map((c) => h("li", { "data-accent": c.accent },
        h("div", { class: "grow" }, h("strong", null, c.title),
          h("span", null, [Z.courseMeta(c), names(c) ? "Taught by " + names(c) : "No lecturer assigned"].filter(Boolean).join(". "))),
        h("div", { class: "actions" },
          h("button", { class: "btn btn-sm", type: "button", onclick: () => open(c) }, "Edit"),
          h("button", { class: "btn btn-sm btn-danger", type: "button", onclick: (e) => {
            const b = e.currentTarget;
            if (!window.confirm(`Delete "${c.title}" with all its lectures, quizzes and results? This cannot be undone.`)) return;
            Z.run(b, async () => { await api.deleteCourse(c.id); Z.toast("Course deleted"); await refresh(); });
          } }, "Delete")))))
        : Z.empty("No courses yet."));
  };

  function courseForm({ api, refresh }, course, courses, lecturers, links) {
    const c = course || { topics: [], accent: "hema", specimen: "tissue", summary: "" };
    const num = (v) => (v === "" ? null : Number(v));
    const title = h("input", { required: true, maxlength: 160, value: c.title || "" });
    const code = h("input", { value: c.code || "" });
    const level = Z.select([["", "Not set"], ...Z.levelOptions], c.level ? String(c.level) : "");
    const term = Z.select([["", "Not set"], ["1", "Term 1"], ["2", "Term 2"], ["3", "Summer"]], c.term ? String(c.term) : "");
    const hours = h("input", { type: "number", min: 0.5, max: 12, step: 0.5, value: c.credit_hours ?? "" });
    const summary = h("textarea", { value: c.summary });
    const topics = h("textarea", { rows: 8, value: (c.topics || []).join("\n") });
    const accent = Z.select([["hema", "Navy"], ["eosin", "Rose"], ["alcian", "Teal"], ["green", "Green"]], c.accent);
    const drawing = Z.select([["tissue", "Tissue section"], ["medusa", "Moon jelly"], ["nerve", "Nerve impulse"]], c.specimen || "tissue");
    const boxes = lecturers.map((u) => {
      const box = h("input", { type: "checkbox" });
      box.checked = Boolean(course) && links.some((l) => l.course_id === course.id && l.instructor_id === u.id);
      return { u, box, was: box.checked };
    });
    const button = h("button", { class: "btn btn-primary", type: "submit" }, "Save course");

    return h("form", { onsubmit: (e) => {
      e.preventDefault();
      Z.run(button, async () => {
        const slug = course ? course.slug : slugify(title.value) || "course-" + Date.now();
        await api.saveCourse({ id: course && course.id, slug, title: title.value.trim(), code: code.value.trim() || null,
          level: num(level.value), term: num(term.value), credit_hours: num(hours.value), summary: summary.value.trim(),
          topics: topics.value.split("\n").map((t) => t.trim()).filter(Boolean), accent: accent.value, specimen: drawing.value,
          sort: course ? course.sort : courses.length + 1 });
        const saved = (await api.courses()).find((x) => x.slug === slug);
        for (const { u, box, was } of boxes) {
          if (box.checked && !was) await api.assign(saved.id, u.id);
          if (!box.checked && was) await api.unassign(saved.id, u.id);
        }
        Z.toast("Course saved");
        await refresh();
      });
    } },
      h("h1", null, course ? "Edit course" : "Add course"),
      h("div", { class: "panel" },
        h("div", { class: "form-grid" }, Z.field("Title", title), Z.field("Course code", code), Z.field("Level", level),
          Z.field("Term", term), Z.field("Credit hours", hours)),
        Z.field("Short description", summary),
        Z.field("Topics", topics, "One topic on each line"),
        h("div", { class: "form-grid" }, Z.field("Colour", accent), Z.field("Drawing", drawing))),
      h("div", { class: "panel" }, h("h2", null, "Lecturers of this course"),
        boxes.length ? boxes.map(({ u, box }) => h("label", { class: "check" }, box, u.full_name))
          : h("p", { class: "muted" }, "No lecturer accounts yet. Create them under New logins.")),
      h("div", { class: "actions" }, button, h("button", { type: "button", class: "btn", onclick: () => refresh() }, "Cancel")));
  }

  /* ---------- timetable ---------- */
  const DAY_AR = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  const clock = (v) => {
    const m = String(v).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, "0") + ":" + m[2] : null;
  };
  function timetableRows(text) {
    return Z.csvObjects(text).map((r, i) => {
      const d = String(r.day || "").trim().toLowerCase();
      let day = Z.DAYS.findIndex((x) => x.toLowerCase() === d || x.toLowerCase().slice(0, 3) === d);
      if (day < 0) day = DAY_AR.indexOf(String(r.day || "").trim());
      const start_time = clock(r.start), end_time = clock(r.end), level = Number(r.level);
      const kind = (r.type || "lecture").toLowerCase();
      if (day < 0 || !start_time || !end_time || end_time <= start_time || ![1, 2, 3, 4].includes(level) || !r.course || !["lecture", "lab", "section"].includes(kind)) {
        throw new Error(`Row ${i + 2} is not complete or has a wrong value.`);
      }
      return { level, day, start_time, end_time, course_title: r.course, kind, room: r.room || "", lecturer: r.lecturer || "" };
    });
  }

  views.timetable = async (view, { api, refresh }) => {
    const [entries, courses] = await Promise.all([api.timetable(), api.courses()]);
    const level = Z.select(Z.levelOptions, sessionLevel);
    const day = Z.select(Z.DAYS.map((d, i) => [String(i), d]), "0");
    const from = h("input", { type: "time", required: true, value: "09:00" });
    const to = h("input", { type: "time", required: true, value: "11:00" });
    const course = h("input", { required: true, list: "course-titles" });
    const kind = Z.select(["lecture", "lab", "section"].map((k) => [k, Z.KINDS[k]]), "lecture");
    const room = h("input"), lecturer = h("input");
    const add = h("button", { class: "btn btn-primary", type: "submit" }, "Add class");
    const out = h("div");
    const draw = () => {
      sessionLevel = level.value;
      Z.clear(out).append(Z.timetableView(entries.filter((e) => String(e.level) === level.value), (entry) =>
        h("button", { class: "btn btn-sm btn-danger", type: "button", onclick: (e) => {
          const b = e.currentTarget;
          if (!window.confirm(`Remove ${entry.course_title} from ${Z.DAYS[entry.day]}?`)) return;
          Z.run(b, async () => { await api.timetableDelete(entry.id); Z.toast("Removed"); await refresh(); });
        } }, "Remove")));
    };
    level.addEventListener("change", draw);

    const csv = h("input", { type: "file", accept: ".csv,text/csv", onchange: async () => {
      try {
        const rows = timetableRows(await Z.readFile(csv.files[0]));
        if (!rows.length) throw new Error("The file has no classes.");
        await api.timetableAdd(rows);
        Z.toast(rows.length + " classes added");
        await refresh();
      } catch (e) { Z.toast(Z.errorText(e), "error"); }
      csv.value = "";
    } });

    draw();
    view.append(h("h1", null, "Timetable"),
      h("form", { class: "panel", onsubmit: (e) => {
        e.preventDefault();
        Z.run(add, async () => {
          if (to.value <= from.value) throw new Error("The end time must be after the start time.");
          await api.timetableAdd([{ level: Number(level.value), day: Number(day.value), start_time: from.value, end_time: to.value,
            course_title: course.value.trim(), kind: kind.value, room: room.value.trim(), lecturer: lecturer.value.trim() }]);
          Z.toast("Class added");
          await refresh();
        });
      } },
        h("h2", null, "Add a class"),
        h("datalist", { id: "course-titles" }, courses.map((c) => h("option", { value: c.title }))),
        h("div", { class: "form-grid" }, Z.field("Level", level), Z.field("Day", day), Z.field("Starts", from), Z.field("Ends", to)),
        h("div", { class: "form-grid" }, Z.field("Course", course), Z.field("Type", kind), Z.field("Room", room), Z.field("Lecturer", lecturer)),
        add),
      h("div", { class: "panel" }, h("h2", null, "Import from a spreadsheet"),
        h("p", { class: "muted small" }, "Save your Excel sheet as CSV (UTF-8) with these columns: level, day, start, end, course, type, room, lecturer."),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => Z.download("timetable-template.csv",
            [["level", "day", "start", "end", "course", "type", "room", "lecturer"], ["1", "Saturday", "09:00", "11:00", "Cell Biology and Histology", "lecture", "Hall 1", ""]]) }, "Download template"),
          csv)),
      out);
  };
  let sessionLevel = "1";
})();
