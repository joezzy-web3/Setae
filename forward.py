"""Setae forward test, run hourly by GitHub Actions.
  python forward.py score       score launches that are 1-2 hours old (first 30 minutes of trades only)
  python forward.py grade       grade scored launches whose day 2 has ended; update calibration
  python forward.py root DATE   Merkle root of one UTC day of scores (attested by sas/daily_root.mjs)
  python forward.py verify DATE recompute a day's root from the committed scores and compare (anyone can run it)
Scores come from the FROZEN pre-registered model (prereg.md, commit 795771c), loaded from its exported trees
(web/model.json via frozen_model.py), never retrained or retuned. A launch whose first 30 minutes could not be read
in full is not scored (it is logged in unscored/), because the model was only tested on complete windows."""
import csv, json, os, sys, time, glob, hashlib, datetime as dt
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from sklearn.metrics import roc_auc_score
from cg import get
from tp_features import compute, dev_prior, MODEL_FEATS, ts
from frozen_model import score as frozen_score, volume_score, MODEL_SHA

S = "/onchain/networks/solana"
DEXES = ["pump-fun", "pumpswap", "meteora-damm-v2"]
QUOTES = {"So11111111111111111111111111111111111111112", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}
PREREG = "795771c"
F = "data/forward"
REG, SEEN, GRADES, CALIB = f"{F}/dev_registry.csv", f"{F}/seen.txt", f"{F}/grades.jsonl", f"{F}/calibration.json"
for d in (f"{F}/scores", f"{F}/roots"): os.makedirs(d, exist_ok=True)
rid = lambda p, k: p.get("relationships", {}).get(k, {}).get("data", {}).get("id", "_").split("_", 1)[-1]
day = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m-%d")
jl = lambda path: [json.loads(l) for l in open(path) if l.strip()] if os.path.exists(path) else []

def trades_window(mint, start, end, max_pages=15):
    out, cur = [], None
    for _ in range(max_pages):
        p = {"from": start, "to": end, "per_page": 300, "include_anomalous": "true"}
        if cur: p["cursor"] = cur
        st, d = get(f"{S}/tokens/{mint}/trades/range", p)
        if st != 200: return out, st, False
        out += [r["attributes"] for r in d.get("data", [])]
        cur = (d.get("meta") or {}).get("next_cursor")
        if not cur: return out, 200, True
    return out, 200, False

def load_reg():
    reg = {}
    if os.path.exists(REG):
        for r in csv.DictReader(open(REG)): reg.setdefault(r["dev"], []).append(int(r["t0"]))
    return reg

