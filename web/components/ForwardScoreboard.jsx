import Link from "next/link";

const fmt = (n) => (n ?? 0).toLocaleString("en-US");
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const bar = (v) => `${Math.max(0, Math.min(1, (v - 0.5) / 0.5)) * 100}%`;   // 0.50 (coin flip) to 1.00

// The forward test at a glance: how many predictions were sealed, how many have matured, model against volume, and
// whether the model stays ahead of volume day after day. Used on the homepage (compact) and the forward page.
export default function ForwardScoreboard({ cal, compact = false }) {
  const p = cal?.predictions;
  if (!p || cal.auc_model == null) return null;
  const days = cal.by_day || [];
  const ahead = days.filter((d) => d.auc_model > d.auc_volume).length;
  const stats = [
    ["Predictions sealed", fmt(p.official), "before the outcome, on Solana"],
    ["Matured", fmt(p.matured), "day 2 over, graded in public"],
    ["Waiting", fmt(p.waiting), "day 2 not over yet"],
    ["Model vs volume", `${cal.auc_model.toFixed(2)} / ${cal.auc_volume.toFixed(2)}`, "ranking day-2 trading (0.50 = coin flip)"],
  ];
  return (
    <section className={compact ? "mt-20" : "mt-12"}>
      {compact && (
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-3xl">The forward test</h2>
          <Link href="/forward" className="text-sm text-ink underline">Every prediction and grade →</Link>
        </div>
      )}
      <div className={`grid grid-cols-2 gap-4 md:grid-cols-4 ${compact ? "mt-6" : ""}`}>
        {stats.map(([k, v, note], i) => (
          <div key={k} className={`sheet p-5 ${i === 3 ? "tape" : ""}`}>
            <p className="label">{k}</p>
            <p className="num mt-2 font-display text-4xl">{v}</p>
            <p className="mt-1 text-xs text-quiet">{note}</p>
          </div>
        ))}
      </div>
      {days.length > 0 && (
        <div className="sheet mt-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-2xl">Holding up? Ahead of volume on <span className="text-blueink">{ahead} of {days.length}</span> days.</p>
            <p className="text-xs text-quiet">Each launch day, graded on its own</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {days.map((d) => (
              <div key={d.day} className="border border-dashed border-line/40 p-3">
                <div className="flex items-baseline justify-between"><span className="label">{day(d.day)}</span>
                  <span className={`text-xs font-semibold ${d.auc_model > d.auc_volume ? "text-blueink" : "text-stamp"}`}>{d.auc_model > d.auc_volume ? "ahead" : "behind"}</span></div>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2"><span className="w-12 text-quiet">model</span><div className="h-2 flex-1 bg-line/10"><div className="h-2 bg-ink" style={{ width: bar(d.auc_model) }} /></div><span className="num w-9 text-right">{d.auc_model.toFixed(2)}</span></div>
                  <div className="flex items-center gap-2"><span className="w-12 text-quiet">volume</span><div className="h-2 flex-1 bg-line/10"><div className="h-2 bg-quiet/60" style={{ width: bar(d.auc_volume) }} /></div><span className="num w-9 text-right">{d.auc_volume.toFixed(2)}</span></div>
                </div>
                <p className="num mt-2 text-[11px] text-quiet">{fmt(d.graded)} graded · {d.still_trading} kept trading</p>
              </div>
            ))}
          </div>
          {!compact && <p className="mt-3 text-xs text-quiet">Each day has only a handful of launches still trading, so one day alone is noisy; the run of days is the evidence. A day shows once at least 3 of its launches kept trading.</p>}
        </div>
      )}
    </section>
  );
}
