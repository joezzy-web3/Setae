// Scores a launch with the frozen pre-registered model, exported from Python (study/tp_model.py export).
// Same transforms as study/modelsel.py v(), same trees, same sigmoid: parity is checked by web/parity.mjs.
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export function transform(model, name, x) {
  x = Number(x);
  if (model.log_features.includes(name)) return Math.log1p(Math.max(x, 0));
  if (name === "decay") return Math.log1p(Math.min(x, model.decay_cap));
  return x;
}

export function score(model, features) {
  const x = model.features.map((k) => transform(model, k, features[k]));
  let raw = model.baseline_raw;
  for (const t of model.trees) {
    let i = 0;
    while (!t.leaf[i]) {
      const v = x[t.feature[i]];
      i = Number.isNaN(v) ? (t.missing_left[i] ? t.left[i] : t.right[i]) : (v <= t.threshold[i] ? t.left[i] : t.right[i]);
    }
    raw += t.value[i];
  }
  return sigmoid(raw);
}

export function volumeScore(model, volUsd) {
  const b = model.volume_baseline;
  return sigmoid(b.intercept + b.coef * ((Math.log1p(Math.max(Number(volUsd), 0)) - b.mean) / b.scale));
}
