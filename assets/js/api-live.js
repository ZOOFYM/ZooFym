/* LIVE backend (Supabase). Permissions are enforced by the database, see database/schema.sql. */
(function () {
  const Z = window.Zoo;

  const FRIENDLY = [
    [/invalid login credentials/i, "The login ID or password is not correct."],
    [/failed to fetch|networkerror/i, "Cannot reach the server. Check your internet connection."],
    [/row-level security|permission denied/i, "You do not have permission to do this."],
    [/duplicate key/i, "This already exists."],
    [/rate limit|too many requests/i, "Too many sign-ins from this network just now. Wait a few minutes and try again."],
    [/different from the old/i, "Choose a password different from the old one."],
    [/payload too large|exceeded the maximum/i, "The file is too large."]
  ];
  function unwrap({ data, error }) {
    if (error) {
      const match = FRIENDLY.find(([re]) => re.test(error.message));
      throw new Error(match ? match[1] : error.message);
    }
    return data;
  }

  Z.createApi = function (cfg) {
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    const sessionUser = async () => (await sb.auth.getSession()).data.session?.user || null;
    const q = async (builder) => unwrap(await builder);
    const rpc = async (name, args) => unwrap(await sb.rpc(name, args));

    const imageName = () => `${crypto.randomUUID()}.jpg`;
    const upload = async (bucket, path, blob) => unwrap(await sb.storage.from(bucket).upload(path, blob, { contentType: blob.type }));
    const discard = async (bucket, paths) => { if (paths.length) await sb.storage.from(bucket).remove(paths); };

    return {
      mode: "live",

      async me() {
        const u = await sessionUser();
        if (!u) return null;
        return await q(sb.from("profiles").select("*").eq("id", u.id).maybeSingle());
      },
      async signIn(loginId, password) {
        const id = Z.normalizeId(loginId);
        unwrap(await sb.auth.signInWithPassword({ email: id.includes("@") ? id : `${id}@${Z.LOGIN_DOMAIN}`, password }));
      },
      async signOut() { await sb.auth.signOut(); },
      async updatePassword(password) {
        unwrap(await sb.auth.updateUser({ password }));
        await rpc("password_changed");
      },
      async createLogins(list) { return rpc("admin_create_logins", { p_list: list }); },
      async resetPassword(userId) { return rpc("admin_reset_password", { p_user: userId }); },

      photoUrl(path) { return path ? sb.storage.from("photos").getPublicUrl(path).data.publicUrl : ""; },
      async setMyPhoto(blob) {
        const me = await this.me();
        const path = `${me.id}/${imageName()}`;
        await upload("photos", path, blob);
        await rpc("set_my_photo", { p_path: path });
        if (me.photo_path) await discard("photos", [me.photo_path]);
      },
      async removeMyPhoto() {
        const me = await this.me();
        await rpc("set_my_photo", { p_path: null });
        if (me.photo_path) await discard("photos", [me.photo_path]);
      },
      async staffPhotos() {
        const list = await rpc("staff_photos");
        return Object.fromEntries(list.map((x) => [x.login_id, this.photoUrl(x.photo_path)]));
      },

      async uploadQuizImage(courseId, blob) {
        const path = `${courseId}/${imageName()}`;
        await upload("quiz-images", path, blob);
        return path;
      },
      async removeQuizImages(paths) { await discard("quiz-images", paths); },
      async quizImageUrl(path) {
        return unwrap(await sb.storage.from("quiz-images").createSignedUrl(path, 4 * 3600)).signedUrl;
      },

      async courses() { return q(sb.from("courses").select("*").order("sort").order("title")); },
      async managedCourses() {
        const me = await this.me();
        const all = await this.courses();
        if (!me || me.status !== "approved") return [];
        if (me.role === "admin") return all;
        const mine = await q(sb.from("course_instructors").select("course_id").eq("instructor_id", me.id));
        return all.filter((c) => mine.some((m) => m.course_id === c.id));
      },
      async saveCourse({ id, ...c }) {
        if (id) await q(sb.from("courses").update(c).eq("id", id).select().single());
        else await q(sb.from("courses").insert(c));
      },
      async deleteCourse(id) { await q(sb.from("courses").delete().eq("id", id).select().single()); },

      async materials(courseId) {
        if (!(await sessionUser())) return [];
        let b = sb.from("materials").select("*").order("created_at", { ascending: false });
        if (courseId) b = b.eq("course_id", courseId);
        return q(b);
      },
      async addMaterial({ course_id, title, kind, url, file }) {
        let storage_path = null;
        if (file) {
          const ext = (file.name.match(/\.[a-z0-9]{1,8}$/i) || [""])[0].toLowerCase();
          storage_path = `${course_id}/${crypto.randomUUID()}${ext}`;
          unwrap(await sb.storage.from("materials").upload(storage_path, file, { contentType: file.type || undefined }));
        }
        try {
          await q(sb.from("materials").insert({ course_id, title, kind, url: file ? null : url, storage_path }));
        } catch (e) {
          if (storage_path) await sb.storage.from("materials").remove([storage_path]);
          throw e;
        }
      },
      async deleteMaterial(m) {
        await q(sb.from("materials").delete().eq("id", m.id).select().single());
        if (m.storage_path) await sb.storage.from("materials").remove([m.storage_path]);
      },
      async materialUrl(m) {
        if (m.url) return m.url;
        const data = unwrap(await sb.storage.from("materials").createSignedUrl(m.storage_path, 3600));
        return data.signedUrl;
      },

      async quizzes(courseId) {
        if (!(await sessionUser())) return [];
        let b = sb.from("quizzes").select("*").order("created_at", { ascending: false });
        if (courseId) b = b.eq("course_id", courseId);
        return q(b);
      },
      async quiz(id) { return q(sb.from("quizzes").select("*").eq("id", id).maybeSingle()); },
      async myAttempts() {
        const u = await sessionUser();
        return u ? q(sb.from("attempts").select("*").eq("student_id", u.id)) : [];
      },
      async startAttempt(quizId) { return rpc("start_attempt", { p_quiz: quizId }); },
      async questions(quizId) { return q(sb.from("questions").select("id,position,prompt,options,points,image_path").eq("quiz_id", quizId).order("position")); },
      async saveAnswers(attemptId, answers) { await rpc("save_answers", { p_attempt: attemptId, p_answers: answers }); },
      async submitAttempt(attemptId, answers) { return rpc("submit_attempt", { p_attempt: attemptId, p_answers: answers }); },
      async review(attemptId) { return rpc("attempt_review", { p_attempt: attemptId }); },

      async quizForEdit(id) {
        const quiz = await q(sb.from("quizzes").select("*").eq("id", id).single());
        const list = await q(sb.from("questions").select("*, question_keys(correct_index, explanation)").eq("quiz_id", id).order("position"));
        const questions = list.map(({ question_keys, ...x }) => {
          const key = Array.isArray(question_keys) ? question_keys[0] : question_keys;
          return { ...x, correct_index: key?.correct_index, explanation: key?.explanation || "" };
        });
        const attempts = await q(sb.from("attempts").select("id").eq("quiz_id", id).limit(1));
        return { quiz, questions, locked: attempts.length > 0 };
      },
      async saveQuiz(p) { return rpc("save_quiz", { p_quiz: p }); },
      async setPublished(id, published) { await q(sb.from("quizzes").update({ published }).eq("id", id).select().single()); },
      async deleteQuiz(id) {
        const pictures = await q(sb.from("questions").select("image_path").eq("quiz_id", id).not("image_path", "is", null));
        await q(sb.from("quizzes").delete().eq("id", id).select().single());
        await discard("quiz-images", pictures.map((x) => x.image_path));
      },
      async quizResults(quizId) { return rpc("quiz_results", { p_quiz: quizId }); },
      async resetAttempt(attemptId) { await q(sb.from("attempts").delete().eq("id", attemptId).select().single()); },

      async timetable() { return q(sb.from("timetable_entries").select("*").order("day").order("start_time")); },
      async timetableAdd(rows) { await q(sb.from("timetable_entries").insert(rows)); },
      async timetableDelete(id) { await q(sb.from("timetable_entries").delete().eq("id", id).select().single()); },

      async users() { return q(sb.from("profiles").select("*").order("created_at", { ascending: false })); },
      async updateUser(id, changes) { await rpc("admin_update_user", { p_user: id, p_changes: changes }); },
      async assignments() { return q(sb.from("course_instructors").select("*")); },
      async assign(course_id, instructor_id) { await q(sb.from("course_instructors").insert({ course_id, instructor_id })); },
      async unassign(course_id, instructor_id) {
        await q(sb.from("course_instructors").delete().eq("course_id", course_id).eq("instructor_id", instructor_id));
      }
    };
  };
})();