def score():
    now = int(time.time())
    seen = set(open(SEEN).read().split()) if os.path.exists(SEEN) else set()
    cands = {}
    for dex in DEXES:
        st, d = get("/onchain/pools/megafilter", {"networks": "solana", "dexes": dex, "pool_created_hour_min": 1,
                    "pool_created_hour_max": 2, "sort": "pool_created_at_desc", "page": 1})
        for p in (d.get("data", []) if isinstance(d, dict) else []):
            if rid(p, "quote_token") in QUOTES and rid(p, "base_token") not in seen:
                cands.setdefault(rid(p, "base_token"), dex)

    def one(item):
        mint, dex = item
        st, pools = get(f"{S}/tokens/{mint}/pools", {"page": 1})
        prow = pools.get("data", []) if isinstance(pools, dict) else []
        if st != 200 or not prow: return {"mint": mint, "retry": True}
        t0 = min(ts(p["attributes"]["pool_created_at"]) for p in prow)
        launch_dex = rid(min(prow, key=lambda p: ts(p["attributes"]["pool_created_at"])), "dex")
        if not (now - 4 * 3600 <= t0 <= now - 1800): return {"mint": mint, "skip": "launch outside window"}
        tr, tst, complete = trades_window(mint, t0, t0 + 1800)
        if tst != 200: return {"mint": mint, "retry": True}
        _, info = get(f"{S}/tokens/{mint}/info")
        attrs = (info.get("data") or {}).get("attributes", {}) if isinstance(info, dict) else {}
        dev = attrs.get("developer_address")
        return {"mint": mint, "t0": t0, "found_on": dex, "launch_dex": launch_dex, "dev": dev,
                "complete": complete, "f": compute(t0, tr, dev)}

    with ThreadPoolExecutor(6) as ex: res = list(ex.map(one, cands.items()))
    reg = load_reg()
    out_path = f"{F}/scores/{day(now)}.jsonl"; scored = unscored = 0
    os.makedirs(f"{F}/unscored", exist_ok=True)
    with open(SEEN, "a") as seen_f, open(REG, "a", newline="") as reg_f, open(out_path, "a") as out_f:
        rw = csv.writer(reg_f)
        if os.path.getsize(REG) == 0: rw.writerow(["dev", "t0", "mint"])
        for r in res:
            if r.get("retry"): continue
            seen_f.write(r["mint"] + "\n")
            if "f" not in r: continue
            f = r["f"]; f["dev_prior"] = dev_prior(reg, r["dev"], r["t0"])
            if r["dev"]:
                rw.writerow([r["dev"], r["t0"], r["mint"]]); reg.setdefault(r["dev"], []).append(r["t0"])
            if not f["real_launch"]: continue
            if not r["complete"]:   # the model was tested on complete windows only: never score a partial read
                with open(f"{F}/unscored/{day(now)}.jsonl", "a") as uf:
                    uf.write(json.dumps({"mint": r["mint"], "t0": r["t0"], "at": now, "reason": "first 30 minutes too busy to read in full",
                                         "trades_read": f["n_trades"]}) + "\n")
                unscored += 1; continue
            p, pb = frozen_score(f), volume_score(f["vol_usd"])
            out_f.write(json.dumps({"mint": r["mint"], "t0": r["t0"], "scored_at": now, "launch_dex": r["launch_dex"],
                "found_on": r["found_on"], "features": {k: f[k] for k in MODEL_FEATS}, "n_trades": f["n_trades"],
                "n_wallets": f["n_wallets"], "trades_complete": r["complete"], "score": round(p, 6),
                "vol_score": round(pb, 6), "model": f"prereg-{PREREG}", "model_sha": MODEL_SHA[:16]}) + "\n")
            scored += 1
    print(f"score: {len(cands)} candidates | {scored} real launches scored -> {out_path} | {unscored} too busy to read in full | "
          f"{sum(1 for r in res if r.get('retry'))} to retry next hour")

def grade(limit=1500):
    now = int(time.time())
    done = {g["mint"] for g in jl(GRADES)}
    todo = [r for f in sorted(glob.glob(f"{F}/scores/*.jsonl")) for r in jl(f)
            if r["mint"] not in done and r["t0"] + 48 * 3600 <= now][:limit]

    def one(r):
        st, d = get(f"{S}/tokens/{r['mint']}/trades/range", {"from": r["t0"] + 86400, "to": r["t0"] + 172800, "per_page": 300})
        if st != 200: return None
        a = [x["attributes"] for x in d.get("data", [])]
        n, w = len(a), len({x["tx_from_address"] for x in a})
        # One page of 300 trades, as in the study (study/strict.py). The cap cannot flip the outcome: 10 trades from
        # 5 wallets already counts as still trading. d2_capped marks the page being full, so counts are lower bounds.
        return {"mint": r["mint"], "t0": r["t0"], "d2_trades": n, "d2_wallets": w,
                "alive_24h_strict": int(n >= 10 and w >= 5), "graded_at": now, "d2_capped": int(n >= 300)}

    with ThreadPoolExecutor(6) as ex: res = [x for x in ex.map(one, todo) if x]
    with open(GRADES, "a") as g:
        for x in res: g.write(json.dumps(x) + "\n")
    print(f"grade: {len(res)} newly graded of {len(todo)} due")
    calibration()

OFFICIAL_FROM = 1796515200   # 2026-12-06 00:00 UTC: 5 December was announced as a warm-up day before any launch was graded

def official(r):
    """The forward test's headline population, as stated before the first grade (7 December): launched from 6 December,
    and read in full (partial reads are not scored since the 5 December 20:25 UTC fix; 28 earlier ones are kept but excluded)."""
    return r["t0"] >= OFFICIAL_FROM and bool(r.get("trades_complete"))

