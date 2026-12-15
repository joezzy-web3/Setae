"""Setae watcher, run hourly by GitHub Actions after scoring.
Every scored launch is watched from minute 30 to hour 48 with frozen thresholds (data/watch/rules.json):
the developer wallet selling, wallets linked to the developer selling (the dev sent them this token, or
paid for their first SOL), and liquidity being pulled from its pools.
An incident gets a fact sheet computed here, a short note (NEAR AI if its signature checks out,
else a template), and a status the sync step (sas/status_sync.mjs) puts on Solana."""
import csv, glob, hashlib, json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from cg import get
from tp_features import ts
from forward import trades_window, rid, jl, S, REG
from near_ai import write_note

W = "data/watch"; STATE, INC, FUND = f"{W}/state.json", f"{W}/incidents.jsonl", f"{W}/funders.json"
NAMES = f"{W}/names.json"
R = json.load(open(f"{W}/rules.json"))
LIQ_DEXES = {"pumpswap", "meteora-damm-v2"}
usd = lambda x, k="volume_in_usd": float(x.get(k) or 0)

def removal_usd(a):
    """Dollar value of one liquidity removal. CoinGecko values both sides of the pool, but a brand-new token's price can be
    absurd (one removal of 479 SOL came back as $160 million). The SOL or USDC side is what was actually taken out, and a
    pool holds equal value on both sides, so when the total is over 4x the quote side, the value is twice the quote side."""
    v = usd(a)
    q = float(a.get("quote_token_amount") or 0) * float(a.get("quote_token_price_in_usd") or 0)
    return 2 * q if q > 0 and v > 4 * q else v
clean_name = lambda s: "".join(c for c in str(s or "") if c.isalnum() or c in " .$_-")[:24].strip()   # token names are attacker-controlled text: letters of any language, no links or markup
money = lambda v: f"${v:,.0f}"
share = lambda v: f"{round(v * 100)}%"
canon = lambda o: json.dumps(o, sort_keys=True, separators=(",", ":"))
sha = lambda s: hashlib.sha256(s.encode()).hexdigest()

RPC = os.environ.get("SOLANA_MAINNET_RPC", "https://api.mainnet-beta.solana.com")
_lock, _last = threading.Lock(), [0.0]
START = time.time()
TRACE_BUDGET_S = 420   # linking (early buyers, handoffs, Solana lookups) stops after ~7 minutes per run
WATCH_BUDGET_S = 720   # checking stops after ~12 minutes; unchecked launches carry to the next hour
over = lambda limit: time.time() - START > limit
FRESH_MAX = 300        # wallets with this many transactions or more are treated as busy (bots, exchanges)
FUNDERS = json.load(open(FUND)) if os.path.exists(FUND) else {}

def rpc(method, params):
    """Solana mainnet JSON-RPC, paced for the public endpoint. None means unknown (try again later)."""
    if time.time() - START > TRACE_BUDGET_S: return None
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    for i in range(4):
        with _lock:
            wait = _last[0] + 0.3 - time.time()
            if wait > 0: time.sleep(wait)
            _last[0] = time.time()
        try:
            out = _post(body)
            if "error" in out:
                if i < 3 and not over(TRACE_BUDGET_S): time.sleep(2 * (i + 1)); continue
                return None
            return out.get("result")
        except Exception:
            if i < 3 and not over(TRACE_BUDGET_S): time.sleep(2 * (i + 1)); continue
            return None

def _post(body, limit=20):
    """One RPC call with a hard wall-clock limit (a slow node can trickle bytes past socket timeouts)."""
    box = {}
    def go():
        try:
            req = urllib.request.Request(RPC, data=body, headers={"Content-Type": "application/json", "User-Agent": "setae/0.1"})
            with urllib.request.urlopen(req, timeout=15) as r: box["out"] = json.load(r)
        except Exception as e: box["err"] = e
    t = threading.Thread(target=go, daemon=True); t.start(); t.join(limit)
    if "out" in box: return box["out"]
    raise box.get("err") or TimeoutError("rpc wall-clock limit")

