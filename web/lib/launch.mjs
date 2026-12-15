// Reads one Solana launch the same way the study did, and scores it with the frozen model.
import "server-only";
import { cg } from "./cg.mjs";
import { compute, devPrior } from "./features.mjs";
import { score, volumeScore, transform } from "./score.mjs";
import model from "../model.json";
import train from "../data/train_dev.json";

const S = "/onchain/networks/solana";
const ts = (s) => Math.floor(Date.parse(s) / 1000);
// Ids look like "solana_<address>" or a bare "pump-fun": keep the whole id when there is no network prefix.
const rid = (p, k) => { const id = p?.relationships?.[k]?.data?.id || ""; return id.startsWith("solana_") ? id.slice(7) : id; };
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const clean = (s) => String(s || "").replace(/[^\p{L}\p{N} .$_-]/gu, "").slice(0, 24).trim();   // token names are attacker-controlled text: letters of any language, no links or markup

// Study reference: transformed + standardized feature space, and every dev launch's model score.
const F = model.features;
const tx = (r) => F.map((k) => transform(model, k, r[k]));
const X = train.map(tx);
const mu = F.map((_, j) => X.reduce((s, x) => s + x[j], 0) / (X.length || 1));
const sd = F.map((_, j) => Math.sqrt(X.reduce((s, x) => s + (x[j] - mu[j]) ** 2, 0) / (X.length || 1)) || 1);
const Z = X.map((x) => x.map((v, j) => (v - mu[j]) / sd[j]));
const devScores = train.map((r) => score(model, r)).sort((a, b) => a - b);
const devVol = train.map((r) => volumeScore(model, r.vol_usd)).sort((a, b) => a - b);
const rankIn = (sorted, v) => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; sorted[m] <= v ? (lo = m + 1) : (hi = m); } return sorted.length ? lo / sorted.length : 0; };
// Mid-rank percentile: ties count half, so a common value (like 0) does not read as 'higher than most'.
const percentile = (k, v) => train.length ? (train.filter((r) => r[k] < v).length + 0.5 * train.filter((r) => r[k] === v).length) / train.length : 0;

function similar(features, k = 60) {
  const z = tx(features).map((v, j) => (v - mu[j]) / sd[j]);
  const near = Z.map((zz, i) => [zz.reduce((s, v, j) => s + (v - z[j]) ** 2, 0), i]).sort((a, b) => a[0] - b[0]).slice(0, k);
  const pick = near.map(([, i]) => train[i]);
  return { n: pick.length, alive24: pick.filter((r) => r.alive_24h_strict === 1).length / (pick.length || 1),
           alive7: pick.filter((r) => r.alive_7d_strict === 1).length / (pick.length || 1) };
}

let registry = null, registryAt = 0;
async function devRegistry() {
  if (registry && Date.now() - registryAt < 3600e3) return registry;
  try {
    const r = await fetch("https://raw.githubusercontent.com/joezzy-web3/Setae/main/data/forward/dev_registry.csv", { next: { revalidate: 3600 } });
    if (!r.ok) throw new Error(`registry ${r.status}`);   // never parse an error page as the registry
    const reg = {};
    for (const line of (await r.text()).trim().split(/\r?\n/).slice(1)) { const [dev, t0] = line.split(","); (reg[dev] ||= []).push(Number(t0)); }
    registry = reg; registryAt = Date.now();
  } catch { registry = registry || {}; }
  return registry;
}

// A finished time window never changes, so its trades are cached for 30 days, but only once the window
// ended at least 15 minutes ago: just after the window, the newest trades may not be indexed yet.
const FOREVER = 30 * 86400;
const ttlFor = (to) => (Date.now() / 1000 - to > 1800 ? FOREVER : 120);   // the hourly scorer reads a window no earlier than 30 min after it ended
async function tradesWindow(mint, from, to, maxPages = 15) {
  const out = []; let cursor = null;
  for (let i = 0; i < maxPages; i++) {
    const params = { from, to, per_page: 300, include_anomalous: "true", ...(cursor ? { cursor } : {}) };
    const { status, body } = await cg(`${S}/tokens/${mint}/trades/range`, params, ttlFor(to));
    if (status !== 200) return { trades: out, ok: i > 0, complete: false };   // a later page failing still leaves a partial read, marked as such
    out.push(...(body.data || []).map((d) => d.attributes));
    cursor = body.meta?.next_cursor;
    if (!cursor) return { trades: out, ok: true, complete: true };
  }
  return { trades: out, ok: true, complete: false };
}

