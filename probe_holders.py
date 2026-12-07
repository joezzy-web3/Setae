"""One-off probe: what CoinGecko's holder endpoints return for a token (structure only, no key printed)."""
import json, sys
from cg import get
mint = sys.argv[1]
for path, params in ((f"/onchain/networks/solana/tokens/{mint}/top_holders", {}), (f"/onchain/networks/solana/tokens/{mint}/info", {})):
    st, d = get(path, params)
    print("==", path.split(mint)[1] or path, "status", st)
    if st == 200:
        a = (d.get("data") or {}).get("attributes", {})
        if "holders" in a: print("holders:", json.dumps(a["holders"])[:600])
        print("keys:", list(a)[:30])
        h = a.get("holders") if isinstance(a.get("holders"), list) else None
        if h: print("first rows:", json.dumps(h[:3])[:900], "| count", len(h))
    else:
        print(str(d)[:300])