def funder(wallet):
    """Who paid for this wallet's first SOL: the system transfer in its first transaction (one hop).
    Busy wallets (FRESH_MAX+ transactions) are not fresh, so they are not traced."""
    if wallet in FUNDERS: return FUNDERS[wallet]
    sigs = rpc("getSignaturesForAddress", [wallet, {"limit": FRESH_MAX}])
    if sigs is None: return None
    if len(sigs) >= FRESH_MAX: res = {"by": None, "tx": None, "busy": True}
    elif not sigs: res = {"by": None, "tx": None}
    else:
        first = sigs[-1]["signature"]
        tx = rpc("getTransaction", [first, {"encoding": "jsonParsed", "maxSupportedTransactionVersion": 0}])
        if tx is None: return None
        ins = list(tx["transaction"]["message"]["instructions"])
        for g in (tx.get("meta") or {}).get("innerInstructions") or []: ins += g["instructions"]
        res = {"by": None, "tx": first}
        for x in ins:
            p = x.get("parsed")
            if x.get("program") != "system" or not isinstance(p, dict): continue
            info = p.get("info", {})
            if (p.get("type") in ("transfer", "transferWithSeed") and info.get("destination") == wallet) or \
               (p.get("type") in ("createAccount", "createAccountWithSeed") and info.get("newAccount") == wallet):
                res = {"by": info.get("source"), "tx": first}; break
    res["at"] = int(time.time()); FUNDERS[wallet] = res
    return res

def busy(wallet):
    """True if a wallet has FRESH_MAX+ transactions (an exchange or bot); None if unknown."""
    key = "busy:" + wallet
    if key in FUNDERS: return FUNDERS[key]["busy"]
    sigs = rpc("getSignaturesForAddress", [wallet, {"limit": FRESH_MAX}])
    if sigs is None: return None
    FUNDERS[key] = {"busy": len(sigs) >= FRESH_MAX, "at": int(time.time())}
    return FUNDERS[key]["busy"]

def handoffs(dev, mint, start, end):
    """Wallets the developer wallet sent this token to (CoinGecko wallet transfers)."""
    s, d = get(f"{S}/wallets/{dev}/transfers", {"token": mint, "direction": "out", "from": start, "to": end, "per_page": 300})
    if s != 200: return None
    return {a["to_address"]: a.get("tx_hash") for a in (r["attributes"] for r in d.get("data", [])) if a.get("to_address") not in (None, dev)}

def load_state():
    return json.load(open(STATE)) if os.path.exists(STATE) else {}

def devs():
    return {r["mint"]: r["dev"] for r in csv.DictReader(open(REG))} if os.path.exists(REG) else {}

FINAL_GRACE = 3 * 3600   # a launch stays on the list 3 hours past its 48th hour, so its final check (through hour 48) runs

def active(now):
    out = {}
    for f in sorted(glob.glob("data/forward/scores/*.jsonl"))[-4:]:
        for r in jl(f):
            if now - R["watch_hours"] * 3600 - FINAL_GRACE <= r["t0"]: out[r["mint"]] = r
    return out

LAG = 1200   # re-read the last 20 minutes every hour: CoinGecko can index trades and liquidity events late
ekey = lambda x: sha(f"{x.get('tx_hash')}:{x.get('block_number')}:{x.get('tx_from_address')}:{x.get('volume_in_usd')}:{x.get('kind')}")[:10]