// rec: the forward test's sealed record for this mint, if it has one. Its launch time wins over the pool list, because
// CoinGecko's first page of pools can change after a pull (an older pool can surface), and the page must read the same
// 30 minutes the sealed score read.
export async function readLaunch(mint, rec = null) {
  if (!MINT.test(mint)) return { status: "invalid", mint };
  const now = Math.floor(Date.now() / 1000);
  const pools = await cg(`${S}/tokens/${mint}/pools`, { page: 1 }, 300);   // a 200 with no pools must not stick for an hour
  const list = pools.body?.data || [];
  if (pools.status === 404 || (pools.status === 200 && !list.length)) return { status: "not_found", mint };
  if (pools.status !== 200) return { status: "error", mint, detail: `CoinGecko answered ${pools.status}` };
  const first = list.reduce((a, b) => (ts(a.attributes.pool_created_at) <= ts(b.attributes.pool_created_at) ? a : b));
  const t0 = rec?.t0 || ts(first.attributes.pool_created_at);
  const name = clean((first.attributes.name || "").split(" / ")[0]);
  const base = { mint, name, launchDex: rec?.launch_dex || rid(first, "dex"), t0, ageMin: Math.floor((now - t0) / 60) };
  if (now < t0 + 1800) return { ...base, status: "too_early", readyInMin: Math.ceil((t0 + 1800 - now) / 60) };

  const [tw, info] = await Promise.all([tradesWindow(mint, t0, t0 + 1800), cg(`${S}/tokens/${mint}/info`, {}, 600)]);
  if (!tw.ok) return { ...base, status: "error", detail: "Could not read the launch trades from CoinGecko" };
  if (!tw.trades.length) return { ...base, status: "no_history" };
  const attrs = info.body?.data?.attributes || {};
  const dev = attrs.developer_address || null;
  const features = compute(t0, tw.trades, dev);
  features.dev_prior = devPrior(await devRegistry(), dev, t0);
  const devHolds = attrs.developer_holding_percentage == null || attrs.developer_holding_percentage === "" ? null : Number(attrs.developer_holding_percentage);
  const out = { ...base, symbol: attrs.symbol ? clean(attrs.symbol) : null, dev, devHolds, features, tradesComplete: tw.complete, realLaunch: !!features.real_launch,
    percentiles: Object.fromEntries(F.map((k) => [k, percentile(k, features[k])])) };
  if (out.realLaunch) {
    const p = score(model, features), pv = volumeScore(model, features.vol_usd);
    Object.assign(out, { score: p, volScore: pv, rank: rankIn(devScores, p), volRank: rankIn(devVol, pv), similar: similar(features) });
  }
  if (now >= t0 + 2 * 86400) {                                   // day 2 is over: show what actually happened
    const { status, body } = await cg(`${S}/tokens/${mint}/trades/range`, { from: t0 + 86400, to: t0 + 172800, per_page: 300 }, ttlFor(t0 + 172800));
    if (status === 200) {
      const a = (body.data || []).map((d) => d.attributes);
      const w = new Set(a.map((x) => x.tx_from_address)).size;
      out.actual = { trades: a.length, wallets: w, alive: a.length >= 10 && w >= 5 };
    }
  }
  return { ...out, status: "ok" };
}

// Market cap and pool liquidity right now, for the line at the top of a launch page (cached 5 minutes).
export async function marketNow(mint) {
  try {
    const { status, body } = await cg(`${S}/tokens/${mint}`, {}, 300);
    if (status !== 200) return null;
    const a = body?.data?.attributes || {}, n = (x) => (x == null || x === "" ? null : Number(x));
    const mcap = n(a.market_cap_usd), fdv = n(a.fdv_usd), liq = n(a.total_reserve_in_usd);
    return { value: mcap ?? fdv, diluted: mcap == null && fdv != null, liq };
  } catch { return null; }
}
