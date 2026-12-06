"""Setae fast lane, every ~10 minutes (started by the ticker workflow).
1. Liquidity check for launches under 48h old that the frozen model scored >= min_score, and for every open paper
   trade: CoinGecko Solana liquidity, 30 tokens per call. A drop of fast_drop_share or more since the last check flags
   the launch at once (a fast flag), ahead of the hourly watcher's event-based rule.
2. Paper trading: a guarded bot and a buy-everything bot, $100 a trade, Jupiter quotes both ways.
Rules are frozen in data/paper/rules.json. Writes only data/fast and data/paper."""
import glob, json, os, time, urllib.parse, urllib.request
from cg import get

S = "/onchain/networks/solana"
USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
JUP = os.environ.get("JUPITER_QUOTE_URL", "https://api.jup.ag/swap/v1/quote")
R = json.load(open("data/paper/rules.json"))
FAST, OPEN, TRADES, SUMMARY = "data/fast/state.json", "data/paper/open.json", "data/paper/trades.jsonl", "data/paper/summary.json"
START = time.time()
for d in ("data/fast", "data/paper"): os.makedirs(d, exist_ok=True)
load = lambda p, d: json.load(open(p)) if os.path.exists(p) else d
jl = lambda p: [json.loads(l) for l in open(p) if l.strip()] if os.path.exists(p) else []
canon = lambda o: json.dumps(o, sort_keys=True, separators=(",", ":"))

def jupiter(inp, out, amount):
    """outAmount (raw) for selling `amount` raw units of `inp` into `out`; 0 = no route; None = unknown."""
    if time.time() - START > 240 or amount <= 0: return None
    url = JUP + "?" + urllib.parse.urlencode({"inputMint": inp, "outputMint": out, "amount": int(amount), "slippageBps": 500})
    try:
        time.sleep(2.2)   # keyless Jupiter access is 0.5 requests per second
        req = urllib.request.Request(url, headers={"User-Agent": "setae/0.1", "accept": "application/json"})
        with urllib.request.urlopen(req, timeout=10) as r: return int(json.load(r)["outAmount"])
    except urllib.error.HTTPError as e:
        try: body = e.read().decode()[:300]
        except Exception: body = ""
        return 0 if e.code in (400, 404) and ("route" in body.lower() or "liquidity" in body.lower()) else None
    except Exception:
        return None

STRATS = ("guarded", "careful", "everything")
GUARDED = ("guarded", "careful")   # these sell at once on any flag

def wants_it(s, r, flagged):
    """Which bots buy this scored launch. The careful bot (added 6 Dec, rules v2) also skips launches that began as a
    pool funded by their own creator, who holds its LP tokens; it only buys launches scored after it was added."""
    if s == "everything": return True
    if r["score"] < R["min_score"] or r["mint"] in flagged: return False
    if s == "careful":
        return r["scored_at"] >= R.get("careful_from", 1e12) and r.get("launch_dex") not in R.get("careful_skip_launch_dex", [])
    return True

