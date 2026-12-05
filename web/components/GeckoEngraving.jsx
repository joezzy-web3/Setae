// Original illustration: a gecko curled into a loop, chasing its own tail,
// drawn like a natural-history engraving (ink hatching, stipple, banded tail, slit pupils).
// Fully deterministic so the server and browser render the same picture.
const CX = 210, CY = 210, R = 132, START = -62, SPAN = 330;
const rad = (d) => (d * Math.PI) / 180;
const pt = (deg, r) => [CX + r * Math.cos(rad(deg)), CY + r * Math.sin(rad(deg))];
const f = (n) => n.toFixed(2);
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function width(s) {
  if (s < 0.05) return 30 + (s / 0.05) * 10;
  if (s < 0.40) return 40 + 7 * Math.sin(((s - 0.05) / 0.35) * Math.PI);
  return Math.max(1.2, 40 * Math.pow(1 - (s - 0.40) / 0.60, 1.35));
}

function outline() {
  const outer = [], inner = [];
  for (let a = 0; a <= SPAN; a += 1) { const w = width(a / SPAN) / 2; outer.push(pt(START + a, R + w)); inner.push(pt(START + a, R - w)); }
  const d = outer.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + inner.reverse().map(([x, y]) => `L${f(x)} ${f(y)}`).join("") + "Z";
  return d;
}

function hatching(rand) {
  const lines = [];
  for (let a = 1; a < SPAN * 0.96; a += 1.15) {
    const s = a / SPAN, w = width(s);
    const k = 0.30 + rand() * 0.18, slant = 2.2 + rand() * 1.4;
    const [x1, y1] = pt(START + a, R - w / 2 + 0.8), [x2, y2] = pt(START + a + slant, R - w / 2 + w * k);
    lines.push(`M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`);
    if (rand() < 0.35) {                                   // short cross-hatch deep in the shadow
      const [x3, y3] = pt(START + a + slant, R - w / 2 + 0.8), [x4, y4] = pt(START + a, R - w / 2 + w * k * 0.55);
      lines.push(`M${f(x3)} ${f(y3)}L${f(x4)} ${f(y4)}`);
    }
  }
  return lines.join("");
}

function contour(k) {
  let d = "";
  for (let a = 2; a <= SPAN * 0.93; a += 1.5) { const [x, y] = pt(START + a, R + k * width(a / SPAN)); d += `${a === 2 ? "M" : "L"}${f(x)} ${f(y)}`; }
  return d;
}

function stipple(rand) {
  const dots = [];
  for (let i = 0; i < 900; i++) {
    const s = rand() * 0.95, w = width(s), o = Math.pow(rand(), 1.6) - 0.5;   // denser toward the belly side
    const [x, y] = pt(START + s * SPAN, R + o * w * 0.92);
    dots.push([x, y, 0.35 + rand() * 0.35]);
  }
  return dots;
}

function spots(rand) {
  const out = [];
  for (let a = 7; a < SPAN * 0.40; a += 4.2 + rand() * 3) {
    const o = (rand() - 0.5) * 0.62, j = (rand() - 0.5) * 2;
    const s = (a + j) / SPAN, w = width(s), [x, y] = pt(START + a + j, R + o * w);
    out.push({ x, y, rx: 1.8 + rand() * 2.2, ry: 1.3 + rand() * 1.2, rot: START + a + 90 + (rand() - 0.5) * 40 });
  }
  return out;
}

function bands() {
  const out = [];
  for (let a = SPAN * 0.43; a < SPAN * 0.95; a += SPAN * 0.045) {
    const a2 = a + SPAN * 0.018, p = [];
    for (let t = a; t <= a2; t += 0.5) p.push(pt(START + t, R + width(t / SPAN) / 2));
    for (let t = a2; t >= a; t -= 0.5) p.push(pt(START + t, R - width(t / SPAN) / 2));
    out.push(p.map(([x, y], i) => `${i ? "L" : "M"}${f(x)} ${f(y)}`).join("") + "Z");
  }
  return out;
}

function limb(s, side, front) {
  const deg = START + s * SPAN, w = width(s) / 2;
  const sh = pt(deg, R + side * (w - 4));
  const el = pt(deg + (front ? -2 : 3), R + side * (w + 6));
  const wr = pt(deg + (front ? -7 : 8), R + side * (w + 11));
  const base = Math.atan2(wr[1] - el[1], wr[0] - el[0]);
  const toes = [-74, -37, 0, 37, 74].map((t) => {
    const dir = base + rad(t), len = t === 0 ? 7.5 : 6.5;
    return { tip: [wr[0] + len * Math.cos(dir), wr[1] + len * Math.sin(dir)], dir };
  });
  return { path: `M${f(sh[0])} ${f(sh[1])}L${f(el[0])} ${f(el[1])}L${f(wr[0])} ${f(wr[1])}`, wr, toes };
}

const HEAD = "M-9 -16 C4 -24 22 -26 34 -19 C46 -12 54 -6 54 0 C54 6 46 12 34 19 C22 26 4 24 -9 16 Q-15 0 -9 -16 Z";
const HEAD_EDGE = "M-4 -19.5 C8 -25 23 -25.5 34 -19 C46 -12 54 -6 54 0 C54 6 46 12 34 19 C23 25.5 8 25 -4 19.5";

