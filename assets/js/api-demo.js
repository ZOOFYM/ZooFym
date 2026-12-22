/* PREVIEW backend: same functions as api-live.js, but everything stays in this browser. */
(function () {
  const Z = window.Zoo;
  const C = window.ZOO_CONTENT;
  const KEY = "zoo-demo-v3", SESSION = "zoo-demo-user";
  const memory = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } },
    set(k, v) {
      try { localStorage.setItem(k, v); }
      catch (e) {
        if (e.name === "QuotaExceededError") throw new Error("The preview is full. Reset the sample data, or use the live site.");
        memory[k] = v;
      }
    },
    del(k) { try { localStorage.removeItem(k); } catch { delete memory[k]; } }
  };
  const uid = () => "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const now = () => new Date().toISOString();
  const fail = (m) => { throw new Error(m); };
  const newPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(10)),
    (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
  /* The starting logins arrive as hashes (preview-logins.js). Passwords changed or created here
     exist only in this browser, so they are kept as they are. */
  const PRESET = window.ZOO_PREVIEW_LOGINS || { iterations: 0, accounts: [] };
  const hide = ({ password, salt, hash, ...u }) => u;
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  async function scramble(password, salt) {
    if (!crypto.subtle) fail("Open the site over https, or straight from your computer, to sign in.");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: PRESET.iterations }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
  }
  const matches = async (u, password) =>
    u.password ? u.password === password : Boolean(u.hash) && (await scramble(password, u.salt)) === u.hash;

  const SAMPLE_QUIZZES = {
    "cell-histology": { title: "Sample quiz: the cell and basic tissues", questions: [
      ["Which organelle is the main site of ATP production by oxidative phosphorylation?", ["Golgi apparatus", "Mitochondrion", "Lysosome", "Ribosome"], 1, "The electron transport chain sits on the inner mitochondrial membrane."],
      ["In routine H&E staining, what does haematoxylin mainly colour?", ["Nuclei", "Collagen fibres", "Fat droplets", "Cytoplasm"], 0, "Haematoxylin (as a dye–metal complex) stains nuclear chromatin blue-purple."],
      ["Which epithelium lines the alveoli of the lungs?", ["Stratified squamous", "Simple cuboidal", "Simple squamous", "Transitional"], 2, "A single layer of flat cells keeps the diffusion distance short."],
      ["Which cell produces the collagen fibres of connective tissue proper?", ["Macrophage", "Mast cell", "Adipocyte", "Fibroblast"], 3, "Fibroblasts secrete the fibres and ground substance."]] },
    "invertebrates-1": { title: "Sample quiz: body plans", questions: [
      ["Choanocytes (collar cells) are characteristic of which phylum?", ["Cnidaria", "Porifera", "Annelida", "Nematoda"], 1, "Choanocytes drive water through the sponge and trap food."],
      ["What do cnidarians use to capture prey?", ["Radula", "Cnidocytes", "Flame cells", "Parapodia"], 1, "Cnidocytes discharge stinging organelles called nematocysts."],
      ["Flatworms (Platyhelminthes) are described as:", ["Coelomate", "Pseudocoelomate", "Acoelomate", "Segmented"], 2, "They have no body cavity between the gut and body wall."],
      ["True body segmentation (metamerism) is a feature of:", ["Annelida", "Porifera", "Cnidaria", "Platyhelminthes"], 0, "Annelid bodies are built from repeated segments."]] },
    "physiology": { title: "Sample quiz: nerve and blood", questions: [
      ["The resting membrane potential of a typical neuron is about:", ["+30 mV", "0 mV", "−70 mV", "−200 mV"], 2, "It depends mainly on the potassium gradient and membrane permeability."],
      ["Entry of which ion causes the rapid depolarisation of an action potential?", ["Potassium", "Sodium", "Chloride", "Magnesium"], 1, "Voltage-gated sodium channels open and Na⁺ flows in."],
      ["Which hormone lowers the blood glucose level?", ["Glucagon", "Adrenaline", "Insulin", "Cortisol"], 2, "Insulin promotes glucose uptake and storage."],
      ["In the nephron, where does filtration of the blood take place?", ["Loop of Henle", "Glomerulus", "Collecting duct", "Distal tubule"], 1, "Blood is filtered from the glomerulus into Bowman's capsule."]] }
  };

  function seed() {
    const d = { users: [], courses: [], instructors: [], materials: [], quizzes: [], questions: [], attempts: [], timetable: [],
      announcements: [], conversations: [], members: [], messages: [], support: [], supportMsgs: [] };
    const user = (id, full_name, role, status, extra) =>
      d.users.push({ id, full_name, role, status, email: null, login_id: null, must_change: false, photo_path: null,
        student_no: null, level: null, created_at: now(), ...extra });
    user("demo-student", "Demo Student", "student", "approved", { login_id: "2026001", student_no: "2026001", level: 1 });
    user("demo-s2", "Sample Student Two", "student", "approved", { login_id: "2026002", student_no: "2026002", level: 1 });
    PRESET.accounts.forEach((a) =>
      user("preset-" + a.id, a.name, a.role, "approved", { login_id: a.id, salt: a.salt, hash: a.hash, must_change: true }));
    C.courses.forEach((c, i) => {
      const id = "course-" + c.slug;
      d.courses.push({ id, code: null, term: null, credit_hours: null, sort: i + 1, ...c, topics: [...c.topics] });
      d.materials.push({ id: uid(), course_id: id, title: "Lecture 1: " + c.topics[0], kind: "lecture", storage_path: "sample", url: null, created_at: now() });
      const s = SAMPLE_QUIZZES[c.slug];
      if (!s) return;
      const quiz = { id: "quiz-" + c.slug, course_id: id, title: s.title, duration_min: 10, opens_at: null, closes_at: null,
        published: true, question_count: s.questions.length, total_points: s.questions.length, created_at: now() };
      d.quizzes.push(quiz);
      s.questions.forEach(([prompt, options, correct_index, explanation], n) =>
        d.questions.push({ id: `${quiz.id}-q${n + 1}`, quiz_id: quiz.id, position: n + 1, prompt, options, points: 1, correct_index, explanation }));
    });
    const answers = { "quiz-cell-histology-q1": 1, "quiz-cell-histology-q2": 0, "quiz-cell-histology-q3": 1, "quiz-cell-histology-q4": 3 };
    d.attempts.push({ id: uid(), quiz_id: "quiz-cell-histology", student_id: "demo-s2", started_at: now(), deadline: now(),
      submitted_at: now(), answers, score: 3, max_score: 4 });
    [[0, "09:00", "11:00", "Cell Biology and Histology", "lecture", "Hall A"],
     [0, "11:00", "13:00", "Cell Biology and Histology", "lab", "Histology lab"],
     [2, "10:00", "12:00", "Invertebrates I", "lecture", "Hall B"],
     [3, "09:00", "11:00", "Physiology", "lecture", "Hall A"]].forEach(([day, start_time, end_time, course_title, kind, room]) =>
      d.timetable.push({ id: uid(), level: 1, day, start_time, end_time, course_title, kind, room, lecturer: "" }));
    const day = 864e5;
    d.announcements.push(
      { id: uid(), title: "Welcome to the department portal", audience: "all", pinned: true, created_by: null, created_at: new Date(Date.now() - 2 * day).toISOString(),
        body: "Lectures, quizzes and the weekly timetable are now in one place. Staff can message each other under Messages, and everyone can write to the administration under Contact administration." },
      { id: uid(), title: "Mid-term quizzes open next week", audience: "students", pinned: false, created_by: null, created_at: new Date(Date.now() - day).toISOString(),
        body: "Each quiz has a time limit and can be taken once. Check the Quizzes page for your courses." },
      { id: uid(), title: "Lecturers: please upload your first lecture", audience: "staff", pinned: false, created_by: null, created_at: now(),
        body: "Open Academics > Lectures and add a file or a link for each course you teach." });
    return d;
  }

  Z.createApi = function () {
    let db;
    try { db = JSON.parse(store.get(KEY)); } catch { db = null; }
    if (!db) { db = seed(); store.set(KEY, JSON.stringify(db)); }
    const COLLECTIONS = ["announcements", "conversations", "members", "messages", "support", "supportMsgs"];
    COLLECTIONS.forEach((k) => { if (!db[k]) db[k] = []; });
    const files = {};
    const save = () => store.set(KEY, JSON.stringify(db));
    const copy = (v) => JSON.parse(JSON.stringify(v));
    const user = () => db.users.find((u) => u.id === store.get(SESSION)) || null;
    const need = () => { const u = user(); if (!u || u.status !== "approved") fail("Please sign in."); return u; };
    const isAdmin = (u) => u && u.status === "approved" && u.role === "admin";
    const manages = (courseId, u = user()) =>
      isAdmin(u) || Boolean(u && u.status === "approved" && u.role === "instructor" &&
        db.instructors.some((i) => i.course_id === courseId && i.instructor_id === u.id));
    const needManage = (courseId) => manages(courseId) || fail("You do not manage this course.");
    const needAdmin = () => isAdmin(user()) || fail("Only the admin can do this.");
    const isStaff = (u) => Boolean(u && u.status === "approved" && (u.role === "instructor" || u.role === "admin"));
    const needStaff = () => { const u = need(); return isStaff(u) ? u : fail("Chat is for teaching staff."); };
    // other tabs and other sign-ins write to the same saved data, so chat and support read it fresh each time
    const fresh = () => {
      try { const d = JSON.parse(store.get(KEY)); if (d) { COLLECTIONS.forEach((k) => { if (!d[k]) d[k] = []; }); db = d; } } catch { /* keep memory copy */ }
    };
    const listeners = new Set();
    const ping = () => listeners.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
    window.addEventListener("storage", (e) => { if (e.key === KEY) ping(); });
    const text = (v, min, max, what) => {
      const t = String(v ?? "").trim();
      if (t.length < min || t.length > max) fail(`${what} needs ${min === 1 ? "1" : min} to ${max} characters.`);
      return t;
    };
    const member = (convId, u) => db.members.find((m) => m.conversation_id === convId && m.user_id === u.id && !m.left_at);
    const needMember = (convId) => { const u = needStaff(); return member(convId, u) ? u : fail("You are not part of this conversation."); };
    const staffIds = (ids) => ids.every((id) => isStaff(db.users.find((u) => u.id === id))) || fail("Groups can only include teaching staff.");
    const person = (u) => (u ? { id: u.id, full_name: u.full_name, role: u.role, photo_path: u.photo_path || null } : null);
    const byTime = (key) => (a, b) => String(b[key]).localeCompare(String(a[key]));
    const SUPPORT_KINDS = ["question", "problem", "account", "content", "other"];
    const requestOf = (id, u) => {
      const r = db.support.find((x) => x.id === id);
      return r && (isAdmin(u) || r.user_id === u.id) ? r : fail("Request not found.");
    };
    const quizById = (id) => db.quizzes.find((q) => q.id === id) || fail("Quiz not found.");
    const questionsOf = (id) => db.questions.filter((q) => q.quiz_id === id).sort((a, b) => a.position - b.position);

    function grade(a) {
      if (a.submitted_at) return;
      const qs = questionsOf(a.quiz_id);
      a.score = qs.reduce((s, q) => s + (String(a.answers[q.id]) === String(q.correct_index) ? q.points : 0), 0);
      a.max_score = qs.reduce((s, q) => s + q.points, 0);
      a.submitted_at = new Date(Math.min(Date.now(), Date.parse(a.deadline))).toISOString();
    }

    return {
      mode: "demo",
      reset() { store.del(KEY); store.del(SESSION); },

      async me() { const u = user(); return u ? hide(copy(u)) : null; },
      async signInAsSample() { store.set(SESSION, "demo-student"); },
      async signIn(loginId, password) {
        const id = Z.normalizeId(loginId);
        const u = db.users.find((x) => x.login_id === id);
        if (!u || !(await matches(u, password))) fail("The login ID or password is not correct.");
        store.set(SESSION, u.id);
      },
      async signOut() { store.del(SESSION); },
      async updatePassword(password) {
        const u = need();
        if (await matches(u, password)) fail("Choose a password different from the old one.");
        Object.assign(u, { password, must_change: false });
        delete u.salt; delete u.hash; save();
      },
      async createLogins(list) {
        needAdmin();
        const made = [];
        for (const x of list) {
          const login_id = Z.normalizeId(x.login_id);
          if (!Z.validId(login_id)) fail(`Login ID "${x.login_id}" must be 2 to 40 English letters, digits, dots or dashes`);
          if (db.users.some((u) => u.login_id === login_id)) continue;
          const password = newPassword();
          db.users.push({ id: uid(), login_id, password, must_change: true, email: null, photo_path: null, status: "approved",
            full_name: x.full_name, role: x.role, student_no: x.student_no || null, level: x.level ? Number(x.level) : null, created_at: now() });
          made.push({ login_id, full_name: x.full_name, password });
        }
        save();
        return made;
      },
      async resetPassword(userId) {
        needAdmin();
        if (userId === user().id) fail("Change your own password under Account");
        const u = db.users.find((x) => x.id === userId) || fail("Account not found");
        Object.assign(u, { password: newPassword(), must_change: true });
        delete u.salt; delete u.hash; save();
        return u.password;
      },

      photoUrl(path) { return path || ""; },
      async setMyPhoto(blob) {
        const u = need();
        if (u.role === "student") fail("Only teaching staff can add a photo");
        u.photo_path = await Z.toDataUrl(blob); save();
      },
      async removeMyPhoto() { need().photo_path = null; save(); },
      async staffPhotos() {
        return Object.fromEntries(db.users.filter((u) => u.role !== "student" && u.status === "approved" && u.photo_path)
          .map((u) => [u.login_id, u.photo_path]));
      },

      async uploadQuizImage(courseId, blob) { needManage(courseId); return Z.toDataUrl(blob); },
      async removeQuizImages() {},
      async quizImageUrl(path) { return path; },

      async courses() { return copy([...db.courses].sort((a, b) => a.sort - b.sort)); },
      async managedCourses() { return (await this.courses()).filter((c) => manages(c.id)); },
      async saveCourse(c) {
        needAdmin();
        if (db.courses.some((x) => x.slug === c.slug && x.id !== c.id)) fail("Another course already uses this web address name.");
        if (c.id) Object.assign(db.courses.find((x) => x.id === c.id), c);
        else db.courses.push({ ...c, id: uid() });
        save();
      },
      async deleteCourse(id) {
        needAdmin();
        const quizIds = db.quizzes.filter((q) => q.course_id === id).map((q) => q.id);
        db.courses = db.courses.filter((c) => c.id !== id);
        db.materials = db.materials.filter((m) => m.course_id !== id);
        db.instructors = db.instructors.filter((i) => i.course_id !== id);
        db.quizzes = db.quizzes.filter((q) => q.course_id !== id);
        db.questions = db.questions.filter((q) => !quizIds.includes(q.quiz_id));
        db.attempts = db.attempts.filter((a) => !quizIds.includes(a.quiz_id));
        save();
      },

      async materials(courseId) {
        const u = user();
        if (!u || u.status !== "approved") return [];
        return copy(db.materials.filter((m) => !courseId || m.course_id === courseId)).reverse();
      },
      async addMaterial({ course_id, title, kind, url, file }) {
        needManage(course_id);
        const m = { id: uid(), course_id, title, kind, url: file ? null : url, storage_path: file ? "local" : null, created_at: now() };
        if (file) {
          files[m.id] = file;
          // keep a smaller copy of pictures so the preview still shows them after a reload
          if (/^image\//.test(file.type)) m.storage_path = await Z.toDataUrl(await Z.resizeImage(file, { max: 1200 }));
        }
        db.materials.push(m); save();
      },
      async deleteMaterial(m) { needManage(m.course_id); db.materials = db.materials.filter((x) => x.id !== m.id); save(); },
      async materialUrl(m) {
        need();
        if (m.url) return m.url;
        if (/^data:image\//.test(m.storage_path)) return URL.createObjectURL(await (await fetch(m.storage_path)).blob());
        const blob = files[m.id] || new Blob(
          ["This is a placeholder in preview mode.\nUploaded files are stored once the site is connected to its database."],
          { type: "text/plain" });
        return URL.createObjectURL(blob);
      },

      async quizzes(courseId) {
        const u = user();
        if (!u || u.status !== "approved") return [];
        return copy(db.quizzes.filter((q) => (!courseId || q.course_id === courseId) && (manages(q.course_id) || q.published)));
      },
      async quiz(id) { return (await this.quizzes()).find((q) => q.id === id) || null; },
      async myAttempts() { const u = user(); return u ? copy(db.attempts.filter((a) => a.student_id === u.id)) : []; },
      async startAttempt(quizId) {
        const u = need();
        if (u.role !== "student") fail("Only approved students can take quizzes");
        let a = db.attempts.find((x) => x.quiz_id === quizId && x.student_id === u.id);
        if (!a) {
          const q = quizById(quizId), t = Date.now();
          if (!q.published) fail("This quiz is not available");
          if (q.opens_at && t < Date.parse(q.opens_at)) fail("This quiz has not opened yet");
          if (q.closes_at && t >= Date.parse(q.closes_at)) fail("This quiz has closed");
          const end = Math.min(t + q.duration_min * 60000, q.closes_at ? Date.parse(q.closes_at) : Infinity);
          a = { id: uid(), quiz_id: quizId, student_id: u.id, started_at: now(), deadline: new Date(end).toISOString(),
            submitted_at: null, answers: {}, score: null, max_score: null };
          db.attempts.push(a); save();
        }
        return { attempt: copy(a), server_now: now() };
      },
      async questions(quizId) {
        need();
        return questionsOf(quizId).map(({ id, position, prompt, options, points, image_path }) =>
          ({ id, position, prompt, options: [...options], points, image_path }));
      },
      async saveAnswers(attemptId, answers) {
        const a = db.attempts.find((x) => x.id === attemptId && x.student_id === need().id);
        if (a && !a.submitted_at && Date.now() <= Date.parse(a.deadline) + 30000) { a.answers = { ...answers }; save(); }
      },
      async submitAttempt(attemptId, answers) {
        await this.saveAnswers(attemptId, answers);
        const a = db.attempts.find((x) => x.id === attemptId && x.student_id === need().id) || fail("Attempt not found");
        grade(a); save();
        return copy(a);
      },
      async review(attemptId) {
        const a = db.attempts.find((x) => x.id === attemptId && x.student_id === need().id);
        if (!a || !a.submitted_at) return [];
        const q = quizById(a.quiz_id);
        if (q.closes_at && Date.now() < Date.parse(q.closes_at)) return [];
        return questionsOf(a.quiz_id).map((x) => ({ question_id: x.id, correct_index: x.correct_index, explanation: x.explanation }));
      },

      async quizForEdit(id) {
        const q = quizById(id); needManage(q.course_id);
        return copy({ quiz: q, questions: questionsOf(id), locked: db.attempts.some((a) => a.quiz_id === id) });
      },
      async saveQuiz(p) {
        needManage(p.course_id);
        let q = p.id ? quizById(p.id) : null;
        if (q) needManage(q.course_id);
        if (q && p.questions && db.attempts.some((a) => a.quiz_id === q.id)) fail("Questions cannot change after students have started");
        if (!q) { q = { id: uid(), created_at: now(), question_count: 0, total_points: 0 }; db.quizzes.push(q); }
        const { questions, id, ...settings } = p;
        Object.assign(q, settings);
        if (questions) {
          db.questions = db.questions.filter((x) => x.quiz_id !== q.id);
          questions.forEach((x, i) => db.questions.push({ ...x, id: uid(), quiz_id: q.id, position: i + 1 }));
          q.question_count = questions.length;
          q.total_points = questions.reduce((s, x) => s + x.points, 0);
        }
        save();
        return q.id;
      },
      async setPublished(id, published) { const q = quizById(id); needManage(q.course_id); q.published = published; save(); },
      async deleteQuiz(id) {
        needManage(quizById(id).course_id);
        db.quizzes = db.quizzes.filter((q) => q.id !== id);
        db.questions = db.questions.filter((q) => q.quiz_id !== id);
        db.attempts = db.attempts.filter((a) => a.quiz_id !== id);
        save();
      },
      async quizResults(quizId) {
        needManage(quizById(quizId).course_id);
        db.attempts.filter((a) => a.quiz_id === quizId && Date.now() > Date.parse(a.deadline) + 30000).forEach(grade);
        save();
        return db.attempts.filter((a) => a.quiz_id === quizId).map((a) => {
          const s = db.users.find((u) => u.id === a.student_id) || {};
          return { attempt_id: a.id, full_name: s.full_name, student_no: s.student_no, level: s.level,
            started_at: a.started_at, submitted_at: a.submitted_at, score: a.score, max_score: a.max_score, answers: { ...a.answers } };
        }).sort((a, b) => String(a.full_name).localeCompare(String(b.full_name)));
      },
      async resetAttempt(attemptId) { need(); db.attempts = db.attempts.filter((a) => a.id !== attemptId); save(); },

      async timetable() {
        return copy([...db.timetable].sort((a, b) => a.day - b.day || a.start_time.localeCompare(b.start_time)));
      },
      async timetableAdd(rows) { needAdmin(); rows.forEach((r) => db.timetable.push({ ...r, id: uid() })); save(); },
      async timetableDelete(id) { needAdmin(); db.timetable = db.timetable.filter((t) => t.id !== id); save(); },

      /* ----- research assistant (preview) -----
         No AI runs here. The preview returns clearly labelled SAMPLE text with made-up references that carry no
         links, so nothing in it can be mistaken for a real paper. The live site uses the Edge Function. */
      async aiCall(action, body, opts = {}) {
        fresh(); const me = needStaff();
        const signal = opts.signal;
        const pause = (ms) => new Promise((resolve, reject) => {
          const t = setTimeout(resolve, ms);
          if (signal) signal.addEventListener("abort", () => { clearTimeout(t); reject(Object.assign(new Error("Stopped"), { name: "AbortError", code: "aborted" })); }, { once: true });
        });
        const day = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
        if (!db.ai || db.ai.day !== day) db.ai = { day, used: {} };
        const daily = me.role === "admin" ? 300 : 100, used = db.ai.used[me.id] || 0;
        const off = store.get("zoo-demo-ai-off") === "1";
        if (action === "status") return { ok: true, configured: !off, daily, used, remaining: daily - used };
        if (off) throw Object.assign(new Error("The AI part of the assistant is not switched on yet."), { code: "not_configured", status: 503 });
        const cost = action === "ask" ? (body.length === "detailed" ? 2 : 1) : action === "review_plan" ? 3 : action === "review_section" ? 2 : action === "review_abstract" ? 1 : 0;
        if (!cost) throw Object.assign(new Error("Unknown request."), { code: "bad_action", status: 400 });
        if (used + cost > daily) throw Object.assign(new Error("You have used all of today's credits. They renew at midnight (Cairo time)."), { code: "limit", status: 429 });
        await pause(action === "ask" ? 900 : 500);
        const flag = store.get("zoo-demo-ai-fail");              // lets the tests make one section fail, once
        if (action === "review_section" && flag && body.section && flag === body.section.id) {
          store.del("zoo-demo-ai-fail");
          throw Object.assign(new Error("PubMed did not answer in time. Please try again."), { code: "pubmed", status: 502 });
        }
        db.ai.used[me.id] = used + cost; save();
        const left = daily - used - cost;
        const SAMPLE = [
          ["900001", "Sample Author A, Sample Author B", "A made-up title for the preview", 2021],
          ["900002", "Sample Author C", "Another made-up title for the preview", 2019],
          ["900003", "Sample Author D, Sample Author E, Sample Author F", "A third made-up title for the preview", 2023],
          ["900004", "Sample Author G", "A fourth made-up title for the preview", 2017],
          ["900005", "Sample Author H, Sample Author I", "A fifth made-up title for the preview", 2022],
          ["900006", "Sample Author J", "A sixth made-up title for the preview", 2015]
        ];
        const refsFor = (ids) => Object.fromEntries(SAMPLE.filter(([id]) => ids.includes(id)).map(([id, au, ti, yr]) => [id,
          { pmid: id, title: ti, authors: au, journal: "Sample Journal", year: yr, doi: "", pmc: "", type: "Journal Article", sample: true,
            citation: `${au}. ${ti}. Sample Journal. ${yr};1(1):1-10. [Made-up reference for the preview, not a real paper]` }]));
        const ar = body.lang === "ar" || (body.lang === "auto" && /[\u0600-\u06FF]/.test(body.question || ""));
        const searches = [{ query: "sample[tiab] AND preview[tiab]", count: 1234 }, { query: "example[tiab] AND demonstration[tiab]", count: 567 }];
        if (action === "ask") {
          const q = String(body.question || "");
          if (/pizza|football|weather/i.test(q)) return { ok: true, answer: "This is a sample reply. I answer scientific questions with evidence from PubMed. Please ask a question about biology, zoology, medicine or another science.", offTopic: true, refs: {}, issues: [], searches: [], read: 0, remaining: left };
          if (/zzzz/i.test(q)) return { ok: true, answer: "", noRecords: true, refs: {}, issues: [], searches, read: 0, remaining: left };
          const len = body.length === "auto" ? "standard" : body.length;
          const brief = ar ? "هذا نص تجريبي فقط وليس إجابة حقيقية، فلا يعمل الذكاء الاصطناعي في وضع المعاينة [@900001]." : "**Sample answer.** This text is a placeholder: the preview does not run the AI, so nothing here is real evidence [@900001].";
          const standard = ar ? `${brief}\n\nفي الموقع الحي يبحث المساعد في PubMed ويقرأ الملخصات ثم يكتب الإجابة ويذكر المراجع المرقمة [@900002, @900003].` : `${brief}\n\nOn the live site the assistant searches PubMed, reads the abstracts and writes the answer from them, with numbered references [@900002][@900003]. Statements that a cited abstract does not clearly support are highlighted for you.`;
          const detailed = `${standard}\n\n## Background\nThis is the second sample section of a detailed answer. It cites an earlier made-up record [@900004] and a later one [@900005].\n\n## What the evidence suggests\n- A first sample point, supported by one paper [@900001].\n- A second sample point, supported by two papers [@900002][@900006].\n\n## Limits\nThis sentence is flagged on purpose in the preview so that you can see how a doubtful claim looks [@900003].`;
          const answer = len === "brief" ? brief : len === "detailed" ? detailed : standard;
          const ids = [...answer.matchAll(/\[@(\d+)\]/g)].map((m) => m[1]);
          const issues = len === "detailed" ? [{ pmid: "900003", claim: "This sentence is flagged on purpose in the preview", problem: "not_supported", note: "Sample warning: in the live site the abstract of the cited paper does not clearly support this statement." }] : [];
          return { ok: true, answer, refs: refsFor(ids), issues, checked: ids.length, repaired: false, notes: [], searches, read: 18, advised: len, remaining: left };
        }
        if (action === "review_plan") {
          const words = [1500, 3000, 5000].includes(Number(body.words)) ? Number(body.words) : 3000;
          const n = { 1500: 4, 3000: 6, 5000: 8 }[words];
          const heads = ar ? ["مقدمة", "القسم الثاني", "القسم الثالث", "القسم الرابع", "القسم الخامس", "القسم السادس", "القسم السابع", "الخلاصة"] : ["Introduction", "Second sample section", "Third sample section", "Fourth sample section", "Fifth sample section", "Sixth sample section", "Seventh sample section", "Conclusion"];
          const sections = Array.from({ length: n }, (_, i) => {
            const last = i === n - 1;
            return { id: "s" + (i + 1), kind: i === 0 ? "intro" : last ? "conclusion" : "body", heading: last ? heads[7] : heads[i], brief: "Sample brief.", queries: last ? [] : ["sample[tiab]"], words: Math.round(words / n) };
          });
          return { ok: true, title: (ar ? "مراجعة تجريبية: " : "Sample review: ") + String(body.topic || "").slice(0, 120), keywords: ["sample", "preview", "placeholder"], sections, words, lang: ar ? "ar" : "en", remaining: left };
        }
        if (action === "review_section") {
          const sec = body.section || {}, i = Number(String(sec.id || "s1").slice(1)) || 1;
          const a = "90000" + (((i - 1) % 6) + 1), b = "90000" + ((i % 6) + 1);
          const markdown = sec.kind === "conclusion"
            ? (ar ? "هذا نص تجريبي للخلاصة، ولا يعبر عن أدلة حقيقية [@900001][@900002]." : "This is a sample conclusion. It is a placeholder and not real evidence [@900001][@900002].")
            : (ar ? `هذا نص تجريبي للقسم "${sec.heading}". لا يعمل الذكاء الاصطناعي في وضع المعاينة [@${a}].\n\nفقرة ثانية تجريبية [@${b}].` : `This is sample text for the section "${sec.heading}". The preview does not run the AI, so none of it is real evidence [@${a}].\n\nA second sample paragraph follows, citing another made-up record [@${b}].`);
          const ids = [...markdown.matchAll(/\[@(\d+)\]/g)].map((m) => m[1]);
          return { ok: true, markdown, refs: refsFor(ids), issues: [], checked: ids.length, repaired: false, notes: [], searches: sec.kind === "conclusion" ? [] : searches.slice(0, 1), read: 14, remaining: left };
        }
        return { ok: true, abstract: ar ? "ملخص تجريبي لا يعبر عن أدلة حقيقية." : "This sample abstract is a placeholder. The preview does not run the AI, so the review contains no real evidence.", keywords: ["sample", "preview"], remaining: left };
      },
      async aiList() {
        fresh(); const me = needStaff();
        return copy((db.aiItems || []).filter((i) => i.user_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 300).map(({ body, ...r }) => r));
      },
      async aiGet(id) {
        fresh(); const me = needStaff();
        const it = (db.aiItems || []).find((i) => i.id === id && i.user_id === me.id);
        return it ? copy(it) : fail("This item was not found.");
      },
      async aiSave({ kind, title, prompt, body }) {
        fresh(); const me = needStaff();
        db.aiItems = db.aiItems || [];
        if (db.aiItems.filter((i) => i.user_id === me.id).length >= 300) fail("Your history is full (300 items). Delete some to save new ones.");
        const row = { id: uid(), user_id: me.id, kind, title: String(title).slice(0, 240), prompt: String(prompt || "").slice(0, 3000), body: copy(body), created_at: now() };
        db.aiItems.push(row); save(); return { id: row.id };
      },
      async aiDelete(id) {
        fresh(); const me = needStaff();
        db.aiItems = (db.aiItems || []).filter((i) => !(i.id === id && i.user_id === me.id)); save();
      },

      /* ----- staff chat ----- */
      async staffDirectory() {
        fresh(); needStaff();
        return copy(db.users.filter(isStaff).map(person)).sort((a, b) => a.full_name.localeCompare(b.full_name));
      },
      async chatInbox() {
        fresh(); const me = needStaff();
        return db.members.filter((m) => m.user_id === me.id && !m.left_at).map((m) => {
          const c = db.conversations.find((x) => x.id === m.conversation_id);
          const msgs = db.messages.filter((x) => x.conversation_id === c.id && x.created_at >= m.joined_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
          const last = msgs[msgs.length - 1];
          const other = c.kind === "direct" ? db.members.find((o) => o.conversation_id === c.id && o.user_id !== me.id) : null;
          return { conversation_id: c.id, kind: c.kind, title: c.title, other_user: other ? other.user_id : null,
            member_count: db.members.filter((o) => o.conversation_id === c.id && !o.left_at).length, is_owner: m.is_owner,
            last_at: last ? last.created_at : c.created_at, last_body: last ? last.body : null, last_sender: last ? last.sender_id : null,
            last_deleted: Boolean(last && last.deleted_at),
            last_files: last && last.files ? last.files.length : 0,
            last_images: last && last.files ? last.files.filter(Z.isPicture).length : 0,
            unread: msgs.filter((x) => x.created_at > m.last_read_at && x.sender_id !== me.id && !x.deleted_at).length };
        }).sort(byTime("last_at"));
      },
      async chatMessages(convId) {
        fresh(); const me = needMember(convId);
        const joined = member(convId, me).joined_at;
        return copy(db.messages.filter((x) => x.conversation_id === convId && x.created_at >= joined)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-200));
      },
      async chatMembers(convId) {
        fresh(); needMember(convId);
        return copy(db.members.filter((m) => m.conversation_id === convId && !m.left_at)
          .map((m) => ({ ...person(db.users.find((u) => u.id === m.user_id)), user_id: m.user_id, is_owner: m.is_owner }))
          .sort((a, b) => Number(b.is_owner) - Number(a.is_owner) || a.full_name.localeCompare(b.full_name)));
      },
      async chatStartDirect(otherId) {
        fresh(); const me = needStaff();
        if (!otherId || otherId === me.id) fail("Choose someone else to write to.");
        if (!isStaff(db.users.find((u) => u.id === otherId))) fail("You can only write to teaching staff.");
        const key = [me.id, otherId].sort().join(":");
        let c = db.conversations.find((x) => x.direct_key === key);
        if (!c) {
          c = { id: uid(), kind: "direct", title: null, direct_key: key, created_by: me.id, created_at: now(), last_message_at: now() };
          db.conversations.push(c);
          [me.id, otherId].forEach((id) => db.members.push({ conversation_id: c.id, user_id: id, is_owner: false, joined_at: now(), last_read_at: now(), left_at: null }));
          save(); ping();
        }
        return c.id;
      },
      async chatCreateGroup(title, memberIds) {
        fresh(); const me = needStaff();
        const name = text(title, 1, 80, "The group name");
        const ids = [...new Set(memberIds)].filter((id) => id !== me.id);
        if (!ids.length || ids.length > 150) fail("Choose between 1 and 150 members.");
        staffIds(ids);
        const c = { id: uid(), kind: "group", title: name, direct_key: null, created_by: me.id, created_at: now(), last_message_at: now() };
        db.conversations.push(c);
        [me.id, ...ids].forEach((id) => db.members.push({ conversation_id: c.id, user_id: id, is_owner: id === me.id, joined_at: now(), last_read_at: now(), left_at: null }));
        save(); ping();
        return c.id;
      },
      async chatAddMembers(convId, ids) {
        fresh(); const me = needStaff();
        const mine = member(convId, me), c = db.conversations.find((x) => x.id === convId);
        if (!mine || !mine.is_owner || !c || c.kind !== "group") fail("Only the person who made the group can add members.");
        if (!ids.length || ids.length > 150) fail("Choose between 1 and 150 members.");
        staffIds(ids);
        ids.forEach((id) => {
          const old = db.members.find((m) => m.conversation_id === convId && m.user_id === id);
          if (!old) db.members.push({ conversation_id: convId, user_id: id, is_owner: false, joined_at: now(), last_read_at: now(), left_at: null });
          else if (old.left_at) Object.assign(old, { left_at: null, joined_at: now(), last_read_at: now() });
        });
        save(); ping();
      },
      async chatLeave(convId) {
        fresh(); const me = needStaff();
        const c = db.conversations.find((x) => x.id === convId);
        if (!c || c.kind !== "group") fail("Only groups can be left.");
        const m = member(convId, me);
        if (m) { m.left_at = now(); save(); ping(); }
      },
      async chatSend(convId, body, files = [], progress) {
        fresh(); const me = needMember(convId);
        const t = files.length ? String(body || "").trim() : text(body, 1, 4000, "A message");
        if (t.length > 4000) fail("A message needs at most 4000 characters.");
        if (files.length > 10) fail("You can send up to 10 files in one message.");
        const kept = [];
        for (const [i, f] of files.entries()) {
          if (progress) progress(i, files.length);
          if (f.size > 1.2e6) fail("In preview mode a file can be up to 1.2 MB. The live site accepts up to 25 MB.");
          kept.push({ id: uid(), name: f.name, size: f.size, mime: f.type || "application/octet-stream", path: await Z.toDataUrl(f) });
        }
        if (progress && files.length) progress(files.length, files.length);
        if (db.messages.filter((x) => x.sender_id === me.id && Date.now() - Date.parse(x.created_at) < 60e3).length >= 30) fail("You are sending too fast. Wait a moment.");
        const m = { id: uid(), conversation_id: convId, sender_id: me.id, body: t, created_at: now(), deleted_at: null, files: kept };
        db.messages.push(m);
        db.conversations.find((x) => x.id === convId).last_message_at = m.created_at;
        member(convId, me).last_read_at = m.created_at;
        save(); ping();
        return copy(m);
      },
      async chatRemove(messageId) {
        fresh(); const me = needStaff();
        const m = db.messages.find((x) => x.id === messageId);
        if (m && m.sender_id === me.id && !m.deleted_at && member(m.conversation_id, me)) { Object.assign(m, { body: "", deleted_at: now(), files: [] }); save(); ping(); }
      },
      async chatFileUrl(file) { return file.path; },   // preview mode keeps small files inside the saved data
      async chatPrefetch() {},
      async chatMarkRead(convId) {
        fresh(); const me = needStaff();
        const m = member(convId, me);
        if (m) { m.last_read_at = now(); save(); }
      },
      chatSubscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },

      /* ----- contact the administration ----- */
      async supportList() {
        fresh(); const me = need();
        return copy(db.support.filter((r) => isAdmin(me) || r.user_id === me.id).sort(byTime("updated_at")).map((r) => {
          const u = db.users.find((x) => x.id === r.user_id);
          return isAdmin(me) && u ? { ...r, requester: { full_name: u.full_name, role: u.role, login_id: u.login_id, student_no: u.student_no, level: u.level } } : r;
        }));
      },
      async supportThread(requestId) {
        fresh(); requestOf(requestId, need());
        return copy(db.supportMsgs.filter((m) => m.request_id === requestId).sort((a, b) => a.created_at.localeCompare(b.created_at)));
      },
      async supportCreate({ category, subject, body }) {
        fresh(); const me = need();
        const kind = category || "question";
        if (!SUPPORT_KINDS.includes(kind)) fail("Choose what your message is about.");
        const subj = text(subject, 3, 140, "The subject"), msg = text(body, 1, 4000, "The message");
        if (db.support.filter((r) => r.user_id === me.id && Date.now() - Date.parse(r.created_at) < 864e5).length >= 10) {
          fail("You have sent many requests today. Please wait for an answer, or try again tomorrow.");
        }
        const r = { id: uid(), user_id: me.id, category: kind, subject: subj, status: "open", user_unread: false, admin_unread: true, created_at: now(), updated_at: now() };
        db.support.push(r);
        db.supportMsgs.push({ id: uid(), request_id: r.id, sender_id: me.id, from_admin: false, body: msg, created_at: now() });
        save(); ping();
        return r.id;
      },
      async supportReply(requestId, body) {
        fresh(); const me = need();
        const r = requestOf(requestId, me), admin = isAdmin(me);
        const msg = text(body, 1, 4000, "The message");
        if (r.status === "closed" && !admin) fail("This request is closed. Send a new one.");
        db.supportMsgs.push({ id: uid(), request_id: r.id, sender_id: me.id, from_admin: admin, body: msg, created_at: now() });
        if (admin) Object.assign(r, { status: "answered", user_unread: true, admin_unread: false, updated_at: now() });
        else Object.assign(r, { status: "open", admin_unread: true, updated_at: now() });
        save(); ping();
      },
      async supportSetStatus(requestId, status) {
        fresh(); needAdmin();
        if (!["open", "answered", "closed"].includes(status)) fail("Unknown status.");
        Object.assign(requestOf(requestId, user()), { status, updated_at: now() }); save(); ping();
      },
      async supportMarkRead(requestId) {
        fresh(); const me = need(), r = requestOf(requestId, me);
        if (r.user_id === me.id) r.user_unread = false;
        if (isAdmin(me)) r.admin_unread = false;
        save();
      },

      /* ----- announcements ----- */
      async announcements() {
        fresh(); const me = need();
        const ok = (a) => isAdmin(me) || a.audience === "all" || (a.audience === "staff" && me.role === "instructor") || (a.audience === "students" && me.role === "student");
        return copy(db.announcements.filter(ok).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at)));
      },
      async announcementSave(a) {
        fresh(); needAdmin();
        const row = { title: text(a.title, 1, 140, "The title"), body: String(a.body || "").trim(), audience: a.audience || "all", pinned: Boolean(a.pinned) };
        if (row.body.length > 2000) fail("The text can have up to 2000 characters.");
        if (!["all", "staff", "students"].includes(row.audience)) fail("Choose who should see it.");
        if (a.id) Object.assign(db.announcements.find((x) => x.id === a.id) || fail("Announcement not found."), row);
        else db.announcements.push({ id: uid(), created_by: user().id, created_at: now(), ...row });
        save();
      },
      async announcementRemove(id) { fresh(); needAdmin(); db.announcements = db.announcements.filter((x) => x.id !== id); save(); },

      async pendingCount() { needAdmin(); return db.users.filter((u) => u.status === "pending").length; },
      async users() { needAdmin(); return copy([...db.users].reverse()).map(hide); },
      async updateUser(id, changes) {
        needAdmin();
        if (id === user().id && ("role" in changes || "status" in changes)) fail("You cannot change your own role or status");
        Object.assign(db.users.find((u) => u.id === id), changes); save();
      },
      async assignments() { return copy(db.instructors); },
      async assign(course_id, instructor_id) { needAdmin(); db.instructors.push({ course_id, instructor_id }); save(); },
      async unassign(course_id, instructor_id) {
        needAdmin();
        db.instructors = db.instructors.filter((i) => !(i.course_id === course_id && i.instructor_id === instructor_id));
        save();
      }
    };
  };
})();
