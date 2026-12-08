"""Checks pre-registration 2 (prereg_venue.md). Frozen with it: run from the repo root, change nothing."""
import glob, json
from math import comb

T_FROM, T_TO, CUT = 1796601600, 1797120000, 0.60   # 2026-12-07 00:00 UTC to 2026-12-13 00:00 UTC; score 60%+

jl = lambda p: [json.loads(l) for l in open(p) if l.strip()]
grades = {g["mint"]: g["alive_24h_strict"] for g in jl("data/forward/grades.jsonl")}
rows = [r for f in sorted(glob.glob("data/forward/scores/*.jsonl")) for r in jl(f)
        if T_FROM <= r["t0"] < T_TO and r.get("trades_complete") and r["score"] >= CUT and r["mint"] in grades]

def group(dex):
    g = [grades[r["mint"]] for r in rows if r.get("launch_dex") == dex]
    return sum(g), len(g)

def fisher_one_sided(a, n1, b, n2):
    """P(first group has >= a survivors) given the margins, hypergeometric."""
    k, n = a + b, n1 + n2
    return sum(comb(n1, x) * comb(n2, k - x) for x in range(a, min(n1, k) + 1)) / comb(n, k)

a, n1 = group("pump-fun"); b, n2 = group("pumpswap")
due = sum(1 for f in glob.glob("data/forward/scores/*.jsonl") for r in jl(f) if T_FROM <= r["t0"] < T_TO
          and r.get("trades_complete") and r["score"] >= CUT and r.get("launch_dex") in ("pump-fun", "pumpswap"))
print(f"test set graded so far: pump.fun {a} of {n1} still trading, PumpSwap {b} of {n2} (of {due} due by 2026-12-15)")
if n1 < 15 or n2 < 15:
    print("result: inconclusive so far (needs 15+ graded in each group)"); raise SystemExit
r1, r2, p = a / n1, b / n2, fisher_one_sided(a, n1, b, n2)
h1 = (r1 - r2) >= 0.15 and p < 0.01
print(f"H1: pump.fun {r1:.1%} vs PumpSwap {r2:.1%}, difference {100 * (r1 - r2):.1f} points, Fisher one-sided p = {p:.2g} -> {'PASS' if h1 else 'FAIL'}")
print(f"H2: PumpSwap {r2:.1%} still trading (rule: at most 5%) -> {'PASS' if r2 <= 0.05 else 'FAIL'}")
