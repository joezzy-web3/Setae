import csv, json
from datetime import datetime
from cg import get
ts = lambda s: int(datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp())
rows = [r for r in csv.DictReader(open("data/study/tokens_v2.csv"))][:3]
for r in rows:
    info = json.load(open(f"data/cohort2/{r['mint']}.json"))
    dev, t0 = info["info"].get("developer_address"), info["t0"]
    if not dev: print("no dev address"); continue
    st, d = get(f"/onchain/networks/solana/wallets/{dev}/trades", {"per_page": 300})
    rows_ = d.get("data", []) if isinstance(d, dict) else []
    before = [x["attributes"] for x in rows_ if ts(x["attributes"]["block_timestamp"]) < t0]
    toks = {x["attributes"].get("to_token_address") for x in rows_} | {x["attributes"].get("from_token_address") for x in rows_}
    print(f"dev {dev[:6]}: status {st} | trades on page 1: {len(rows_)} | before this launch: {len(before)} "
          f"| distinct tokens touched: {len(toks)} | more pages: {bool((d.get('meta') or {}).get('next_cursor')) if isinstance(d, dict) else '?'}")
    if st != 200: print("  reply:", str(d)[:200])
    elif rows_: print("  fields:", sorted(rows_[0]["attributes"].keys()))
