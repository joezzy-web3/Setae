import json, os, sys, statistics
from datetime import datetime
from cg import get

S = "/onchain/networks/solana"
DEXES = ["pump-fun", "pumpswap", "meteora-damm-v2"]
QUOTES = {"So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}
MAX_PAGES = int(sys.argv[1]) if len(sys.argv) > 1 else 3
MAX_TOKENS = int(sys.argv[2]) if len(sys.argv) > 2 else 30
os.makedirs("data/cohort", exist_ok=True)
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
rid = lambda p, k: p.get("relationships", {}).get(k, {}).get("data", {}).get("id", "_").split("_", 1)[-1]

tokens = {}
for dex in DEXES:
    got = 0
    for page in range(1, MAX_PAGES + 1):
        st, d = get("/onchain/pools/megafilter", {"networks": "solana", "dexes": dex,
            "pool_created_hour_min": 240, "pool_created_hour_max": 720,
            "sort": "pool_created_at_desc", "page": page})
        rows = d.get("data", []) if isinstance(d, dict) else []
        if st != 200 or not rows:
            print(f"  {dex}: stopped at page {page} (status {st})"); break
        for p in rows:
            if rid(p, "quote_token") not in QUOTES: continue
            mint, t0 = rid(p, "base_token"), ts(p["attributes"]["pool_created_at"])
            if mint not in tokens or t0 < tokens[mint]["t0"]:
                tokens[mint] = {"mint": mint, "t0": t0, "pool": p["attributes"]["address"], "dex": dex}
            got += 1
    print(f"{dex}: {got} SOL/USDC pools from up to {MAX_PAGES} pages")
print(f"unique tokens: {len(tokens)}\n")
def trades_first_6h(mint, t0):
    out, cur = [], None
    for _ in range(5):
        params = {"from": t0, "to": t0 + 6 * 3600, "per_page": 300, "include_anomalous": "true"}
        if cur: params["cursor"] = cur
        st, d = get(f"{S}/tokens/{mint}/trades/range", params)
        if st != 200: return out, st
        out += [r["attributes"] for r in d.get("data", [])]
        cur = (d.get("meta") or {}).get("next_cursor")
        if not cur: break
    return out, 200

counts = []
for i, tk in enumerate(list(tokens.values())[:MAX_TOKENS], 1):
    tr, st = trades_first_6h(tk["mint"], tk["t0"])
    _, info = get(f"{S}/tokens/{tk['mint']}/info")
    sto, ohlcv = get(f"{S}/tokens/{tk['mint']}/ohlcv/hour", {"limit": 1000, "include_empty_intervals": "true"})
    attrs = info.get("data", {}).get("attributes", {}) if isinstance(info, dict) else {}
    rec = {**tk, "trades_6h": tr, "trades_status": st, "info": attrs, "ohlcv_status": sto, "ohlcv": ohlcv}
    with open(f"data/cohort/{tk['mint']}.json", "w") as f: json.dump(rec, f)
    wallets = len({x["tx_from_address"] for x in tr})
    counts.append(len(tr))
    print(f"[{i:2}] {tk['dex']:16} trades6h={len(tr):4} wallets={wallets:3} "
          f"ohlcv={sto} dev={'yes' if attrs.get('developer_address') else 'no'}")

if counts:
    print(f"\nmedian trades in first 6h: {statistics.median(counts)} | "
          f"tokens with >=20 trades: {sum(1 for c in counts if c >= 20)}/{len(counts)}")
