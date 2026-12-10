"use client";
// The $100 round-trip quote on a launch page: loads after the page, so the read never waits on Jupiter.
import { useEffect, useState } from "react";

export default function ExitTest({ mint }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/exit/${mint}`).then((x) => x.json()).then((j) => live && setR(j)).catch(() => live && setR({ status: "unavailable" }));
    return () => { live = false; };
  }, [mint]);
  const label = <span className="text-quiet">$100 round-trip quote: </span>;
  if (!r) return <p className="mt-1 text-sm">{label}<span className="text-quiet">checking a live quote…</span></p>;
  if (r.status === "ok") {
    const tone = r.lost_pct >= 25 ? "text-stamp" : r.lost_pct >= 8 ? "text-ink" : "text-quiet";
    return <p className="mt-1 text-sm">{label}<span className={`num font-semibold ${tone}`}>${r.back_usd.toFixed(2)} back</span> <span className="text-quiet">({r.lost_pct}% lost getting in and out · live Jupiter)</span></p>;
  }
  if (r.status === "no_route") return <p className="mt-1 text-sm">{label}<span className="font-semibold text-stamp">no {r.side} route right now</span></p>;
  return <p className="mt-1 text-sm">{label}<span className="text-quiet">quote unavailable right now</span></p>;
}
