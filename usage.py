"""Prints the CoinGecko API key's plan and how many calls are used and left this month (never the key itself)."""
from cg import get
st, d = get("/key")
if st != 200: print("usage: could not read /key, status", st); raise SystemExit(0)
keep = ("plan", "rate_limit_request_per_minute", "monthly_call_credit", "current_total_monthly_calls", "current_remaining_monthly_calls")
for k in keep: print(f"{k}: {d.get(k)}")
