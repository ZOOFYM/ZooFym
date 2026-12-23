/* Course emblems of the Department of Zoology.
   One original round emblem for each course of the programme: a pictogram of the subject on a
   field in the colour of its family, and the course code on a small band.
   Works in the browser (window.ZOO_LOGOS) and in node (module.exports), so the same drawings
   are used on the site and in the exported SVG files.

     ZOO_LOGOS.svg("Zoo101", { title: "Cell and Animal Tissues", compact: false })  ->  "<svg …>"
     ZOO_LOGOS.has(code), ZOO_LOGOS.accent(code), ZOO_LOGOS.motifName(code), ZOO_LOGOS.codes()

   Colour families: hema (navy) molecular, laboratory and data; eosin (crimson) body, tissue and
   development; alcian (teal) water; green animals, ecology, environment and parasites. */
(function (root) {
  "use strict";

  const CREAM = "#f8f2e2", GOLD = "#e8bf55";
  const PALETTE = {
    hema:   { d: "#0c2b4e", m: "#6f93c9", l: "#bcd0ec" },
    eosin:  { d: "#5e1237", m: "#d96ca1", l: "#f5c3d9" },
    alcian: { d: "#06404f", m: "#3fa3bf", l: "#a9deec" },
    green:  { d: "#143a27", m: "#58a67d", l: "#b4dec7" }
  };

  const r1 = (n) => Math.round(n * 10) / 10;
  const st = (col, w) => `fill="none" stroke="${col}" stroke-width="${w == null ? 3 : w}" stroke-linecap="round" stroke-linejoin="round"`;
  const poly = (pts) => pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(" L");

  /* closed or open smooth curve through points (Catmull-Rom turned into Bezier pieces) */
  function smooth(pts, closed) {
    const n = pts.length, at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      d += ` C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])} ${r1(p2[1])}`;
    }
    return d + (closed ? "Z" : "");
  }
  /* plates laid along a curve, each turned across the direction of the curve; the last one drawn lies on top */
  function chain(n, pointAt, plate, reverse) {
    let s = "";
    for (let k = 0; k < n; k++) {
      const i = reverse ? n - 1 - k : k, t = i / (n - 1);
      const a = pointAt(t), b = pointAt(Math.min(1, t + 0.002)), c = pointAt(Math.max(0, t - 0.002));
      const ang = Math.atan2(b[1] - c[1], b[0] - c[0]) * 180 / Math.PI - 90;
      s += `<g transform="translate(${r1(a[0])} ${r1(a[1])}) rotate(${r1(ang)})">${plate(t, i)}</g>`;
    }
    return s;
  }
  const drop = (x, y, s, col) =>
    `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -9 C5 -3 6 0 6 3 C6 7 3 9 0 9 C-3 9 -6 7 -6 3 C-6 0 -5 -3 0 -9Z" fill="${col}"/>`;
  const paw = (x, y, s, rot, col) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="${col}">` +
    `<path d="M0 -2 C9 -2 15 6 13 13 C11 19 5 17 0 17 C-5 17 -11 19 -13 13 C-15 6 -9 -2 0 -2Z"/>` +
    `<ellipse cx="-15" cy="-6" rx="4.6" ry="6.2" transform="rotate(-22 -15 -6)"/><ellipse cx="-6" cy="-15" rx="4.8" ry="6.6" transform="rotate(-8 -6 -15)"/>` +
    `<ellipse cx="6" cy="-15" rx="4.8" ry="6.6" transform="rotate(8 6 -15)"/><ellipse cx="15" cy="-6" rx="4.6" ry="6.2" transform="rotate(22 15 -6)"/></g>`;

  /* ---------------------------------------------------------------- pictograms (100 x 100) ---- */
  const M = {};

  M.tissue = (p) => {
    let s = "";
    for (let i = 0; i < 5; i++) {
      const x = 8 + i * 16.4;
      s += `<rect x="${r1(x)}" y="28" width="14" height="46" rx="6.5" fill="${p.c}"/>`;
      s += `<path d="M${r1(x + 2.5)} 22 H${r1(x + 11.5)}" ${st(p.g, 2.6)}/>`;
      s += `<ellipse cx="${r1(x + 7)}" cy="${i % 2 ? 58 : 53}" rx="3.9" ry="6.6" fill="${p.m}"/>`;
    }
    s += `<path d="M3 73 Q15 67 28 72 T53 72 T78 71 T97 69 V99 H3Z" fill="${p.m}"/>`;
    s += `<path d="M3 73 Q15 67 28 72 T53 72 T78 71 T97 69" ${st(p.g, 2.6)}/>`;
    s += `<ellipse cx="26" cy="85" rx="7" ry="2.8" fill="${p.l}"/><ellipse cx="60" cy="88" rx="8" ry="2.8" fill="${p.l}"/><ellipse cx="82" cy="81" rx="5" ry="2.4" fill="${p.l}"/>`;
    return s;
  };

  M.jellyfish = (p) =>
    `<path d="M33 60 C29 72 38 78 32 90" ${st(p.l, 2)}/><path d="M67 60 C71 72 62 78 68 90" ${st(p.l, 2)}/>` +
    `<path d="M21 57 C16 70 24 78 19 91" ${st(p.l, 2)}/><path d="M79 57 C84 70 76 78 81 91" ${st(p.l, 2)}/>` +
    `<path d="M42 58 C35 69 46 74 40 85 C38 90 42 94 42 94" ${st(p.c, 4)}/><path d="M58 58 C65 69 54 74 60 85 C62 90 58 94 58 94" ${st(p.c, 4)}/>` +
    `<path d="M50 58 C45 70 55 76 50 91" ${st(p.c, 4)}/>` +
    `<path d="M13 54 C13 18 87 18 87 54 Q78 62 69.5 54 Q60 62 50 54 Q40 62 30.5 54 Q22 62 13 54Z" fill="${p.c}"/>` +
    `<g ${st(p.m, 2.6)}><circle cx="43.5" cy="37" r="5.5"/><circle cx="56.5" cy="37" r="5.5"/><circle cx="43.5" cy="46" r="5.5"/><circle cx="56.5" cy="46" r="5.5"/></g>` +
    `<path d="M23 42 C26 32 34 27 43 25" ${st(p.l, 3)}/>`;

  M.heart = (p) =>
    `<path d="M50 88 C12 62 5 38 20 25 C33 15 46 23 50 34 C54 23 67 15 80 25 C95 38 88 62 50 88Z" fill="${p.c}"/>` +
    `<path d="M4 54 H27 L35 38 L46 70 L55 44 L61 54 H96" ${st(p.m, 4)}/>` +
    `<circle cx="26" cy="34" r="4" fill="${p.l}"/>`;

  M.shell = (p) =>
    `<path d="M8 84 H80 C92 84 95 73 88 66 C84 62 80 56 82 46" ${st(p.l, 10)}/>` +
    `<path d="M82 44 L77 28 M82 44 L91 31" ${st(p.l, 2.6)}/><circle cx="77" cy="27" r="3" fill="${p.l}"/><circle cx="91.5" cy="30" r="3" fill="${p.l}"/>` +
    `<circle cx="42" cy="52" r="29" fill="${p.c}"/>` +
    `<path d="M42 52 m0 0 c3 -3 9 -2 9 4 c0 8 -12 11 -18 3 c-8 -10 0 -25 14 -25 c20 0 28 24 14 38 c-14 14 -40 8 -46 -12" ${st(p.m, 3.2)}/>` +
    `<circle cx="34" cy="38" r="3" fill="${p.l}"/>`;

  M.insect = (p) => {
    let s = "";
    [[42, 34, 22, 26, 12, 38], [40, 48, 16, 50, 8, 64], [42, 62, 22, 73, 18, 90]].forEach(([a, b, c, d, e, f]) => {
      s += `<path d="M${a} ${b} L${c} ${d} L${e} ${f}" ${st(p.c, 3.2)}/><path d="M${100 - a} ${b} L${100 - c} ${d} L${100 - e} ${f}" ${st(p.c, 3.2)}/>`;
    });
    s += `<path d="M46 17 Q40 8 33 6" ${st(p.c, 2.4)}/><path d="M54 17 Q60 8 67 6" ${st(p.c, 2.4)}/>`;
    s += `<ellipse cx="50" cy="62" rx="20" ry="28" fill="${p.c}"/><path d="M50 40 V90" ${st(p.m, 2.6)}/>`;
    s += `<path d="M36 56 Q40 52 46 54 M64 56 Q60 52 54 54 M36 70 Q40 66 46 68 M64 70 Q60 66 54 68" ${st(p.l, 2.2)}/>`;
    s += `<ellipse cx="50" cy="36" rx="13" ry="9" fill="${p.l}"/><circle cx="50" cy="22" r="9" fill="${p.c}"/>`;
    s += `<circle cx="46" cy="21" r="1.9" fill="${p.d}"/><circle cx="54" cy="21" r="1.9" fill="${p.d}"/>`;
    return s;
  };

  M.lungs = (p) =>
    `<rect x="46.5" y="8" width="7" height="36" rx="3.5" fill="${p.c}"/>` +
    `<path d="M50 42 L37 54 M50 42 L63 54" ${st(p.c, 5)}/>` +
    `<path d="M42 30 C27 23 11 40 9 67 C8 81 20 89 32 85 C40 82 44 72 44 56Z" fill="${p.c}"/>` +
    `<path d="M58 30 C73 23 89 40 91 67 C92 81 80 89 68 85 C60 82 56 72 56 56Z" fill="${p.c}"/>` +
    `<path d="M37 54 L27 62 M31 60 L28 74 M35 60 L36 77" ${st(p.m, 2.6)}/><path d="M63 54 L73 62 M69 60 L72 74 M65 60 L64 77" ${st(p.m, 2.6)}/>` +
    `<circle cx="22" cy="48" r="3" fill="${p.l}"/><circle cx="78" cy="48" r="3" fill="${p.l}"/>`;

  M.ecology = (p) =>
    `<circle cx="76" cy="24" r="11" fill="${p.g}"/>` +
    `<path d="M0 80 Q22 52 46 72 Q70 54 100 74 V100 H0Z" fill="${p.m}"/>` +
    `<path d="M0 92 Q30 72 58 88 Q80 78 100 90 V100 H0Z" fill="${p.l}"/>` +
    `<rect x="26" y="50" width="4.4" height="20" rx="1" fill="${p.c}"/>` +
    `<circle cx="28" cy="42" r="12" fill="${p.c}"/><circle cx="19" cy="49" r="7.5" fill="${p.c}"/><circle cx="37" cy="49" r="7.5" fill="${p.c}"/>` +
    `<path d="M48 24 q4.5 -6 9 0 q4.5 -6 9 0" ${st(p.c, 2.6)}/><path d="M36 14 q3.5 -4.5 7 0 q3.5 -4.5 7 0" ${st(p.c, 2.2)}/>`;

  M.dna = (p) => {
    let a = [], b = [], rungs = "";
    for (let i = 0; i <= 44; i++) {
      const t = i / 44, y = 5 + 90 * t, ph = t * Math.PI * 2 * 2.3, x1 = 50 + 20 * Math.sin(ph), x2 = 50 - 20 * Math.sin(ph);
      a.push([x1, y]); b.push([x2, y]);
      if (i % 2 === 1 && Math.abs(x1 - x2) > 9) rungs += `<path d="M${r1(x1)} ${r1(y)} L${r1(x2)} ${r1(y)}" ${st(p.g, 2.4)}/>`;
    }
    return `<g transform="rotate(30 50 50) scale(.96) translate(2 2)"><path d="M${poly(b)}" ${st(p.m, 4.6)}/>${rungs}<path d="M${poly(a)}" ${st(p.c, 4.6)}/></g>`;
  };

  M.lymphocyte = (p) => {
    let s = "";
    for (let k = 0; k < 6; k++) {
      const a = (k * 60 + 15) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
      const at = (r, da) => [50 + r * Math.cos(a + (da || 0)), 50 + r * Math.sin(a + (da || 0))];
      const [x0, y0] = at(26), [x1, y1] = at(35), [xa, ya] = at(45, -0.3), [xb, yb] = at(45, 0.3);
      s += `<path d="M${r1(x0)} ${r1(y0)} L${r1(x1)} ${r1(y1)} M${r1(x1)} ${r1(y1)} L${r1(xa)} ${r1(ya)} M${r1(x1)} ${r1(y1)} L${r1(xb)} ${r1(yb)}" ${st(p.c, 3.2)}/>`;
      s += `<circle cx="${r1(xa)}" cy="${r1(ya)}" r="2.2" fill="${p.g}"/><circle cx="${r1(xb)}" cy="${r1(yb)}" r="2.2" fill="${p.g}"/>`;
    }
    return s + `<circle cx="50" cy="50" r="26" fill="${p.l}"/><circle cx="50" cy="50" r="17" fill="${p.m}"/>` +
      `<circle cx="44" cy="44" r="4" fill="${p.l}"/><circle cx="56" cy="55" r="3" fill="${p.l}"/><circle cx="55" cy="42" r="2" fill="${p.l}"/>`;
  };

  /* the four fused rings of a steroid hormone, with hormone drops */
  M.hormone = (p) => {
    const R = 13, d = Math.sqrt(3) * R, A = [24, 70], B = [A[0] + d, A[1]], C = [B[0] + d / 2, B[1] - 1.5 * R];
    const hex = ([cx, cy]) => { const v = []; for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180; v.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } return v; };
    const Dc = [C[0] + 0.866 * R + 0.688 * R, C[1]], pent = [216, 288, 0, 72, 144].map((a) => [Dc[0] + 0.8507 * R * Math.cos(a * Math.PI / 180), Dc[1] + 0.8507 * R * Math.sin(a * Math.PI / 180)]);
    let s = "";
    [A, B, C].forEach((c, i) => { s += `<path d="M${poly(hex(c))}Z" fill="${i === 1 ? p.m : p.l}" fill-opacity=".55" stroke="${p.c}" stroke-width="3.2" stroke-linejoin="round"/>`; });
    s += `<path d="M${poly(pent)}Z" fill="${p.m}" fill-opacity=".55" stroke="${p.c}" stroke-width="3.2" stroke-linejoin="round"/>`;
    s += `<path d="M${r1(A[0] - 0.866 * R)} ${r1(A[1] + 0.5 * R)} L${r1(A[0] - 0.866 * R - 6)} ${r1(A[1] + 0.5 * R + 6)} M${r1(pent[3][0])} ${r1(pent[3][1])} L${r1(pent[3][0] + 5)} ${r1(pent[3][1] + 7)}" ${st(p.g, 3)}/>`;
    s += `<circle cx="${r1(A[0] - 0.866 * R - 7)}" cy="${r1(A[1] + 0.5 * R + 7.5)}" r="3.4" fill="${p.g}"/><circle cx="${r1(pent[3][0] + 5.8)}" cy="${r1(pent[3][1] + 8.6)}" r="3.4" fill="${p.g}"/>`;
    return s + drop(20, 26, 1.2, p.g) + drop(38, 14, 1.2, p.g) + drop(58, 10, 1.2, p.g);
  };

  M.amoeba = (p) => {
    const lobes = [[0.2, 15, 0.34], [1.7, 11, 0.3], [3.0, 17, 0.28], [4.2, 10, 0.32], [5.3, 14, 0.3]];
    const pts = [];
    for (let i = 0; i < 48; i++) {
      const th = i / 48 * Math.PI * 2;
      let r = 24;
      lobes.forEach(([c, h, w]) => { let d = Math.atan2(Math.sin(th - c), Math.cos(th - c)); r += h * Math.exp(-(d * d) / (2 * w * w)); });
      pts.push([50 + r * Math.cos(th), 50 + r * Math.sin(th)]);
    }
    return `<path d="${smooth(pts, true)}" fill="${p.c}"/>` +
      `<circle cx="47" cy="48" r="10" fill="${p.m}"/><circle cx="47" cy="48" r="4" fill="${p.c}"/>` +
      `<circle cx="66" cy="62" r="4.5" fill="${p.l}"/><circle cx="31" cy="62" r="3.6" fill="${p.l}"/><circle cx="62" cy="33" r="3.4" fill="${p.l}"/><circle cx="33" cy="36" r="2.6" fill="${p.l}"/>`;
  };

  M.slide = (p) => {
    let ribbon = "";
    for (let i = 0; i < 5; i++) ribbon += `<rect x="${12 + i * 16}" y="${80 - (i % 2) * 2}" width="14" height="11" rx="2" fill="${p.l}"/><circle cx="${19 + i * 16}" cy="${85.5 - (i % 2) * 2}" r="2.6" fill="${p.m}"/>`;
    return `<g transform="rotate(-18 50 42)"><rect x="9" y="22" width="82" height="36" rx="4" fill="${p.c}"/>` +
      `<rect x="12" y="25" width="20" height="30" rx="2" fill="${p.l}"/><path d="M16 33 H28 M16 40 H28 M16 47 H24" ${st(p.m, 2)}/>` +
      `<rect x="38" y="26" width="48" height="28" rx="1.5" fill="none" stroke="${p.m}" stroke-width="1.8"/>` +
      `<path d="M50 40 C50 30 64 28 70 34 C78 38 80 48 70 50 C62 54 52 50 50 40Z" fill="${p.m}"/>` +
      `<circle cx="60" cy="40" r="2.2" fill="${p.l}"/><circle cx="68" cy="43" r="1.8" fill="${p.l}"/></g>` + ribbon;
  };

  M.spine = (p) => {
    const at = (t) => [50 + 10 * Math.sin(t * Math.PI * 1.3 + 0.5), 12 + 78 * t];
    return `<path d="${smooth(Array.from({ length: 12 }, (_, i) => at(i / 11)), false)}" ${st(p.l, 3)} stroke-dasharray="1 5"/>` +
      chain(9, at, (t) => {
        const w = 17 + 13 * t;
        return `<path d="M${r1(-w / 2 - 5)} -1 L${r1(-w / 2)} 0 M${r1(w / 2)} 0 L${r1(w / 2 + 7)} -3" ${st(p.m, 3.2)}/>` +
          `<rect x="${r1(-w / 2)}" y="-4" width="${r1(w)}" height="8" rx="3.6" fill="${p.c}"/><circle cx="0" cy="0" r="1.8" fill="${p.m}"/>`;
      }, true);
  };

  M.ocean = (p) => {
    let rays = "";
    for (let k = 0; k < 7; k++) { const a = (200 + k * 23.3) * Math.PI / 180; rays += `M${r1(50 + 26 * Math.cos(a))} ${r1(52 + 26 * Math.sin(a))} L${r1(50 + 34 * Math.cos(a))} ${r1(52 + 34 * Math.sin(a))}`; }
    const wave = (y, col) => `<path d="M-2 ${y} Q11 ${y - 6} 24 ${y} T50 ${y} T76 ${y} T102 ${y} V100 H-2Z" fill="${col}"/>`;
    return `<path d="${rays}" ${st(p.g, 3)}/><path d="M29 54 A21 21 0 0 1 71 54Z" fill="${p.g}"/>` + wave(55, p.m) + wave(69, p.l) + wave(83, p.c);
  };

  M.cleavage = (p) => {
    let s = `<circle cx="50" cy="50" r="42" ${st(p.l, 3)} stroke-dasharray="1 6.2"/><circle cx="50" cy="50" r="38" fill="${p.l}" fill-opacity=".35"/>`;
    const cells = [[50, 50, 13]];
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; cells.push([50 + 25 * Math.cos(a), 50 + 25 * Math.sin(a), 12]); }
    cells.forEach(([x, y, r], i) => { s += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${p.c}"/><circle cx="${r1(x + 1.5)}" cy="${r1(y + 1)}" r="${i ? 4.2 : 5}" fill="${i % 3 ? p.m : p.g}"/>`; });
    return s;
  };

  M.dropper = (p) =>
    `<path d="M40 38 V58 L47 68 H53 L60 58 V38Z" fill="${p.c}"/>` +
    `<rect x="36" y="31" width="28" height="8" rx="3" fill="${p.l}"/>` +
    `<path d="M41 31 V14 C41 4 59 4 59 14 V31Z" fill="${p.m}"/>` +
    `<path d="M45 14 V26" ${st(p.l, 2.4)}/>` +
    drop(50, 79, 1.15, p.g) +
    `<ellipse cx="50" cy="92" rx="34" ry="6" fill="${p.c}" fill-opacity=".95"/><circle cx="36" cy="92" r="2" fill="${p.m}"/><circle cx="50" cy="93" r="2.3" fill="${p.m}"/><circle cx="63" cy="91.5" r="1.8" fill="${p.m}"/>` +
    `<path d="M44 46 V58 M56 46 V58" ${st(p.m, 1.8)}/>`;

  M.limb = (p) => {
    let s = "";
    const bone = (x1, y1, x2, y2, w, col) => `<path d="M${x1} ${y1} L${x2} ${y2}" ${st(col, w)}/>`;
    s += bone(50, 14, 50, 36, 12, p.c) + `<circle cx="44.5" cy="12" r="6.6" fill="${p.c}"/><circle cx="55.5" cy="12" r="6.6" fill="${p.c}"/>`;
    s += bone(42, 46, 40, 68, 8.4, p.c) + bone(58, 46, 60, 68, 8.4, p.c);
    s += `<circle cx="44.5" cy="40" r="6.4" fill="${p.c}"/><circle cx="55.5" cy="40" r="6.4" fill="${p.c}"/>`;
    s += `<circle cx="38" cy="72" r="5.8" fill="${p.l}"/><circle cx="50" cy="74" r="5.8" fill="${p.l}"/><circle cx="62" cy="72" r="5.8" fill="${p.l}"/>`;
    [[-36, 20], [-18, 19], [0, 18], [18, 19], [36, 20]].forEach(([a, len], i) => {
      const x0 = 50 + (i - 2) * 5.4, y0 = 78, ar = a * Math.PI / 180, x1 = x0 + len * Math.sin(ar), y1 = y0 + len * Math.cos(ar) * 0.8;
      s += `<path d="M${r1(x0)} ${y0} L${r1(x1)} ${r1(y1)}" ${st(p.c, 5.6)}/><circle cx="${r1(x1)}" cy="${r1(y1)}" r="3.2" fill="${p.g}"/>`;
    });
    return s;
  };

  M.cell = (p) =>
    `<circle cx="50" cy="50" r="40" fill="${p.l}" stroke="${p.c}" stroke-width="4"/>` +
    `<path d="M20 70 C30 78 44 80 56 74" ${st(p.m, 2.6)}/><path d="M24 62 C34 70 46 72 56 66" ${st(p.m, 2.6)}/>` +
    `<circle cx="43" cy="44" r="16" fill="${p.c}"/><circle cx="43" cy="44" r="16" fill="none" stroke="${p.m}" stroke-width="1.8"/><circle cx="40" cy="42" r="6" fill="${p.m}"/>` +
    `<g transform="translate(70 62) rotate(-28)"><ellipse rx="10" ry="5.4" fill="${p.c}"/><path d="M-6 0 Q-3 -3 0 0 T6 0" ${st(p.m, 1.6)}/></g>` +
    `<g transform="translate(68 28) rotate(35)"><ellipse rx="9" ry="5" fill="${p.c}"/><path d="M-5 0 Q-2.5 -3 0 0 T5 0" ${st(p.m, 1.6)}/></g>` +
    `<path d="M24 52 H36 M23 56 H35 M26 60 H38" ${st(p.g, 2.4)}/>` +
    `<circle cx="64" cy="46" r="1.8" fill="${p.m}"/><circle cx="72" cy="44" r="1.8" fill="${p.m}"/><circle cx="58" cy="76" r="1.8" fill="${p.m}"/>`;

  M.tubes = (p) => {
    let s = `<path d="M8 33 H92" ${st(p.m, 4)}/>`;
    [[20, 44, p.g], [42, 36, p.l], [64, 54, p.m]].forEach(([x, lv, col], i) => {
      const tube = `M${x} 10 V72 a8 8 0 0 0 16 0 V10`;
      s += `<path d="M${x} ${lv} H${x + 16} V72 a8 8 0 0 1 -16 0Z" fill="${col}"/>`;
      s += `<path d="${tube}" ${st(p.c, 3.4)}/><path d="M${x - 2.5} 10 H${x + 18.5}" ${st(p.c, 3.4)}/>`;
      s += `<circle cx="${x + 5}" cy="${lv + 12}" r="2" fill="${p.c}" fill-opacity=".85"/><circle cx="${x + 11}" cy="${lv + 22}" r="1.6" fill="${p.c}" fill-opacity=".85"/>`;
    });
    s += `<path d="M10 86 H90" ${st(p.l, 3)}/>`;
    return s;
  };

  M.fish = (p) =>
    `<path d="M44 33 Q56 12 70 36Z" fill="${p.l}"/><path d="M52 66 Q62 82 74 62Z" fill="${p.l}"/>` +
    `<path d="M8 50 C24 26 58 24 74 46 L94 30 Q89 50 94 70 L74 54 C58 76 24 74 8 50Z" fill="${p.c}"/>` +
    `<path d="M34 37 Q42 50 34 63" ${st(p.m, 2.6)}/>` +
    `<g ${st(p.m, 1.8)}><path d="M46 44 q4 3 0 6 M46 52 q4 3 0 6 M55 41 q4 3 0 6 M55 49 q4 3 0 6 M55 57 q4 3 0 6 M64 46 q3 3 0 6 M64 54 q3 3 0 5"/></g>` +
    `<circle cx="22" cy="46" r="4.6" fill="${p.d}"/><circle cx="22" cy="46" r="1.9" fill="${p.c}"/>` +
    `<path d="M10 54 Q14 57 19 56" ${st(p.m, 2)}/>`;

  M.neuron = (p) => {
    let s = "";
    const dendrites = [[38, 46, 22, 30], [22, 30, 10, 26], [22, 30, 16, 14], [38, 54, 20, 62], [20, 62, 8, 56], [20, 62, 14, 80], [36, 50, 10, 46], [32, 42, 30, 20]];
    dendrites.forEach(([a, b, c, d]) => { s += `<path d="M${a} ${b} L${c} ${d}" ${st(p.c, 3.4)}/>`; });
    s += `<path d="M46 50 H80" ${st(p.c, 3.4)}/>`;
    [55, 69].forEach((x) => { s += `<rect x="${x - 6}" y="42" width="14" height="16" rx="7" fill="${p.l}"/>`; });
    s += `<path d="M80 50 L92 38 M80 50 L93 50 M80 50 L92 62" ${st(p.c, 3)}/>`;
    [[92, 38], [93, 50], [92, 62]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="4" fill="${p.g}"/>`; });
    s += `<circle cx="38" cy="50" r="14" fill="${p.c}"/><circle cx="36" cy="49" r="6" fill="${p.m}"/>`;
    return s;
  };

  M.taxonomy = (p) => {
    const lines = "M6 50 H22 M22 28 V72 M22 28 H44 M44 16 V40 M44 16 H78 M44 40 H78 M22 72 H44 M44 60 V84 M44 60 H78 M44 84 H62 M62 76 V92 M62 76 H78 M62 92 H78";
    const leaf = [[83, 16, p.g], [83, 40, p.c], [83, 60, p.l], [83, 76, p.c], [83, 92, p.m]];
    return `<path d="${lines}" ${st(p.c, 3)}/>` + leaf.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${c}"/>`).join("") +
      `<circle cx="6" cy="50" r="3.2" fill="${p.g}"/>`;
  };

  M.whale = (p) =>
    `<path d="M24 24 Q34 12 46 24 Q58 12 70 24" ${st(p.c, 3.2)}/><path d="M60 14 Q66 8 72 14" ${st(p.c, 2.2)}/>` +
    `<path d="M43 94 L46 68 C36 64 22 58 9 38 C22 38 35 43 45 52 C47 46 49 44 50 44 C51 44 53 46 55 52 C65 43 78 38 91 38 C78 58 64 64 54 68 L57 94Z" fill="${p.c}"/>` +
    `<path d="M20 44 C28 46 36 50 42 56 M80 44 C72 46 64 50 58 56" ${st(p.m, 2.4)}/>` +
    `<path d="M4 82 Q15 76 26 82 T48 82 M52 82 Q63 76 74 82 T96 82" ${st(p.l, 3)}/>`;

  M.thermo = (p) =>
    paw(33, 60, 1.05, -8, p.c) +
    `<rect x="66" y="10" width="14" height="62" rx="7" fill="none" stroke="${p.c}" stroke-width="3.6"/>` +
    `<rect x="70.5" y="30" width="5" height="44" rx="2.5" fill="${p.g}"/><circle cx="73" cy="77" r="11" fill="${p.g}"/>` +
    `<path d="M85 22 H91 M85 32 H91 M85 42 H91 M85 52 H91" ${st(p.c, 2.6)}/>`;

  M.microscope = (p) =>
    `<rect x="18" y="86" width="64" height="8" rx="3" fill="${p.c}"/>` +
    `<path d="M62 86 C92 84 96 48 72 28" ${st(p.c, 7)}/>` +
    `<g transform="rotate(24 46 40)"><rect x="37" y="6" width="17" height="46" rx="3" fill="${p.c}"/><rect x="40" y="0" width="11" height="9" rx="2" fill="${p.l}"/>` +
    `<rect x="40.5" y="52" width="10" height="11" rx="1.5" fill="${p.m}"/><rect x="43.5" y="63" width="4" height="5" fill="${p.l}"/></g>` +
    `<rect x="22" y="70" width="40" height="6" rx="2" fill="${p.l}"/><circle cx="43" cy="68" r="2.2" fill="${p.g}"/>` +
    `<circle cx="50" cy="90" r="2" fill="${p.m}"/>`;

  M.flaskdna = (p) => {
    let a = [], b = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20, x = 31 + 38 * t, ph = t * Math.PI * 2 * 1.5; a.push([x, 74 + 5 * Math.sin(ph)]); b.push([x, 74 - 5 * Math.sin(ph)]); }
    return `<path d="M24 60 H76 L86 82 Q88 94 76 94 H24 Q12 94 14 82Z" fill="${p.m}"/>` +
      `<path d="M38 10 H62 M41 10 V38 L16 84 Q12 93 22 93 H78 Q88 93 84 84 L59 38 V10" ${st(p.c, 3.8)}/>` +
      `<path d="M${poly(b)}" ${st(p.l, 3)}/><path d="M${poly(a)}" ${st(p.c, 3)}/>` +
      `<circle cx="52" cy="48" r="3" ${st(p.l, 2)}/><circle cx="47" cy="36" r="2.2" ${st(p.l, 2)}/><circle cx="53" cy="26" r="1.8" ${st(p.l, 2)}/>` +
      `<path d="M30 60 H70" ${st(p.g, 2.4)}/>`;
  };

  M.hazard = (p) =>
    `<path d="M50 10 L93 84 H7Z" fill="${p.g}" stroke="${p.g}" stroke-width="8" stroke-linejoin="round"/>` +
    `<rect x="46" y="34" width="8" height="26" rx="4" fill="${p.d}"/><circle cx="50" cy="71" r="4.8" fill="${p.d}"/>` +
    `<path d="M80 62 C86 70 90 74 90 79 C90 85 85 89 80 89 C75 89 70 85 70 79 C70 74 74 70 80 62Z" fill="${p.c}" stroke="${p.d}" stroke-width="3"/>` +
    `<path d="M76 79 C76 82 78 84 80.5 84.5" ${st(p.m, 2)}/>`;

  M.coral = (p) => {
    let s = "";
    const branch = (x, y, ang, len, w, depth) => {
      const x2 = x + len * Math.sin(ang), y2 = y - len * Math.cos(ang);
      s += `<path d="M${r1(x)} ${r1(y)} L${r1(x2)} ${r1(y2)}" ${st(p.c, w)}/>`;
      if (depth > 0) { branch(x2, y2, ang - 0.55, len * 0.72, w * 0.76, depth - 1); branch(x2, y2, ang + 0.5, len * 0.7, w * 0.76, depth - 1); }
      else s += `<circle cx="${r1(x2)}" cy="${r1(y2)}" r="2.6" fill="${p.g}"/>`;
    };
    branch(36, 90, 0.05, 25, 7, 3);
    s += `<path d="M8 91 H66" ${st(p.l, 3.2)}/>`;
    s += `<g transform="translate(77 36) rotate(-12)"><path d="M-14 0 C-8 -9 6 -9 11 0 L19 -7 V7 L11 0 C6 9 -8 9 -14 0Z" fill="${p.l}"/><circle cx="-8" cy="-1.5" r="1.8" fill="${p.d}"/></g>`;
    s += `<circle cx="74" cy="60" r="3" ${st(p.l, 1.8)}/><circle cx="82" cy="72" r="2.2" ${st(p.l, 1.8)}/><circle cx="70" cy="76" r="1.8" ${st(p.l, 1.8)}/>`;
    return s;
  };

  M.drop = (p) =>
    `<path d="M50 6 C50 6 17 46 17 64 C17 82 31 94 50 94 C69 94 83 82 83 64 C83 46 50 6 50 6Z" fill="${p.l}"/>` +
    `<path d="M30 66 C30 76 36 84 45 86" ${st(p.c, 4)}/>` +
    `<path d="M34 62 L46 74 L68 48" ${st(p.d, 8)}/><path d="M34 62 L46 74 L68 48" ${st(p.g, 5)}/>`;

  M.nano = (p) => {
    const R = 12, d = Math.sqrt(3) * R, centers = [[0, 0]];
    for (let k = 0; k < 6; k++) centers.push([d * Math.cos(k * Math.PI / 3), d * Math.sin(k * Math.PI / 3)]);
    const verts = new Map(), edges = new Set();
    centers.forEach(([cx, cy]) => {
      const vs = [];
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, x = r1(50 + cx + R * Math.cos(a)), y = r1(36 + cy + R * Math.sin(a)); vs.push([x, y]); verts.set(x + "," + y, [x, y]); }
      for (let k = 0; k < 6; k++) { const a = vs[k], b = vs[(k + 1) % 6]; edges.add([a, b].map((v) => v.join(",")).sort().join(" ")); }
    });
    let s = "";
    edges.forEach((e) => { const [a, b] = e.split(" "); s += `M${a.replace(",", " ")} L${b.replace(",", " ")}`; });
    return `<path d="${s}" ${st(p.c, 2.6)}/>` + [...verts.values()].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.7" fill="${p.g}"/>`).join("") +
      `<path d="M4 80 Q15 73 26 80 T48 80 T70 80 T92 80" ${st(p.l, 3.4)}/><path d="M12 92 Q23 85 34 92 T56 92 T78 92 T100 92" ${st(p.m, 3.4)}/>`;
  };

  M.chromosomes = (p) => {
    const X = (cx, cy, rot, col) => `<g transform="translate(${cx} ${cy}) rotate(${rot})">` +
      [15, -15].map((a) => `<g transform="rotate(${a})"><rect x="-6.6" y="-33" width="13.2" height="66" rx="6.6" fill="${col}" stroke="${p.d}" stroke-width="1.6"/>` +
        `<path d="M-6.6 -20 H6.6 M-6.6 -12 H3 M-6.6 12 H6.6 M-6.6 21 H3" ${st(p.m, 2.4)}/></g>`).join("") +
      `<circle r="4.2" fill="${p.g}"/></g>`;
    return X(31, 50, -9, p.c) + X(69, 50, 11, p.l);
  };

  M.factory = (p) =>
    `<circle cx="66" cy="26" r="7" fill="${p.l}"/><circle cx="76" cy="17" r="9" fill="${p.l}"/><circle cx="88" cy="12" r="6.5" fill="${p.l}" fill-opacity=".8"/>` +
    `<rect x="56" y="30" width="14" height="46" fill="${p.c}"/><rect x="56" y="30" width="14" height="6" fill="${p.g}"/><rect x="56" y="40" width="14" height="3" fill="${p.m}"/>` +
    `<path d="M8 92 V62 L28 74 V62 L48 74 V62 L56 66 V92Z" fill="${p.c}"/><rect x="56" y="76" width="36" height="16" fill="${p.c}"/>` +
    `<rect x="14" y="78" width="8" height="8" fill="${p.m}"/><rect x="30" y="78" width="8" height="8" fill="${p.m}"/><rect x="64" y="80" width="8" height="8" fill="${p.m}"/><rect x="78" y="80" width="8" height="8" fill="${p.m}"/>` +
    `<path d="M4 94 H96" ${st(p.l, 3)}/>`;

  M.petri = (p) => {
    const worm = [[28, 60], [33, 48], [42, 45], [47, 54], [55, 62], [63, 55], [67, 44], [76, 42]];
    return `<circle cx="50" cy="52" r="40" fill="${p.l}" fill-opacity=".4"/><circle cx="50" cy="52" r="40" ${st(p.c, 3.6)}/><circle cx="50" cy="52" r="33" ${st(p.l, 2)}/>` +
      `<path d="${smooth(worm, false)}" ${st(p.g, 4.4)}/><circle cx="76" cy="42" r="3.4" fill="${p.g}"/><circle cx="78" cy="41" r="1" fill="${p.d}"/>` +
      `<circle cx="30" cy="74" r="3.2" fill="${p.c}"/><circle cx="40" cy="78" r="2.4" fill="${p.c}"/><circle cx="68" cy="72" r="3.6" fill="${p.c}"/><circle cx="26" cy="38" r="2.4" fill="${p.c}"/><circle cx="58" cy="28" r="2.2" fill="${p.c}"/>`;
  };

  M.antibody = (p) =>
    `<path d="M50 92 V58 L28 30 M50 58 L72 30" ${st(p.c, 11)}/>` +
    `<path d="M50 80 V58 L34 38 M50 58 L66 38" ${st(p.l, 3.4)}/>` +
    `<path d="M44 84 H56" ${st(p.m, 2.8)}/>` +
    `<path d="M16 6 L34 6 L25 21Z" fill="${p.g}"/><circle cx="75" cy="14" r="7.6" fill="${p.g}"/>` +
    `<circle cx="28" cy="30" r="4.6" fill="${p.m}"/><circle cx="72" cy="30" r="4.6" fill="${p.m}"/>`;

  M.fishparasite = (p) =>
    `<g transform="translate(-2 -6) scale(.86)"><path d="M44 33 Q56 14 70 36Z" fill="${p.l}"/>` +
    `<path d="M8 50 C24 26 58 24 74 46 L94 30 Q89 50 94 70 L74 54 C58 76 24 74 8 50Z" fill="${p.c}"/>` +
    `<path d="M34 37 Q42 50 34 63" ${st(p.m, 2.8)}/><circle cx="22" cy="46" r="4.6" fill="${p.d}"/><circle cx="22" cy="46" r="1.9" fill="${p.c}"/></g>` +
    `<path d="M71 80 L90 94" ${st(p.g, 6)}/><circle cx="62" cy="68" r="22" fill="${p.d}" stroke="${p.g}" stroke-width="4.6"/>` +
    `<ellipse cx="60" cy="66" rx="7.5" ry="5" fill="${p.c}"/><path d="M52 66 H49 M68 62 L74 56 M68 70 L74 76" ${st(p.l, 2.2)}/>` +
    `<path d="M66 70 Q75 70 78 76 M66 64 Q76 62 80 66" ${st(p.m, 2.6)}/><circle cx="57" cy="64.5" r="1.5" fill="${p.d}"/>`;

  M.gel = (p) => {
    let s = `<rect x="10" y="10" width="80" height="80" rx="7" fill="${p.m}"/>`;
    const lanes = [22, 33.5, 45, 56.5, 68, 79.5];
    lanes.forEach((x) => { s += `<rect x="${x - 4.2}" y="14" width="8.4" height="6" rx="1.4" fill="${p.d}"/>`; });
    [30, 38, 46, 54, 64, 76].forEach((y, i) => { s += `<path d="M${22 - 4.5} ${y} H${22 + 4.5}" ${st(i % 2 ? p.c : p.g, 3)}/>`; });
    [[2, [34]], [3, [44, 70]], [4, [38, 52, 80]], [5, [30, 58]]].forEach(([li, ys]) => ys.forEach((y) => { s += `<path d="M${lanes[li] - 4.5} ${y} H${lanes[li] + 4.5}" ${st(p.c, 3)}/>`; }));
    s += `<path d="M${lanes[1] - 4.5} 48 H${lanes[1] + 4.5}" ${st(p.c, 3)}/>`;
    return s;
  };

  M.muscle = (p) => {
    let bars = "";
    for (let i = 0; i < 11; i++) bars += `<rect x="${r1(21 + i * 5.8)}" y="56" width="2.8" height="28" fill="${p.m}"/>`;
    return `<rect x="5" y="56" width="90" height="28" rx="14" fill="${p.l}"/>${bars}<rect x="5" y="56" width="90" height="28" rx="14" fill="none" stroke="${p.c}" stroke-width="2.6"/>` +
      `<ellipse cx="14" cy="64" rx="3" ry="4.6" fill="${p.c}"/><ellipse cx="87" cy="77" rx="3" ry="4.6" fill="${p.c}"/>` +
      `<path d="M8 10 C30 6 46 14 50 32 M50 32 C44 38 34 40 28 46 M50 32 V47 M50 32 C58 38 68 40 74 46" ${st(p.c, 3.2)}/>` +
      `<circle cx="28" cy="50" r="5" fill="${p.g}"/><circle cx="50" cy="51" r="5" fill="${p.g}"/><circle cx="74" cy="50" r="5" fill="${p.g}"/>` +
      `<path d="M38 94 H62" ${st(p.l, 3)}/>`;
  };

  /* a six-well culture plate seen from above, cells growing in the wells */
  M.plate = (p) => {
    const dots = [[-4.5, -3], [3, -4.5], [-1, 3], [5, 2.5], [-5, 4.5]];
    let w = "";
    [[26, 40], [50, 40], [74, 40], [26, 66], [50, 66], [74, 66]].forEach(([x, y], i) => {
      w += `<circle cx="${x}" cy="${y}" r="11" fill="${i === 4 ? p.g : i % 2 ? p.l : p.m}" stroke="${p.d}" stroke-width="1.8"/>`;
      dots.forEach(([dx, dy], k) => { if ((k + i) % 5 !== 4) w += `<circle cx="${r1(x + dx)}" cy="${r1(y + dy)}" r="1.9" fill="${p.c}"/>`; });
    });
    return `<rect x="6" y="20" width="88" height="68" rx="9" fill="${p.c}"/><path d="M6 29 Q6 20 15 20" ${st(p.l, 0)}/>` + w +
      `<path d="M14 83 H86" ${st(p.l, 2)}/>` + drop(50, 8, 0.8, p.g);
  };

  M.camel = (p) =>
    `<circle cx="22" cy="22" r="12" fill="${p.g}"/>` +
    `<path d="M0 92 Q22 82 46 90 T100 88 V100 H0Z" fill="${p.l}"/>` +
    `<g stroke="${p.c}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M27 62 L25 86 M38 64 L38 86 M60 64 L61 86 M71 62 L75 86"/></g>` +
    `<path d="M72 50 C78 44 78 36 82 28" ${st(p.c, 9)}/><ellipse cx="88" cy="24" rx="10" ry="5.4" transform="rotate(18 88 24)" fill="${p.c}"/>` +
    `<ellipse cx="49" cy="55" rx="28" ry="13" fill="${p.c}"/><path d="M30 54 C27 36 35 23 46 27 C57 30 61 44 63 54Z" fill="${p.c}"/>` +
    `<path d="M22 54 C19 58 20 62 22 68" ${st(p.c, 2.4)}/><circle cx="90" cy="22" r="1.6" fill="${p.d}"/><path d="M80 17 L83 11" ${st(p.c, 2.4)}/>` +
    `<path d="M40 40 C43 37 49 37 52 41" ${st(p.l, 2)}/>`;

  M.screen = (p) => {
    const colour = [p.g, p.l, p.m, p.c];
    let s = `<rect x="8" y="12" width="84" height="58" rx="6" fill="${p.d}" stroke="${p.c}" stroke-width="3.6"/>`;
    const seq = ["gclm", "lcgcmgl", "mgclcmg"];
    seq.forEach((row, ri) => { let x = 16; const y = 22 + ri * 14; for (let i = 0; i < 9; i++) { const k = (ri * 5 + i * 3 + (i % 2)) % 4; const w = 5 + ((i + ri) % 3) * 2; s += `<rect x="${x}" y="${y}" width="${w}" height="8" rx="1.8" fill="${colour[k]}"/>`; x += w + 2.4; if (x > 80) break; } });
    return s + `<path d="M42 70 V80 M58 70 V80 M28 86 H72" ${st(p.c, 4)}/>`;
  };

  M.circuit = (p) =>
    `<path d="M50 90 V58 L24 22 M50 58 L76 22" ${st(p.c, 3.4)}/>` +
    `<path d="M24 22 H10 V38 M76 22 H90 V38 M50 90 H30 V76 M50 90 H70 V76 M37 40 H22 V54 M63 40 H78 V54" ${st(p.l, 2.2)}/>` +
    [[24, 22, p.g, 5.4], [76, 22, p.g, 5.4], [50, 58, p.g, 5], [50, 90, p.g, 5], [10, 38, p.c, 3.4], [90, 38, p.c, 3.4], [30, 76, p.c, 3.4], [70, 76, p.c, 3.4], [22, 54, p.c, 3.4], [78, 54, p.c, 3.4]]
      .map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("") +
    `<path d="M50 76 V66" ${st(p.m, 3)}/>`;

  M.egg = (p) =>
    `<path d="M50 6 C75 6 88 40 88 60 C88 80 72 94 50 94 C28 94 12 80 12 60 C12 40 25 6 50 6Z" fill="${p.c}"/>` +
    `<circle cx="50" cy="62" r="22" fill="${p.g}"/>` +
    `<path d="M45 52 C66 52 70 72 52 82" ${st(p.m, 7)}/><path d="M52 82 L46 88" ${st(p.m, 3.6)}/>` +
    `<circle cx="43" cy="45" r="10.5" fill="${p.m}"/><circle cx="39" cy="43" r="2.4" fill="${p.d}"/><circle cx="39.6" cy="42.4" r=".8" fill="${p.c}"/>` +
    `<path d="M26 28 C30 20 36 14 44 12" ${st(p.l, 3)}/>`;

  M.brain = (p) =>
    `<path d="M57 70 L60 92" ${st(p.m, 9)}/>` +
    `<path d="M24 66 C6 58 6 34 23 28 C27 12 52 8 63 18 C80 15 94 31 88 48 C94 61 82 74 69 69 C63 82 45 84 38 74 C32 76 27 72 24 66Z" fill="${p.c}"/>` +
    `<path d="M66 72 C74 82 88 80 90 70 C84 74 74 74 66 72Z" fill="${p.l}"/>` +
    `<g ${st(p.m, 2.6)}><path d="M26 44 C32 36 40 40 38 48 C36 54 28 56 24 52"/><path d="M42 26 C48 22 56 26 54 34 C52 40 44 40 42 34"/><path d="M60 40 C68 34 78 38 76 46 C74 52 64 54 62 48"/><path d="M40 60 C46 54 54 58 52 64 C50 69 44 70 40 66"/><path d="M62 24 C68 22 74 24 76 28"/></g>` +
    `<circle cx="14" cy="14" r="3.4" fill="${p.g}"/><path d="M17 16 L24 22" ${st(p.g, 2)}/><circle cx="88" cy="24" r="2.6" fill="${p.g}"/>`;

  M.bell = (p) => {
    const hs = [8, 17, 31, 47, 60, 47, 31, 17, 8];
    let s = "";
    hs.forEach((h, i) => { s += `<rect x="${r1(9 + i * 9)}" y="${r1(84 - h * 1.15)}" width="8" height="${r1(h * 1.15)}" rx="1.5" fill="${p.l}"/>`; });
    let pts = [];
    for (let x = 4; x <= 96; x += 4) { const z = (x - 50) / 17; pts.push([x, 84 - 74 * Math.exp(-z * z / 2)]); }
    return s + `<path d="M4 84 H96" ${st(p.c, 3)}/><path d="M${poly(pts)}" ${st(p.g, 3.6)}/><path d="M50 10 V84" ${st(p.c, 2)} stroke-dasharray="3 4"/>`;
  };

  M.pin = (p) =>
    `<path d="M50 96 C50 96 15 62 15 40 C15 20 30 6 50 6 C70 6 85 20 85 40 C85 62 50 96 50 96Z" fill="${p.c}"/>` +
    `<circle cx="50" cy="40" r="23" fill="${p.d}"/>` +
    `<path d="M31 56 L43 34 L55 56Z" fill="${p.m}"/><path d="M45 56 L58 38 L70 56Z" fill="${p.l}"/>` +
    `<circle cx="61" cy="28" r="4.4" fill="${p.g}"/><path d="M29 57 H71" ${st(p.l, 2.2)}/>`;

  M.pawtrail = (p) =>
    paw(24, 78, 0.62, -35, p.l) + paw(45, 52, 0.74, -30, p.c) + paw(70, 26, 0.86, -26, p.c) +
    `<circle cx="14" cy="92" r="1.8" fill="${p.g}"/><circle cx="34" cy="68" r="1.8" fill="${p.g}"/><circle cx="58" cy="38" r="1.8" fill="${p.g}"/><circle cx="86" cy="12" r="1.8" fill="${p.g}"/>`;

  M.stemcell = (p) =>
    `<path d="M42 40 C30 50 24 56 22 64" ${st(p.c, 2.8)}/><path d="M22 64 l1 -8 m-1 8 l7 -4" ${st(p.c, 2.8)}/>` +
    `<path d="M50 42 V62" ${st(p.c, 2.8)}/><path d="M50 62 l-4 -6 m4 6 l4 -6" ${st(p.c, 2.8)}/>` +
    `<path d="M58 40 C70 50 76 56 78 64" ${st(p.c, 2.8)}/><path d="M78 64 l-1 -8 m1 8 l-7 -4" ${st(p.c, 2.8)}/>` +
    `<circle cx="50" cy="22" r="16" fill="${p.c}"/><circle cx="50" cy="22" r="7" fill="${p.m}"/><circle cx="47.5" cy="19.5" r="2.4" fill="${p.l}"/>` +
    `<circle cx="20" cy="80" r="11" fill="${p.l}"/><circle cx="20" cy="80" r="4.4" fill="${p.m}"/>` +
    `<ellipse cx="50" cy="82" rx="7.5" ry="13" fill="${p.m}"/><ellipse cx="50" cy="82" rx="3.2" ry="6" fill="${p.l}"/>` +
    `<path d="M80 69 L90 76 L89 88 L80 94 L70 88 L70 76Z" fill="${p.g}"/><circle cx="80" cy="82" r="4.2" fill="${p.d}" fill-opacity=".55"/>`;

  M.gametes = (p) => {
    const sperm = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse cx="0" cy="0" rx="6.4" ry="4.2" fill="${p.c}"/><path d="M-6 0 Q-14 -6 -22 0 T-38 0" ${st(p.c, 2.4)}/></g>`;
    return sperm(36, 74, -24) + sperm(30, 50, -8) + sperm(46, 22, 24) +
      `<circle cx="66" cy="52" r="32" ${st(p.l, 3.4)} stroke-dasharray="1.2 5.6"/><circle cx="66" cy="52" r="27" fill="${p.l}"/>` +
      `<circle cx="66" cy="52" r="19" fill="${p.c}"/><circle cx="68" cy="50" r="8.5" fill="${p.m}"/><circle cx="68" cy="50" r="3.3" fill="${p.g}"/>`;
  };

  M.tapeworm = (p) => {
    const at = (t) => [50 + 13 * Math.sin(t * Math.PI * 1.3 + 0.6), 30 + 62 * t], hx = at(0)[0];
    return chain(11, at, (t, i) => {
      const w = 9 + 20 * t;
      return `<rect x="${r1(-w / 2)}" y="-5.4" width="${r1(w)}" height="10.8" rx="3.8" fill="${i % 2 ? p.c : p.l}" stroke="${p.d}" stroke-width="1.2"/><circle cx="${r1(w / 2 - 4.2)}" cy="0" r="1.7" fill="${p.m}"/>`;
    }, true) +
      `<path d="M${r1(hx)} 28 V22" ${st(p.c, 4)}/><circle cx="${r1(hx)}" cy="14" r="10.5" fill="${p.c}"/>` +
      [[-4.4, 11], [4.4, 11], [-4.4, 17.6], [4.4, 17.6]].map(([dx, y]) => `<circle cx="${r1(hx + dx)}" cy="${y}" r="3" fill="${p.m}"/>`).join("") +
      `<path d="M${r1(hx - 8)} 6 L${r1(hx - 12)} 1 M${r1(hx)} 3.4 V-2 M${r1(hx + 8)} 6 L${r1(hx + 12)} 1" ${st(p.g, 2.4)}/>`;
  };

  /* ----------------------------------------------------- course -> [pictogram, family, alt text] */
  const T = {
    Zoo101: ["tissue", "eosin", "Columnar epithelial cells resting on connective tissue"],
    Zoo102: ["jellyfish", "alcian", "A moon jellyfish"],
    Zoo104: ["heart", "eosin", "A heart with a pulse line"],
    Zoo201: ["shell", "green", "A snail with its spiral shell"],
    Ent201: ["insect", "green", "An insect seen from above"],
    Zoo202: ["lungs", "eosin", "Lungs and the windpipe"],
    Zoo204: ["ecology", "green", "A tree, hills, birds and the sun"],
    Zoo212: ["dna", "hema", "The DNA double helix"],
    Zoo301: ["lymphocyte", "hema", "A lymphocyte covered with antibodies"],
    Zoo303: ["hormone", "eosin", "The four rings of a steroid hormone with hormone drops"],
    Zoo305: ["amoeba", "green", "An amoeba with its false feet"],
    Zoo302: ["slide", "eosin", "A stained tissue section on a glass slide with a ribbon of sections"],
    Zoo304: ["spine", "green", "A vertebral column"],
    Zoo401: ["ocean", "alcian", "Ocean waves under a rising sun"],
    Zoo403: ["cleavage", "eosin", "An early embryo made of dividing cells"],
    Zoo402: ["dropper", "eosin", "A dropper adding a stain to a tissue section"],
    Zoo404: ["limb", "green", "The bones of a vertebrate forelimb"],
    Zoo207: ["cell", "hema", "An animal cell with its nucleus and organelles"],
    Zoo209: ["tubes", "hema", "Three test tubes in a rack"],
    Zoo211: ["fish", "alcian", "A fish"],
    Zoo213: ["neuron", "eosin", "A nerve cell with its dendrites and axon"],
    Zoo210: ["taxonomy", "green", "A branching classification tree"],
    Zoo214: ["whale", "alcian", "A whale's tail and a seabird"],
    Zoo216: ["thermo", "green", "A paw print beside a thermometer"],
    Zoo218: ["microscope", "eosin", "A light microscope"],
    Zoo309: ["flaskdna", "hema", "A flask with a DNA strand inside"],
    Zoo311: ["hazard", "green", "A warning triangle and a drop of poison"],
    Zoo317: ["coral", "alcian", "A branching coral and a small fish"],
    Zoo319: ["drop", "alcian", "A water drop with a check mark"],
    Zoo321: ["nano", "alcian", "A hexagonal nanomaterial lattice above waves"],
    Zoo323: ["chromosomes", "hema", "Three chromosomes with their bands"],
    Zoo310: ["factory", "green", "A factory chimney with smoke"],
    Zoo312: ["petri", "green", "A worm in a petri dish"],
    Zoo314: ["antibody", "hema", "An antibody holding two antigens"],
    Zoo316: ["fishparasite", "alcian", "A fish and a parasite under a magnifying glass"],
    Zoo320: ["gel", "hema", "A gel with bands of DNA fragments"],
    Zoo322: ["muscle", "eosin", "A striped muscle fibre meeting a nerve ending"],
    Zoo409: ["plate", "hema", "A six-well culture plate with cells growing in the wells"],
    Zoo411: ["camel", "green", "A camel in the desert"],
    Zoo413: ["screen", "hema", "A screen showing coloured sequence blocks"],
    Zoo415: ["circuit", "hema", "An antibody drawn as a circuit"],
    Zoo417: ["egg", "eosin", "An egg with a developing embryo"],
    Zoo421: ["brain", "eosin", "A brain with sparks of activity"],
    Zoo406: ["bell", "hema", "A histogram with a bell curve"],
    Zoo408: ["pin", "green", "A map pin over mountains and the sun"],
    Zoo410: ["pawtrail", "green", "A trail of paw prints"],
    Zoo416: ["stemcell", "hema", "A stem cell turning into three kinds of cell"],
    Zoo418: ["gametes", "eosin", "Sperm cells approaching an egg"],
    Zoo420: ["tapeworm", "green", "A tapeworm with its head and body segments"]
  };

  /* ------------------------------------------------------------------------------- assembly ---- */
  /* pictograms that are wide and low, or small, are drawn a little larger */
  const FIT = { spine: 1.08, tapeworm: 1.08, fish: 1.16, whale: 1.04, camel: 1.08, bell: 1.06, neuron: 1.08, taxonomy: 1.04, factory: 1.05, shell: 1.04, coral: 1.04 };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function svg(code, opts) {
    const def = T[code];
    if (!def) return null;
    opts = opts || {};
    const [motif, family, alt] = def, accent = PALETTE[opts.accent] ? opts.accent : family;
    const p = Object.assign({ c: CREAM, g: GOLD }, PALETTE[accent]);
    const compact = !!opts.compact;
    const k = FIT[motif] || 1;
    const place = compact ? `translate(100 100) scale(${r1(1.34 * k * 100) / 100}) translate(-50 -50)` : `translate(100 87) scale(${r1(1.12 * k * 100) / 100}) translate(-50 -50)`;
    const label = (opts.title ? opts.title + ": " : "") + alt.charAt(0).toLowerCase() + alt.slice(1);
    let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" class="zlogo${compact ? " zlogo-mini" : ""}" role="img" aria-label="${esc("Emblem of " + (opts.title || code) + ". " + alt)}">` +
      `<circle cx="100" cy="100" r="100" fill="${p.d}"/><circle cx="100" cy="100" r="84" fill="#fff" fill-opacity=".06"/>` +
      `<circle cx="100" cy="100" r="93" fill="none" stroke="${GOLD}" stroke-width="1.6" stroke-opacity=".9"/>` +
      `<g transform="${place}">${M[motif](p)}</g>`;
    if (!compact) {
      out += `<g class="zl-code"><rect x="50" y="148" width="100" height="29" rx="14.5" fill="${CREAM}"/>` +
        `<text x="100" y="168.6" text-anchor="middle" font-family="'IBM Plex Sans','Segoe UI',Arial,sans-serif" font-size="18" font-weight="700" letter-spacing=".3" fill="${p.d}">${esc(code)}</text></g>`;
    }
    return out + `</svg>`;
  }

  const api = {
    svg,
    has: (code) => Object.prototype.hasOwnProperty.call(T, code),
    accent: (code) => (T[code] ? T[code][1] : null),
    motifName: (code) => (T[code] ? T[code][0] : null),
    alt: (code) => (T[code] ? T[code][2] : null),
    codes: () => Object.keys(T),
    palette: PALETTE
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ZOO_LOGOS = api;
})(typeof window !== "undefined" ? window : this);
