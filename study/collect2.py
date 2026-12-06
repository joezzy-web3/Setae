import json, os, sys, time
from datetime import datetime
from cg import get

S = "/onchain/networks/solana"
DEXES = ["pump-fun", "pumpswap", "meteora-damm-v2"]
QUOTES = {"So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}
PAGES = int(sys.argv[1]) if len(sys.argv) > 1 else 2
LIMIT = int(sys.argv[2]) if len(sys.argv) > 2 else 2000
WINDOW = 30 * 60
OUT = os.environ.get("TP_OUT", "data/cohort2"); os.makedirs(OUT, exist_ok=True)
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
rid = lambda p, k: p.get("relationships", {}).get(k, {}).get("data", {}).get("id", "_").split("_", 1)[-1]

def discover():
    found = {}
    for start in range(int(os.environ.get("TP_HMIN", 240)), int(os.environ.get("TP_HMAX", 720)), 24):
        for dex in DEXES:
            for page in range(1, PAGES + 1):
                st, d = get("/onchain/pools/megafilter", {"networks": "solana", "dexes": dex,
                    "pool_created_hour_min": start, "pool_created_hour_max": start + 24,
                    "sort": "pool_created_at_desc", "page": page})
                rows = d.get("data", []) if isinstance(d, dict) else []
                if st != 200 or not rows: break
                for p in rows:
                    if rid(p, "quote_token") in QUOTES:
                        found.setdefault(rid(p, "base_token"), dex)
        print(f"  day-slice {start}-{start+24}h: {len(found)} tokens so far", flush=True)
    return found

def trades_window(mint, t0, max_pages=15):
    out, cur = [], None
    for _ in range(max_pages):
        params = {"from": t0, "to": t0 + WINDOW, "per_page": 300, "include_anomalous": "true"}
        if cur: params["cursor"] = cur
        st, d = get(f"{S}/tokens/{mint}/trades/range", params)
        if st != 200: return out, st, False
        out += [r["attributes"] for r in d.get("data", [])]
        cur = (d.get("meta") or {}).get("next_cursor")
        if not cur: return out, 200, True
    return out, 200, False

from concurrent.futures import ThreadPoolExecutor
WORKERS = int(sys.argv[3]) if len(sys.argv) > 3 else 6

def fetch(mint, dex):
    path = f"{OUT}/{mint}.json"
    if os.path.exists(path):
        try: json.load(open(path)); return 0
        except Exception: os.remove(path)
    try:
        st, pools = get(f"{S}/tokens/{mint}/pools", {"page": 1})
        prow = pools.get("data", []) if isinstance(pools, dict) else []
        if not prow: return 0
        plist = [{"address": p["attributes"]["address"], "dex": rid(p, "dex"),
                  "created": ts(p["attributes"]["pool_created_at"]),
                  "reserve_usd": float(p["attributes"].get("reserve_in_usd") or 0)} for p in prow]
        t0 = min(p["created"] for p in plist)
        tr, tst, complete = trades_window(mint, t0)
        _, info = get(f"{S}/tokens/{mint}/info")
        ost, oh = get(f"{S}/tokens/{mint}/ohlcv/hour", {"limit": 1000, "include_empty_intervals": "true"})
        liq = {}
        for p in plist:
            if p["dex"] == "meteora-damm-v2":
                _, ev = get(f"{S}/pools/{p['address']}/liquidity_events", {"per_page": 100})
                liq[p["address"]] = [r["attributes"] for r in ev.get("data", [])] if isinstance(ev, dict) else []
        rec = {"v": 2, "mint": mint, "found_on": dex, "t0": t0, "pools": plist,
               "trades_30m": tr, "trades_complete": complete, "trades_status": tst,
               "info": (info.get("data") or {}).get("attributes", {}) if isinstance(info, dict) else {},
               "ohlcv": ((oh.get("data") or {}).get("attributes", {}).get("ohlcv_list", []) if isinstance(oh, dict) else []),
               "ohlcv_status": ost, "liquidity_events": liq, "collected_at": int(time.time())}
        with open(path + ".tmp", "w") as f: json.dump(rec, f)
        os.replace(path + ".tmp", path); return 1
    except Exception as e:
        print(f"  skip {mint[:6]}: {type(e).__name__}", flush=True); return 0

tokens = discover()
todo = list(tokens.items())[:LIMIT]
print(f"discovered {len(tokens)} tokens, working on {len(todo)} with {WORKERS} workers", flush=True)
done = 0
with ThreadPoolExecutor(WORKERS) as ex:
    for n, ok in enumerate(ex.map(lambda kv: fetch(*kv), todo), 1):
        done += ok
        if n % 50 == 0: print(f"[{n}/{len(todo)}] saved {done} new", flush=True)
print(f"finished: {done} new tokens saved in {OUT}", flush=True)
