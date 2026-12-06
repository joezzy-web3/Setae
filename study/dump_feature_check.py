"""Dumps 80 real dev-set launches (trades + Python signals) so web/features_parity.mjs can check the JS port."""
import json, glob
from tp_features import compute
files = sorted(glob.glob("data/cohort2/*.json"))[:80]
out = []
for f in files:
    r = json.load(open(f)); dev = r["info"].get("developer_address")
    out.append({"t0": r["t0"], "dev": dev, "trades": r["trades_30m"], "python": compute(r["t0"], r["trades_30m"], dev)})
json.dump(out, open("web/features_check.json", "w"))
print(f"dumped {len(out)} launches -> web/features_check.json")
