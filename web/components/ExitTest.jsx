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
  const row = (value, note) => (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 border-b border-dashed border-line/30 py-2.5">
      <span className="label w-36 shrink-0">$100 round trip</span>
      <span className="num text-xl font-semibold">{value}</span>
      {note && <span className="text-sm text-quiet">{note}</span>}
    </div>
  );
  if (!r) return row(<span className="text-base font-normal text-quiet">checking…</span>, "live Jupiter quote");
  if (r.status === "ok") {
    const tone = r.lost_pct >= 25 ? "text-stamp" : "";
    return row(<span className={tone}>${r.back_usd.toFixed(2)} back</span>, `${r.lost_pct}% lost getting in and out · live Jupiter`);
  }
  if (r.status === "no_route") return row(<span className="text-stamp">no {r.side} route</span>, "nothing to trade into right now");
  return row(<span className="text-base font-normal text-quiet">unavailable</span>, "quote not available right now");
}
