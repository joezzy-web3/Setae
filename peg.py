"""Setae Peg & Depth watch: stablecoins, tokenized stocks and real-world assets on Solana.
  python peg.py discover   list candidates from CoinGecko categories (manual, read-only)
  python peg.py run        hourly: one reading per asset, alerts when a frozen rule trips
Questions: is a stablecoin holding $1 in its Solana pools? Does a tokenized stock or RWA trade on
Solana near CoinGecko's market price? How much Solana liquidity does it have, and what would a
$10,000 sell cost (Jupiter quote)? Rules are frozen in data/peg/rules.json."""
import json, os, sys, time, statistics, hashlib, urllib.request, urllib.parse
from cg import get

P = "data/peg"
S = "/onchain/networks/solana"
USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
USDT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"
f_ = lambda x: float(x) if x not in (None, "") else None

def discover():
    s, cats = get("/coins/categories/list")
    wanted = [c["category_id"] for c in (cats if isinstance(cats, list) else [])
              if any(k in c["category_id"] for k in ("stablecoin", "tokenized-stock", "xstock", "real-world-assets", "tokenized-gold", "tokenized-treasury", "rwa"))]
    print("categories:", wanted)
    seen = {}
    for cat in wanted:
        s, rows = get("/coins/markets", {"vs_currency": "usd", "category": cat, "order": "market_cap_desc", "per_page": 60, "page": 1})
        for r in (rows if isinstance(rows, list) else []): seen.setdefault(r["id"], (cat, r["symbol"], r.get("market_cap") or 0))
    out = []
    for cid, (cat, sym, mc) in sorted(seen.items(), key=lambda kv: -kv[1][2])[:120]:
        s, c = get(f"/coins/{cid}", {"localization": "false", "tickers": "false", "market_data": "false", "community_data": "false", "developer_data": "false"})
        mint = ((c or {}).get("platforms") or {}).get("solana") if isinstance(c, dict) else None
        if not mint: continue
        s, t = get(f"{S}/tokens/{mint}")
        a = (t.get("data") or {}).get("attributes", {}) if isinstance(t, dict) else {}
        res = f_(a.get("total_reserve_in_usd")) or 0
        out.append({"id": cid, "symbol": sym.upper(), "category": cat, "mint": mint, "market_cap": mc, "solana_reserve_usd": round(res), "price": a.get("price_usd")})
        print(f"{cat:28s} {sym.upper():8s} {cid:32s} mc ${mc/1e6:,.0f}M | solana liquidity ${res:,.0f} | {mint}")
    json.dump(out, open(f"{P}/candidates.json", "w"), indent=1)

def resolve(ids):
    for cid in ids:
        s, c = get(f"/coins/{cid}", {"localization": "false", "tickers": "false", "market_data": "false", "community_data": "false", "developer_data": "false"})
        mint = ((c or {}).get("platforms") or {}).get("solana") if s == 200 else None
        a = {}
        if mint:
            _, t = get(f"{S}/tokens/{mint}"); a = (t.get("data") or {}).get("attributes", {}) if isinstance(t, dict) else {}
        print(f"RESOLVE {cid} status {s} | {(c or {}).get('symbol', '?').upper() if isinstance(c, dict) else '?'} | mint {mint} | solana liquidity ${f_(a.get('total_reserve_in_usd')) or 0:,.0f}")

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "resolve": resolve(sys.argv[2].split(",")); sys.exit()
    {"discover": discover}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
