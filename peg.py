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

def discover(only=None):
    s, cats = get("/coins/categories/list")
    wanted = [only] if only else [c["category_id"] for c in (cats if isinstance(cats, list) else [])
              if any(k in c["category_id"] for k in ("stablecoin", "tokenized-stock", "xstock", "real-world-assets", "tokenized-gold", "tokenized-treasury", "rwa"))]
    print("categories:", wanted)
    seen = {}
    for cat in wanted:
        s, rows = get("/coins/markets", {"vs_currency": "usd", "category": cat, "order": "market_cap_desc", "per_page": 100 if only else 60, "page": 1})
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

JUP = os.environ.get("JUPITER_QUOTE_URL", "https://api.jup.ag/swap/v1/quote")
JUP_START, JUP_ERR = time.time(), []
canon = lambda o: json.dumps(o, sort_keys=True, separators=(",", ":"))
sha = lambda x: hashlib.sha256(x.encode()).hexdigest()
money = lambda v: f"${v:,.0f}"                                   # liquidity
price_s = lambda v: f"${v:,.4f}" if v < 2 else f"${v:,.2f}"           # prices
pctf = lambda v: f"{v * 100:+.2f}%"

def quote(mint, price, decimals, usd):
    """Jupiter quote for selling about `usd` worth into USDC (USDT for USDC): (tokens sold, dollars received) or None."""
    if not price or decimals is None: return None
    out_mint = USDT if mint == USDC else USDC
    amount = int(usd / price * 10 ** decimals)
    url = JUP + "?" + urllib.parse.urlencode({"inputMint": mint, "outputMint": out_mint, "amount": amount, "slippageBps": 300})
    if time.time() - JUP_START > 170: return None   # at most ~3 minutes of quotes per run
    try:
        time.sleep(2.2)   # keyless Jupiter access is 0.5 requests per second
        req = urllib.request.Request(url, headers={"User-Agent": "setae/0.1", "accept": "application/json"})
        with urllib.request.urlopen(req, timeout=10) as r: q = json.load(r)
        return amount / 10 ** decimals, int(q["outAmount"]) / 1e6
    except Exception as e:
        JUP_ERR.append(type(e).__name__ + ": " + str(e)[:80]); return None

def note(kind, f):
    if kind == "off_peg":
        return f"Selling {f['asset']} on Solana fetched {f['solana_price']} per token, {f['gap']} from its {f['reference']} peg. Its Solana liquidity was {f['solana_liquidity']}."
    if kind == "price_drift":
        return f"Selling {f['asset']} on Solana fetched {f['solana_price']} per token, {f['gap']} away from CoinGecko's market price of {f['reference']}. Its Solana liquidity was {f['solana_liquidity']}."
    return f"{f['asset']}'s Solana liquidity fell to {f['solana_liquidity']}, {f['drop']} below its recent typical level of {f['typical_liquidity']}."

