from stats import *

import sys
rows = [r for r in csv.DictReader(open(sys.argv[1] if len(sys.argv) > 1 else "data/study/tokens.csv")) if r["qualified"] == "1"]
rows.sort(key=lambda r: -float(r["age_d"]))
cut = int(len(rows) * 2 / 3); train, test = rows[:cut], rows[cut:]
print(f"real launches: {len(rows)} | learn on oldest {len(train)} (age {train[-1]['age_d']}-{train[0]['age_d']}d) "
      f"| check on newest {len(test)} (age {test[-1]['age_d']}-{test[0]['age_d']}d)\n")
mu = {k: sum(val(r, k) for r in train) / len(train) for k in FEATS}
sd = {k: (sum((val(r, k) - mu[k]) ** 2 for r in train) / len(train)) ** 0.5 or 1 for k in FEATS}
Z = lambda r, ks: [(val(r, k) - mu[k]) / sd[k] for k in ks]

for target in (sys.argv[2:] or ["alive_24h", "alive_7d"]):
    ytr = [int(r[target]) for r in train]; yte = [int(r[target]) for r in test]
    print(f"===== outcome: {target} | base rate on learn days {100 * sum(ytr) / len(ytr):.0f}% =====")
    print("single signals, AUC on the NEW days (0.50 = coin flip):")
    for k in FEATS:
        sign = 1 if auc([val(r, k) for r in train], ytr) >= 0.5 else -1
        s = [sign * val(r, k) for r in test]
        lo, hi = boot(lambda idx: auc([s[i] for i in idx], [yte[i] for i in idx]), len(test))
        print(f"  {k:16} {auc(s, yte):.3f}  [{lo:.3f}-{hi:.3f}]  {'higher=better' if sign > 0 else 'higher=worse'}")
    bw = fit([Z(r, ["vol_usd"]) for r in train], ytr); fw = fit([Z(r, FEATS) for r in train], ytr)
    pb = [pred(bw, Z(r, ["vol_usd"])) for r in test]; pf = [pred(fw, Z(r, FEATS)) for r in test]
    a_b, a_f = auc(pb, yte), auc(pf, yte)
    lo, hi = boot(lambda idx: auc([pf[i] for i in idx], [yte[i] for i in idx])
                  - auc([pb[i] for i in idx], [yte[i] for i in idx]), len(test), 1000)
    brier = lambda p: sum((a - b) ** 2 for a, b in zip(p, yte)) / len(yte)
    print(f"\n  baseline (volume only) AUC {a_b:.3f} | combined AUC {a_f:.3f} | lift {a_f - a_b:+.3f} [{lo:+.3f} to {hi:+.3f}]")
    print(f"  Brier (lower=better): base rate {brier([sum(ytr) / len(ytr)] * len(yte)):.3f} | volume {brier(pb):.3f} | combined {brier(pf):.3f}")
    print("  VERDICT:", "PASS - combined beats volume on new days" if lo > 0 else "FAIL - no proven lift; present as evidence study")
    print("  weights:", ", ".join(f"{k} {w:+.2f}" for k, w in zip(FEATS, fw[1:])))
    print("  calibration on new days:")
    for a in [0, .2, .4, .6, .8]:
        b = [(p, yv) for p, yv in zip(pf, yte) if a <= p < a + .2 or (a == .8 and p >= 1)]
        if b: print(f"    said {int(a * 100):2}-{int(a * 100) + 20}%: predicted {100 * sum(p for p, _ in b) / len(b):3.0f}% "
                    f"| actual {100 * sum(y for _, y in b) / len(b):3.0f}% | n={len(b)}")
    print()
