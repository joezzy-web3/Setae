// What actually happened, on the pre-registered fresh test (1,232 launches), for each band of model score.
// The model is tested as a ranking; its raw number is a score, and these observed rates are what it means.
import fresh from "../data/fresh_result.json";
export function band(score) {
  const rows = fresh?.primary_24h?.calibration || [];
  const i = Math.min(rows.length - 1, Math.max(0, Math.floor(score * 5)));
  const b = rows[i];
  return b ? { bucket: b.bucket, actual: b.actual, n: b.n } : null;
}
