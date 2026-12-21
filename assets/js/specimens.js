/* Original schematic drawings shown as a round microscope field (or oscilloscope screen). */
(function () {
  const Z = window.Zoo;
  const NS = "http://www.w3.org/2000/svg";
  let count = 0;

  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (parent) parent.append(node);
    return node;
  }
  const n = (v) => Math.round(v * 10) / 10;
  const pts = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");
  const line = (list) => "M" + list.map(([x, y]) => `${n(x)} ${n(y)}`).join(" L");
  function random(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  /* Simple columnar epithelium folded over a core of connective tissue, H&E colours. */
  function tissue(g) {
    const rnd = random(7);
    const base = (x) => 292 - 112 * Math.exp(-((x - 200) ** 2) / (2 * 62 ** 2)) + 5 * Math.sin(x / 31);
    el("rect", { width: 400, height: 400, fill: "#fbf1f6" }, g);

    // walk along the basement membrane in equal steps
    const points = [];
    let prev = [-30, base(-30)], travelled = 0;
    points.push(prev);
    for (let x = -29.5; x <= 430; x += 0.5) {
      const p = [x, base(x)];
      travelled += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
      if (travelled >= 17) { points.push(p); travelled = 0; }
    }
    const normal = (i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      return [dy / len, -dx / len];
    };
    const height = points.map(() => 62 + rnd() * 7);
    const apical = points.map((p, i) => { const m = normal(i); return [p[0] + m[0] * height[i], p[1] + m[1] * height[i]]; });

    // connective tissue (lamina propria)
    el("path", { d: line(points) + " L430 420 L-30 420 Z", fill: "#f3c6da" }, g);
    for (let i = 0; i < 190; i++) {
      const x = rnd() * 400, y = base(x) + 8 + rnd() * (400 - base(x));
      el("path", { d: `M${n(x)} ${n(y)} q ${n(8 + rnd() * 8)} ${n(-7 + rnd() * 14)} ${n(20 + rnd() * 18)} ${n(-3 + rnd() * 6)}`,
        fill: "none", stroke: rnd() > 0.5 ? "#e59abb" : "#fadbe8", "stroke-width": n(1 + rnd() * 2.4), "stroke-linecap": "round" }, g);
    }
    for (let i = 0; i < 34; i++) {
      const x = rnd() * 400, y = base(x) + 14 + rnd() * (390 - base(x));
      if (i % 4 === 0) el("circle", { cx: n(x), cy: n(y), r: 3.6, fill: "#3a2a72" }, g);
      else el("ellipse", { cx: n(x), cy: n(y), rx: n(7 + rnd() * 3), ry: 2.4, fill: "#5a478f", transform: `rotate(${n(-35 + rnd() * 70)} ${n(x)} ${n(y)})` }, g);
    }
    // a capillary with red cells in the core of the fold
    el("ellipse", { cx: 203, cy: 231, rx: 27, ry: 21, fill: "#fdeef4", stroke: "#a94d7a", "stroke-width": 3 }, g);
    [[191, 228], [209, 224], [207, 241]].forEach(([cx, cy]) => {
      el("circle", { cx, cy, r: 7.5, fill: "#cf4f63" }, g);
      el("circle", { cx, cy, r: 2.8, fill: "#e78a96" }, g);
    });

    // epithelial cells
    for (let i = 0; i < points.length - 1; i++) {
      el("polygon", { points: pts([points[i], points[i + 1], apical[i + 1], apical[i]]), fill: i % 2 ? "#e99abb" : "#e48db2",
        stroke: "#b95284", "stroke-width": 1 }, g);
      const m = normal(i), mid = [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2];
      const angle = n((Math.atan2(m[0], -m[1]) * 180) / Math.PI);
      const at = (d) => [mid[0] + m[0] * d, mid[1] + m[1] * d];
      if (i % 7 === 4) { // goblet cell
        const [cx, cy] = at(42), [nx, ny] = at(10);
        el("ellipse", { cx: n(cx), cy: n(cy), rx: 7, ry: 20, fill: "#f4e4f4", stroke: "#9a6aa8", "stroke-width": 1, transform: `rotate(${angle} ${n(cx)} ${n(cy)})` }, g);
        el("ellipse", { cx: n(nx), cy: n(ny), rx: 5.5, ry: 4.5, fill: "#33246b", transform: `rotate(${angle} ${n(nx)} ${n(ny)})` }, g);
      } else {
        const [cx, cy] = at(19 + rnd() * 7);
        el("ellipse", { cx: n(cx), cy: n(cy), rx: 5.2, ry: n(9.5 + rnd() * 2), fill: "#43307f", transform: `rotate(${angle} ${n(cx)} ${n(cy)})` }, g);
        el("circle", { cx: n(cx + 1), cy: n(cy - 1.5), r: 1.7, fill: "#1f1552" }, g);
      }
    }
    el("path", { d: line(points), fill: "none", stroke: "#8f2f66", "stroke-width": 3 }, g);
    el("path", { d: line(apical), fill: "none", stroke: "#b83269", "stroke-width": 5, "stroke-linejoin": "round" }, g);
  }

  /* Moon jelly (Aurelia aurita), oral view. */
  function medusa(g, id) {
    const rnd = random(11);
    const defs = el("defs", null, g);
    const sea = el("radialGradient", { id: id + "-sea" }, defs);
    el("stop", { offset: "0%", "stop-color": "#134a60" }, sea);
    el("stop", { offset: "100%", "stop-color": "#08222f" }, sea);
    el("rect", { width: 400, height: 400, fill: `url(#${id}-sea)` }, g);
    const at = (r, deg) => [200 + r * Math.cos((deg * Math.PI) / 180), 200 + r * Math.sin((deg * Math.PI) / 180)];

    for (let a = 0; a < 360; a += 2) {
      const [x1, y1] = at(154, a), [cx, cy] = at(166, a + (rnd() - 0.5) * 5), [x2, y2] = at(172 + rnd() * 16, a + (rnd() - 0.5) * 7);
      el("path", { d: `M${n(x1)} ${n(y1)} Q${n(cx)} ${n(cy)} ${n(x2)} ${n(y2)}`, fill: "none", stroke: "#9fdbe6", "stroke-width": 0.9, opacity: 0.75 }, g);
    }
    el("circle", { cx: 200, cy: 200, r: 155, fill: "#8fd3e0", "fill-opacity": 0.14, stroke: "#b9eaf1", "stroke-width": 2 }, g);
    el("circle", { cx: 200, cy: 200, r: 145, fill: "none", stroke: "#b9eaf1", "stroke-width": 1.4, opacity: 0.8 }, g);
    for (let i = 0; i < 16; i++) {
      const a = i * 22.5, [x1, y1] = at(40, a), [x2, y2] = at(145, a);
      el("path", { d: `M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}`, stroke: "#b9eaf1", "stroke-width": 1.3, opacity: 0.6 }, g);
      if (i % 2 === 0) {
        const [bx, by] = at(96, a), [l, m] = at(145, a - 9), [r, s] = at(145, a + 9);
        el("path", { d: `M${n(l)} ${n(m)} L${n(bx)} ${n(by)} L${n(r)} ${n(s)}`, fill: "none", stroke: "#b9eaf1", "stroke-width": 1.1, opacity: 0.55 }, g);
      }
    }
    for (let i = 0; i < 8; i++) { // sense organs (rhopalia)
      const [x, y] = at(153, i * 45 + 22.5);
      el("circle", { cx: n(x), cy: n(y), r: 5, fill: "#f3c96b" }, g);
    }
    for (let i = 0; i < 4; i++) { // the four horseshoe gonads
      const a = i * 90 + 45, [cx, cy] = at(56, a);
      const p = (deg) => [cx + 28 * Math.cos((deg * Math.PI) / 180), cy + 28 * Math.sin((deg * Math.PI) / 180)];
      const [sx, sy] = p(a + 180 + 35), [ex, ey] = p(a + 180 - 35);
      const d = `M${n(sx)} ${n(sy)} A28 28 0 1 1 ${n(ex)} ${n(ey)}`;
      el("path", { d, fill: "none", stroke: "#e983bd", "stroke-width": 13, "stroke-linecap": "round", opacity: 0.9 }, g);
      el("path", { d, fill: "none", stroke: "#ffd3ea", "stroke-width": 3, "stroke-linecap": "round", "stroke-dasharray": "1 8" }, g);
    }
    for (let i = 0; i < 4; i++) { // oral arms
      const arm = el("g", { transform: `rotate(${i * 90} 200 200)` }, g);
      el("path", { d: "M200 192 C 232 188, 252 206, 268 193 C 282 182, 298 192, 318 200 C 298 204, 286 216, 268 208 C 250 199, 232 214, 200 208 Z",
        fill: "#c7eef4", "fill-opacity": 0.45, stroke: "#dff7fa", "stroke-width": 1.2 }, arm);
      el("path", { d: "M204 200 C 236 196, 262 204, 310 200", fill: "none", stroke: "#eafcff", "stroke-width": 1 }, arm);
    }
    el("rect", { x: 189, y: 189, width: 22, height: 22, rx: 6, fill: "#e8fbff", "fill-opacity": 0.85 }, g);
  }

  /* Action potential of a neuron on an oscilloscope screen. */
  function nerve(g) {
    el("rect", { width: 400, height: 400, fill: "#0c1d17" }, g);
    for (let v = 0; v <= 400; v += 40) {
      el("path", { d: `M${v} 0 V400 M0 ${v} H400`, stroke: "#1c382d", "stroke-width": 1 }, g);
    }
    const y = (mv) => 112 + (30 - mv) * 1.55;
    const text = (x, ty, content, anchor = "start", fill = "#c2ead4") => {
      const t = el("text", { x, y: ty, fill, "font-size": 14, "text-anchor": anchor, "font-family": "IBM Plex Sans, system-ui, sans-serif" }, g);
      t.textContent = content;
    };
    [[-55, "#f0c36d"], [-70, "#6f9f88"]].forEach(([mv, colour]) =>
      el("path", { d: `M40 ${y(mv)} H372`, stroke: colour, "stroke-width": 1.2, "stroke-dasharray": "4 5" }, g));
    text(286, y(-55) - 7, "Threshold −55", "start", "#f0c36d");
    text(44, y(-70) + 19, "Rest −70 mV");
    text(197, y(30) - 12, "+30 mV", "middle");
    text(166, 150, "Depolarisation", "end");
    text(219, 150, "Repolarisation");
    text(236, y(-80) + 30, "Hyperpolarisation", "middle");

    const P = (x, mv) => `${x} ${n(y(mv))}`;
    const d = `M${P(30, -70)} L${P(112, -70)} C${P(132, -70)} ${P(148, -63)} ${P(158, -55)}
      C${P(172, -43)} ${P(178, 30)} ${P(196, 30)} C${P(212, 30)} ${P(212, -80)} ${P(236, -80)}
      C${P(260, -80)} ${P(270, -70)} ${P(302, -70)} L${P(372, -70)}`;
    el("path", { d, fill: "none", stroke: "#7dffb0", "stroke-width": 9, opacity: 0.14, "stroke-linecap": "round" }, g);
    el("path", { d, class: "trace", fill: "none", stroke: "#8affb9", "stroke-width": 3, "stroke-linecap": "round", pathLength: 1 }, g);
  }

  const DRAW = {
    tissue: [tissue, "Simple columnar epithelium, H&E stain (schematic)"],
    medusa: [medusa, "Moon jelly, Aurelia aurita, oral view (schematic)"],
    nerve: [nerve, "Action potential of a neuron (schematic)"]
  };

  Z.specimenCaption = (kind) => (DRAW[kind] || DRAW.tissue)[1];
  Z.specimen = function (kind) {
    const [draw, caption] = DRAW[kind] || DRAW.tissue;
    const id = "sp" + ++count;
    const svg = el("svg", { viewBox: "0 0 400 400", role: "img", "aria-label": caption, class: "specimen" });
    const clip = el("clipPath", { id }, el("defs", null, svg));
    el("circle", { cx: 200, cy: 200, r: 200 }, clip);
    const g = el("g", { "clip-path": `url(#${id})` }, svg);
    draw(g, id);
    return svg;
  };
})();
