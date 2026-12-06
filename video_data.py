"""Saves one launch's real price candles (1 minute, USD) for the demo video: python video_data.py <mint> [minutes]"""
import json, os, sys
from cg import get

S = "/onchain/networks/solana"
mint, minutes = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 120
t0 = None
for d in sorted(os.listdir("data/forward/scores")):
    for line in open(f"data/forward/scores/{d}"):
        if f'"mint": "{mint}"' in line: t0 = json.loads(line)["t0"]
if not t0: sys.exit("not in the forward test")
st, js = get(f"{S}/tokens/{mint}/ohlcv/minute", {"aggregate": 1, "limit": minutes + 10, "before_timestamp": t0 + minutes * 60,
                                                  "include_empty_intervals": "true", "currency": "usd"})
rows = ((js or {}).get("data") or {}).get("attributes", {}).get("ohlcv_list", []) if isinstance(js, dict) else []
rows = sorted(r for r in rows if r[0] >= t0 - 60)
os.makedirs("data/video", exist_ok=True)
json.dump({"mint": mint, "t0": t0, "source": "CoinGecko API onchain OHLCV, 1 minute, USD", "status": st,
           "candles": [[int(r[0]), *[float(x) for x in r[1:6]]] for r in rows]}, open(f"data/video/{mint}.json", "w"))
print("status", st, "candles", len(rows))