def check(mint, st, now):
    start = st["t0"] + R["watch_starts_min"] * 60
    since0 = st.get("last_checked") or start
    until = min(now, st["t0"] + R["watch_hours"] * 3600)
    if until <= since0 or over(WATCH_BUDGET_S): return None
    since = max(start, since0 - LAG) if st.get("last_checked") else since0
    seen = {h for _, h in st.get("seen_tx", [])}; fresh = []
    s, d = get(f"{S}/tokens/{mint}/pools", {"page": 1})
    if s != 200: return {"error": f"pools {s}"}
    rows = d.get("data", []) if isinstance(d, dict) else []
    pools = [{"address": p["attributes"]["address"], "dex": rid(p, "dex"), "name": p["attributes"].get("name", ""),
              "reserve": usd(p["attributes"], "reserve_in_usd")} for p in rows]
    out = {"until": until, "name": clean_name(pools[0]["name"].split(" / ")[0] if pools else ""), "dev_usd": 0.0,
           "dev_n": 0, "sell_usd": 0.0, "partial": False, "removed": [], "reserve": 0.0, "liq_pools": 0,
           "linked_new": {}, "linked_sells": {}}
    if st.get("dev"):
        tr, code, complete = trades_window(mint, since, until, max_pages=5)
        if code != 200: return {"error": f"trades {code}"}
        tr = [x for x in tr if not x.get("is_anomalous")]   # the study drops these; a mispriced trade must not raise an alert
        sells = [x for x in tr if x.get("kind") == "sell" and since <= ts(x["block_timestamp"]) < until and ekey(x) not in seen]
        fresh += [[ts(x["block_timestamp"]), ekey(x)] for x in sells]
        mine = [x for x in sells if x.get("tx_from_address") == st["dev"]]
        out.update(dev_usd=sum(map(usd, mine)), dev_n=len(mine), sell_usd=sum(map(usd, sells)), partial=not complete)
        others = {}
        for x in sells:
            w = x.get("tx_from_address")
            if w and w != st["dev"]: o = others.setdefault(w, [0.0, 0]); o[0] += usd(x); o[1] += 1
        known = dict(st.get("linked", {}))
        if sum(v[0] for v in others.values()) >= R["link_check_min_usd"] and not over(TRACE_BUDGET_S):
            early = st.get("early")
            if early is None:  # buyers in the first 5 minutes, once per token (12-char prefixes keep state small)
                etr, ecode, _ = trades_window(mint, st["t0"], st["t0"] + 300, max_pages=3)
                early = sorted({x["tx_from_address"][:12] for x in etr if x.get("kind") == "buy"
                                and x.get("tx_from_address") != st["dev"]})[:300] if ecode == 200 else None
                out["early"] = early
            early = set(early or [])
            h = handoffs(st["dev"], mint, st["t0"] - 60, until)
            for w, tx in (h or {}).items():
                if w not in known: known[w] = out["linked_new"][w] = {"how": "token", "tx": tx}
            # early buyers first (dev-funded wallets usually snipe the launch), then the biggest other sellers
            big = sorted((w for w, v in others.items() if w not in known and v[0] >= R["link_check_min_usd"]),
                         key=lambda w: (w[:12] not in early, -others[w][0]))[:R["link_checks_per_token_hour"]]
            out["traced"] = [(w, w[:12] in early) for w in big]
            dev_f = (funder(st["dev"]) or {}).get("by") if big else None
            for w in big:
                f = funder(w)
                if not f or not f.get("by"): continue
                if f["by"] == st["dev"]: known[w] = out["linked_new"][w] = {"how": "sol", "tx": f["tx"]}
                elif dev_f and f["by"] == dev_f and busy(dev_f) is False:  # same private funder as the developer
                    known[w] = out["linked_new"][w] = {"how": "shared_funder", "tx": f["tx"], "funder": dev_f}
        out["linked_sells"] = {w: v for w, v in others.items() if w in known}
    for p in pools:
        if p["dex"] not in LIQ_DEXES: continue
        out["liq_pools"] += 1; out["reserve"] += p["reserve"]; cur = None
        for _ in range(4):
            q = {"kind": "remove", "per_page": 50, **({"cursor": cur} if cur else {})}
            s, d = get(f"{S}/pools/{p['address']}/liquidity_events", q)
            if s != 200: return {"error": f"liquidity {s}"}
            ev = [r["attributes"] for r in d.get("data", [])]
            for a in ev:
                k = ekey({**a, "kind": "remove"})
                if since <= ts(a["block_timestamp"]) < until and k not in seen:
                    fresh.append([ts(a["block_timestamp"]), k])
                    out["removed"].append({"usd": removal_usd(a), "by": a.get("tx_from_address"), "tx": a.get("tx_hash"), "at": ts(a["block_timestamp"])})
            cur = (d.get("meta") or {}).get("next_cursor")
            if not ev or not cur or min(ts(a["block_timestamp"]) for a in ev) < since: break
    out["seen_tx"] = fresh
    return out

