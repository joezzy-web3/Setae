# Setae pre-registration 3: Model B, rug risk

Written and frozen on 2026-12-09, before any launch in its test window existed.
The git commit that adds this file, `model_b.json` (the frozen weights), `model_b.py` (the scorer) and
`study/model_b_check.py` (the check) is the proof of timing. Nothing below changes after it.
v1 (`prereg-795771c`) is not touched: Model B answers a different question.

## The question
Will this launch's liquidity be pulled, or its developer or linked wallets sell, within 48 hours?
(v1 asks whether it will still be traded on day 2. Most launches fade without a rug; rugs are a separate risk.)

## Inputs: only what is already committed on Solana
The launchpad, the frozen v1 score, whether the read was complete, and the 10 first-30-minute signals,
all part of each launch's leaf in the daily Merkle root attested on Solana devnet (the signals through their hash).
So every Model B score in the test can be recomputed from the attested record plus the weights frozen here.

## How it was built
- Data: every launch in the forward record whose 48-hour watch had ended when it was trained
  (1,431 launches from 5–7 December, 109 rugs). Outcome: any watcher incident during the watch.
- Model: logistic regression on standardized inputs, C = 0.3.
- Chosen on a time split (first 60% of launches to fit, the later 40% to check), where it ranked rugs at
  AUC 0.85 against 0.70 for the launchpad alone, and at 0.96 within PumpSwap launches. These are development
  numbers and prove nothing on their own; the test below does.
- Inside the training data the largest weight is the v1 score itself: launches that look strongest at minute 30
  are the ones most likely to be rugged. A pool with money in it is a pool worth pulling.

## Test set
- Launches in the hourly forward record with launch time `t0` from **2026-12-09 12:00 UTC** (1796817600)
  up to, not including, **2026-12-13 00:00 UTC** (1797120000). All of them start after this freeze.
- Outcome: a watcher incident (`liquidity_pulled`, `dev_sold`, `linked_sold`) in `data/watch/incidents.jsonl`
  no later than `t0` + 48 hours. Every watch in the test ends by 2026-12-15 00:00 UTC.
- Baseline: the launchpad alone, scored as its rug rate in the training data (stored in `model_b.json`).

## Hypotheses and pass rules (decided now)
**H1 (primary).** Model B ranks rugs better than the launchpad alone.
Passes if both hold: Model B's AUC minus the baseline's AUC is at least 0.05, and the lower end of its
95% bootstrap range (2,000 resamples of the test launches, seed 0) is above zero.

**H2 (secondary).** Within PumpSwap launches, Model B's AUC is at least 0.70.

**Inconclusive** if the test set holds fewer than 30 rugs.

## Reported, not pass rules
- **Early look at 6 hours.** The same comparison with the outcome cut at `t0` + 6 hours, when about 96% of rugs
  in the training data had happened (63% within 2 hours). It is available about a day after each launch, so it shows
  from 10 December whether Model B is working; the pass rule above stays on the full 48 hours.
- **Timing.** From this commit the watcher also records when each launch's first liquidity pull happened on chain
  (`first_removal_at`), not only when it noticed it. The check reports how many test pulls came after minute 30,
  the end of the window Model B reads. Setae's hourly scan scores launches 1 to 2 hours after they start, so many
  pulls land before the score is published; reading a launch on the site at minute 30 is the way ahead of them.

## Kill rule
If H1 fails or is inconclusive, Model B is **not shipped**: it is taken off launch pages and out of the guard,
and the failed result is published as it came out. Until the result is in, anything showing Model B says it is on trial.

## Check it
`python3 study/model_b_check.py` (prints "not final yet" until every watch in the test window has ended).