def calibration():
    grades = {g["mint"]: g["alive_24h_strict"] for g in jl(GRADES)}
    scored = [r for f in sorted(glob.glob(f"{F}/scores/*.jsonl")) for r in jl(f)]
    graded = [r for r in scored if r["mint"] in grades]
    rows = [r for r in graded if official(r)]
    out = {"updated_at": int(time.time()), "graded": len(rows), "model": f"prereg-{PREREG}",
           "population": "launched from 2026-12-06 00:00 UTC, complete first-30-minute reads",
           "excluded": {"warm_up_5_dec": sum(1 for r in graded if r["t0"] < OFFICIAL_FROM),
                        "partial_reads": sum(1 for r in graded if not r.get("trades_complete"))},
           "outcome": "alive_24h_strict: >= 10 trades from >= 5 wallets during day 2", "source": "Data by Coingecko API"}
    off = [r for r in scored if official(r)]
    out["predictions"] = {"made": len(scored), "official": len(off), "matured": len(rows), "waiting": len(off) - len(rows)}
    # Is it holding up? Model against volume, one launch day at a time (UTC), for days with at least 3 launches still trading.
    days = {}
    for r in rows: days.setdefault(time.strftime("%Y-%m-%d", time.gmtime(r["t0"])), []).append(r)
    out["by_day"] = []
    for d in sorted(days):
        yd = np.array([grades[r["mint"]] for r in days[d]])
        if yd.sum() >= 3 and yd.sum() < len(yd):
            out["by_day"].append({"day": d, "graded": len(yd), "still_trading": int(yd.sum()),
                                  "auc_model": round(roc_auc_score(yd, [r["score"] for r in days[d]]), 3),
                                  "auc_volume": round(roc_auc_score(yd, [r["vol_score"] for r in days[d]]), 3)})
    ya = np.array([grades[r["mint"]] for r in graded])
    if 0 < ya.sum() < len(ya):   # every graded record, warm-up and partial reads included, shown beside the headline
        out["all_graded"] = {"graded": len(graded), "auc_model": round(roc_auc_score(ya, [r["score"] for r in graded]), 3),
                             "auc_volume": round(roc_auc_score(ya, [r["vol_score"] for r in graded]), 3)}
    y = np.array([grades[r["mint"]] for r in rows])
    if len(rows) >= 30 and 0 < y.sum() < len(y):
        pm = np.array([r["score"] for r in rows]); pb = np.array([r["vol_score"] for r in rows])
        rng = np.random.default_rng(7); lifts = []
        for _ in range(1000):
            i = rng.integers(0, len(y), len(y))
            if 0 < y[i].sum() < len(i): lifts.append(roc_auc_score(y[i], pm[i]) - roc_auc_score(y[i], pb[i]))
        am, ab = roc_auc_score(y, pm), roc_auc_score(y, pb)
        out.update({"base_rate": round(float(y.mean()), 3), "auc_model": round(am, 3), "auc_volume": round(ab, 3),
                    "lift": round(am - ab, 3), "lift_95": [round(float(x), 3) for x in np.percentile(lifts, [2.5, 97.5])],
                    "buckets": [{"bucket": f"{int(a*100)}-{int(a*100)+20}%", "n": int(k.sum()),
                                 "predicted": round(float(pm[k].mean()), 3), "actual": round(float(y[k].mean()), 3)}
                                for a in (0, .2, .4, .6, .8)
                                for k in [((pm >= a) & (pm < a + .2)) if a < .8 else (pm >= .8)] if k.sum()]})
    # Still trading on day 2, by the venue each launch started on (a launchpad survival view). Venues with 10+ graded launches.
    by = {}
    for r in rows: by.setdefault(r.get("launch_dex") or "unknown", []).append(r)
    out["by_launchpad"] = sorted(({"launchpad": k, "n": len(v), "still_trading": round(sum(grades[x["mint"]] for x in v) / len(v), 3),
                                   "mean_score": round(sum(x["score"] for x in v) / len(v), 3)}
                                  for k, v in by.items() if len(v) >= 10), key=lambda d: -d["n"])
    # Live day-2 rate by launchpad group and score band, headline population (what each launch page shows beside the study's rate).
    live = {}
    for r in rows:
        v = r.get("launch_dex") if r.get("launch_dex") in ("pump-fun", "pumpswap") else "other"
        b = "60+" if r["score"] >= 0.6 else "40-60" if r["score"] >= 0.4 else "0-40"
        for key in (f"{v}|{b}", f"all|{b}"):
            c = live.setdefault(key, {"n": 0, "alive": 0}); c["n"] += 1; c["alive"] += grades[r["mint"]]
    out["live_rates"] = live
    json.dump(out, open(CALIB, "w"), indent=1)
    try:   # Model B's live test status for the site; it never stops the forward run
        import model_b_live; model_b_live.status()
    except Exception as e: print(f"model_b_live: skipped ({e})")
    print(f"calibration: {len(rows)} graded" + (f" | model {out['auc_model']} vs volume {out['auc_volume']}" if "auc_model" in out else ""))

