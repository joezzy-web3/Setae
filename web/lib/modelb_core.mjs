// Model B (rug risk): the frozen weights (model_b.json) applied exactly as model_b.py does. No imports, so the parity
// check (web/modelb_parity.mjs) runs the same code as the site.
const VENUES = ["pumpswap", "pump-fun", "meteora-damm-v2", "meteora-dbc"];
const l = Math.log1p;

export function rugRiskWith(W, { launchDex, features: f, tradesComplete, score }) {
  if (!f || score == null) return null;
  const v = VENUES.includes(launchDex) ? launchDex : "other";
  const x = [...VENUES.map((d) => (v === d ? 1 : 0)), v === "other" ? 1 : 0,
    l(f.vol_usd), f.buy_share, f.decay, f.fresh_late, f.net_flow, l(f.seller_buyer_ratio), l(f.median_trade_usd),
    l(f.max_block_buyers), f.dev_sell_ratio, l(f.dev_prior), tradesComplete ? 1 : 0, score];
  const z = x.reduce((s, xi, i) => s + W.coef[i] * (xi - W.mean[i]) / W.scale[i], W.intercept);
  return 1 / (1 + Math.exp(-z));
}

// Words, not a percentage: in training, under 5% rugged 1 time in 125, 5–40% about 1 in 8, 40% and up 3 in 4.
export function rugLevel(p) {
  return p == null ? null : p >= 0.4 ? "high" : p >= 0.05 ? "medium" : "low";
}
