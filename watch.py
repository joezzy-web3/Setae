"""Setae watcher, run hourly by GitHub Actions after scoring.
Every scored launch is watched from minute 30 to hour 48 for two things, with frozen thresholds
(data/watch/rules.json): the developer wallet selling, and liquidity being pulled from its pools.
An incident gets a fact sheet computed here, a short note (NEAR AI if its signature checks out,
else a template), and a status the sync step (sas/status_sync.mjs) puts on Solana."""
import csv, glob, hashlib, json, os, time
from concurrent.futures import ThreadPoolExecutor
from cg import get
from tp_features import ts
from forward import trades_window, rid, jl, S, REG
from near_ai import write_note

W = "data/watch"; STATE, INC = f"{W}/state.json", f"{W}/incidents.jsonl"
R = json.load(open(f"{W}/rules.json"))
LIQ_DEXES = {"pumpswap", "meteora-damm-v2"}
usd = lambda x, k="volume_in_usd": float(x.get(k) or 0)
money = lambda v: f"${v:,.0f}"
share = lambda v: f"{round(v * 100)}%"
canon = lambda o: json.dumps(o, sort_keys=True, separators=(",", ":"))
sha = lambda s: hashlib.sha256(s.encode()).hexdigest()

def load_state():
    return json.load(open(STATE)) if os.path.exists(STATE) else {}

def devs():
    return {r["mint"]: r["dev"] for r in csv.DictReader(open(REG))} if os.path.exists(REG) else {}

def active(now):
    out = {}
    for f in sorted(glob.glob("data/forward/scores/*.jsonl"))[-4:]:
        for r in jl(f):
            if now - R["watch_hours"] * 3600 <= r["t0"]: out[r["mint"]] = r
    return out

def check(mint, st, now):
    since = st.get("last_checked") or st["t0"] + R["watch_starts_min"] * 60
    until = min(now, st["t0"] + R["watch_hours"] * 3600)
    if until <= since: return None
    s, d = get(f"{S}/tokens/{mint}/pools", {"page": 1})
    if s != 200: return {"error": f"pools {s}"}
    rows = d.get("data", []) if isinstance(d, dict) else []
    pools = [{"address": p["attributes"]["address"], "dex": rid(p, "dex"), "name": p["attributes"].get("name", ""),
              "reserve": usd(p["attributes"], "reserve_in_usd")} for p in rows]
    out = {"until": until, "name": (pools[0]["name"].split(" / ")[0] if pools else ""), "dev_usd": 0.0,
           "dev_n": 0, "sell_usd": 0.0, "partial": False, "removed": [], "reserve": 0.0, "liq_pools": 0}
    if st.get("dev"):
        tr, code, complete = trades_window(mint, since, until, max_pages=5)
        if code != 200: return {"error": f"trades {code}"}
        sells = [x for x in tr if x.get("kind") == "sell" and since <= ts(x["block_timestamp"]) < until]
        mine = [x for x in sells if x.get("tx_from_address") == st["dev"]]
        out.update(dev_usd=sum(map(usd, mine)), dev_n=len(mine), sell_usd=sum(map(usd, sells)), partial=not complete)
    for p in pools:
        if p["dex"] not in LIQ_DEXES: continue
        out["liq_pools"] += 1; out["reserve"] += p["reserve"]; cur = None
        for _ in range(4):
            q = {"kind": "remove", "per_page": 50, **({"cursor": cur} if cur else {})}
            s, d = get(f"{S}/pools/{p['address']}/liquidity_events", q)
            if s != 200: return {"error": f"liquidity {s}"}
            ev = [r["attributes"] for r in d.get("data", [])]
            for a in ev:
                if since <= ts(a["block_timestamp"]) < until:
                    out["removed"].append({"usd": usd(a), "by": a.get("tx_from_address"), "tx": a.get("tx_hash")})
            cur = (d.get("meta") or {}).get("next_cursor")
            if not ev or not cur or min(ts(a["block_timestamp"]) for a in ev) < since: break
    return out

def note_for(kind, name, f):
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
    else:
        pool_total = st["removed_usd"] + st["reserve"]
        facts = {**base, "what_happened": "Liquidity was removed from the launch's pools during the 48-hour watch",
                 "liquidity_removed": money(st["removed_usd"]), "removals": str(st["removals"]),
                 "share_of_pool_liquidity_removed": share(st["removed_usd"] / pool_total) if pool_total else "100%",
                 "removed_by_developer": "yes" if st.get("removed_by_dev") else "no"}
    note = write_note(facts) or {"text": note_for(kind, name, facts), "source": "template", "verified": False}
    rec = {"mint": mint, "kind": kind, "at": now, "rules_version": R["version"], "facts": facts, "note": note,
           "partial_coverage": bool(st.get("partial_hours"))}
    rec["report_hash"] = sha(canon(rec))
    return rec

def main():
    now = int(time.time()); state = load_state(); dev = devs(); act = active(now)
    for m, r in act.items():
        state.setdefault(m, {"t0": r["t0"], "score": r["score"], "dev": dev.get(m), "dev_usd": 0.0, "dev_n": 0,
            "sell_usd": 0.0, "removed_usd": 0.0, "removals": 0, "removed_by_dev": False, "reserve": 0.0,
            "partial_hours": 0, "incidents": [], "desired": None, "onchain": None, "chain_log": []})
    todo = [m for m in act if state[m].get("last_checked", 0) < min(now, state[m]["t0"] + R["watch_hours"] * 3600)]
    with ThreadPoolExecutor(6) as ex: res = dict(zip(todo, ex.map(lambda m: check(m, state[m], now), todo)))
    new, errors = [], 0
    for m, o in res.items():
        if not o: continue
        if "error" in o: errors += 1; continue
        st = state[m]
        if o["name"]: st["name"] = o["name"]
        st["dev_usd"] += o["dev_usd"]; st["dev_n"] += o["dev_n"]; st["sell_usd"] += o["sell_usd"]
        st["partial_hours"] += int(o["partial"]); st["reserve"] = o["reserve"]; st["liq_pools"] = o["liq_pools"]
        st["removed_usd"] += sum(x["usd"] for x in o["removed"]); st["removals"] += len(o["removed"])
        st["removed_by_dev"] = st["removed_by_dev"] or any(st["dev"] and x["by"] == st["dev"] for x in o["removed"])
        st["last_checked"] = o["until"]
        kinds = []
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
    watching = sum(1 for m in act if now < state[m]["t0"] + R["watch_hours"] * 3600)
    print(f"watch: {watching} launches watched | {len(todo)} checked | {errors} errors (retried next hour) | "
          f"{len(new)} new incidents: " + ", ".join(f"{r['kind']} {r['mint'][:6]} ({r['note']['source']})" for r in new))

if __name__ == "__main__":
    main()