def merkle(recs):
    """Merkle root of a day's score records. Leaf v2 commits everything grading and checking depend on:
    the launch time (it sets the day-2 window), the dex, completeness, the model and its file, the features."""
    if len({r["mint"] for r in recs}) != len(recs): raise SystemExit(f"root {date}: duplicate mint in the scores file; refusing to commit a root")
    fh = lambda r: hashlib.sha256(json.dumps(r["features"], sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    leaf = lambda r: hashlib.sha256((f"{r['mint']}|{r['t0']}|{r.get('launch_dex', '')}|{r['score']:.6f}|{r['vol_score']:.6f}|{r['scored_at']}|"
                                     f"{int(bool(r.get('trades_complete', True)))}|{r['model']}|{r.get('model_sha', '')}|{fh(r)}").encode()).hexdigest()
    level = [bytes.fromhex(h) for h in sorted(leaf(r) for r in recs)]
    if not level: level = [hashlib.sha256(b"").digest()]
    while len(level) > 1:   # an odd last node is promoted unchanged
        nxt = [hashlib.sha256(level[i] + level[i + 1]).digest() for i in range(0, len(level) - 1, 2)]
        if len(level) % 2: nxt.append(level[-1])
        level = nxt
    return level[0].hex(), sorted(leaf(r) for r in recs)

def root(date):
    recs = jl(f"{F}/scores/{date}.jsonl")
    if len({r["mint"] for r in recs}) != len(recs): raise SystemExit(f"root {date}: duplicate mint in the scores file; refusing to commit a root")
    rt, leaves = merkle(recs)
    out = {"date": date, "count": len(recs), "root": rt, "formula_commit": PREREG,
           "report_card_hash": hashlib.sha256(open("data/study/report_card.json", "rb").read()).hexdigest(),
           "leaf_version": 2,
           "leaf_rule": "sha256('mint|t0|launch_dex|score:.6f|vol_score:.6f|scored_at|trades_complete 0/1|model|model_sha|sha256(features as JSON, sorted keys, compact)'); leaves sorted; pairs hashed with sha256; an odd last node is promoted unchanged",
           "leaves": leaves}
    json.dump(out, open(f"{F}/roots/{date}.json", "w"), indent=1)
    print(f"root {date}: {len(recs)} scores -> {out['root']}")

def verify(date):
    """Recompute a day's root from the committed scores and compare it with the committed root file."""
    rt, _ = merkle(jl(f"{F}/scores/{date}.jsonl"))
    f = json.load(open(f"{F}/roots/{date}.json"))
    ok = rt == f["root"]
    print(f"{date}: recomputed {rt}\n{'':12}committed  {f['root']}\n{'':12}{'MATCH' if ok else 'MISMATCH'} | attestation {f.get('attestation', 'not yet attested')}")
    if not ok: sys.exit(1)

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "score": score()
    elif cmd == "grade": grade()
    elif cmd == "root": root(sys.argv[2])
    elif cmd == "verify": verify(sys.argv[2])
    else: print(__doc__)