def run():
    from near_ai import write_note
    assets, R = json.load(open(f"{P}/assets.json")), json.load(open(f"{P}/rules.json"))
    now = int(time.time()); day = time.strftime("%Y-%m-%d", time.gmtime(now))
    latest = json.load(open(f"{P}/latest.json")) if os.path.exists(f"{P}/latest.json") else {"assets": {}}
    if now >= 1797292800 and now - latest.get("updated", 0) < 3 * 3600 - 600:   # judging (from 15 Dec): every 3 hours, to save API calls
        print("peg: judging mode, runs every 3 hours; skipped"); return
    state = json.load(open(f"{P}/state.json")) if os.path.exists(f"{P}/state.json") else {}
    s1, ref = get("/simple/price", {"ids": ",".join(a["id"] for a in assets), "vs_currencies": "usd"})  # one call for all
    on = {}
    for i in range(0, len(assets), 30):   # the multi-token endpoint takes up to 30 addresses
        s2, multi = get(f"{S}/tokens/multi/{','.join(a['mint'] for a in assets[i:i + 30])}")
        if s2 != 200: print("peg: CoinGecko onchain read failed", s2); return
        on.update({d["attributes"]["address"]: d["attributes"] for d in multi.get("data", [])})
    os.makedirs(f"{P}/readings", exist_ok=True); readings, new = [], []
    for a in assets:
        t = on.get(a["mint"]) or {}
        price, reserve = f_(t.get("price_usd")), f_(t.get("total_reserve_in_usd"))
        refp = 1.0 if a["class"] == "stablecoin" else f_(((ref or {}).get(a["id"]) or {}).get("usd")) if s1 == 200 else None
        if not price or not refp: continue
        small = quote(a["mint"], price, t.get("decimals"), R["small_test_usd"])
        big = quote(a["mint"], price, t.get("decimals"), R["sell_test_usd"]) if small else None
        exec_p = small[1] / small[0] if small and small[0] else None          # what $1,000 of selling really fetches, per token
        cost = round(max(0.0, 1 - (big[1] / big[0]) / exec_p), 6) if big and big[0] and exec_p else None
        r = {"t": now, "id": a["id"], "price": round(exec_p, 6) if exec_p else None, "cg_price": price, "ref": refp,
             "gap": round(exec_p / refp - 1, 6) if exec_p else None, "reserve": round(reserve or 0),
             "vol24": round(f_((t.get("volume_usd") or {}).get("h24")) or 0), "sell_cost": cost}
        readings.append(r)
        h = (latest["assets"].get(a["id"]) or {}).get("history", [])
        base = [x[2] for x in h[-R["baseline_readings"]:]]
        if r["gap"] is not None: h = (h + [[now, r["gap"], r["reserve"], cost]])[-72:]
        latest["assets"][a["id"]] = {**a, "last": r, "history": h}
        tripped = set()
        limit = R["stable_off_peg"] if a["class"] == "stablecoin" else R["price_drift"]
        if r["gap"] is not None and abs(r["gap"]) >= limit: tripped.add("off_peg" if a["class"] == "stablecoin" else "price_drift")
        typical = statistics.median(base) if len(base) >= R["min_baseline_readings"] else None
        if typical and r["reserve"] < (1 - R["liquidity_drop_share"]) * typical: tripped.add("liquidity_drop")
        st = state.setdefault(a["mint"], {"asset": a["id"], "active": {}, "desired": None, "onchain": None, "chain_log": [], "incidents": []})
        for k in tripped:
            if k in st["active"]: st["active"][k]["clear"] = 0; continue
            f = {"asset": a["symbol"], "asset_name": a["name"], "class": a["class"], "solana_price": price_s(r["price"] or price),
                 "reference": "$1.00" if a["class"] == "stablecoin" else price_s(refp), "gap": pctf(r["gap"]), "solana_liquidity": money(r["reserve"])}
            if k == "liquidity_drop": f.update(typical_liquidity=money(typical), drop=f"{(1 - r['reserve'] / typical) * 100:.0f}%")
            n = write_note(f) or {"text": note(k, f), "source": "template", "verified": False}
            rec = {"mint": a["mint"], "asset": a["id"], "kind": k, "at": now, "rules_version": R["version"], "facts": f, "note": n}
            rec["report_hash"] = sha(canon(rec)); new.append(rec)
            st["active"][k] = {"since": now, "clear": 0, "report_hash": rec["report_hash"]}; st["incidents"].append(k)
        for k in list(st["active"]):
            if k not in tripped and not (r["gap"] is None and k in ("off_peg", "price_drift")):   # no executable quote = unknown, not recovered
                st["active"][k]["clear"] += 1
                if st["active"][k]["clear"] >= R["clear_after_readings"]: del st["active"][k]
        if st["active"]:
            hashes = sorted(v["report_hash"] for v in st["active"].values())
            first = min(v["since"] for v in st["active"].values())
            st["desired"] = {"status": "alert", "reason": ",".join(sorted(st["active"])),
                             "report_hash": hashes[0] if len(hashes) == 1 else sha("|".join(hashes)),
                             "expiry": first + R["alert_max_days"] * 86400}
            if st["desired"]["expiry"] <= now: st["desired"] = None
        else: st["desired"] = None
    with open(f"{P}/readings/{day}.jsonl", "a") as fh:
        for r in readings: fh.write(canon(r) + "\n")
    if new:
        with open(f"{P}/incidents.jsonl", "a") as fh:
            for r in new: fh.write(canon(r) + "\n")
    latest["updated"] = now
    json.dump(latest, open(f"{P}/latest.json", "w"), indent=0, sort_keys=True)
    json.dump(state, open(f"{P}/state.json", "w"), indent=1, sort_keys=True)
    quotes = sum(1 for r in readings if r["sell_cost"] is not None)
    if JUP_ERR: print("peg: Jupiter quote errors (first 3):", JUP_ERR[:3])
    print(f"peg: {len(readings)}/{len(assets)} assets read | {quotes} Jupiter quotes | {len(new)} new alerts: " +
          ", ".join(f"{r['kind']} {r['facts']['asset']} ({r['note']['source']})" for r in new))

if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "run": run(); sys.exit()
    if len(sys.argv) > 2 and sys.argv[1] == "category": discover(sys.argv[2]); sys.exit()
    if len(sys.argv) > 2 and sys.argv[1] == "resolve": resolve(sys.argv[2].split(",")); sys.exit()
    {"discover": discover}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: print(__doc__))()