def note_for(kind, name, f):
    if kind == "linked_sold":
        return (f"Wallets linked to the developer of {name} sold {f['linked_wallets_sold']} across {f['linked_sells']} sells "
                f"by hour {f['hours_after_launch']} after launch, {f['share_of_all_selling']} of all selling in that time. "
                f"Of the {f['linked_wallets_that_sold']} wallets, {f['funded_with_sol_by_developer']} got their first SOL from the "
                f"developer wallet, {f['funded_by_the_developers_funder']} from the same wallet that funded the developer, "
                f"and {f['received_token_from_developer']} received this token from the developer. "
                f"Setae scored this launch {f['setae_score_at_minute_30']} at minute 30.")
    if kind == "dev_sold":
        return (f"The developer wallet of {name} sold {f['developer_sold']} across {f['developer_sells']} sell{'' if f['developer_sells'] == '1' else 's'} "
                f"by hour {f['hours_after_launch']} after launch, {f['share_of_all_selling']} of all selling in that time. "
                f"Setae scored this launch {f['setae_score_at_minute_30']} at minute 30.")
    who = " The developer wallet did at least one of the removals." if f["removed_by_developer"] == "yes" else ""
    return (f"{f['liquidity_removed']} of liquidity was pulled from {name} in {f['removals']} removal{'' if f['removals'] == '1' else 's'} by hour "
            f"{f['hours_after_launch']} after launch, {f['share_of_pool_liquidity_removed']} of the liquidity in those pools.{who} "
            f"Setae scored this launch {f['setae_score_at_minute_30']} at minute 30.")

def incident(kind, mint, st, now):
    name = st.get("name") or mint[:6]
    base = {"token": name, "mint": mint, "hours_after_launch": f"{(now - st['t0']) / 3600:.1f}",
            "setae_score_at_minute_30": share(st["score"])}
    if kind == "dev_sold":
        facts = {**base, "what_happened": "The launch's developer wallet sold tokens during the 48-hour watch",
                 "developer_sold": money(st["dev_usd"]), "developer_sells": str(st["dev_n"]),
                 "share_of_all_selling": share(st["dev_usd"] / st["sell_usd"]) if st["sell_usd"] else "100%"}
    elif kind == "linked_sold":
        sold = st.get("linked_sellers", [])
        how = [st["linked"][w]["how"] for w in sold]
        facts = {**base, "what_happened": "Wallets linked to the launch's developer sold tokens during the 48-hour watch",
                 "linked_wallets_sold": money(st["linked_usd"]), "linked_sells": str(st["linked_n"]),
                 "linked_wallets_that_sold": str(len(sold)), "funded_with_sol_by_developer": str(how.count("sol")),
                 "funded_by_the_developers_funder": str(how.count("shared_funder")),
                 "received_token_from_developer": str(how.count("token")),
                 "share_of_all_selling": share(st["linked_usd"] / st["sell_usd"]) if st["sell_usd"] else "100%"}
    else:
        pool_total = st["removed_usd"] + st["reserve"]
        facts = {**base, "what_happened": "Liquidity was removed from the launch's pools during the 48-hour watch",
                 "liquidity_removed": money(st["removed_usd"]), "removals": str(st["removals"]),
                 "share_of_pool_liquidity_removed": share(st["removed_usd"] / pool_total) if pool_total else "100%",
                 "removed_by_developer": "yes" if st.get("removed_by_dev") else "no"}
    note = write_note(facts) or {"text": note_for(kind, name, facts), "source": "template", "verified": False}
    rec = {"mint": mint, "kind": kind, "at": now, "rules_version": R["version"], "facts": facts, "note": note,
           "partial_coverage": bool(st.get("partial_hours"))}
    if kind == "linked_sold":
        rec["evidence"] = [{"wallet": w, "how": st["linked"][w]["how"], "tx": st["linked"][w]["tx"]} for w in st.get("linked_sellers", [])][:20]
    rec["report_hash"] = sha(canon(rec))
    return rec

