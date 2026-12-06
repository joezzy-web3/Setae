import csv, json, glob, os
from concurrent.futures import ThreadPoolExecutor
from cg import get
S = "/onchain/networks/solana"
rows = [r for r in csv.DictReader(open(os.environ.get("TP_TABLE", "data/study/tokens.csv"))) if r["qualified"] == "1"]
t0 = {}
for f in glob.glob(os.environ.get("TP_COHORT", "data/cohort2") + "/*.json"):
    r = json.load(open(f)); t0[r["mint"]] = r["t0"]

def window(mint, start):
    st, d = get(f"{S}/tokens/{mint}/trades/range", {"from": start, "to": start + 86400, "per_page": 300})
    if st != 200: return None
    a = [x["attributes"] for x in d.get("data", [])]
    return len(a), len({x["tx_from_address"] for x in a})

def one(r):
    m = r["mint"]; d2 = window(m, t0[m] + 86400); d8 = window(m, t0[m] + 7 * 86400)
    if d2 is None or d8 is None: return None
    return {**r, "d2_trades": d2[0], "d2_wallets": d2[1], "d8_trades": d8[0], "d8_wallets": d8[1],
            "alive_24h_strict": int(d2[0] >= 10 and d2[1] >= 5), "alive_7d_strict": int(d8[0] >= 10 and d8[1] >= 5)}

with ThreadPoolExecutor(6) as ex: out = [x for x in ex.map(one, rows) if x]
with open(os.environ.get("TP_STRICT", "data/study/tokens_strict.csv"), "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
if os.environ.get("TP_QUIET"): print(f"outcomes checked for {len(out)} launches"); raise SystemExit
agree = lambda a, b: 100 * sum(int(x[a]) == int(x[b]) for x in out) / len(out)
print(f"tokens checked: {len(out)}/{len(rows)}")
print(f"alive@24h: dollar rule {100*sum(int(x['alive_24h']) for x in out)/len(out):.0f}% | activity rule "
      f"{100*sum(x['alive_24h_strict'] for x in out)/len(out):.0f}% | agree {agree('alive_24h','alive_24h_strict'):.0f}%")
print(f"alive@7d:  dollar rule {100*sum(int(x['alive_7d']) for x in out)/len(out):.0f}% | activity rule "
      f"{100*sum(x['alive_7d_strict'] for x in out)/len(out):.0f}% | agree {agree('alive_7d','alive_7d_strict'):.0f}%")
