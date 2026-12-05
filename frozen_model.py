"""The frozen, pre-registered model, loaded from its exported trees (web/model.json) instead of being
retrained. The website scores with the same file (web/lib/score.mjs), so the forward test, the site and
the study use identical weights. Any change to the file changes MODEL_SHA, which every score records."""
import hashlib, json, math

PATH = "web/model.json"
_raw = open(PATH, "rb").read()
MODEL = json.loads(_raw)
MODEL_SHA = hashlib.sha256(_raw).hexdigest()
sigmoid = lambda z: 1 / (1 + math.exp(-z))

def transform(name, x):
    x = float(x)
    if name in MODEL["log_features"]: return math.log1p(max(x, 0.0))
    if name == "decay": return math.log1p(min(x, MODEL["decay_cap"]))
    return x

def score(features):
    x = [transform(k, features[k]) for k in MODEL["features"]]
    raw = MODEL["baseline_raw"]
    for t in MODEL["trees"]:
        i = 0
        while not t["leaf"][i]:
            v = x[t["feature"][i]]
            i = (t["left"][i] if t["missing_left"][i] else t["right"][i]) if math.isnan(v) else (t["left"][i] if v <= t["threshold"][i] else t["right"][i])
        raw += t["value"][i]
    return sigmoid(raw)

def volume_score(vol_usd):
    b = MODEL["volume_baseline"]
    return sigmoid(b["intercept"] + b["coef"] * ((math.log1p(max(float(vol_usd), 0.0)) - b["mean"]) / b["scale"]))