def main():
    import faulthandler
    faulthandler.dump_traceback_later(840, exit=True)   # if ever stuck past 14 minutes: print where, then exit
    now = int(time.time()); state = load_state(); dev = devs(); act = active(now)
    for m, r in act.items():
        state.setdefault(m, {"t0": r["t0"], "score": r["score"], "dev": dev.get(m), "dev_usd": 0.0, "dev_n": 0,
            "sell_usd": 0.0, "removed_usd": 0.0, "removals": 0, "removed_by_dev": False, "reserve": 0.0,
            "partial_hours": 0, "incidents": [], "desired": None, "onchain": None, "chain_log": []})
    judging = now >= 1797292800   # 2026-12-15 00:00 UTC: judging mode (see fast.py JUDGING_FROM)
    def due(m):
        # Hourly for the first 12 hours, when most pulls happen; every 3 hours after that, every 12 for launches with under
        # $500 of pullable liquidity; always once more at the end of the 48 hours. Keeps the API budget for the whole hackathon.
        st = state[m]; end = st["t0"] + R["watch_hours"] * 3600; last = st.get("last_checked", 0)
        if last >= min(now, end): return False
        age = now - st["t0"]; low = st.get("last_checked") and st.get("reserve", 0) < 500
        # Judging (from 15 Dec): hourly for the first 3 hours (84% of recorded incidents were caught by hour 3), then about
        # a day later (98% by hour 24), then the final check through hour 48: five checks per launch, so the API budget
        # lasts past the 22 Dec results and every launch is covered to hour 48.
        every = (3600 if age < 3 * 3600 else 24 * 3600) if judging else (3600 if age < 12 * 3600 else (12 if low else 3) * 3600)
        return now - last >= every - 600 or now >= end
    todo = sorted((m for m in act if due(m)), key=lambda m: state[m].get("last_checked", 0))   # stalest first
    with ThreadPoolExecutor(6) as ex: res = dict(zip(todo, ex.map(lambda m: check(m, state[m], now), todo)))
    new, errors, why = [], 0, {}
    for m, o in res.items():
        if not o: continue
        if "error" in o: errors += 1; why[o["error"]] = why.get(o["error"], 0) + 1; continue
        st = state[m]
        if o["name"]: st["name"] = o["name"]
        st["dev_usd"] += o["dev_usd"]; st["dev_n"] += o["dev_n"]; st["sell_usd"] += o["sell_usd"]
        st["partial_hours"] += int(o["partial"]); st["reserve"] = o["reserve"]; st["liq_pools"] = o["liq_pools"]
        st["removed_usd"] += sum(x["usd"] for x in o["removed"]); st["removals"] += len(o["removed"])
        if o["removed"]:   # when the first pull actually happened on chain, not when the watcher noticed it
            st["first_removal_at"] = min([x["at"] for x in o["removed"]] + ([st["first_removal_at"]] if st.get("first_removal_at") else []))
        st["removed_by_dev"] = st["removed_by_dev"] or any(st["dev"] and x["by"] == st["dev"] for x in o["removed"])
        st["last_checked"] = o["until"]
        st["seen_tx"] = [e for e in st.get("seen_tx", []) + o.get("seen_tx", []) if e[0] >= o["until"] - 2 * LAG]
        st.setdefault("linked", {}).update(o["linked_new"])
        if o.get("early") is not None: st["early"] = o["early"]
        if len(st["linked"]) > 200: st["linked"] = dict(list(st["linked"].items())[:200])
        for w, (u, n) in o["linked_sells"].items():
            st["linked_usd"] = st.get("linked_usd", 0.0) + u; st["linked_n"] = st.get("linked_n", 0) + n
            if w not in st.setdefault("linked_sellers", []): st["linked_sellers"].append(w)
        kinds = []
        if "linked_sold" not in st["incidents"] and st.get("linked_usd", 0) >= R["linked_sold_usd"]: kinds.append("linked_sold")
        if "dev_sold" not in st["incidents"] and st["dev_usd"] >= R["dev_sold_usd"]: kinds.append("dev_sold")
        pool_total = st["removed_usd"] + st["reserve"]
        if ("liquidity_pulled" not in st["incidents"] and st["removed_usd"] >= R["liquidity_removed_usd"]
                and pool_total and st["removed_usd"] / pool_total >= R["liquidity_removed_share"]): kinds.append("liquidity_pulled")
        for k in kinds:
            rec = incident(k, m, st, now); new.append(rec)
            st["incidents"].append(k); st.setdefault("reports", []).append(rec["report_hash"])
            rh = st["reports"][0] if len(st["reports"]) == 1 else sha("|".join(st["reports"]))
            st["desired"] = {"status": "alert", "reason": ",".join(sorted(st["incidents"])), "report_hash": rh,
                             "expiry": now + R["alert_days"] * 86400}
    if new:
        with open(INC, "a") as f:
            for rec in new: f.write(canon(rec) + "\n")
    for m in list(state):  # keep flagged tokens until their alert is closed; drop quiet ones after the watch
        st = state[m]
        if m not in act and not st["incidents"]: del state[m]
        elif st["desired"] and st["desired"]["expiry"] <= now and not st["onchain"]: st["desired"] = None
    json.dump(state, open(STATE, "w"), indent=1, sort_keys=True)
    names = json.load(open(NAMES)) if os.path.exists(NAMES) else {}   # kept after the watch ends, for the site's launch list
    names.update({m: s["name"] for m, s in state.items() if s.get("name")})
    json.dump(names, open(NAMES, "w"), indent=0, sort_keys=True, ensure_ascii=False)
    old = now - 3 * 86400
    json.dump({w: v for w, v in FUNDERS.items() if v.get("at", 0) >= old}, open(FUND, "w"), indent=0, sort_keys=True)
    watching = sum(1 for m in act if now < state[m]["t0"] + R["watch_hours"] * 3600)
    skipped = sum(1 for m in todo if res.get(m) is None and state.get(m, {}).get("last_checked", 0) < now - 3600)
    print(f"watch: {round(time.time() - START)}s | {watching} launches watched | {len(todo) - skipped} checked, {skipped} carried to next hour | {errors} errors (retried next hour{': ' + ', '.join(f'{k} x{v}' for k, v in sorted(why.items())) if why else ''}) | "
          f"{len(new)} new incidents: " + ", ".join(f"{r['kind']} {r['mint'][:6]} ({r['note']['source']})" for r in new))