def main():
    now = int(time.time())
    scores = {}
    for f in sorted(glob.glob("data/forward/scores/*.jsonl"))[-3:]:
        for r in jl(f): scores[r["mint"]] = r
    watch = load("data/watch/state.json", {})
    flagged_by_watcher = {m for m, s in watch.items() if s.get("incidents")}
    names = {m: s.get("name") for m, s in watch.items()}
    fast = load(FAST, {})
    open_pos = load(OPEN, [])

    # 1. liquidity check
    track = {m for m, r in scores.items() if r["score"] >= R["min_score"] and now - r["t0"] < 48 * 3600} | {p["mint"] for p in open_pos}
    track = sorted(track); new_flags = []
    for i in range(0, len(track), 30):
        s, d = get(f"{S}/tokens/multi/{','.join(track[i:i + 30])}")
        if s != 200: continue
        for row in d.get("data", []):
            a = row["attributes"]; m = a["address"]
            if a.get("total_reserve_in_usd") in (None, ""): continue   # no reading is not a zero reading
            res = float(a["total_reserve_in_usd"])
            st = fast.setdefault(m, {"flag": None})
            prev = st.get("reserve")
            if prev is not None and prev >= R["fast_min_reserve_usd"] and res <= (1 - R["fast_drop_share"]) * prev and not st["flag"]:
                st["flag"] = {"at": now, "before": round(prev), "after": round(res)}; new_flags.append(m)
            st.update(reserve=round(res, 2), at=now, decimals=a.get("decimals"), price=float(a["price_usd"]) if a.get("price_usd") not in (None, "") else None)
    for m in list(fast):
        if m not in scores and not any(p["mint"] == m for p in open_pos) and now - fast[m].get("at", now) > 3 * 86400: del fast[m]
    flagged = flagged_by_watcher | {m for m, s in fast.items() if s.get("flag")}

    # 2. paper trades: exits first, then entries
    closed, still = [], []
    for p in open_pos:
        held = now - p["entry_at"] >= R["hold_hours"] * 3600
        why = ("fast liquidity flag" if fast.get(p["mint"], {}).get("flag") else "watcher incident") if p["strategy"] in GUARDED and p["mint"] in flagged else ("held 24h" if held else None)
        if not why: still.append(p); continue
        got = jupiter(p["mint"], USDC, p["tokens_raw"])
        if got is None:   # unknown (rate limit, outage): not a no-route, so the no-route count starts over
            p["no_route"] = 0; p["unknown"] = p.get("unknown", 0) + 1
            if p["unknown"] < 12: still.append(p); continue
            got, why = 0, why + ", stuck: no sell quote for 2 hours"
        elif got == 0:
            p["unknown"] = 0; p["no_route"] = p.get("no_route", 0) + 1
            if p["no_route"] < 3: still.append(p); continue
            why += ", no route left"
        usd_out = got / 1e6
        closed.append({**p, "exit_at": now, "usd_out": round(usd_out, 4), "pnl": round(usd_out - p["usd_in"], 4), "exit_reason": why})
    entered = {(p["strategy"], p["mint"]) for p in still + closed} | {(t["strategy"], t["mint"]) for t in jl(TRADES)}
    fresh = [r for r in scores.values() if now - r["scored_at"] <= R["entry_window_hours"] * 3600]
    for r in sorted(fresh, key=lambda r: r["scored_at"]):
        wants = [s for s in STRATS if (s, r["mint"]) not in entered and wants_it(s, r, flagged)]
        if not wants: continue
        got = jupiter(USDC, r["mint"], R["stake_usd"] * 1e6)
        if not got: continue   # unknown or no route: try again next run while the window is open
        for s in wants:
            still.append({"strategy": s, "mint": r["mint"], "name": names.get(r["mint"]) or r["mint"][:6], "score": r["score"],
                          "entry_at": now, "usd_in": R["stake_usd"], "tokens_raw": got})
    if closed:
        with open(TRADES, "a") as f:
            for t in closed: f.write(canon(t) + "\n")
    json.dump(still, open(OPEN, "w"), indent=0)
    json.dump(fast, open(FAST, "w"), indent=0, sort_keys=True)

    def mark(p):
        """An open trade at the current CoinGecko price, capped at half the pool's liquidity (a sale cannot take more than
        the pool's quote side). Selling costs are not included. None when there is no reading from the last hour."""
        st = fast.get(p["mint"], {})
        if st.get("price") is None or st.get("decimals") is None or now - st.get("at", 0) > 3600: return None
        return min(p["tokens_raw"] / 10 ** int(st["decimals"]) * st["price"], st.get("reserve", 0) / 2)

    trades = jl(TRADES); summ = {"updated": now, "rules_version": R["version"], "strategies": {}}
    for s in STRATS:
        t = [x for x in trades if x["strategy"] == s]; o = [x for x in still if x["strategy"] == s]
        pnl = sum(x["pnl"] for x in t); staked = sum(x["usd_in"] for x in t)
        summ["strategies"][s] = {"closed": len(t), "open": len(o), "staked": staked, "pnl": round(pnl, 2),
            "return": round(pnl / staked, 4) if staked else None, "wins": sum(1 for x in t if x["pnl"] > 0),
            "wiped_out": sum(1 for x in t if x["usd_out"] < 0.05 * x["usd_in"]),
            "next_close_at": min(x["entry_at"] for x in o) + R["hold_hours"] * 3600 if o else None}
        marks = [(x, mark(x)) for x in o]; m = [(x, v) for x, v in marks if v is not None]
        o_in = sum(x["usd_in"] for x, _ in m); o_val = sum(v for _, v in m)
        summ["strategies"][s]["open_marked"] = {"count": len(m), "of": len(o), "staked": o_in, "value": round(o_val, 2)}
        tot_in = staked + o_in
        summ["strategies"][s]["all"] = {"staked": tot_in, "pnl": round(pnl + o_val - o_in, 2),
            "return": round((pnl + o_val - o_in) / tot_in, 4) if tot_in else None}
    json.dump(summ, open(SUMMARY, "w"), indent=1)
    g, e = summ["strategies"]["guarded"], summ["strategies"]["everything"]
    print(f"fast: {round(time.time() - START)}s | {len(track)} tracked | {len(new_flags)} new fast flags {[m[:6] for m in new_flags]} | "
          f"paper: {len(closed)} closed, {len(still)} open | guarded pnl ${g['pnl']} ({g['closed']} closed) vs everything ${e['pnl']} ({e['closed']} closed)")

if __name__ == "__main__":
    main()
