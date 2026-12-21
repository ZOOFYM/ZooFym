(function () {
  const Z = window.Zoo, h = Z.h;
  const out = Z.$("#timetable");

  Z.ready.then(async (api) => {
    const [entries, me] = await Promise.all([api.timetable(), api.me()]);
    const draw = (level) => Z.clear(out).append(Z.timetableView(entries.filter((e) => String(e.level) === level)));
    const select = Z.select(Z.levelOptions, String((me && me.level) || 1), { onchange: () => draw(select.value) });
    Z.$("#tools").append(Z.field("Level", select), h("button", { class: "btn", type: "button", onclick: () => window.print() }, "Print"));
    draw(select.value);
  }).catch((e) => { console.error(e); Z.clear(out).append(Z.empty("The timetable could not be loaded. Please try again later.")); });
})();
