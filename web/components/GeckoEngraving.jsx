"use client";
import { useEffect, useRef, useState } from "react";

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

function tapered(points, widths) {
  // Outline of a limb that narrows from shoulder to wrist, as one closed path.
  const L = [], Rr = [];
  points.forEach((p, i) => {
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    const dx = next[0] - prev[0], dy = next[1] - prev[1], n = Math.hypot(dx, dy) || 1;
    const nx = -dy / n, ny = dx / n, h = widths[i] / 2;
    L.push([p[0] + nx * h, p[1] + ny * h]); Rr.push([p[0] - nx * h, p[1] - ny * h]);
  });
  const end = points.at(-1), r = widths.at(-1) / 2;
  return `M${f(L[0][0])} ${f(L[0][1])}` + L.slice(1).map(([x, y]) => `L${f(x)} ${f(y)}`).join("") +
    `A${f(r)} ${f(r)} 0 0 1 ${f(Rr.at(-1)[0])} ${f(Rr.at(-1)[1])}` + Rr.slice(0, -1).reverse().map(([x, y]) => `L${f(x)} ${f(y)}`).join("") + "Z";
}

function limb(s, side, front) {
  const deg = START + s * SPAN, w = width(s) / 2, k = front ? 1 : 1.18;
  const sh = pt(deg, R + side * (w - 6));
  const el = pt(deg + (front ? -1 : 3) * k, R + side * (w + 7.5 * k));
  const wr = pt(deg + (front ? -7.5 : 9.5) * k, R + side * (w + 13 * k));
  const shape = tapered([sh, el, wr], [15 * k, 10 * k, 6.4 * k]);
  const crease = `M${f(el[0] - 2)} ${f(el[1] - 2)}Q${f(el[0])} ${f(el[1])} ${f(el[0] + 2)} ${f(el[1] + 2)}`;
  const base = Math.atan2(wr[1] - el[1], wr[0] - el[0]);
  const toes = [-70, -34, 0, 34, 70].map((t) => {
    const dir = base + rad(t), len = (t === 0 ? 9 : 7.8) * k;
    const tip = [wr[0] + len * Math.cos(dir), wr[1] + len * Math.sin(dir)];
    return { tip, dir, shape: tapered([wr, tip], [3.4 * k, 1.9 * k]) };
  });
  return { shape, crease, sh, wr, toes };
}

const HEAD = "M-9 -16 C4 -24 22 -26 34 -19 C46 -12 54 -6 54 0 C54 6 46 12 34 19 C22 26 4 24 -9 16 Q-15 0 -9 -16 Z";
const HEAD_EDGE = "M-4 -19.5 C8 -25 23 -25.5 34 -19 C46 -12 54 -6 54 0 C54 6 46 12 34 19 C23 25.5 8 25 -4 19.5";

export default function GeckoEngraving({ className = "" }) {
  const [angle, setAngle] = useState(70);
  const [walking, setWalking] = useState(false);
  const busy = useRef(false);
  const walk = (by) => {
    if (busy.current) return;
    busy.current = true; setWalking(true); setAngle((a) => a - by);
    setTimeout(() => { setWalking(false); busy.current = false; }, 1700);
  };
  useEffect(() => { const t = setTimeout(() => walk(70), 250); return () => clearTimeout(t); }, []);
  const rand = rng(20261205);
  const body = outline(), hatch = hatching(rand), dots = stipple(rand), sp = spots(rand), bd = bands();
  const limbs = [limb(0.085, 1, true), limb(0.085, -1, true), limb(0.36, 1, false), limb(0.36, -1, false)];
  const [hx, hy] = pt(START, R), rot = START - 90;
  const ink = "var(--text)", paper = "var(--surface)";
  return (
    <svg viewBox="0 0 420 420" className={`gecko ${walking ? "gk-walking" : ""} ${className}`} onMouseEnter={() => walk(40)} onClick={() => walk(40)} role="img" aria-label="Engraving of a gecko curled into a loop, chasing its own tail">
      <defs><clipPath id="gk-body"><path d={body} /></clipPath>
        <clipPath id="gk-head"><path d={HEAD} /></clipPath></defs>
      <g className="gk-turn" style={{ transform: `rotate(${angle}deg)`, transformBox: "view-box", transformOrigin: "210px 210px" }}>
      {limbs.map((l, i) => (
        <g key={i} className={i === 0 || i === 3 ? "gk-leg-a" : "gk-leg-b"} style={{ transformBox: "view-box", transformOrigin: `${f(l.sh[0])}px ${f(l.sh[1])}px` }}>
          {l.toes.map((t, j) => (
            <g key={j}>
              <path d={t.shape} fill={paper} stroke={ink} strokeWidth="0.9" strokeLinejoin="round" />
              <ellipse cx={f(t.tip[0])} cy={f(t.tip[1])} rx="3" ry="2.4" transform={`rotate(${f((t.dir * 180) / Math.PI)} ${f(t.tip[0])} ${f(t.tip[1])})`} fill={paper} stroke={ink} strokeWidth="0.9" />
              {[-0.8, 0.8].map((o) => <path key={o} d={`M${f(t.tip[0] + o * Math.cos(t.dir) - 1.5 * Math.sin(t.dir))} ${f(t.tip[1] + o * Math.sin(t.dir) + 1.5 * Math.cos(t.dir))}l${f(3 * Math.sin(t.dir))} ${f(-3 * Math.cos(t.dir))}`} stroke={ink} strokeWidth="0.45" />)}
            </g>
          ))}
          <path d={l.shape} fill={paper} stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
          <path d={l.crease} fill="none" stroke={ink} strokeWidth="0.6" />
          {[0.22, 0.34, 0.46, 0.58, 0.7, 0.82].map((t) => { const x = l.sh[0] + (l.wr[0] - l.sh[0]) * t, y = l.sh[1] + (l.wr[1] - l.sh[1]) * t, a = Math.atan2(l.wr[1] - l.sh[1], l.wr[0] - l.sh[0]) + Math.PI / 2, h = 4.2 * (1 - t * 0.5);
            return <path key={t} d={`M${f(x + Math.cos(a) * h * 0.2)} ${f(y + Math.sin(a) * h * 0.2)}L${f(x + Math.cos(a) * h)} ${f(y + Math.sin(a) * h)}`} stroke={ink} strokeWidth="0.45" opacity="0.75" />; })}
          {[0.3, 0.5, 0.7].map((t) => <circle key={t} cx={f(l.sh[0] + (l.wr[0] - l.sh[0]) * t)} cy={f(l.sh[1] + (l.wr[1] - l.sh[1]) * t)} r="0.5" fill={ink} opacity="0.6" />)}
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
            <ellipse className="gk-lid" cx="25" cy={sd * 18} rx="8" ry="8" fill="var(--surface-2)" stroke={ink} strokeWidth="1" />
            <ellipse cx="50.5" cy={sd * 3.6} rx="1.3" ry="0.8" fill={ink} />
          </g>
        ))}
      </g>
      </g>
    </svg>
  );
}
