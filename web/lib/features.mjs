// JavaScript port of tp_features.py compute(): same filters, sorting, rounding.
// Parity with Python is checked by web/features_parity.mjs on real launches.
const ts = (s) => Math.floor(Date.parse(s) / 1000);
const usd = (x) => Number(x.volume_in_usd || 0);
// Python round(): correctly rounded from the exact binary value, ties (exact only) to even.
export function pyRound(x, d) {
  if (!Number.isFinite(x)) return x;
  const neg = x < 0, a = Math.abs(x);
  const [ip, fp = ""] = a.toFixed(100).split(".");
  const rest = fp.slice(d);
  let r;
  if (rest[0] === "5" && /^0*$/.test(rest.slice(1))) {
    const last = d ? Number(fp[d - 1]) : Number(ip.at(-1));
    const base = Number(ip + "." + fp.slice(0, d));
    r = Number((last % 2 === 0 ? base : base + 10 ** -d).toFixed(d));
  } else r = Number(a.toFixed(d));
  return neg && r !== 0 ? -r : r;
}
// Python 3.12+ sum() of floats: Neumaier compensated summation, same order, same rounding.
export function pySum(arr) {
  let s = 0, c = 0;
  for (const x of arr) {
    const t = s + x;
    c += Math.abs(s) >= Math.abs(x) ? (s - t) + x : (x - t) + s;
    s = t;
  }
  return c !== 0 && Number.isFinite(c) ? s + c : s;
}
const median = (a) => { const s = [...a].sort((p, q) => p - q), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

export function devPrior(registry, dev, t0) {
  return dev ? (registry[dev] || []).filter((t) => t < t0).length : 0;
}

export function compute(t0, trades, dev) {
  const clean = trades.filter((x) => !x.is_anomalous);
  const byTime = [...clean].sort((a, b) => ts(a.block_timestamp) - ts(b.block_timestamp));
  const t = byTime.map((x) => ts(x.block_timestamp));
  const buysT = byTime.filter((x) => x.kind === "buy");
  const early = t.filter((s) => s - t0 < 600).length, late = t.filter((s) => s - t0 >= 1200).length;
  const n = byTime.length;
  const f = {
    n_trades: n, n_wallets: new Set(byTime.map((x) => x.tx_from_address)).size,
    buy_share: n ? pyRound(buysT.length / n, 3) : 0,
    vol_usd: pyRound(pySum(byTime.map(usd)), 2),
    decay: early ? pyRound(late / early, 3) : 0,
  };
  const byBlock = [...clean].sort((a, b) => Number(a.block_number) - Number(b.block_number) || ts(a.block_timestamp) - ts(b.block_timestamp));
  const buys = byBlock.filter((x) => x.kind === "buy"), sells = byBlock.filter((x) => x.kind === "sell");
  const bu = pySum(buys.map(usd)), su = pySum(sells.map(usd));
  const perBlock = new Map(), firstSeen = new Map();
  for (const x of buys) { if (!perBlock.has(x.block_number)) perBlock.set(x.block_number, new Set()); perBlock.get(x.block_number).add(x.tx_from_address); }
  for (const x of byBlock) if (!firstSeen.has(x.tx_from_address)) firstSeen.set(x.tx_from_address, ts(x.block_timestamp) - t0);
  const dbuy = dev ? pySum(buys.filter((x) => x.tx_from_address === dev).map(usd)) : 0;
  const dsell = dev ? pySum(sells.filter((x) => x.tx_from_address === dev).map(usd)) : 0;
  const buyers = new Set(buys.map((x) => x.tx_from_address)), sellers = new Set(sells.map((x) => x.tx_from_address));
  Object.assign(f, {
    max_block_buyers: Math.max(0, ...[...perBlock.values()].map((s) => s.size)),
    net_flow: bu + su ? pyRound((bu - su) / (bu + su), 3) : 0,
    fresh_late: firstSeen.size ? pyRound([...firstSeen.values()].filter((v) => v >= 1200).length / firstSeen.size, 3) : 0,
    dev_sell_ratio: dbuy ? pyRound(Math.min(dsell / dbuy, 5), 3) : (dsell ? 5 : 0),
    seller_buyer_ratio: buyers.size ? pyRound(sellers.size / buyers.size, 3) : 0,
    median_trade_usd: n ? pyRound(median(byBlock.map(usd)), 2) : 0,
  });
  f.real_launch = Number(f.n_trades >= 20 && f.n_wallets >= 10);
  return f;
}
