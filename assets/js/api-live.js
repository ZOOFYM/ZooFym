/* LIVE backend (Supabase). Permissions are enforced by the database, see database/schema.sql. */
(function () {
  const Z = window.Zoo;

  const FRIENDLY = [
    [/invalid login credentials/i, "The login ID or password is not correct."],
    [/failed to fetch|networkerror/i, "Cannot reach the server. Check your internet connection."],
    [/row-level security|permission denied/i, "You do not have permission to do this."],
    [/duplicate key/i, "This already exists."],
    [/violates check constraint "announcements_title_check"/i, "Write a title of up to 140 characters."],
    [/violates check constraint "announcements_body_check"/i, "The text can have up to 2000 characters."],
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
    const fileUrls = new Map();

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

      /* ----- staff chat (every change goes through a database function) ----- */
      /* ----- research assistant: the Edge Function "research-assistant" and the saved items ----- */
      async aiCall(action, body, opts = {}) {
        const { data } = await sb.auth.getSession();
        const token = data.session && data.session.access_token;
        if (!token) throw Object.assign(new Error("Please sign in again."), { code: "signin", status: 401 });
        const ctl = new AbortController();
        const stop = () => ctl.abort();
        if (opts.signal) { if (opts.signal.aborted) stop(); else opts.signal.addEventListener("abort", stop, { once: true }); }
        const timer = setTimeout(() => { ctl.__late = true; ctl.abort(); }, 170000);
        let res, out = null;
        try {
          res = await fetch(`${cfg.supabaseUrl}/functions/v1/research-assistant`, {
            method: "POST", signal: ctl.signal,
            headers: { "content-type": "application/json", authorization: `Bearer ${token}`, apikey: cfg.supabaseKey },
            body: JSON.stringify({ ...body, action })
          });
          const text = await res.text();
          try { out = text ? JSON.parse(text) : null; } catch { out = null; }
        } catch (e) {
          if (ctl.__late) throw Object.assign(new Error("The server took too long to answer. Please try again."), { code: "timeout" });
          if (ctl.signal.aborted || e.name === "AbortError") throw Object.assign(new Error("Stopped"), { code: "aborted", name: "AbortError" });
          throw Object.assign(new Error("Cannot reach the server. Check your internet connection."), { code: "network" });
        } finally { clearTimeout(timer); if (opts.signal) opts.signal.removeEventListener("abort", stop); }
        if (res.status === 404 && !(out && out.code)) throw Object.assign(new Error("The research assistant is not installed on the server yet."), { code: "not_installed", status: 404 });
        if (!res.ok || !out || out.ok === false) {
          const message = (out && out.message) || (res.status >= 500 ? "The server took too long or ran into a problem. Please try again." : "The request failed. Please try again.");
          throw Object.assign(new Error(message), { code: (out && out.code) || "server", status: res.status });
        }
        return out;
      },
      async aiList() { return q(sb.from("ai_items").select("id, kind, title, prompt, created_at").order("created_at", { ascending: false }).limit(300)); },
      async aiGet(id) { return q(sb.from("ai_items").select("id, kind, title, prompt, body, created_at").eq("id", id).single()); },
      async aiSave({ kind, title, prompt, body }) {
        try { return await q(sb.from("ai_items").insert({ kind, title, prompt: prompt || "", body }).select("id").single()); }
        catch (e) { throw /permission/i.test(e.message) ? new Error("Your history is full (300 items). Delete some to save new ones.") : e; }
      },
      async aiDelete(id) { await q(sb.from("ai_items").delete().eq("id", id)); },

      async staffDirectory() { return rpc("staff_directory"); },
      async chatInbox() { return rpc("chat_inbox"); },
      async chatMessages(convId) {
        const rows = await q(sb.from("messages").select("*, message_files(id, path, file_name, size, mime, position)")
          .eq("conversation_id", convId).order("created_at", { ascending: false }).limit(200));
        return rows.reverse().map(({ message_files, ...m }) => ({
          ...m,
          files: (message_files || []).sort((a, b) => a.position - b.position)
            .map((f) => ({ id: f.id, path: f.path, name: f.file_name, size: f.size, mime: f.mime }))
        }));
      },
      async chatMembers(convId) { return rpc("chat_members", { p_conv: convId }); },
      async chatStartDirect(otherId) { return rpc("chat_start_direct", { p_other: otherId }); },
      async chatCreateGroup(title, members) { return rpc("chat_create_group", { p_title: title, p_members: members }); },
      async chatAddMembers(convId, members) { await rpc("chat_add_members", { p_conv: convId, p_members: members }); },
      async chatLeave(convId) { await rpc("chat_leave", { p_conv: convId }); },
      // text only goes through chat_send; with files they are stored first, then sent together with the text
      async chatSend(convId, body, files = [], progress) {
        if (!files.length) return { ...(await rpc("chat_send", { p_conv: convId, p_body: body })), files: [] };
        const me = await sessionUser();
        const uploaded = [];
        try {
          for (const [i, f] of files.entries()) {
            if (progress) progress(i, files.length);
            const ext = (f.name.match(/\.[A-Za-z0-9]{1,8}$/) || [""])[0];
            const safe = f.name.slice(0, f.name.length - ext.length).normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "file";
            const path = `${convId}/${me.id}/${crypto.randomUUID()}-${safe}${ext}`;
            const mime = f.type || "application/octet-stream";
            unwrap(await sb.storage.from("chat-files").upload(path, f, { contentType: mime }));
            uploaded.push({ path, name: f.name, size: f.size, mime });
          }
          if (progress) progress(files.length, files.length);
          const m = await rpc("chat_send_files", { p_conv: convId, p_body: body, p_files: uploaded });
          return { ...m, files: uploaded.map((u) => ({ id: u.path, path: u.path, name: u.name, size: u.size, mime: u.mime })) };
        } catch (e) {
          if (uploaded.length) await discard("chat-files", uploaded.map((u) => u.path)).catch(() => {});
          throw e;
        }
      },
      // links to files are signed for an hour and kept, so a redraw does not ask again
      async chatFileUrl(file, { download = false } = {}) {
        const key = file.path + (download ? "|d" : "");
        const hit = fileUrls.get(key);
        if (hit && hit.until > Date.now()) return hit.url;
        const data = unwrap(await sb.storage.from("chat-files").createSignedUrl(file.path, 3600, download ? { download: file.name } : undefined));
        fileUrls.set(key, { url: data.signedUrl, until: Date.now() + 50 * 60e3 });
        return data.signedUrl;
      },
      async chatPrefetch(files) {
        const need = files.filter((f) => { const hit = fileUrls.get(f.path); return !(hit && hit.until > Date.now()) && Z.isPicture(f); });
        if (!need.length) return;
        const data = unwrap(await sb.storage.from("chat-files").createSignedUrls(need.map((f) => f.path), 3600));
        data.forEach((d) => { if (d.signedUrl) fileUrls.set(d.path, { url: d.signedUrl, until: Date.now() + 50 * 60e3 }); });
      },
      async chatRemove(messageId, files = []) {
        await rpc("chat_remove_message", { p_msg: messageId });
        if (files.length) await discard("chat-files", files.map((f) => f.path)).catch(() => {});   // the stored copies go too
      },
      async chatMarkRead(convId) { await rpc("chat_mark_read", { p_conv: convId }); },
      // new messages arrive here at once; pages also check every few seconds in case this connection drops
      chatSubscribe(callback) {
        try {
          const channel = sb.channel("zoo-chat-" + crypto.randomUUID())
            .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => callback())
            .subscribe();
          return () => { try { sb.removeChannel(channel); } catch { /* already closed */ } };
        } catch (e) { console.warn(e); return () => {}; }
      },

      /* ----- contact the administration ----- */
      async supportList() {
        const me = await this.me();
        const rows = await q(sb.from("support_requests").select("*").order("updated_at", { ascending: false }));
        if (!me || me.role !== "admin" || !rows.length) return rows;
        const people = await q(sb.from("profiles").select("id, full_name, role, login_id, student_no, level").in("id", [...new Set(rows.map((r) => r.user_id))]));
        const byId = new Map(people.map((x) => [x.id, x]));
        return rows.map((r) => ({ ...r, requester: byId.get(r.user_id) }));
      },
      async supportThread(requestId) {
        return q(sb.from("support_messages").select("*").eq("request_id", requestId).order("created_at", { ascending: true }));
      },
      async supportCreate({ category, subject, body }) { return rpc("support_create", { p_category: category, p_subject: subject, p_body: body }); },
      async supportReply(requestId, body) { await rpc("support_reply", { p_request: requestId, p_body: body }); },
      async supportSetStatus(requestId, status) { await rpc("support_set_status", { p_request: requestId, p_status: status }); },
      async supportMarkRead(requestId) { await rpc("support_mark_read", { p_request: requestId }); },

      /* ----- announcements ----- */
      async announcements() {
        return q(sb.from("announcements").select("*").order("pinned", { ascending: false }).order("created_at", { ascending: false }));
      },
      async announcementSave(a) {
        const row = { title: String(a.title || "").trim(), body: String(a.body || "").trim(), audience: a.audience || "all", pinned: Boolean(a.pinned) };
        if (a.id) await q(sb.from("announcements").update(row).eq("id", a.id).select().single());
        else await q(sb.from("announcements").insert(row));
      },
      async announcementRemove(id) { await q(sb.from("announcements").delete().eq("id", id).select().single()); },

      async pendingCount() {
        const { count, error } = await sb.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pending");
        if (error) throw new Error(error.message);
        return count || 0;
      },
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
