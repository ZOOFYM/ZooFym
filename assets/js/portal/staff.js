/* Lectures, quizzes and results for lecturers (the admin uses the same pages). */
(function () {
  const Z = window.Zoo, h = Z.h;
  const views = Z.views.instructor;
  const NO_COURSE = "No course is assigned to your account yet. Ask the department admin.";
  const FILE_TYPES = ".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.webp,.mp4,.zip";

  /* ---------- lectures ---------- */
  views.lectures = async (view, { api, refresh }) => {
    const [courses, all] = await Promise.all([api.managedCourses(), api.materials()]);
    view.append(h("h1", null, "Lectures"));
    if (!courses.length) return view.append(Z.empty(NO_COURSE));
    const course = new Map(courses.map((c) => [c.id, c]));
    const max = window.ZOO_CONFIG.maxUploadMB || 50;

    const select = Z.select(courses.map((c) => [c.id, c.title]), courses[0].id);
    const title = h("input", { required: true, maxlength: 200 });
    const kind = Z.select(["lecture", "lab", "reference", "video"].map((k) => [k, Z.KINDS[k]]), "lecture");
    const file = h("input", { type: "file", accept: FILE_TYPES });
    const url = h("input", { type: "url", placeholder: "https://" });
    const button = h("button", { class: "btn btn-primary", type: "submit" }, "Add lecture");
    view.append(h("form", { class: "panel", onsubmit: (e) => {
      e.preventDefault();
      Z.run(button, async () => {
        const chosen = file.files[0], link = url.value.trim();
        if (Boolean(chosen) === Boolean(link)) throw new Error("Choose a file or paste a link (one of the two).");
        if (link && !/^https?:\/\//i.test(link)) throw new Error("The link must start with https://");
        if (chosen && chosen.size > max * 1024 * 1024) throw new Error(`The file is larger than ${max} MB. Share it as a link instead.`);
        await api.addMaterial({ course_id: select.value, title: title.value.trim(), kind: kind.value, url: link, file: chosen });
        Z.toast("Lecture added");
        await refresh();
      });
    } },
      h("h2", null, "Add a lecture"),
      h("div", { class: "form-grid" }, Z.field("Course", select), Z.field("Title", title), Z.field("Type", kind)),
      h("div", { class: "form-grid" }, Z.field("File or picture", file, `Up to ${max} MB`), Z.field("Or a link", url, "For videos and large files")),
      button));

    const list = all.filter((m) => course.has(m.course_id));
    view.append(list.length ? h("ul", { class: "list" }, list.map((m) => Z.materialItem(m, course.get(m.course_id),
      h("button", { class: "btn btn-sm btn-danger", type: "button", onclick: (e) => {
        const b = e.currentTarget;
        if (!window.confirm(`Delete "${m.title}"? Students will no longer see it.`)) return;
        Z.run(b, async () => { await api.deleteMaterial(m); Z.toast("Lecture deleted"); await refresh(); });
      } }, "Delete"))))
      : Z.empty("Nothing uploaded yet."));
  };

  /* ---------- quizzes ---------- */
  views.quizzes = async (view, ctx) => {
    const { api, refresh } = ctx;
    const [courses, all] = await Promise.all([api.managedCourses(), api.quizzes()]);
    if (!courses.length) return view.append(h("h1", null, "Quizzes"), Z.empty(NO_COURSE));
    const course = new Map(courses.map((c) => [c.id, c]));
    const list = all.filter((q) => course.has(q.course_id));

    const open = async (id) => {
      const data = id ? await api.quizForEdit(id) : { quiz: null, questions: [], locked: false };
      Z.clear(view).append(editor(ctx, courses, data));
      window.scrollTo(0, 0);
    };
    view.append(h("h1", null, "Quizzes"),
      h("div", { class: "toolbar" }, h("button", { class: "btn btn-primary", type: "button", onclick: (e) => Z.run(e.currentTarget, () => open()) }, "New quiz")),
      list.length ? h("ul", { class: "list" }, list.map((q) => h("li", { "data-accent": course.get(q.course_id).accent },
        h("div", { class: "grow" }, h("strong", null, q.title),
          h("span", null, `${course.get(q.course_id).title}, ${q.question_count} questions, ${q.duration_min} minutes`)),
        h("div", { class: "actions" },
          Z.badge(q.published ? "Published" : "Hidden from students", q.published ? "ok" : "warn"),
          h("button", { class: "btn btn-sm", type: "button", onclick: (e) => Z.run(e.currentTarget, async () => {
            await api.setPublished(q.id, !q.published);
            Z.toast(q.published ? "Quiz hidden" : "Quiz published");
            await refresh();
          }) }, q.published ? "Unpublish" : "Publish"),
          h("button", { class: "btn btn-sm", type: "button", onclick: (e) => Z.run(e.currentTarget, () => open(q.id)) }, "Edit"),
          h("button", { class: "btn btn-sm btn-danger", type: "button", onclick: (e) => {
            const b = e.currentTarget;
            if (!window.confirm(`Delete "${q.title}" and all its results? This cannot be undone.`)) return;
            Z.run(b, async () => { await api.deleteQuiz(q.id); Z.toast("Quiz deleted"); await refresh(); });
          } }, "Delete")))))
        : Z.empty("No quizzes yet. Create the first one."));
  };

  const CSV_HEADER = ["question", "option_a", "option_b", "option_c", "option_d", "correct", "points", "explanation"];
  function fromCsv(text) {
    const rows = Z.csvObjects(text);
    if (!rows.length) throw new Error("The file has no questions.");
    return rows.map((r, i) => {
      const options = ["a", "b", "c", "d", "e", "f"].map((l) => r["option_" + l]).filter(Boolean);
      const c = String(r.correct || "").trim().toUpperCase();
      const correct_index = /^[A-F]$/.test(c) ? c.charCodeAt(0) - 65 : Number(c) - 1;
      if (!r.question || options.length < 2 || !(correct_index >= 0 && correct_index < options.length)) {
        throw new Error(`Row ${i + 2}: it needs a question, at least two options and a correct letter.`);
      }
      return { prompt: r.question, options, correct_index, points: Math.min(100, Math.max(1, parseInt(r.points, 10) || 1)), explanation: r.explanation || "" };
    });
  }

  function editor({ api, refresh }, courses, { quiz, questions, locked }) {
    const select = Z.select(courses.map((c) => [c.id, c.title]), quiz ? quiz.course_id : courses[0].id, { disabled: locked });
    const title = h("input", { required: true, maxlength: 200, value: quiz ? quiz.title : "" });
    const duration = h("input", { type: "number", min: 1, max: 240, required: true, value: quiz ? quiz.duration_min : 15 });
    const opens = h("input", { type: "datetime-local", value: Z.toLocalInput(quiz && quiz.opens_at) });
    const closes = h("input", { type: "datetime-local", value: Z.toLocalInput(quiz && quiz.closes_at) });
    const published = h("input", { type: "checkbox" });
    published.checked = Boolean(quiz && quiz.published);
    const box = h("div");
    const items = [];
    let serial = 0;
    const originals = questions.map((q) => q.image_path).filter(Boolean);

    /* The picture of one question: kept path, or a newly chosen file waiting to be uploaded. */
    function pictureField(existing) {
      const state = { path: existing || null, blob: null };
      const preview = h("div");
      const file = h("input", { type: "file", accept: "image/*", onchange: async () => {
        if (!file.files[0]) return;
        try {
          state.blob = await Z.resizeImage(file.files[0]);
          state.path = null;
          show(URL.createObjectURL(state.blob));
        } catch (e) { Z.toast(Z.errorText(e), "error"); }
      } });
      const remove = h("button", { type: "button", class: "btn btn-sm", onclick: () => {
        state.path = state.blob = null; file.value = ""; show(null);
      } }, "Remove picture");
      function show(url) {
        Z.clear(preview);
        if (url) preview.append(Z.thumb(() => url, "Question picture", "q-image q-image-sm"));
        remove.hidden = !url || locked;
      }
      show(null);
      if (existing) api.quizImageUrl(existing).then(show).catch((e) => console.warn(e));
      return { state, el: h("div", { class: "picture-field" }, !locked && Z.field("Picture (optional)", file, "A slide, specimen or diagram the question asks about"), preview, remove) };
    }

    const renumber = () => items.forEach((it, i) => { it.legend.textContent = "Question " + (i + 1); });

    function addQuestion(q) {
      const name = "correct-" + ++serial;
      const prompt = h("textarea", { required: true, value: q ? q.prompt : "" });
      const options = h("div");
      const rows = [];
      const addOption = (text, correct) => {
        if (rows.length >= 6) return Z.toast("A question can have six options at most.", "error");
        const radio = h("input", { type: "radio", name, "aria-label": "Correct answer", required: true, disabled: locked });
        radio.checked = correct;
        const input = h("input", { required: true, value: text, placeholder: "Option", "aria-label": "Option text", disabled: locked });
        const row = { radio, input };
        row.el = h("div", { class: "option-edit" }, radio, input,
          !locked && h("button", { type: "button", class: "btn btn-sm", "aria-label": "Remove option", onclick: () => {
            if (rows.length <= 2) return Z.toast("Keep at least two options.", "error");
            rows.splice(rows.indexOf(row), 1); row.el.remove();
          } }, "Remove"));
        rows.push(row); options.append(row.el);
      };
      (q ? q.options : ["", "", "", ""]).forEach((t, i) => addOption(t, Boolean(q) && i === q.correct_index));
      const points = h("input", { type: "number", min: 1, max: 100, value: q ? q.points : 1, disabled: locked });
      const explanation = h("input", { value: q ? q.explanation : "", disabled: locked });
      prompt.disabled = locked;
      const picture = pictureField(q && q.image_path);
      const legend = h("legend");
      const item = { legend, picture: picture.state, read: () => ({
        prompt: prompt.value.trim(), options: rows.map((r) => r.input.value.trim()),
        correct_index: rows.findIndex((r) => r.radio.checked), points: Number(points.value) || 1,
        explanation: explanation.value.trim(), image_path: picture.state.path }) };
      item.el = h("fieldset", { class: "question-edit" }, legend,
        Z.field("Question", prompt),
        picture.el,
        h("p", { class: "field-label" }, "Options (select the correct one)"), options,
        !locked && h("p", null, h("button", { type: "button", class: "btn btn-sm", onclick: () => addOption("", false) }, "Add option")),
        h("div", { class: "form-grid" }, Z.field("Points", points), Z.field("Explanation (optional)", explanation)),
        !locked && h("button", { type: "button", class: "btn btn-sm btn-danger", onclick: () => {
          items.splice(items.indexOf(item), 1); item.el.remove(); renumber();
        } }, "Remove question"));
      items.push(item); box.append(item.el); renumber();
    }

    questions.forEach(addQuestion);
    if (!questions.length) addQuestion();

    const csv = h("input", { type: "file", accept: ".csv,text/csv", onchange: async () => {
      try {
        const imported = fromCsv(await Z.readFile(csv.files[0]));
        // drop the untouched blank question before adding the imported ones
        if (items.length === 1 && !items[0].read().prompt) { items[0].el.remove(); items.length = 0; }
        imported.forEach(addQuestion);
        Z.toast(`Imported ${imported.length} ${imported.length === 1 ? "question" : "questions"}. Check, then save.`);
      } catch (e) { Z.toast(Z.errorText(e), "error"); }
      csv.value = "";
    } });

    const button = h("button", { class: "btn btn-primary", type: "submit" }, "Save quiz");
    return h("form", { onsubmit: (e) => {
      e.preventDefault();
      Z.run(button, async () => {
        const payload = { id: quiz ? quiz.id : undefined, course_id: select.value, title: title.value.trim(),
          duration_min: Number(duration.value), opens_at: Z.fromLocalInput(opens.value), closes_at: Z.fromLocalInput(closes.value),
          published: published.checked };
        if (payload.opens_at && payload.closes_at && payload.closes_at <= payload.opens_at) throw new Error("The closing time must be after the opening time.");
        if (!locked) {
          if (!items.length) throw new Error("Add at least one question.");
          payload.questions = items.map((i) => i.read());
        }
        const uploaded = [];
        try {
          if (payload.questions) {
            for (let i = 0; i < items.length; i++) {
              if (!items[i].picture.blob) continue;
              const path = await api.uploadQuizImage(select.value, items[i].picture.blob);
              uploaded.push(path);
              payload.questions[i].image_path = path;
            }
          }
          await api.saveQuiz(payload);
        } catch (err) {
          await api.removeQuizImages(uploaded).catch(() => {});
          throw err;
        }
        if (payload.questions) {
          const kept = new Set(payload.questions.map((q) => q.image_path));
          await api.removeQuizImages(originals.filter((path) => !kept.has(path))).catch((err) => console.warn(err));
        }
        Z.toast("Quiz saved");
        await refresh();
      });
    } },
      h("h1", null, quiz ? "Edit quiz" : "New quiz"),
      locked && h("p", { class: "badge badge-warn" }, "Students have started this quiz, so its questions are locked."),
      h("div", { class: "panel" },
        h("div", { class: "form-grid" }, Z.field("Course", select), Z.field("Title", title), Z.field("Minutes allowed", duration)),
        h("div", { class: "form-grid" }, Z.field("Opens (optional)", opens), Z.field("Closes (optional)", closes, "Correct answers are shown to students after this time")),
        h("label", { class: "check" }, published, "Published: students can see it")),
      !locked && h("div", { class: "panel" },
        h("h2", null, "Import questions from a spreadsheet"),
        h("p", { class: "muted small" }, "Fill the template in Excel, save it as CSV (UTF-8), then choose it here. In the “correct” column write A, B, C or D."),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => Z.download("quiz-template.csv",
            [CSV_HEADER, ["Which organelle produces most ATP?", "Nucleus", "Mitochondrion", "Lysosome", "Golgi apparatus", "B", "1", ""]]) }, "Download template"),
          csv)),
      box,
      h("div", { class: "actions" },
        !locked && h("button", { type: "button", class: "btn", onclick: () => addQuestion() }, "Add question"),
        button,
        h("button", { type: "button", class: "btn", onclick: () => refresh() }, "Cancel")));
  }

  /* ---------- results ---------- */
  views.results = async (view, { api }) => {
    const [courses, all] = await Promise.all([api.managedCourses(), api.quizzes()]);
    const course = new Map(courses.map((c) => [c.id, c]));
    const list = all.filter((q) => course.has(q.course_id));
    view.append(h("h1", null, "Results"));
    if (!list.length) return view.append(Z.empty(courses.length ? "Create a quiz first. Its results will appear here." : NO_COURSE));

    const out = h("div");
    const select = Z.select(list.map((q) => [q.id, `${course.get(q.course_id).title}: ${q.title}`]), list[0].id, { onchange: () => load() });
    let turn = 0;

    async function load() {
      const mine = ++turn;
      const quiz = list.find((q) => q.id === select.value);
      try {
        const rows = await api.quizResults(quiz.id);
        const { questions } = await api.quizForEdit(quiz.id);
        if (mine !== turn) return;
        if (!rows.length) return Z.clear(out).append(Z.empty("No student has taken this quiz yet."));
        const done = rows.filter((r) => r.submitted_at);
        const percent = (r) => (Number(r.max_score) ? (100 * Number(r.score)) / Number(r.max_score) : 0);
        const average = done.length ? Math.round(done.reduce((s, r) => s + percent(r), 0) / done.length) : 0;
        const best = done.length ? Math.round(Math.max(...done.map(percent))) : 0;

        Z.clear(out).append(
          h("p", null, h("strong", null, `${done.length} submitted. Average ${average}%, highest ${best}%.`)),
          h("div", { class: "toolbar" }, h("button", { class: "btn btn-sm", type: "button", onclick: () => Z.download("results.csv",
            [["Name", "Student number", "Level", "Score", "Out of", "Submitted"],
              ...rows.map((r) => [r.full_name, r.student_no, r.level, r.score, r.max_score, r.submitted_at ? Z.dateTime(r.submitted_at) : "not yet"])]) }, "Export to Excel (CSV)")),
          Z.table(["Student", "Number", "Level", "Score", "Submitted", ""], rows.map((r) => [
            r.full_name, r.student_no, r.level,
            r.submitted_at ? `${r.score} of ${r.max_score}` : Z.badge("In progress", "warn"),
            Z.dateTime(r.submitted_at),
            h("button", { class: "btn btn-sm btn-danger", type: "button", onclick: (e) => {
              const b = e.currentTarget;
              if (!window.confirm(`Delete the attempt of ${r.full_name}? They will be able to take the quiz again.`)) return;
              Z.run(b, async () => { await api.resetAttempt(r.attempt_id); Z.toast("Attempt deleted"); await load(); });
            } }, "Allow retake")])),
          h("h2", null, "Question by question"),
          Z.table(["Question", "Answered correctly", ""], questions.map((q, i) => {
            const right = done.filter((r) => String(r.answers[q.id]) === String(q.correct_index)).length;
            const share = done.length ? Math.round((100 * right) / done.length) : 0;
            const meter = h("div", { class: "meter", "aria-hidden": "true" }, h("span"));
            meter.firstChild.style.width = share + "%";
            return [`${i + 1}. ${q.prompt}`, `${right} of ${done.length} (${share}%)`, meter];
          })));
      } catch (e) {
        console.error(e);
        Z.clear(out).append(Z.empty(Z.errorText(e)));
      }
    }
    view.append(h("div", { class: "toolbar" }, Z.field("Quiz", select)), out);
    await load();
  };

  Object.assign(Z.views.admin, { lectures: views.lectures, quizzes: views.quizzes, results: views.results });
})();
