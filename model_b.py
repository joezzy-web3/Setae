"""Setae Model B: rug risk. Will this launch's liquidity be pulled, or its developer or linked wallets sell, within 48 hours?

Reads only what each attested forward leaf already commits (launchpad, the frozen v1 score, and the 10 first-30-minute
signals whose hash is in the leaf), so every Model B score can be recomputed from the Solana-attested record.
Weights live in model_b.json; this file only applies them. Pure Python, no extra packages.
"""
import json, math, os

VENUES = ["pumpswap", "pump-fun", "meteora-damm-v2", "meteora-dbc"]   # anything else is "other"
NAMES = ["venue_pumpswap", "venue_pump-fun", "venue_meteora-damm-v2", "venue_meteora-dbc", "venue_other",
         "log_vol_usd", "buy_share", "decay", "fresh_late", "net_flow", "log_seller_buyer_ratio",
         "log_median_trade_usd", "log_max_block_buyers", "dev_sell_ratio", "log_dev_prior", "trades_complete", "v1_score"]
_W = None

def venue(r):
    return r["launch_dex"] if r.get("launch_dex") in VENUES else "other"

def vec(r):
    f = r["features"]; l = math.log1p
    return [1.0 * (venue(r) == v) for v in VENUES] + [1.0 * (venue(r) == "other"),
            l(f["vol_usd"]), f["buy_share"], f["decay"], f["fresh_late"], f["net_flow"], l(f["seller_buyer_ratio"]),
            l(f["median_trade_usd"]), l(f["max_block_buyers"]), f["dev_sell_ratio"], l(f["dev_prior"]),
            1.0 * bool(r["trades_complete"]), r["score"]]

def weights():
    global _W
    if _W is None:
        _W = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "model_b.json")))
    return _W

def rug_risk(r):
    """Probability-like rug risk in 0..1 for one forward record."""
    w = weights()
    z = w["intercept"] + sum(c * (x - m) / s for c, x, m, s in zip(w["coef"], vec(r), w["mean"], w["scale"]))
    return 1 / (1 + math.exp(-z))

def venue_baseline(r):
    """The test's baseline: the training-set rug rate of the launch's launchpad alone."""
    return weights()["venue_rates"][venue(r)]