def probe(mint):
    """Read-only check of one token (used by the watch-probe workflow): prints, writes nothing."""
    now = int(time.time())
    s, d = get(f"{S}/tokens/{mint}/pools", {"page": 1})
    t0 = min(ts(p["attributes"]["pool_created_at"]) for p in d["data"])
    _, info = get(f"{S}/tokens/{mint}/info")
    dev = devs().get(mint) or ((info.get("data") or {}).get("attributes") or {}).get("developer_address")
    print("t0", t0, "| age h", round((now - t0) / 3600, 1), "| dev", dev)
    st = {"t0": t0, "dev": dev, "linked": {}}
    o = check(mint, st, now)
    if "error" in o: print("error", o); return
    print(f"dev sold ${o['dev_usd']:,.0f} in {o['dev_n']} sells | all selling ${o['sell_usd']:,.0f} | partial {o['partial']}")
    print("links found:", {w[:8]: v["how"] for w, v in o["linked_new"].items()} or "none")
    print("linked wallets that sold:", {w[:8]: f"${u:,.0f} in {n}" for w, (u, n) in o["linked_sells"].items()} or "none")
    print("early buyers (first 5 min):", len(o.get("early") or []))
    for w, e in o.get("traced", []):
        v = FUNDERS.get(w) or {}
        df = (FUNDERS.get(dev) or {}).get("by")
        print(f"  traced {w[:8]} early_buyer={e} -> " + (f"busy wallet ({FRESH_MAX}+ txs)" if v.get("busy") else f"first SOL from {(v.get('by') or 'unknown')[:8]}"
              + (" = DEVELOPER" if v.get("by") == dev else " = SAME FUNDER AS DEVELOPER" if df and v.get("by") == df else "")))
    print("developer's own funder:", ((FUNDERS.get(dev) or {}).get("by") or "unknown")[:8])
    for p in d["data"]:   # raw removal events as CoinGecko returns them, to check their dollar values
        a = p["attributes"]; dex = p["relationships"]["dex"]["data"]["id"]
        print("pool", a["address"][:8], dex, "| reserve_in_usd", a.get("reserve_in_usd"), "| base price", a.get("base_token_price_usd"))
        if dex not in LIQ_DEXES: continue
        _, ev = get(f"{S}/pools/{a['address']}/liquidity_events", {"kind": "remove", "per_page": 5})
        for e in ev.get("data", [])[:5]: print("   remove", json.dumps(e["attributes"])[:600])

