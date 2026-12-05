// Original illustration: a gecko curled into a loop, chasing its own tail.
// Drawn from fine parallel lines (no image files), colored only with preset tokens.
const CX = 200, CY = 200, R = 128, START = -58, SPAN = 331, LINES = 26;
const rad = (d) => (d * Math.PI) / 180;
const pt = (deg, r) => [CX + r * Math.cos(rad(deg)), CY + r * Math.sin(rad(deg))];
const f = (n) => n.toFixed(2);

function width(s) {
  if (s < 0.06) return 22 + (s / 0.06) * 10;                       // neck
  if (s < 0.42) return 32 + 5 * Math.sin(((s - 0.06) / 0.36) * Math.PI); // body
  const u = (s - 0.42) / 0.58;
  return 32 * Math.pow(1 - u, 1.45);                               // tail taper
}

function bodyLines() {
  const out = [];
  for (let i = 0; i < LINES; i++) {
    const o = i / (LINES - 1) - 0.5;
    let d = "";
    for (let a = 0; a <= SPAN; a += 1.5) {
      const s = a / SPAN, [x, y] = pt(START + a, R + o * width(s));
      d += (a === 0 ? "M" : "L") + f(x) + " " + f(y);
    }
    const edge = Math.abs(o) * 2;
    out.push({ d, opacity: 0.85 - edge * 0.55, clay: i % 7 === 3 });
  }
  return out;
}

function foot(s, side, front) {
  const deg = START + s * SPAN, w = width(s) / 2;
  const [bx, by] = pt(deg, R + side * (w - 1));
  const [ex, ey] = pt(deg + (front ? -3 : 3), R + side * (w + 6));       // elbow, splayed outward
  const [kx, ky] = pt(deg + (front ? -8 : 8), R + side * (w + 9));     // wrist, reaching forward or back
  const base = Math.atan2(ky - ey, kx - ex);
  const toes = [-72, -36, 0, 36, 72].map((t) => {
    const dir = base + rad(t);
    return [kx + 4.6 * Math.cos(dir), ky + 4.6 * Math.sin(dir)];
  });
  return { leg: `M${f(bx)} ${f(by)}L${f(ex)} ${f(ey)}L${f(kx)} ${f(ky)}`, kx, ky, toes };
}

// Head seen from above, in local units pointing along +x; placed at the neck facing the direction of travel.
const HEAD = "M-4 -12 C6 -19 20 -17 30 -7 Q36 0 30 7 C20 17 6 19 -4 12 Q-9 0 -4 -12 Z";
function head() {
  const [hx, hy] = pt(START, R);
  return { hx, hy, rot: START - 90 };
}

export default function GeckoLoop({ className = "" }) {
  const lines = bodyLines();
  const feet = [foot(0.08, 1, true), foot(0.08, -1, true), foot(0.36, 1, false), foot(0.36, -1, false)];
  const h = head();
  return (
    <svg viewBox="0 0 400 400" className={className} role="img" aria-label="A gecko curled into a loop, chasing its own tail">
      <g fill="none" strokeLinecap="round">
        {feet.map((ft, i) => (
          <g key={i} stroke="var(--accent)" strokeWidth="2.4" strokeLinejoin="round" opacity="0.85">
            <path d={ft.leg} />
            {ft.toes.map(([x, y], j) => (
              <g key={j}>
                <path d={`M${f(ft.kx)} ${f(ft.ky)}L${f(x)} ${f(y)}`} strokeWidth="1.1" />
                <circle cx={f(x)} cy={f(y)} r="1.9" fill="var(--accent)" stroke="none" />
              </g>
            ))}
          </g>
        ))}
        {lines.map((l, i) => (
          <path key={i} d={l.d} stroke={l.clay ? "var(--accent-2)" : "var(--accent)"} strokeWidth="0.9" opacity={l.opacity.toFixed(2)} />
        ))}
        <g transform={`translate(${f(h.hx)} ${f(h.hy)}) rotate(${h.rot}) scale(1.38)`}>
          <path d={HEAD} fill="var(--bg)" stroke="var(--accent)" strokeWidth="0.85" />
          <path d={HEAD} transform="translate(5 0) scale(0.78)" stroke="var(--accent)" strokeWidth="0.9" opacity="0.6" />
          <path d={HEAD} transform="translate(10 0) scale(0.56)" stroke="var(--accent-2)" strokeWidth="0.9" opacity="0.55" />
          <path d={HEAD} transform="translate(15 0) scale(0.34)" stroke="var(--accent)" strokeWidth="0.9" opacity="0.5" />
          {[-1, 1].map((side) => (
            <g key={side}>
              <circle cx="13" cy={side * 12.5} r="4.2" fill="var(--text)" stroke="var(--bg)" strokeWidth="1.2" />
              <circle cx="14.2" cy={side * 12.5 - 1.2} r="1.1" fill="var(--surface)" stroke="none" />
              <circle cx="30.5" cy={side * 3} r="0.9" fill="var(--text)" stroke="none" />
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}
