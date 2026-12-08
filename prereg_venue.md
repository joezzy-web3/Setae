# Setae pre-registration 2: does the launchpad matter at the same score?

Written on 2026-12-08 (about 12:00 UTC), **before any launch from 7 December onwards was graded**.
The git commit that adds this file, and `study/venue_check.py` beside it, is the proof of timing.
Nothing below changes after it. The frozen model (`prereg-795771c`) is not touched.

## Where the idea came from (exploration, already seen)
Launches that started on 5 and 6 December (UTC), 783 graded by 2026-12-08 11:03 UTC.
Among launches the frozen model scored 60% or more (complete reads only, as in the test below),
the share still trading on day 2 was:

| Launchpad | Still trading on day 2 |
|---|---|
| pump.fun | 10 of 21 |
| PumpSwap | 0 of 80 |
| all other venues | 2 of 63 |

(Counting the 28 early partial reads too: 11 of 22, 0 of 91, 2 of 67.)

This split was found after looking at the data, so on its own it is exploratory.
The test below uses only launches it has never seen.

## Why it might be real
On pump.fun a launch starts on a bonding curve that the creator cannot pull.
On PumpSwap the creator usually funds the pool and can take it out at any time.
The frozen model reads trading in the first 30 minutes; it cannot see who owns the pool.

## Test set
- Launches in the hourly forward record (`data/forward/scores/`) with launch time `t0`
  from **2026-12-07 00:00 UTC** (1796601600) up to, not including, **2026-12-13 00:00 UTC** (1797120000).
  The last of them are graded by 2026-12-15 00:00 UTC.
- Only complete reads (`trades_complete` true), the population the model was tested on.
- Launchpad = `launch_dex` as recorded at score time (part of each attested leaf, so it cannot change later).
- Outcome = `alive_24h_strict` from `data/forward/grades.jsonl` (10+ trades from 5+ wallets during day 2), unchanged.

## Hypotheses and pass rules (one-sided, decided now)
**H1 (primary).** Among launches scored 60% or more, pump.fun launches keep trading on day 2 more often than PumpSwap launches.
Passes if both hold:
- the pump.fun rate minus the PumpSwap rate is at least 15 percentage points, and
- Fisher's exact test (one-sided, pump.fun higher) gives p < 0.01.

**H2 (secondary).** Among PumpSwap launches scored 60% or more, at most 5% keep trading on day 2.

**Inconclusive** if fewer than 15 pump.fun or fewer than 15 PumpSwap launches scored 60% or more are graded in the test set.

## What each result would mean
- H1 passes: the read card shows the live day-2 rate for the launch's own launchpad and score,
  and Setae v2 adds a rug-risk check (who owns the pool) beside the frozen score.
- H1 fails: the exploration split was noise; the read card keeps one rate for all venues.
- Either way the result is reported as it comes out: `python3 study/venue_check.py`.
