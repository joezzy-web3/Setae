import json, os, time
from cg import get

os.makedirs("data/raw", exist_ok=True)
def save(name, data):
    with open(f"data/raw/{name}.json", "w") as f: json.dump(data, f, indent=1)

S = "/onchain/networks/solana"
st, mf = get("/onchain/pools/megafilter", {"networks": "solana", "pool_created_hour_min": 240,
    "pool_created_hour_max": 720, "sort": "pool_created_at_desc", "include": "base_token", "page": 1})
save("megafilter", mf)
pools = mf.get("data", []) if isinstance(mf, dict) else []
print(f"megafilter (10-30 days old): status {st}, {len(pools)} pools on page 1")

for p in pools[:5]:
    a = p.get("attributes", {}); addr = a.get("address", "")
    tid = p.get("relationships", {}).get("base_token", {}).get("data", {}).get("id", "_")
    tok = tid.split("_", 1)[1]
    print(f"\n== {a.get('name')} | created {a.get('pool_created_at')} | liquidity ${a.get('reserve_in_usd')}")
    checks = [
        ("ohlcv", f"{S}/pools/{addr}/ohlcv/hour", {"limit": 720, "include_empty_intervals": "true"}),
        ("liq_events", f"{S}/pools/{addr}/liquidity_events", None),
        ("trades", f"{S}/pools/{addr}/trades", {"trading_period": "30d", "per_page": 100, "include_anomalous": "true"}),
        ("token_info", f"{S}/tokens/{tok}/info", None),
    ]
    for name, path, params in checks:
        st, d = get(path, params); save(f"{addr[:8]}_{name}", d)
        data = d.get("data") if isinstance(d, dict) else None
        if name == "ohlcv" and isinstance(data, dict):
            info = f"{len(data.get('attributes', {}).get('ohlcv_list', []))} hourly candles"
        elif isinstance(data, list):
            keys = sorted(data[0].get("attributes", {}).keys()) if data else []
            info = f"{len(data)} rows | fields: {keys}"
        elif isinstance(data, dict):
            keys = sorted(data.get("attributes", {}).keys())
            info = "fields: " + str([k for k in keys if any(w in k for w in ("dev", "holder", "authority"))])
        else:
            info = str(d)[:150]
        print(f"  {name}: {st} | {info}")
        time.sleep(0.2)

st, rw = get("/onchain/pools/megafilter", {"networks": "solana", "quote_token_preset": "rwa_stock", "page": 1})
save("rwa_stock", rw)
print(f"\nrwa_stock pools page 1: status {st}, {len(rw.get('data', [])) if isinstance(rw, dict) else 0} pools")
