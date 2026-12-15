// The guard: one verdict a bot can act on before buying, or while holding.
// block: Setae has a flag on this token (watcher incident or fast liquidity flag) or it cannot be traded as tested.
// caution: no tested read yet, a weak start, high Model B rug risk, or Setae is not watching it right now.
// ok: a tested read at or above the frozen min_score, watched by Setae, and no flags so far. The model predicts day-2
// trading, not safety, so ok never means safe: a developer can still pull liquidity later (CLAUDIA scored 88%).
import "server-only";
import rules from "../data/paper_rules.json";
import { readLaunch } from "./launch.mjs";
import { forwardRecord } from "./forward.mjs";
import { watchData } from "./watch.mjs";
import { fastState } from "./fastpaper.mjs";
import { band } from "./calib.mjs";
import { rugRisk, rugLevel } from "./modelb.mjs";

const MEANING = {
  ok: "A stronger start than most launches and nothing flagged so far. The score ranks day-2 trading against other launches; it is not a chance of survival and not a safety guarantee: most launches stop trading, and a developer can still pull liquidity later, so keep asking while you hold.",
  caution: "Setae cannot give a tested, watched read right now, or the launch has a known risk. See reasons.",
  block: "Setae has flagged this token: developer selling, linked wallets selling or liquidity pulled. See reasons.",
};

export async function guard(mint) {
  const sealed = await forwardRecord(mint).catch(() => null);
  const [r, w, fast] = await Promise.all([readLaunch(mint, sealed?.rec), watchData(), fastState()]);
  if (r.status === "invalid") return { status: "invalid", mint };
  const now = Math.floor(Date.now() / 1000);
  const st = w.state[mint], f = fast[mint];
  const incidents = w.incidents.filter((x) => x.mint === mint);
  const flags = [...incidents.map((x) => ({ kind: x.kind, at: x.at, note: x.note.text, ...(x.evidence?.length ? { linked_wallets: x.evidence } : {}) })),
    ...(f?.flag ? [{ kind: "fast_liquidity_drop", at: f.flag.at, note: `Solana liquidity fell from $${f.flag.before.toLocaleString()} to $${f.flag.after.toLocaleString()} between two fast checks.` }] : [])];
  const watched = !!st && now < st.t0 + 48 * 3600;
  const lastCheck = Math.max(st?.last_checked || 0, f?.at || 0) || null;
  const reasons = []; let verdict = "ok";
  const down = (v, why) => { reasons.push(why); if (v === "block" || (v === "caution" && verdict === "ok")) verdict = v; };
  for (const x of flags) down("block", `Flagged: ${x.kind.replaceAll("_", " ")}. ${x.note}`);
  if (!flags.length && f?.cleared) down("caution", `Liquidity dipped from $${f.cleared.before.toLocaleString()} to $${f.cleared.after.toLocaleString()}, then came back to $${f.cleared.back_to.toLocaleString()}. Often a pool moving to a new venue; worth a look.`);
  if (!w.ok) down("caution", "The watcher record could not be read just now, so flags cannot be ruled out.");
  if (r.status !== "ok") down("caution", r.status === "too_early" ? `Too early: the read needs 30 minutes of trading (${r.readyInMin} min to go).` : r.status === "not_found" ? "No Solana pool found on CoinGecko." : r.status === "no_history" ? "No trades found for the launch window." : "The read did not finish; try again shortly.");
  else if (r.tradesComplete === false) down("caution", "The first 30 minutes were too busy to read in full; the model was only tested on complete windows.");
  else if (!r.realLaunch) down("caution", "Too quiet in its first 30 minutes for a tested read (under 20 trades or 10 wallets).");
  else if (r.score < rules.min_score) down("caution", `Weak start: model score ${Math.round(r.score * 100)}%, under the ${Math.round(rules.min_score * 100)}% bar.`);
  if (!watched) down("caution", "Setae is not watching this token now (only launches it scored, for 48 hours), so a rug would not be flagged here.");
  else if (lastCheck && now - lastCheck > 75 * 60) down("caution", "The last liquidity check is over 75 minutes old.");
  if (r.launchDex === "pumpswap") down("caution", "This launch began as a PumpSwap pool funded by its creator, who holds the pool's LP tokens and can withdraw all of its liquidity at any time. Most liquidity pulls Setae has recorded came from launches that began this way (see the Watcher page).");
  if (watched && !st.dev) down("caution", "CoinGecko has no developer wallet for this token, so developer and linked-wallet selling cannot be watched.");
  const rug = r.status === "ok" && r.realLaunch ? rugLevel(rugRisk(r)) : null;
  if (rug === "high") down("caution", "Model B rates the rug risk high: launches like this were the most likely to have liquidity pulled or the developer sell within 48 hours (passed its pre-registered test on 15 Dec).");
  const b = r.score != null ? band(r.score) : null;
  if (verdict === "ok") reasons.push(`Model score ${Math.round(r.score * 100)}% (bar ${Math.round(rules.min_score * 100)}%), watched by Setae, no flags so far. The score ranks day-2 trading against other launches; it is not a chance of survival or safety: keep asking while you hold.`);
  return {
    status: "ok", mint, verdict, meaning: MEANING[verdict], reasons, name: r.name || st?.name || null,
    score: r.score ?? null, rank: r.rank ?? null, trades_complete: r.tradesComplete ?? null,
    fresh_test_day2_rate: b ? { score_band: b.bucket, still_trading_day2: b.actual, launches: b.n } : null, flags,
    rug_risk: rug ? { level: rug, model: "setae-model-b-1", status: "passed its pre-registered test on 2026-12-15 (AUC 0.95 vs 0.77 for the launchpad alone); high turns ok into caution, never block",
      prereg: "https://github.com/joezzy-web3/Setae/blob/main/prereg_model_b.md" } : null,
    solana_alert: st?.onchain ? { attestation: st.onchain.attestation, reason: st.onchain.reason, expiry: st.onchain.expiry } : null,
    watched_until: st ? st.t0 + 48 * 3600 : null, last_liquidity_check: lastCheck,
    model: "prereg-795771c", rules_version: rules.version, checked_at: now,
    disclaimer: "A measured read and live flags, not financial advice. Rugs that remove all liquidity at once cannot be escaped by any guard.",
  };
}
