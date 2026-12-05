# Tailproof pre-registration: one-shot fresh test

Frozen on 2026-12-05 (about 14:00 UTC), **before any fresh data was collected**.
The git commit that adds this file is the proof of timing. Nothing below changes after it.

## Question
Do signals from a token's first 30 minutes beat plain trading volume at telling
which Solana launches are still actively traded on day 2?

## What was decided on the dev set only
- Dev set: 1,197 launches, 10-31 days old at collection (`data/cohort2`).
- An earlier single-split test showed no proven lift; see `report_card.json`.
- New signals were built (`features2.py`) and 8 candidates compared with time-based
  cross-validation (`modelsel.py`, 3 folds, older -> newer).
- Selection rule, written before results: highest mean lift among candidates that
  beat volume in every fold. Chosen: **"all but price" + boosted trees**
  (dev mean lift +0.136, worst fold +0.084). This is optimistic: it is the best of 8.

## Frozen model
- Features: vol_usd, buy_share, decay, fresh_late, net_flow, seller_buyer_ratio,
  median_trade_usd, max_block_buyers, dev_sell_ratio, dev_prior
  (transforms as in `modelsel.py: v()`).
- Model: HistGradientBoostingClassifier(max_depth=3, learning_rate=0.05, max_iter=200,
  min_samples_leaf=40, l2_regularization=1.0, random_state=7), trained on all 1,197 dev launches.
- Baseline: logistic regression (C=0.5) on log(1 + vol_usd), same training data.

## Fresh held-out set
- Launches 31-45 days before collection (`fresh_pipeline.sh`: megafilter pool age 744-1080 h,
  launch age 31-46 days), same exchanges, quote tokens and real-launch rule as the dev set.
- Any token also in the dev set is dropped.
- Built in quiet mode: no outcomes are printed before the test.

## Outcome and pass bar
- Primary: `alive_24h_strict` = at least 10 trades from at least 5 wallets during day 2.
- Metric: AUC of the model minus AUC of the volume baseline on the fresh set,
  95% range from 2,000 paired bootstrap draws (seed 7).
- **PASS if the lower end of that range is above 0. Otherwise FAIL.**
- Secondary, reported but not part of the verdict: the same test for `alive_7d_strict`,
  Brier scores, calibration table.

## Commitments
- `fresh_test.py` runs once and refuses to run again; its output is published as is.
- No feature, setting, threshold or window changes after the fresh data exists.
- Known limit: hourly OHLCV reaches back about 41 days, so the dollar rule is not used
  on the fresh set; the primary outcome uses trades only.
