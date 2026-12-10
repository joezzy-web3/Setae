// Live exit test for a launch page: buy $100 of the token with USDC and sell those tokens straight back, both as
// live Jupiter quotes (the same quotes the paper bots trade on). What comes back shows what fees and slippage
// would cost at that size right now. Quotes only: nothing is traded. No decimals needed: the sell uses the exact
// raw amount the buy quote returns.
import "server-only";
const JUP = process.env.JUPITER_QUOTE_URL || "https://api.jup.ag/swap/v1/quote";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const STAKE = 100;

async function quote(inp, out, amount) {
  const url = `${JUP}?${new URLSearchParams({ inputMint: inp, outputMint: out, amount: String(amount), slippageBps: "500" })}`;
  for (let i = 0; i < 3; i++) {
    let r;
    try { r = await fetch(url, { headers: { accept: "application/json" }, cache: "no-store" }); } catch { return { err: "unreachable" }; }
    if (r.ok) { const j = await r.json(); return { out: j.outAmount }; }
    const body = (await r.text().catch(() => "")).toLowerCase();
    if ((r.status === 400 || r.status === 404) && (body.includes("route") || body.includes("liquidity"))) return { noRoute: true };
    if (r.status !== 429) return { err: `status ${r.status}` };
    await new Promise((s) => setTimeout(s, 2200));   // keyless Jupiter: about one request every 2 seconds
  }
  return { err: "busy" };
}

export async function exitTest(mint) {
  const buy = await quote(USDC, mint, STAKE * 1e6);
  if (buy.noRoute) return { status: "no_route", side: "buy" };
  if (!buy.out) return { status: "unavailable" };
  const sell = await quote(mint, USDC, buy.out);
  if (sell.noRoute) return { status: "no_route", side: "sell" };
  if (!sell.out) return { status: "unavailable" };
  const back = Number(sell.out) / 1e6;
  return { status: "ok", stake_usd: STAKE, back_usd: Math.round(back * 100) / 100, lost_pct: Math.round((1 - back / STAKE) * 1000) / 10,
    source: "Jupiter quotes, buy then sell, 5% slippage cap", at: Math.floor(Date.now() / 1000) };
}
