/* The word ZOOLOGY, spelled by the animals the department studies.
   Z snake, O snail, O fish, L caterpillar, O egg, G chameleon, Y whale's tail,
   with a strip of round emblems for the lab subjects underneath.
   Works in the browser (window.ZOO_HERO) and in node (module.exports), so the home page
   and the exported logo files use the same drawing.

   ZOO_HERO.svg({ active: 3 })   -> "<svg …>" (active = index of the letter to light up)
   ZOO_HERO.letters              -> [{ ch, key, name, note, courses }]                      */
(function (root) {
  "use strict";

  const LOGOS = typeof module !== "undefined" && module.exports ? require("./course-logos.js") : root.ZOO_LOGOS;

  const CREAM = "#f8f2e2", GOLD = "#e8bf55", NAVY = "#0b2545", INK = "#0c2b4e";
  const r1 = (n) => Math.round(n * 10) / 10;
  const pt = ([x, y]) => `${r1(x)} ${r1(y)}`;
  const poly = (pts) => "M" + pts.map(pt).join(" L") + "Z";
  const line = (pts) => "M" + pts.map(pt).join(" L");
  const st = (col, w, extra) => `fill="none" stroke="${col}" stroke-width="${w}"${/stroke-linecap/.test(extra || "") ? "" : ' stroke-linecap="round"'} stroke-linejoin="round"${extra ? " " + extra : ""}`;
  const rad = (d) => d * Math.PI / 180;
  const on = (cx, cy, R, deg) => [cx + R * Math.cos(rad(deg)), cy + R * Math.sin(rad(deg))];

  /* a ribbon around a centre line; half(t) is half the width at t = 0..1 along the line */
  function ribbon(c, half) {
    const L = [], R = [], n = c.length;
    for (let i = 0; i < n; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const m = Math.hypot(tx, ty) || 1;
      tx /= m; ty /= m;
      const w = half(i / (n - 1));
      L.push([c[i][0] - ty * w, c[i][1] + tx * w]);
      R.push([c[i][0] + ty * w, c[i][1] - tx * w]);
    }
    return poly(L.concat(R.reverse()));
  }
  /* a curved band between two radii around a centre, from angle a0 to a1 (degrees) */
  function sector(cx, cy, a0, a1, n, rOut, rIn) {
    const A = [], B = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + (a1 - a0) * t;
      A.push(on(cx, cy, rOut(t), a)); B.push(on(cx, cy, rIn(t), a));
    }
    return poly(A.concat(B.reverse()));
  }
  const circle = (x, y, r, fill, extra) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${fill}"${extra ? " " + extra : ""}/>`;
  const eye = (x, y, r, look) => circle(x, y, r, CREAM) + circle(x + (look || 0), y, r * 0.5, INK);

  /* ------------------------------------------------------------------ the seven letters ---- */
  /* every letter is drawn in a box 92 wide and 120 high */
  const draw = {};

  /* Z: a snake lying in a zigzag */
  draw.snake = () => {
    const body = "M10 25 H64 Q80 25 71 37 L21 85 Q9 99 25 99 H62";
    return `<path d="M12 15 L-3 25 L12 35Z" fill="#58a67d"/>` +
      `<path d="${body}" ${st("#58a67d", 19)}/>` +
      `<path d="${body}" ${st("#2c6e4c", 19, 'stroke-dasharray="3.4 10.2" stroke-linecap="butt" stroke-opacity=".75"')}/>` +
      `<path d="${body}" ${st("#b4dec7", 4, 'stroke-dasharray="1 11.6" stroke-opacity=".9"')}/>` +
      `<path d="M56 87.5 C68 83.5 85 88 90 99 C85 110 68 113.5 56 110.5Z" fill="#58a67d"/>` +
      `<path d="M62 91 C68 89 74 90 78 93" ${st("#b4dec7", 2.4, 'stroke-opacity=".8"')}/>` +
      eye(72, 95, 3.6, 0.6) + `<path d="M84 99 H92 M92 99 L98.5 95.5 M92 99 L98.5 102.5" ${st("#d96ca1", 2.2)}/>`;
  };

  /* O: a snail, its shell a spiral */
  draw.snail = () => {
    const sp = [];
    for (let i = 0; i <= 90; i++) {
      const th = 0.9 * Math.PI + i / 90 * 3.3 * Math.PI, r = 30 * Math.exp(-0.2 * (th - 0.9 * Math.PI));
      sp.push([42 + r * Math.cos(th), 54 + r * Math.sin(th)]);
    }
    return `<rect x="2" y="90" width="86" height="19" rx="9.5" fill="${CREAM}"/>` +
      `<path d="M72 98 C84 96 86 80 84 68" ${st(CREAM, 15)}/>` +
      `<path d="M86 64 L82 41 M90 66 L93 42" ${st(CREAM, 3.2)}/>` + eye(82, 38.5, 4.6, 0.3) + eye(93.5, 39.5, 4.6, 0.3) +
      `<path d="M81 70 Q86 74 91 70" ${st(INK, 1.8)}/>` +
      `<circle cx="42" cy="54" r="38" fill="#d96ca1" stroke="#f5c3d9" stroke-width="3"/>` +
      `<path d="${line(sp)}" ${st("#f5c3d9", 5.2)}/>` +
      `<path d="M12 40 A33 33 0 0 1 36 20" ${st("#fff", 3, 'stroke-opacity=".35"')}/>`;
  };

  /* O: two fish chasing each other round a ring */
  draw.fish = () => {
    const cx = 46, cy = 60, R = 29, span = 160;
    const hh = (t) => (t < 0.55 ? 2.2 + 9.8 * Math.sin(t / 0.55 * Math.PI / 2) : 12 - 5.5 * Math.pow((t - 0.55) / 0.45, 2));
    const fish = (a0, body, belly, fin) => {
      const at = (t) => a0 + span * t;
      let s = "";
      s += `<path d="${poly([on(cx, cy, R, a0 + 6), on(cx, cy, R + 14, a0 - 13), on(cx, cy, R, a0 - 5), on(cx, cy, R - 14, a0 - 13)])}" fill="${fin}"/>`;
      s += `<path d="${poly([on(cx, cy, R + hh(0.2) - 2, at(0.2)), on(cx, cy, R + hh(0.3) + 9, at(0.27)), on(cx, cy, R + hh(0.48) - 2, at(0.48))])}" fill="${fin}"/>`;
      s += `<path d="${sector(cx, cy, a0, a0 + span, 44, (t) => R + hh(t), (t) => R - hh(t))}" fill="${body}"/>`;
      const hd = on(cx, cy, R, a0 + span);
      s += circle(hd[0], hd[1], 6.6, body);
      s += `<path d="${sector(cx, cy, a0 + 6, a0 + span - 4, 40, (t) => R + 0.5, (t) => R - hh(0.06 + t * 0.9) * 0.86)}" fill="${belly}" fill-opacity=".92"/>`;
      s += `<path d="${line([on(cx, cy, R - 10, a0 + span * 0.72), on(cx, cy, R + 0.5, a0 + span * 0.76), on(cx, cy, R + 10, a0 + span * 0.72)])}" ${st(INK, 1.6, 'stroke-opacity=".45"')}/>`;
      const e = on(cx, cy, R + 3.4, a0 + span * 0.9);
      s += eye(e[0], e[1], 3.2, 0.5);
      return s;
    };
    return fish(-72, "#3fa3bf", "#a9deec", "#2f86a0") + fish(108, GOLD, "#f8f2e2", "#d4a23a");
  };

  /* L: a caterpillar climbing up and turning along the ground */
  draw.caterpillar = () => {
    const total = 60 + 28.3 + 40;
    const posAt = (s) => {
      if (s <= 60) return [[26, 24 + s], [0, 1]];
      if (s <= 88.3) { const a = (s - 60) / 18, ang = Math.PI * a / 2; return [[44 - 18 * Math.cos(ang), 82 + 18 * Math.sin(ang)], [Math.sin(ang), Math.cos(ang)]]; }
      return [[44 + (s - 88.3), 100], [1, 0]];
    };
    let out = "";
    const n = 10, step = (total - 8) / n;
    for (let i = n; i >= 1; i--) {
      const s = 8 + i * step, [p, d] = posAt(s), dx = d[1], dy = -d[0];
      out += `<path d="M${pt([p[0] - dx * 7, p[1] - dy * 7])} L${pt([p[0] - dx * 15, p[1] - dy * 15])}" ${st("#e8bf55", 3.2)}/>`;
      out += circle(p[0], p[1], 12.4, i % 2 ? "#9ed3b3" : "#b4dec7");
      out += `<path d="M${pt([p[0] + d[1] * -7 + d[0] * 5.5, p[1] + d[0] * 7 + d[1] * 5.5])} L${pt([p[0] + d[1] * 7 + d[0] * 5.5, p[1] - d[0] * 7 + d[1] * 5.5])}" ${st("#58a67d", 2.6, 'stroke-opacity=".8"')}/>`;
    }
    const hx = 26, hy = 22;
    out += `<path d="M20 10 Q14 0 7 -1 M32 10 Q38 0 45 -1" ${st(GOLD, 2.4)}/>` + circle(7, -1, 2.8, GOLD) + circle(45, -1, 2.8, GOLD);
    out += circle(hx, hy, 15.5, GOLD) + circle(hx - 9.4, hy - 4, 5.2, CREAM) + circle(hx + 9.4, hy - 4, 5.2, CREAM) +
      circle(hx - 9.4, hy - 4.6, 2.4, INK) + circle(hx + 9.4, hy - 4.6, 2.4, INK) +
      `<path d="M${hx - 7} ${hy + 6} Q${hx} ${hy + 12} ${hx + 7} ${hy + 6}" ${st(INK, 2)}/>` + circle(hx - 12.5, hy + 6, 2.6, "#d96ca1", 'fill-opacity=".7"') + circle(hx + 12.5, hy + 6, 2.6, "#d96ca1", 'fill-opacity=".7"');
    return out;
  };

  /* O: an egg with an embryo curled round the yolk */
  draw.egg = () => {
    const egg = "M46 8 C69 8 83 40 83 66 C83 94 67 113 46 113 C25 113 9 94 9 66 C9 40 23 8 46 8Z";
    const cx = 46, cy = 77, R = 20, c = [];
    for (let a = -95; a <= 150; a += 5) c.push(on(cx, cy, R, a));
    const head = c[0];
    return `<path d="${egg}" fill="#ffffff" fill-opacity=".06"/>` +
      circle(cx, cy, 14.5, GOLD) + circle(cx - 4, cy - 4, 4.4, "#f3d98a") +
      `<path d="${ribbon(c, (t) => 7 * (1 - t) + 1.4)}" fill="#d96ca1"/>` +
      circle(head[0] - 1, head[1] - 3, 11.5, "#d96ca1") + circle(head[0] - 4.5, head[1] - 5.5, 3.4, CREAM) + circle(head[0] - 5.1, head[1] - 5.8, 1.6, INK) +
      (() => { let o = ""; [28, 74].forEach((deg) => { const q = on(cx, cy, R - 6, deg); o += `<ellipse cx="${r1(q[0])}" cy="${r1(q[1])}" rx="6" ry="3" fill="#f5c3d9" transform="rotate(${deg + 90} ${r1(q[0])} ${r1(q[1])})"/>`; }); return o; })() +
      `<path d="${egg}" ${st(CREAM, 11)}/>` +
      `<path d="M25 30 C29 22 34 17 40 14" ${st("#fff", 3, 'stroke-opacity=".5"')}/>`;
  };

  /* G: a chameleon whose body is the curve of the letter and whose tail is rolled up inside it */
  draw.chameleon = () => {
    const cx = 44, cy = 63, R = 31.5, a0 = -66, a1 = -352, c = [];
    for (let a = a0; a >= a1; a -= 4) c.push(on(cx, cy, R, a));
    const end = c[c.length - 1], k = 11 / R;
    const cc = [end[0] + (cx - end[0]) * k, end[1] + (cy - end[1]) * k];
    const startAng = Math.atan2(end[1] - cc[1], end[0] - cc[0]) * 180 / Math.PI;
    for (let i = 1; i <= 60; i++) {
      const t = i / 60, r = 11 - 7.6 * t;
      c.push(on(cc[0], cc[1], r, startAng - 500 * t));
    }
    const half = (t) => 1.1 + 9.4 * Math.pow(1 - t, 0.62);
    let s = `<path d="${ribbon(c, half)}" fill="${GOLD}"/>`;
    for (let i = 3; i < c.length - 8; i += 5) s += circle(c[i][0], c[i][1], 2.3, "#d96ca1", 'fill-opacity=".85"');
    for (let i = 5; i < c.length - 8; i += 10) s += circle(c[i][0], c[i][1], 1.1, CREAM);
    /* the head, built in its own frame: x runs along the way the head points */
    const h = c[0], nx = c[1], u = [h[0] - nx[0], h[1] - nx[1]], m = Math.hypot(u[0], u[1]), ang = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    void m;
    s += `<g transform="translate(${pt(h)}) rotate(${r1(ang)})">` +
      `<path d="M-10 -9 L-3 -15 L4 -11 C14 -9 24 -5 29 2 C30 5 27 8 22 8 L12 12 C5 15 -4 13 -10 9Z" fill="${GOLD}"/>` +
      `<path d="M-6 -9 L-2 -14 L1 -9Z" fill="#d4a23a"/>` +
      `<path d="M29 3 C22 6 12 7 6 9" ${st(INK, 1.6, 'stroke-opacity=".7"')}/>` +
      circle(9, -3.5, 7.6, "#f3d98a", 'stroke="#d4a23a" stroke-width="1.6"') + circle(9, -3.5, 4.4, CREAM) + circle(10.4, -3.5, 2.3, INK) +
      circle(26, 0, 1, INK) + `</g>`;
    return s;
  };

  /* Y: the tail of a whale rising out of the sea */
  draw.whale = () => {
    const tail = "M39 112 L41 82 C32 74 15 58 5 26 C18 28 32 36 46 52 C60 36 74 28 87 26 C77 58 60 74 51 82 L53 112Z";
    return `<path d="${tail}" fill="#6f93c9"/>` +
      `<path d="M18 33 C28 35 38 41 46 52 C54 41 64 35 74 33 C66 52 56 64 50 71 L42 71 C36 64 26 52 18 33Z" fill="#bcd0ec" fill-opacity=".55"/>` +
      `<path d="M46 52 V84" ${st(INK, 2.2, 'stroke-opacity=".35"')}/>` +
      circle(10, 12, 2.4, "#a9deec") + circle(84, 10, 3, "#a9deec") + circle(76, 4, 1.8, "#a9deec") + circle(18, 4, 1.8, "#a9deec") +
      `<path d="M2 112 C2 100 12 96 23 99 C33 102 41 94 51 98 C61 102 70 94 80 98 C90 101 93 108 91 114 Q90 119 84 119 H8 Q2 119 2 112Z" fill="#3fa3bf"/>` +
      `<path d="M8 119 Q2 119 2 112 C2 108 4 106 6 105 C16 103 26 108 40 107 C54 106 66 110 80 108 C86 107 90 109 91 114 Q90 119 84 119Z" fill="#2f86a0"/>` +
      `<path d="M10 101 Q16 98 24 101 M56 99.5 Q62 96.5 70 99.5" ${st("#a9deec", 2.4)}/>`;
  };

  /* ---------------------------------------------------------------------------- the word ---- */
  const letters = [
    { ch: "Z", key: "snake", noun: "a snake", name: "Snake", note: "Vertebrates and reptiles", courses: "Vertebrates, Comparative Anatomy" },
    { ch: "O", key: "snail", noun: "a snail", name: "Snail", note: "Invertebrates", courses: "Invertebrates (1) and (2), Protozoology" },
    { ch: "O", key: "fish", noun: "a fish", name: "Fish", note: "Fish and the aquatic environment", courses: "Fish Biology, Fish Parasites, Water Quality" },
    { ch: "L", key: "caterpillar", noun: "a caterpillar", name: "Caterpillar", note: "Entomology, the study of insects", courses: "Insect Morphology" },
    { ch: "O", key: "egg", noun: "an egg", name: "Egg", note: "Embryology and development", courses: "Embryology, Developmental Biology" },
    { ch: "G", key: "chameleon", noun: "a chameleon", name: "Chameleon", note: "Adaptation, ecology and behaviour", courses: "Animal Ecology, Animal Behaviour, Climate Change" },
    { ch: "Y", key: "whale", noun: "a whale's tail", name: "Whale", note: "Marine mammals and the ocean", courses: "Water Birds and Marine Mammals, Oceanography" }
  ];
  const W = 92, H = 120, GAP = 6;
  const rows = [[0, 1, 2], [3, 4, 5, 6]];
  const strip = [["Zoo207", "Cells"], ["Zoo101", "Tissues"], ["Zoo104", "Physiology"], ["Zoo212", "Genetics"], ["Zoo301", "Immunology"], ["Zoo213", "Neuroscience"], ["Zoo312", "Parasitology"], ["Zoo204", "Ecology"]];
  const VB = { w: 430, h: 378 };

  function svg(opts) {
    opts = opts || {};
    const active = typeof opts.active === "number" ? opts.active : -1;
    const withStrip = opts.strip !== false, VH = withStrip ? VB.h : 302;
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB.w} ${VH}" class="hero-art${active >= 0 ? " has-active" : ""}" role="img" ` +
      `aria-label="The word ZOOLOGY drawn with animals: a snake for the Z, a snail, a fish and an egg for the three Os, a caterpillar for the L, a chameleon for the G and a whale's tail for the Y. ${withStrip ? "Underneath, round emblems for cells, tissues, physiology, genetics, immunology, neuroscience, parasitology and ecology." : ""}">` +
      `<defs><radialGradient id="ha-sky" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#17457f"/><stop offset="1" stop-color="#0c2b4e"/></radialGradient></defs>` +
      `<rect width="${VB.w}" height="${VH}" rx="26" fill="url(#ha-sky)"/>` +
      `<rect x=".75" y=".75" width="${VB.w - 1.5}" height="${VH - 1.5}" rx="25.5" fill="none" stroke="${GOLD}" stroke-opacity=".4" stroke-width="1.5"/>`;
    const y0 = [26, 156];
    rows.forEach((row, ri) => {
      const total = row.length * W + (row.length - 1) * GAP, x0 = (VB.w - total) / 2;
      row.forEach((li, k) => {
        const L = letters[li];
        out += `<g class="ha-letter${li === active ? " on" : ""}" data-letter="${li}" data-key="${L.key}" transform="translate(${r1(x0 + k * (W + GAP))} ${y0[ri]})">` +
          `<title>${L.ch}: ${L.name}. ${L.note}</title>` + draw[L.key]() + `</g>`;
      });
    });
    if (!withStrip) return out + `</svg>`;
    const sy = 316, size = 42, gap = (VB.w - 52 - strip.length * size) / (strip.length - 1);
    out += `<path d="M26 296 H404" stroke="${GOLD}" stroke-opacity=".35" stroke-width="1.2"/>`;
    strip.forEach(([code, label], i) => {
      const inner = LOGOS.svg(code, { compact: true });
      if (!inner) return;
      const x = 26 + i * (size + gap);
      out += `<g class="ha-subject"><title>${label}</title>` +
        inner.replace("<svg ", `<svg x="${r1(x)}" y="${sy}" width="${size}" height="${size}" `).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"') + `</g>`;
    });
    return out + `</svg>`;
  }

  const api = { svg, letters, strip: strip.map(([code, label]) => ({ code, label })), viewBox: VB };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ZOO_HERO = api;
})(typeof window !== "undefined" ? window : this);
