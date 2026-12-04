import json, glob, csv, collections
lab = {r["mint"]: r for r in csv.DictReader(open("data/study/tokens.csv"))}
g = collections.defaultdict(lambda: [0, 0, 0, 0])
for f in glob.glob("data/cohort2/*.json"):
    r = json.load(open(f)); x = lab.get(r["mint"])
    if not x or x["qualified"] != "1": continue
    age = (r["collected_at"] - r["t0"]) / 86400
    key = (r["found_on"], "in 10-30d" if 10 <= age <= 31 else ("older" if age > 31 else "younger"))
    g[key][0] += 1; g[key][1] += int(x["alive_24h"]); g[key][2] += int(x["alive_7d"])
for (src, win), (n, a24, a7, _) in sorted(g.items()):
    print(f"found on {src:16} launch {win:10} n={n:4} | alive@24h {100*a24/n:3.0f}% | alive@7d {100*a7/n:3.0f}%")
