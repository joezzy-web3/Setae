# Setae v2: the plan, written before the data

Written on 2026-12-08, before the test data for it exists. v1 stays frozen and keeps running; nothing here changes `prereg-795771c`.

## One question per model, by design
v1 answers one question: **will this launch still be traded on day 2?** It reads the first 30 minutes of trading and nothing else.
That focus is what made it testable: one outcome, frozen before the fresh data, scored live and committed on Solana before each outcome existed.
Rug risk is a different question, so it gets its own model rather than being folded into v1.

## What the live test taught (forward record, first graded launches, 5–6 December)
1. **Live percentages differ from the study's.** Fewer live launches kept trading on day 2 than in the study, at every score, while higher scores still kept trading more often. More days of grades will show how far apart they settle.
2. **At the same score, the launchpad matters.** Among launches scored 60% or more, pump.fun launches kept trading 10 of 21 times; PumpSwap launches, where the creator usually funds the pool and can pull it, 0 of 80.
   v1 reads trading; it cannot see who owns the pool. This is exploratory, so it is being tested properly first: see [prereg_venue.md](../prereg_venue.md).
3. **Most launches fade rather than get rugged.** Of the first 821 launches whose 48-hour watch finished, 67 had a watcher incident, 54 of them PumpSwap launches. Fading and rugs are different questions, so they get different models.

## What already protects users today
- Every launch page shows the live day-2 rate for its own launchpad and score band beside the study's rate.
- The guard and the launch page warn when the creator owns the pool, and show how much of the supply the developer holds.
- The watcher follows each scored launch for 48 hours; its flags (liquidity pulled, developer or linked wallets selling) outrank any score and are posted on Solana and Telegram.

## v2, in two steps
**Model B (new, built and tested during the hackathon): rug risk.** Question: will the pool's liquidity be pulled, or the developer or linked wallets sell, within 48 hours of launch?
- Labels: the watcher's incidents, recorded with evidence for every launch in the forward record.
- Signals known at minute 30 only: the launchpad, the v1 trading signals, the developer's earlier launches and early selling.
- Done: built on launches whose 48-hour watch had finished, frozen with its own pre-registration on 9 December, scored live beside v1 (v1 untouched) on launches from 9 December 12:00 UTC to 13 December, graded when their watch ended. **Passed on 15 December:** 0.950 against 0.766 for the launchpad alone (171 rugs in 2,314 launches); inside PumpSwap 0.949.
- Pass rule, fixed before the test: it must rank rugs better than the launchpad alone, so it is not just relearning "PumpSwap is risky".

**Model A (after the hackathon): day-2 trading, retrained.** Same question and signals, trained on launches caught at hour 1 (the forward record itself), once weeks of grades give enough launches that kept trading. Until then, every launch page shows v1's study rate and the live rate side by side.

**Together:** the launch page and the guard show both answers. A high rug risk outranks a good trading score, the same way a watcher flag does today.

## Same process as v1
1. Build on launches up to a cut-off date only.
2. Freeze both models in a commit with a pre-registration: features, pass rules and test window, written before the test data exists.
3. Score later launches live, commit each day's scores on Solana, and grade them when their outcome is known.
4. Publish the result as it comes out, misses included.
