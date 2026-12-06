import csv, math, random
random.seed(7)
FEATS = ["n_trades", "n_wallets", "buy_share", "vol_usd", "top_buyer_share",
         "decay", "ret_30m", "dev_sold_30m", "graduated_30m"]
LOG = {"n_trades", "n_wallets", "vol_usd"}

def val(r, k):
    v = float(r[k])
    if k in LOG: return math.log1p(max(v, 0))
    if k == "ret_30m": return math.log1p(min(max(v, -0.99), 50))
    if k == "decay": return math.log1p(min(v, 50))
    return v

def auc(s, y):
    pairs = sorted(zip(s, y)); n1 = sum(y); n0 = len(y) - n1
    if not n1 or not n0: return float("nan")
    rs, i = 0.0, 0
    while i < len(pairs):
        j = i
        while j < len(pairs) and pairs[j][0] == pairs[i][0]: j += 1
        rs += (i + 1 + j) / 2 * sum(l for _, l in pairs[i:j]); i = j
    return (rs - n1 * (n1 + 1) / 2) / (n1 * n0)

def boot(fn, n, reps=500):
    out = []
    for _ in range(reps):
        v = fn([random.randrange(n) for _ in range(n)])
        if v == v: out.append(v)
    out.sort(); return out[int(0.025 * len(out))], out[int(0.975 * len(out)) - 1]

def pred(w, x):
    z = w[0] + sum(a * b for a, b in zip(w[1:], x))
    return 1 / (1 + math.exp(-max(-30, min(30, z))))

def fit(X, Y, l2=0.01, lr=0.3, it=600):
    w = [0.0] * (len(X[0]) + 1); n = len(X)
    for _ in range(it):
        g = [0.0] * len(w)
        for x, yv in zip(X, Y):
            e = pred(w, x) - yv; g[0] += e
            for k, a in enumerate(x): g[k + 1] += e * a
        w = [w[0] - lr * g[0] / n] + [wk - lr * (gk / n + l2 * wk) for wk, gk in zip(w[1:], g[1:])]
    return w