export default function GeckoEngraving({ className = "" }) {
  const rand = rng(20261205);
  const body = outline(), hatch = hatching(rand), dots = stipple(rand), sp = spots(rand), bd = bands();
  const limbs = [limb(0.085, 1, true), limb(0.085, -1, true), limb(0.36, 1, false), limb(0.36, -1, false)];
  const [hx, hy] = pt(START, R), rot = START - 90;
  const ink = "var(--text)", paper = "var(--surface)";
  return (
    <svg viewBox="0 0 420 420" className={className} role="img" aria-label="Engraving of a gecko curled into a loop, chasing its own tail">
      <defs><clipPath id="gk-body"><path d={body} /></clipPath>
        <clipPath id="gk-head"><path d={HEAD} /></clipPath></defs>
      {limbs.map((l, i) => (
        <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={l.path} stroke={ink} strokeWidth="9.5" />
          <path d={l.path} stroke={paper} strokeWidth="6.8" />
          {l.toes.map((t, j) => (
            <g key={j}>
              <path d={`M${f(l.wr[0])} ${f(l.wr[1])}L${f(t.tip[0])} ${f(t.tip[1])}`} stroke={ink} strokeWidth="3" />
              <path d={`M${f(l.wr[0])} ${f(l.wr[1])}L${f(t.tip[0])} ${f(t.tip[1])}`} stroke={paper} strokeWidth="1.3" />
              <ellipse cx={f(t.tip[0])} cy={f(t.tip[1])} rx="2.4" ry="1.9" transform={`rotate(${f((t.dir * 180) / Math.PI)} ${f(t.tip[0])} ${f(t.tip[1])})`} fill={paper} stroke={ink} strokeWidth="0.9" />
              <path d={`M${f(t.tip[0] - 1.1 * Math.sin(t.dir))} ${f(t.tip[1] + 1.1 * Math.cos(t.dir))}l${f(2.2 * Math.sin(t.dir))} ${f(-2.2 * Math.cos(t.dir))}`} stroke={ink} strokeWidth="0.5" />
            </g>
          ))}
        </g>
      ))}
      <path d={body} fill={paper} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
      <g clipPath="url(#gk-body)">
        {bd.map((d, i) => <path key={i} d={d} fill={ink} opacity="0.82" />)}
        <path d={hatch} stroke={ink} strokeWidth="0.55" fill="none" opacity="0.85" />
        <path d={contour(-0.22)} stroke={ink} strokeWidth="0.45" fill="none" opacity="0.6" />
        <path d={contour(0.40)} stroke={ink} strokeWidth="0.45" fill="none" opacity="0.5" />
        <path d={contour(0.12)} stroke={ink} strokeWidth="0.35" fill="none" opacity="0.3" />
        {sp.map((p, i) => <ellipse key={i} cx={f(p.x)} cy={f(p.y)} rx={f(p.rx)} ry={f(p.ry)} transform={`rotate(${f(p.rot)} ${f(p.x)} ${f(p.y)})`} fill={ink} opacity="0.78" />)}
        {dots.map(([x, y, r], i) => <circle key={i} cx={f(x)} cy={f(y)} r={f(r)} fill={ink} opacity="0.55" />)}
      </g>
      <g transform={`translate(${f(hx)} ${f(hy)}) rotate(${rot})`}>
        <path d={HEAD} fill={paper} stroke="none" />
        <path d={HEAD_EDGE} fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
        <g clipPath="url(#gk-head)" stroke={ink} fill="none">
          {Array.from({ length: 16 }, (_, i) => <path key={i} d={`M${f(-2 + i * 3.2)} -26L${f(4 + i * 3.2)} -9`} strokeWidth="0.5" opacity="0.75" />)}
          <path d="M2 -12 C16 -19 34 -15 48 -5" strokeWidth="0.5" opacity="0.6" />
          <path d="M2 12 C16 19 34 15 48 5" strokeWidth="0.5" opacity="0.6" />
          <path d="M6 0 C20 -1 36 -1 50 0" strokeWidth="0.4" opacity="0.45" />
        </g>
        {Array.from({ length: 60 }, (_, i) => { const x = 2 + rand() * 46, y = (rand() - 0.5) * 26; return <circle key={i} cx={f(x)} cy={f(y)} r={f(0.35 + rand() * 0.3)} fill={ink} opacity="0.5" />; })}
        {[-1, 1].map((sd) => (
          <g key={sd}>
            <circle cx="25" cy={sd * 18} r="8.4" fill={paper} stroke={ink} strokeWidth="1.3" />
            <circle cx="25" cy={sd * 18} r="6.6" fill="var(--surface-2)" stroke={ink} strokeWidth="0.6" />
            {Array.from({ length: 14 }, (_, k) => { const t = (k / 14) * Math.PI * 2; return <path key={k} d={`M${f(25 + 2.4 * Math.cos(t))} ${f(sd * 18 + 2.4 * Math.sin(t))}L${f(25 + 6.2 * Math.cos(t))} ${f(sd * 18 + 6.2 * Math.sin(t))}`} stroke={ink} strokeWidth="0.35" opacity="0.7" />; })}
            <ellipse cx="25" cy={sd * 18} rx="1.15" ry="5.4" fill={ink} />
            <circle cx="27.2" cy={sd * 18 - 2.6} r="1.1" fill={paper} />
            <ellipse cx="50.5" cy={sd * 3.6} rx="1.3" ry="0.8" fill={ink} />
          </g>
        ))}
      </g>
    </svg>
  );
}
