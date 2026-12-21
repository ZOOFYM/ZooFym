(function () {
  const Z = window.Zoo, h = Z.h;
  const host = Z.$("#quiz");
  const id = Z.param("id") || "";
  const back = () => h("p", null, h("a", { href: "portal.html#quizzes" }, "Back to my quizzes"));
  const message = (title, text) => Z.clear(host).append(h("h1", null, title), h("p", null, text), back());

  const picture = (api, q, n) =>
    q.image_path && Z.thumb(() => api.quizImageUrl(q.image_path), "Picture for question " + (n + 1), "q-image");

  async function result(api, quiz, attempt) {
    const [questions, key] = await Promise.all([api.questions(quiz.id), api.review(attempt.id)]);
    const keys = new Map(key.map((k) => [k.question_id, k]));
    const content = [
      h("h1", null, quiz.title),
      h("div", { class: "panel" },
        h("p", { class: "muted" }, "Your score"),
        h("p", { class: "score" }, `${attempt.score} of ${attempt.max_score}`),
        h("p", { class: "muted" }, "Submitted " + Z.dateTime(attempt.submitted_at))),
      !key.length && h("p", null, quiz.closes_at && Date.now() < Date.parse(quiz.closes_at)
        ? "The correct answers will appear here after the quiz closes on " + Z.dateTime(quiz.closes_at) + "."
        : "The answer review is not available."),
      ...(key.length ? questions.map((q, n) => {
        const k = keys.get(q.id), mine = attempt.answers[q.id];
        return h("fieldset", { class: "question" },
          h("legend", null, `${n + 1}. ${q.prompt}`),
          picture(api, q, n),
          h("div", null, q.options.map((text, i) => {
            const right = k && i === k.correct_index, chosen = String(mine) === String(i);
            return h("div", { class: "option" + (right ? " right" : chosen ? " wrong" : "") }, text,
              (right || chosen) && h("span", { class: "mark" }, right ? (chosen ? "Your answer, correct" : "Correct answer") : "Your answer"));
          })),
          mine === undefined && h("p", { class: "muted small" }, "You did not answer this question."),
          k && k.explanation && h("p", { class: "small" }, k.explanation));
      }) : []),
      back()
    ];
    Z.clear(host).append(...content.filter(Boolean));   // append() would print "false"
  }

  async function run(api, quiz, attempt, offset) {
    const questions = await api.questions(quiz.id);
    const answers = { ...attempt.answers };
    const deadline = Date.parse(attempt.deadline);
    const clock = h("strong"), progress = h("span"), saved = h("span", { class: "small", role: "status" });
    const bar = h("div", { class: "quiz-bar" }, progress, saved, h("span", null, "Time left ", clock));
    const count = () => { progress.textContent = `Answered ${Object.keys(answers).length} of ${questions.length}`; };
    let pending, timer, submitting = false;

    const save = () => {
      clearTimeout(pending);
      pending = setTimeout(async () => {
        try { await api.saveAnswers(attempt.id, answers); saved.textContent = "Saved"; }
        catch (e) { console.warn(e); saved.textContent = "Not saved yet"; }
      }, 500);
    };

    const button = h("button", { class: "btn btn-primary", type: "button", onclick: () => {
      const left = questions.length - Object.keys(answers).length;
      if (left && !window.confirm(`${left} question(s) have no answer. Submit anyway?`)) return;
      submit();
    } }, "Submit quiz");

    async function submit() {
      if (submitting) return;
      submitting = true;
      clearTimeout(pending);
      button.disabled = true;
      try {
        const done = await api.submitAttempt(attempt.id, answers);
        clearInterval(timer);
        window.scrollTo(0, 0);
        await result(api, quiz, done);
      } catch (e) {
        console.error(e);
        Z.toast(Z.errorText(e), "error");
        button.disabled = false;
        setTimeout(() => { submitting = false; }, 4000);   // then the timer may try again
      }
    }

    const tick = () => {
      const left = Math.max(0, Math.round((deadline - (Date.now() + offset)) / 1000));
      clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      bar.classList.toggle("low", left <= 60);
      if (left === 0) submit();
    };

    Z.clear(host).append(h("h1", null, quiz.title), bar,
      ...questions.map((q, n) => h("fieldset", { class: "question" },
        h("legend", null, `${n + 1}. ${q.prompt}`),
        picture(api, q, n),
        h("div", null, q.options.map((text, i) => {
          const radio = h("input", { type: "radio", name: q.id, onchange: () => { answers[q.id] = i; count(); saved.textContent = "Saving…"; save(); } });
          radio.checked = String(answers[q.id]) === String(i);
          return h("label", { class: "option" }, radio, h("span", null, text));
        })))),
      h("div", { class: "actions" }, button));
    count();
    timer = setInterval(tick, 1000);
    tick();
  }

  Z.ready.then(async (api) => {
    const me = await api.me();
    if (!me) return location.replace("login.html?next=" + encodeURIComponent("quiz.html?id=" + id));
    if (me.status !== "approved") return message("Account not active", "Ask the department admin to switch your account on.");
    if (me.must_change) return location.replace("portal.html");
    if (me.role !== "student") return message("For student accounts", "Only students take quizzes. You can manage this quiz from your portal.");
    const quiz = await api.quiz(id);
    if (!quiz) return message("Quiz not available", "This quiz does not exist or is not published.");
    let attempt = (await api.myAttempts()).find((a) => a.quiz_id === quiz.id);

    if (attempt && !attempt.submitted_at && Date.now() > Date.parse(attempt.deadline)) {
      attempt = await api.submitAttempt(attempt.id, attempt.answers);
    }
    if (attempt && attempt.submitted_at) return result(api, quiz, attempt);

    const state = Z.quizState(quiz, attempt);
    if (state.key === "soon" || state.key === "closed") return message(quiz.title, state.label);

    const start = h("button", { class: "btn btn-primary", type: "button", onclick: () => Z.run(start, async () => {
      const r = await api.startAttempt(quiz.id);
      if (r.attempt.submitted_at) return result(api, quiz, r.attempt);
      await run(api, quiz, r.attempt, Date.parse(r.server_now) - Date.now());
    }) }, attempt ? "Resume quiz" : "Start quiz");

    Z.clear(host).append(h("h1", null, quiz.title),
      h("div", { class: "panel" },
        h("p", null, `${quiz.question_count} questions, ${quiz.duration_min} minutes.`),
        h("ul", null,
          h("li", null, "You have one attempt."),
          h("li", null, "The clock keeps running if you close the page."),
          h("li", null, "Your answers are saved as you go and submitted when time runs out."),
          quiz.closes_at && h("li", null, "The quiz closes on " + Z.dateTime(quiz.closes_at) + ", even if you started late.")),
        start), back());
  }).catch((e) => { console.error(e); message("Something went wrong", Z.errorText(e)); });
})();
