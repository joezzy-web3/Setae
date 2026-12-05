"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";

// A slowly turning globe of engraved coins inside the gecko's ring: the launches Setae is watching.
// Red coins were flagged by the watcher. Static for reduced-motion users; pauses while hovered.
const R_FRAC = 0.37;            // globe diameter as a share of the 420-unit drawing
const TILT = -0.38;             // radians, tips the globe toward the viewer

export default function CoinGlobe({ coins }) {
  const box = useRef(null), refs = useRef([]), hover = useRef(false);
  const n = coins.length;
  const pts = coins.map((_, i) => {           // Fibonacci sphere: even spread
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf, last = performance.now(), rot = 0.6;
    const place = () => {
      const cs = Math.cos(rot), sn = Math.sin(rot), ct = Math.cos(TILT), st = Math.sin(TILT);
      pts.forEach(([x, y, z], i) => {
        const el = refs.current[i]; if (!el) return;
        const x1 = x * cs + z * sn, z1 = -x * sn + z * cs;          // turn around the vertical axis
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;          // tilt
        const d = (z2 + 1) / 2;                                      // 0 back .. 1 front
        el.style.transform = `translate(-50%, -50%) translate(${(x1 * 42).toFixed(2)}cqw, ${(y2 * 42).toFixed(2)}cqw) scale(${(0.55 + 0.5 * d).toFixed(3)})`;
        el.style.opacity = (0.25 + 0.75 * d).toFixed(2);
        el.style.zIndex = String(Math.round(d * 100));
        el.style.pointerEvents = d > 0.45 ? "auto" : "none";
      });
    };
    const tick = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      rot += dt * (hover.current ? 0.04 : 0.22);
      place(); raf = requestAnimationFrame(tick);
    };
    place();
    if (!still) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!n) return null;
  const left = `${((0.5 - R_FRAC / 2) * 100).toFixed(2)}%`;
  return (
    <div ref={box} className="coin-globe absolute" style={{ left, top: left, width: `${R_FRAC * 100}%` }}
      onMouseEnter={() => { hover.current = true; }} onMouseLeave={() => { hover.current = false; }}>
      <svg viewBox="-50 -50 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle r="46" fill="var(--surface)" fillOpacity=".35" stroke="var(--text)" strokeOpacity=".35" strokeWidth=".5" />
        {[14, 28, 40].map((rx) => <ellipse key={rx} rx={rx} ry="46" fill="none" stroke="var(--text)" strokeOpacity=".14" strokeWidth=".4" />)}
        {[-30, 0, 30].map((y) => <ellipse key={y} cy={y} rx={Math.sqrt(46 * 46 - y * y)} ry={4} fill="none" stroke="var(--text)" strokeOpacity=".14" strokeWidth=".4" />)}
      </svg>
      {coins.map((c, i) => (
        <Link key={c.mint} href={`/token/${c.mint}`} ref={(el) => { refs.current[i] = el; }}
          title={`${c.name}${c.flagged ? " · flagged by the watcher" : ""}`} aria-label={`${c.name}${c.flagged ? ", flagged" : ""}: read this launch`}
          className={`coin absolute left-1/2 top-1/2 flex items-center justify-center rounded-full no-underline ${c.flagged ? "coin-flagged" : ""}`}>
          <span className="coin-ticker">{c.ticker}</span>
        </Link>
      ))}
    </div>
  );
}