def revalue(mints):
    """One-off correction (13 Dec): re-values liquidity_pulled incidents whose dollar amount came from an absurd token price.
    Re-reads every removal in the 48-hour watch, values it with removal_usd, rewrites that incident with the corrected
    figure (keeping the old figure and old report hash in the record), and updates the alert so the next sync re-seals it."""
    state = json.load(open(STATE)); recs = [json.loads(l) for l in open(INC) if l.strip()]
    for mint in mints:
        st = state.get(mint); old = next((r for r in recs if r["mint"] == mint and r["kind"] == "liquidity_pulled"), None)
        if not st or not old: print(mint[:8], "no liquidity_pulled incident in the record"); continue
        s, d = get(f"{S}/tokens/{mint}/pools", {"page": 1})
        if s != 200: print(mint[:8], "pools", s); continue
        total, n = 0.0, 0
        for p in d["data"]:
            if p["relationships"]["dex"]["data"]["id"] not in LIQ_DEXES: continue
            s, ev = get(f"{S}/pools/{p['attributes']['address']}/liquidity_events", {"kind": "remove", "per_page": 50})
            for e in (ev or {}).get("data", []):
                a = e["attributes"]
                if st["t0"] <= ts(a["block_timestamp"]) < st["t0"] + 48 * 3600: total += removal_usd(a); n += 1
        if not n: print(mint[:8], "no removals found"); continue
        before = st["removed_usd"]
        if abs(total - before) <= 0.01 * before: print(f"{mint[:8]} {st.get('name')}: ${before:,.0f} stands, no correction"); continue
        st["removed_usd"] = total; st["removals"] = n
        rec = incident("liquidity_pulled", mint, st, old["at"])
        rec["note"] = {"text": note_for("liquidity_pulled", st.get("name") or mint[:6], rec["facts"]), "source": "template", "verified": False}
        rec["correction"] = {"at": int(time.time()), "previous_liquidity_removed": old["facts"]["liquidity_removed"], "previous_report_hash": old["report_hash"],
                             "why": "CoinGecko priced the new token absurdly, so the removal's dollar value was wrong; it now uses the SOL/USDC side of the pool"}
        del rec["report_hash"]; rec["report_hash"] = sha(canon(rec))
        recs = [rec if r is old else r for r in recs]
        st["reports"] = [rec["report_hash"] if h == old["report_hash"] else h for h in st.get("reports", [])]
        if st.get("desired"):
            st["desired"]["report_hash"] = st["reports"][0] if len(st["reports"]) == 1 else sha("|".join(st["reports"]))
        print(f"{mint[:8]} {st.get('name')}: ${before:,.0f} -> ${total:,.0f} in {n} removal(s)")
    with open(INC, "w") as f:
        for r in recs: f.write(canon(r) + "\n")
    json.dump(state, open(STATE, "w"), indent=1, sort_keys=True)

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "probe": probe(sys.argv[2])
    elif len(sys.argv) > 2 and sys.argv[1] == "revalue": revalue(sys.argv[2:])
    else: main()
