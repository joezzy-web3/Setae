import json, collections
from datetime import datetime
from cg import get
S = "/onchain/networks/solana"

mf = json.load(open("data/raw/megafilter.json"))
pools = mf.get("data", [])
dex_of = lambda p: p.get("relationships", {}).get("dex", {}).get("data", {}).get("id", "?")
print("Exchange mix of the 20 pools:", dict(collections.Counter(dex_of(p) for p in pools)))

ids = []
for page in range(1, 8):
    st, d = get(f"{S}/dexes", {"page": page})
    rows = d.get("data", []) if isinstance(d, dict) else []
    if not rows: break
    ids += [r["id"] for r in rows]
print("Pump / Meteora exchange ids:", [i for i in ids if "pump" in i or "meteora" in i])

met = [i for i in ids if "meteora" in i and ("damm" in i or "v2" in i)]
if met:
    st, d = get("/onchain/pools/megafilter", {"networks": "solana", "dexes": met[0],
        "pool_created_hour_min": 240, "pool_created_hour_max": 720, "page": 1})
    mp = d.get("data", []) if isinstance(d, dict) else []
    print(f"\nMeteora ({met[0]}) pools 10-30 days old: {len(mp)}")
    if mp:
        addr = mp[0]["attributes"]["address"]
        st, ev = get(f"{S}/pools/{addr}/liquidity_events", {"per_page": 50})
        rows = ev.get("data", []) if isinstance(ev, dict) else []
        kinds = collections.Counter(r["attributes"].get("kind") for r in rows)
        print(f"  liquidity events: status {st}, {len(rows)} rows, kinds {dict(kinds)}")
        if rows: print("  event fields:", sorted(rows[0]["attributes"].keys()))

p = pools[0]; a = p["attributes"]; addr = a["address"]
t0 = int(datetime.fromisoformat(a["pool_created_at"].replace("Z", "+00:00")).timestamp())
st, tr = get(f"{S}/pools/{addr}/trades/range", {"from": t0, "to": t0 + 6 * 3600,
    "per_page": 300, "include_anomalous": "true"})
rows = tr.get("data", []) if isinstance(tr, dict) else []
print(f"\nFirst 6h of {a.get('name')}: status {st}, {len(rows)} trades on page 1, "
      f"more pages: {bool((tr.get('meta') or {}).get('next_cursor')) if isinstance(tr, dict) else '?'}")
if rows:
    at = [r["attributes"] for r in rows]
    dev = json.load(open(f"data/raw/{addr[:8]}_token_info.json")).get("data", {}).get("attributes", {}).get("developer_address")
    print("  distinct wallets:", len({x["tx_from_address"] for x in at}))
    print("  anomalous trades:", sum(1 for x in at if x.get("is_anomalous")))
    print("  kinds:", dict(collections.Counter(x.get("kind") for x in at)))
    print("  dev address known:", bool(dev), "| dev trades in first 6h:", sum(1 for x in at if dev and x["tx_from_address"] == dev))
else:
    print("  reply:", str(tr)[:200])
