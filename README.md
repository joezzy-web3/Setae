# Setae

**Setae discovers which Solana launch signals actually predict trading, proves its predictions before outcomes exist, and gives bots independently verifiable warnings when things go wrong.**

*Most launch checks were never tested. Setae tested them on 1,197 launches, pre-registered a model, passed a one-shot test on 1,232 fresh launches, and now grades itself in public every hour.*

**[Live site](https://setae.vercel.app)** · **[Read a launch](https://setae.vercel.app/read)** · **[The study](https://setae.vercel.app/study)** · **[Forward test](https://setae.vercel.app/forward)** · **[Watcher](https://setae.vercel.app/watch)** · **[Peg watch](https://setae.vercel.app/peg)** · **[Bots and MCP](https://setae.vercel.app/bots)** · [Pre-registration](prereg.md) · [Pre-registration check](data/study/PREREG_CHECK.md) · **[Demo video (2:46)](https://x.com/joezzyweb3/status/2131104228747718701)** · [Telegram alerts](https://t.me/setae_alerts) · [@joezzyweb3](https://x.com/joezzyweb3)

![forward-test](https://github.com/joezzy-web3/Setae/actions/workflows/forward.yml/badge.svg) ![Solana](https://img.shields.io/badge/Solana-devnet-9945FF) ![Data](https://img.shields.io/badge/data-CoinGecko%20API-8DC63F) ![Track](https://img.shields.io/badge/Long%20Tail-Analytics%2C%20Data%20%26%20Media-1F1810)

> **Judges: 3 minutes, no wallet, no install.**
> 1. Open the **[launch read for CLAUDIA](https://setae.vercel.app/token/6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW)**. A strong first 30 minutes: model score 88%, 219 wallets, $41,844 traded, buyers 57% of trades and activity still at 85% of its opening pace. Then 1.4 hours after launch the developer pulled **all $28,957 of liquidity in one transaction**. The watcher's flag sits above the score, with its alert on Solana.
> 2. Open the **[study](https://setae.vercel.app/study)** to see why it scored 88%. Of 11 popular launch signals, only two held up on every outcome, buy share and activity holding up, and CLAUDIA was strong on both; trade count and wallet count were coin flips, and the mint/freeze authority check was never even set on 1,197 launches. The score reads trading, not who can pull the pool, which is why the watcher runs for 48 hours after every score.
> 3. Ask the guard the same question a trading bot would, then check its answer on Solana without trusting this site:
>    ```bash
>    curl -s https://setae.vercel.app/api/guard/6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW
>    # "verdict": "block"
>    # "reasons": ["Flagged: liquidity pulled. ... A total of $28,957, representing 100% of the pool liquidity,
>    #              was removed in 1 transaction by the developer.", ...]
>    node sas/read_alert.mjs 6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW   # reads the alert from Solana by the mint alone
>    ```
>    For an alert still live during judging, try a launch from 15 December that Model B rated high-risk before its developer pulled $36,564 at hour 1.1 (alert live until 22 December): `node sas/read_alert.mjs AVWfVugDVyDsJ39AKEpMwJonk7Mmcv8zA4Y6UoZcfaYM`.
>    Alerts close after 7 days so the chain only holds live warnings; for CLAUDIA the [issuing transaction](https://explorer.solana.com/tx/x5PaoL7kNwbGj3HBZ1ZUdwuhWgArDzMDnwtfDCiGgyho8yzyovktYsxrpSJWpVbZ2tY3cnYWsuJYiAMVf9gALES?cluster=devnet) stays on chain for good.
> 4. Open the **[forward test](https://setae.vercel.app/forward)**: every score of the day is hashed into one Merkle root and attested on Solana devnet before any of those launches reaches day 2. Anyone can recompute it (`python forward.py verify <date>`) and read it back from the chain (`node sas/verify_root.mjs <date>`).

## In plain words

Every day thousands of tokens launch on Solana. Within hours most stop trading, and many are pulled by their own developer. Traders and their bots lean on launch checks: volume, number of buyers, holder spread, "is the mint authority revoked". **Nobody publishes whether those checks actually predict anything.**

Setae measured it. It took 1,197 real launches, recorded only what was visible in their first 30 minutes, and checked which of those signals told apart the launches still actively traded on day 2. Most popular checks failed. A model built from the signals that held up was **frozen in git before any fresh data existed**, then tested once on 1,232 launches it had never seen. It beat plain volume, with the whole 95% range above zero.

Then Setae went live:

1. **Every hour** it scores new launches with the frozen model, from their first 30 minutes only.
2. **Every day** it commits those scores to Solana as one Merkle root, before the outcomes exist. On day 2 each launch is graded in public, misses included.
3. **For 48 hours** it watches every scored launch for the developer selling, wallets linked to the developer selling, and liquidity being pulled. Each incident is written up from computed numbers and put on Solana as an alert any bot can read from the token's mint alone.
4. **For bots and AI agents**, a guard answers ok, caution or block, over a JSON API and an MCP server. ok means a stronger start than most launches and nothing flagged so far, never "safe" and never a chance of survival: the score ranks day-2 trading against other launches, most launches stop trading anyway, and the watcher keeps looking for 48 hours because a strong start can still be pulled.
5. **Beyond memecoins**, a peg and depth watch checks 32 stablecoins, tokenized stocks and real-world assets on Solana every 6 hours.

## Who it's for

| Who | What they get | Where |
|---|---|---|
| **A trader** looking at a new launch | A read of its first 30 minutes with the observed day-2 rate for that score, and any watcher flag (developer selling, linked wallets selling, liquidity pulled) shown above the score | [Read a launch](https://setae.vercel.app/read) |
| **A trading bot or AI agent** | One call that answers ok, caution or block with the reason, before it buys | `GET /api/guard/<mint>`, the [MCP server](https://setae.vercel.app/bots) |
| **Anyone holding a new launch** | A phone alert the moment Setae flags a token: liquidity pulled, developer or linked wallets selling | [t.me/setae_alerts](https://t.me/setae_alerts) |
| **A wallet, launchpad or aggregator** | Incident alerts on Solana that can be read from a token's mint alone, with no API and no trust in this site | `sas/` and the [watcher](https://setae.vercel.app/watch) |
| **Anyone who builds launch checks** | Which popular signals actually predicted day-2 trading, with confidence intervals, and a public record to compare their own checks against | [The study](https://setae.vercel.app/study), [`data/study/`](data/study/) |

## Judge summary

**Problem:** launch checks are opinions with weights nobody tested; bots act on them anyway.
**Insight:** of 11 popular first-30-minute signals, only buy share and activity holding up predicted day-2 trading on every outcome definition. A model of the signals that held up beat volume on fresh data: **AUC 0.843 vs 0.742, lift +0.101 (95% range +0.072 to +0.131)**.
**New finding from the live record:** at the same score, the launchpad matters. Among launches scored 60% or more on 5–6 December, pump.fun launches kept trading on day 2 10 of 21 times; PumpSwap launches, usually funded by their creator who can pull the pool, 0 of 80. It was found after looking, so it is [pre-registered](prereg_venue.md) and tested on later launches only, with the result due before 15 December. The guard and every launch page already flag a creator-funded pool.
**Proof:** [pre-registration](prereg.md) (commit `795771c`), the [fresh result](data/study/fresh_result.json), [daily roots](data/forward/roots/) attested on Solana devnet, every score and incident committed to this repository by the hourly workflow.
**Status:** live since 5 December 2026 (warm-up day); the official forward test counts from 6 December. Every part runs unattended on GitHub Actions and Vercel.

Built for the CoinGecko × Superteam **Long Tail** hackathon (1–15 December 2026), track **Analytics, Data & Media**. The repository's first commit is 4 December 2026; everything here was built during the hackathon ([timeline](#timeline)).

## What it looks like

[![The CLAUDIA launch: strong at minute 30, then the developer pulls every dollar of liquidity at minute 69](docs/demo.gif)](https://setae.vercel.app/token/6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW)

*From the demo video: the CLAUDIA launch on real 1-minute candles. It looked strong at minute 30; at minute 69 its developer removed all $28,957 of liquidity in one transaction.*

[![Setae home: the frozen model's fresh-test result, and the launches being watched inside the gecko's ring (red ones were flagged)](docs/screens/home.jpg)](https://setae.vercel.app)

| | |
|---|---|
| [![CLAUDIA: scored 88% at minute 30, then 100% of its liquidity pulled; the watcher's flag sits above the score](docs/screens/claudia.jpg)](https://setae.vercel.app/token/6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW) | [![Forward test: scores committed on Solana before the outcome exists](docs/screens/forward.jpg)](https://setae.vercel.app/forward) |
| **A launch read.** CLAUDIA looked strong at minute 30; the watcher's flag, its Solana alert and the creator-held liquidity warning come first. | **The forward test.** Each day's scores become one Merkle root on Solana before any of those launches reaches day 2. |

More screens of the [watcher](docs/screens/watch.jpg), the [peg and depth watch](docs/screens/peg.jpg) and the [bots page](docs/screens/bots.jpg) are in `docs/screens/`.

*Screens captured from the live site on 5 December 2026; every number in them comes from the data committed in this repository.*

---

## How the code meets the judging criteria

Each line names the file to open.

### How CoinGecko is used

Every page of the site, the token pages and every API and MCP answer carry the attribution "Data provided by [CoinGecko](https://www.coingecko.com)", following CoinGecko's [attribution guide](https://brand.coingecko.com/resources/attribution-guide).

CoinGecko's API is the only market data source for the study, the forward test, the watcher and the site. Every request carries the key in a header, server-side only (`cg.py`, `web/lib/cg.mjs`).

| Endpoint | What Setae uses it for | Code |
|---|---|---|
| `/onchain/pools/megafilter` | Finding launches by pool age, venue and quote token (study cohorts, the hourly forward test) | `study/collect2.py`, `forward.py` |
| `/onchain/networks/solana/tokens/{mint}/pools` | A token's first pool (launch time `t0`, launch venue), its liquidity, its name | `forward.py`, `watch.py`, `web/lib/launch.mjs` |
| `/onchain/networks/solana/tokens/{mint}/trades/range` | Every trade of the first 30 minutes (the signals), of day 2 (the outcome) and of each watched hour (developer and linked-wallet selling), anomalous trades flagged and dropped | `tp_features.py`, `forward.py`, `watch.py`, `web/lib/launch.mjs` |
| `/onchain/networks/solana/tokens/{mint}/info` | The developer wallet; mint and freeze authority (study) | `forward.py`, `web/lib/launch.mjs`, `study/label.py` |
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity removals on PumpSwap and Meteora DAMM v2 pools (the "liquidity pulled" rule) | `watch.py` |
| `/onchain/networks/solana/wallets/{wallet}/transfers` | Wallets the developer handed this token to (developer-linked selling) | `watch.py` |
| `/onchain/networks/solana/tokens/multi/{mints}` | Liquidity and prices of up to 30 tokens per call (fast liquidity flags, peg watch) | `fast.py`, `peg.py` |
| `/simple/price`, `/coins/{id}`, `/coins/markets`, `/coins/categories/list` | Market price of tokenized stocks and RWAs; finding the 32 peg-watch assets and their Solana addresses from CoinGecko's own categories | `peg.py` |
| `/onchain/.../tokens/{mint}/ohlcv/hour` | The dollar-volume outcome used as a sensitivity check in the study | `study/label.py` |

### How Solana is used

All records use the **Solana Attestation Service** (SAS) on devnet during the hackathon, issued by one public issuer key.

| What goes on Solana | Why it matters | Code |
|---|---|---|
| **Daily root** (schema `setae-daily-root`): the Merkle root of a UTC day's scores, the count, the pre-registration commit and the report card hash | Commits every prediction **before** its outcome exists; any later edit to a score, launch time or feature changes the root | `forward.py` (`merkle`, `root`), `sas/daily_root.mjs` |
| **Token status alert** (schema `setae-token-status`): `mint`, `alert`, the reason, the report hash; the attestation's nonce is the mint | Any bot can find a token's alert from its mint alone, with no API; an alert is closed (revoked) when it expires | `sas/status_sync.mjs`, `web/app/bots/page.jsx` |
| **Peg alerts**: off peg, price drift, liquidity drop for the 32 peg-watch assets | Same schema and lifecycle; closed after 3 clean readings | `peg.py`, `sas/status_sync.mjs` |
| **Mainnet reads** (public RPC): a selling wallet's first transaction | Finds wallets whose first SOL came from the developer, or from the developer's own funder | `watch.py` (`funder`) |
| **Jupiter quotes** (Solana DEX aggregator) | Executable sell price and depth for the peg watch; prices both ways for the paper-trading bots | `peg.py`, `fast.py` |

Public addresses (devnet): program `22zoJMtdu4tQc2PzL74ZUT7FrwgB1Udec8DdW4yw4BdG`, issuer `E2n6XEBLC9mkWH57DhzkuomfFzF8H3XWs9pb4hm5sMtZ`, credential `Db9LD3KESo9navJ4kxjE86Cihk6btfXZPGtoT9CNwKjC`, daily-root schema `9YSNwE3MHnpU7BZH7BnJ6A3SYMaRqGCro5idFJshppxq`, status schema `D46qYifW83tA5HPzPt3saq21XwcYgjSCnh6fRz4WG3kN` ([sas/addresses.json](sas/addresses.json)). The issue → read back → revoke cycle was proven on devnet ([sas/selftest.json](sas/selftest.json)).

### Originality and accuracy of insight

| Claim | Where it lives |
|---|---|
| Signals measured on real launches, with confidence intervals, under two outcome definitions | `study/test_signals.py`, `study/stats.py`, `study/report_card.py` → [`data/study/report_card.json`](data/study/report_card.json) |
| A kill rule fired: the first combined model did not beat volume once survival was measured by real trading, and we stopped instead of tuning | `study/report_card.py`, study page "What we did not claim" |
| Eight candidate models compared with time-based cross-validation, selection rule written first | `study/modelsel.py` → [`data/study/modelsel.json`](data/study/modelsel.json) |
| Pre-registration frozen before fresh data; one-shot test that refuses to run twice | [`prereg.md`](prereg.md), `study/fresh_test.py` → [`data/study/fresh_result.json`](data/study/fresh_result.json) |
| The same frozen trees score in Python and on the site; the live forward scores reproduce exactly | `frozen_model.py`, `web/model.json`, `web/lib/score.mjs`, `web/lib/features.mjs` |

### Execution

Everything runs unattended: an hourly forward test (`.github/workflows/forward.yml`), a fast lane every ~20 minutes (`fast.yml`), and a backup clock (`ticker.yml`) because GitHub's own cron is best-effort. Each run commits its data to this repository, so every number on the site has a public history.

---

## The study

| | |
|---|---|
| **Launches** | 1,197 Solana launches 10–31 days old at collection, found on pump.fun, PumpSwap and Meteora DAMM v2, paired with SOL or USDC |
| **Launch time `t0`** | The token's earliest pool |
| **Real launch** | At least 20 trades from at least 10 wallets in the first 30 minutes (anomalous trades dropped) |
| **Signals** | Only from trades in `[t0, t0 + 30 min]` |
| **Outcome (primary)** | Still actively traded on day 2: at least 10 trades from at least 5 wallets during hours 24–48 |
| **Outcome (sensitivity)** | Any hour with $100 or more of volume after the window; the 7-day version of both |
| **Validation** | Time-split held-out tests (older launches learn, newer launches check); AUC with bootstrap 95% ranges |

**The report card** ([study page](https://setae.vercel.app/study)):

| Signal | Verdict |
|---|---|
| Buy share (share of trades that were buys) | **Holds** on day 2 and day 8 |
| Activity holding up (trades in minutes 20–30 vs 0–10) | **Holds** on day 2 and day 8 |
| Volume, 30-minute price move, developer selling | Hold on day 2 only |
| Number of trades, number of wallets | **Coin flips** |
| Top buyer's share | Unstable: flips direction between outcome definitions |
| "Graduated" in 30 minutes | An artifact of the dollar outcome |
| Mint / freeze authority set | **Set on none of the 1,197 launches.** Launchpads like pump.fun revoke both when they create a token, so the check most rug checkers lead with cannot tell these launches apart; the risk sits in who controls the liquidity instead |

**The pre-registered model:** boosted trees (`HistGradientBoostingClassifier`, depth 3, 200 rounds) on ten signals: volume, buy share, activity holding up, new wallets late in the window, net flow, sellers per buyer, typical trade size, the largest crowd of buyers in one block, developer sell ratio, and the developer's earlier launches. Chosen by a rule written before the results: highest mean lift over volume among candidates that beat volume in every fold (dev mean lift +0.136, worst fold +0.084; optimistic, since it is the best of eight).

**The one-shot fresh test** (1,232 launches, collected only after the freeze, 31–46 days old at collection, none shared with the dev set):

| Outcome | Model AUC | Volume AUC | Lift (95% range) | Verdict |
|---|---|---|---|---|
| Day 2 (primary) | **0.843** | 0.742 | **+0.101** (+0.072 to +0.131) | **PASS** |
| Day 8 (secondary) | 0.739 | 0.667 | +0.071 (+0.029 to +0.111) | reported |

The model is read as a **score**, not a probability. On the fresh test, launches it scored 80–100% were still trading on day 2 **86%** of the time (367 launches); 40–60% only 34%. The site and the guard show that observed rate beside every score. The fresh cohort is older than the dev cohort, so it proves the model generalises to launches it never saw; the forward test supplies the truly future check.

**What these results show, and what they do not.**

- **They show** that, on launches it never saw, the frozen model ranks day-2 trading better than volume alone (AUC 0.843 against 0.742; 0.50 is a coin flip), and that its score bands match what happened (the 80–100% band kept trading 86% of the time).
- **The model predicts trading activity, not safety.** A launch can trade well for 30 minutes and still be pulled later, as CLAUDIA was at minute 69. That is why the watcher runs for 48 hours after each score and why its flags always come first: a guard answer of ok means "a stronger start than most launches and nothing flagged so far", never "safe". The score ranks launches against each other; live, even the top band kept trading on day 2 about one time in five, so it is not a probability of survival.
- **The fresh launches were older at collection** (31–46 days) than the dev launches. This shows the model generalises to unseen launches; the hourly forward test, committed on Solana before outcomes exist, is the check on truly future launches.
- **The study covers pump.fun, PumpSwap and Meteora DAMM v2 pools paired with SOL or USDC**, the venues the study covered. Scores are only shown for launches like these.
- **Volume scores 0.64 on the study page and 0.74 in the fresh test** because they are different samples: the study figure is volume alone on the newest of the 1,197 dev launches (10–15 days old at collection, held out from learning), the fresh figure is the 1,232 launches collected after the freeze. Both use the same trades-only day-2 outcome and the same measure (AUC). The pass rule compares model and volume on the same launches, so a sample where volume does better raises the bar the model had to clear.
- **The fresh test uses the trades-only outcome**, the definition the model was chosen on and the report card's Day 2 column. The dollar rule was not used on the fresh set because CoinGecko's hourly candles reach back about 41 days; the pre-registration says so before the data existed.
- **Dead launches are in the sample.** Launches were listed by pool age and most had died: about half were not traded on day 2 and three in four were not traded on day 8, in both the dev and fresh sets. Only launches with 20 trades from 10 wallets in their first 30 minutes count, the population the model is meant for.
- **The forward test checks the study's percentages, not just its ranking.** In the first graded live launches (5–6 December), fewer kept trading on day 2 than in the study, at every score; higher scores still kept trading more often. The model stays frozen, and every launch page shows the live rate for its own launchpad and score beside the study's, so a trader sees both. Live numbers update hourly on the [forward page](https://setae.vercel.app/forward).
- **Live, the model keeps beating volume, day after day.** On the forward test's headline population (4,948 graded launches from 6 December, full reads, snapshot of 15 December; 6,679 predictions sealed in all), the model ranks day-2 trading at AUC 0.774 against 0.631 for volume, lift +0.143, 95% range +0.086 to +0.197. Graded one launch day at a time, it is ahead of volume on **every one of the 7 complete days** (6–12 December); each day holds only 8 to 22 launches that kept trading, so the run of days is the evidence rather than any single day, and the strip will show any day it falls behind. The forward page shows the scoreboard and the day-by-day strip, updated hourly.
- **Clustered ranges, by design.** Launches from the same day or launchpad share conditions, so `study/forward_robust.py` also resamples whole groups ([result](data/forward/robust.json)): by launch day (8 days) +0.072 to +0.225, by launchpad × day (59 groups) +0.064 to +0.221, both above zero. Resampling the 10 launchpads alone gives −0.038 to +0.356, because most launches that kept trading come from one of them; inside it, pump.fun (64 still trading), the model leads volume 0.89 to 0.86. Inside PumpSwap, where only 14 of 1,726 kept trading, volume ranks better (0.79 to 0.73); there the launchpad itself is the warning, and Model B's rug risk carries the read. Groups that share days and launchpads are not independent evidence on their own, which is why the script reports all of them and recomputes from the live record.
- **The dev result (+0.136) is optimistic**, since it is the best of eight candidates; the fresh test (+0.101) is the number to quote.

## The forward test

Every hour (`forward.py score`): the newest pools on pump.fun, PumpSwap and Meteora DAMM v2 (about 20 per venue) paired with SOL or USDC, 1–2 hours old. A real launch is scored from its first 30 minutes by the frozen model loaded from `web/model.json`; each score records the model file's fingerprint (`model_sha`). A launch too busy to read in full is logged in `data/forward/unscored/`, never scored, because the model was only tested on complete windows.

Every day (first run after 00:00 UTC): `forward.py root` builds the Merkle root of the day's scores (leaf v2 commits the mint, launch time, venue, score, volume score, scoring time, completeness, model, model file and a hash of the features), and `sas/daily_root.mjs` attests it. It reads the chain first, so a retried run never creates a second record.

Grading (`forward.py grade`): when a launch's day 2 ends, the same activity rule as the study grades it (10 trades from 5 wallets during day 2, read from one page of up to 300 trades, as in the study). A full page cannot change the outcome, because 300 trades are already above the rule, but its counts are lower bounds: grades from 9 December mark it with `d2_capped`, and in earlier grades a `d2_trades` of 300 means the same (9 launches, all still trading). The day-2 counts are not shown on the site.

**Which launches count.** The headline numbers on the forward page, the daily Telegram scorecard, the launch pages' live rates and `study/forward_robust.py` all use one population (`forward.official`): launches from 6 December 00:00 UTC (5 December was announced as a warm-up before any launch was graded) with a full first-30-minute read. The 28 partial reads scored on 5 December before the rule "never score a partial read" (commit `8040dcd`, 5 December 20:25 UTC) stay in the record and the daily root, unchanged, and are excluded with the rest of the warm-up; the forward page shows the all-records figure beside the headline (1,564 graded: 0.747 against 0.656).

Calibration: `calibration.json` and the [forward page](https://setae.vercel.app/forward) show model AUC against volume and the observed rate per score band, misses included.

**Pre-registration 2: the launchpad at the same score** ([prereg_venue.md](prereg_venue.md), committed 8 December before any 7 December launch was graded). In the first graded launches, pump.fun launches scored 60% or more kept trading on day 2 10 of 21 times; PumpSwap launches at the same scores, 0 of 80. That split was found after looking, so it is tested on launches from 7 to 12 December only, with pass rules fixed in advance: `python3 study/venue_check.py`. **Result (15 December, all 530 test launches graded): passed.** pump.fun 35 of 98 still trading on day 2 (35.7%), PumpSwap 6 of 432 (1.4%), Fisher one-sided p = 1.4e-22. What comes next either way is in the [v2 plan](docs/v2_plan.md).

**Pre-registration 3: Model B, rug risk** ([prereg_model_b.md](prereg_model_b.md), frozen 9 December 08:05 UTC; test on launches from 9 December 12:00 UTC to 13 December). v1 reads trading; Model B asks whether the pool will be pulled, or the developer or linked wallets will sell, within 48 hours. It reads only what each attested leaf already commits, so every test score can be recomputed from the Solana record. Its largest weight is v1's own score: launches that look strongest at minute 30 are the ones most likely to be rugged, because a pool with money in it is worth pulling. It had to beat the launchpad alone by at least 0.05 AUC or come off the site (`python3 study/model_b_check.py`). **Result (15 December, all 2,314 test launches past their 48-hour watch, 171 rugs): passed.** Model B 0.950 against 0.766 for the launchpad alone, a difference of +0.183 (95% range +0.164 to +0.205); inside PumpSwap alone 0.949 (rule: at least 0.70); and every pull with an on-chain time (167 of 167) came after minute 30, when the read is out. From 15 December a high rug risk turns the guard's `ok` into `caution` (never `block`: one week of evidence can warn a bot, not stop it), and the launch pages, the live feed and the forward page show the passed result. During the test, Model B was shown and never used in a verdict; the paper bots' recorded trades are unchanged. Robustness, after an outside audit: during the test window each launch's last check came between hour 35 and hour 48, with later checks spaced out for pools holding less than the $1,000 pull threshold. Counting only rugs up to hour 34.8, a window every one of the 2,314 test launches was watched through (rebuilt from the committed watch history), gives the same result: 0.949 against 0.766, +0.183 (170 rugs; `python3 study/model_b_coverage.py`).

**Verify a day yourself.** On the [forward page](https://setae.vercel.app/forward#check), *Verify in my browser* downloads the day's scores from GitHub, rebuilds the root in the visitor's browser (`web/lib/rootcheck.mjs`, byte-for-byte the same leaves as `forward.py`), and reads the attestation from Solana devnet (`web/lib/chainroot.mjs`); Setae's server is not involved. A *Try tampering* button moves one launch's start time by a minute and shows the root change. From the command line:

```bash
python forward.py verify 2026-12-06      # recompute the root from data/forward/scores/2026-12-06.jsonl
node sas/verify_root.mjs 2026-12-06      # read the attestation back from Solana devnet (no key needed)
```

## The watcher

Every scored launch is watched from minute 30 to hour 48 (`watch.py`): every hour for the first 12 hours, when most pulls happen, then every 3 hours, and every 12 hours for launches with under $500 of pullable liquidity, up to the last scheduled check before hour 48 (between hour 35 and 48; see the Model B coverage check). From 16 December, checks follow the risk: about an hour in and again around hour 3, when 84% of the 628 recorded incidents were caught, then a final check that reads everything up to hour 48, so every launch's record runs the full 48 hours. In between, the hourly fast lane watches the liquidity of high-scoring launches, and each launch page's $100 round-trip quote shows an emptied pool the moment it happens. Rules are frozen in [`data/watch/rules.json`](data/watch/rules.json):

| Incident | Rule |
|---|---|
| **Developer sold** | The developer wallet sells $250 or more |
| **Developer-linked wallets sold** | Linked wallets sell $250 or more. A wallet is linked if the developer sent it this token (CoinGecko wallet transfers), paid for its very first SOL, or the same private wallet funded both (busy wallets such as exchanges excluded). Early buyers are traced first: developer-funded wallets usually snipe their own launch |
| **Liquidity pulled** | Removals of $1,000 or more and at least half of the liquidity in the token's PumpSwap and Meteora DAMM v2 pools |

Each incident gets a fact sheet computed in code and a short note. The note comes from **NEAR AI** only if its signature over the exact request and reply recovers to a key listed in NEAR's attestation report for our fresh nonce, it contains no links or markup, and every number in it appears in the facts; otherwise a template note with the same numbers is used (`near_ai.py`). The site says which key signed (the model enclave's or NEAR AI's gateway). The incident then goes on Solana as a token status alert for 7 days.

A **fast lane** (`fast.py`, every ~20 minutes) checks the liquidity of high-scoring launches and open paper trades, and flags a 50% drop between two checks at once. If the liquidity comes back (a pump.fun pool moving to PumpSwap can look like a drop), the flag is cleared and the record kept.

## Peg and depth watch

Every 6 hours (`peg.py`; hourly until 15 December), for **6 stablecoins, 23 tokenized stocks (every xStock with $100,000+ of Solana liquidity) and 3 real-world assets**, listed by CoinGecko's own categories ([`data/peg/assets.json`](data/peg/assets.json)):

- **Solana sell price:** what selling about $1,000 actually fetches, from a live Jupiter quote, so one odd trade cannot trip an alert.
- **Gap:** from $1.00 for stablecoins; from CoinGecko's market price for stocks and RWAs.
- **Depth:** how much worse a $10,000 sell does than a $1,000 sell.
- **Liquidity:** CoinGecko's Solana reserve, against its median over the last 24 readings.

Frozen rules ([`data/peg/rules.json`](data/peg/rules.json)): off peg at 0.5%, price drift at 2%, liquidity drop below half its median. An alert closes after 3 clean readings, and a missing quote never counts as clean. First real finding: **STRCx sells about 9–11% above its market price on Solana, and a $10,000 sell costs about 30% more than a $1,000 one.**

## For bots and AI agents

| Interface | What it gives | Code |
|---|---|---|
| `GET /api/guard/<mint>` | **ok / caution / block** with reasons: watcher incidents and fast flags block; a partial read, a weak score, a token Setae is not watching, a missing developer wallet, creator-held PumpSwap liquidity or unreadable watcher data mean caution. Includes the fresh-test day-2 rate for the token's score band | `web/lib/guard.mjs` |
| `GET /api/launch/<mint>` | The full launch read as JSON, with watcher data | `web/app/api/launch/[mint]/route.js` |
| `GET /api/exit/<mint>` | Live $100 round-trip quote: buy $100 with USDC and sell straight back, two Jupiter quotes, no trade | `web/lib/exitquote.mjs` |
| **MCP server** `https://setae.vercel.app/api/mcp` | Six tools for AI agents: `guard`, `read_launch`, `recent_launches`, `watcher_flags`, `peg_status`, `paper_results` (Streamable HTTP, stateless) | `web/app/api/mcp/route.js` |
| **Straight from Solana** | A token's alert, found from its mint with `deriveAttestationPda` | [Bots page](https://setae.vercel.app/bots) |

Check before you buy, in Python:

```python
import requests

def setae_ok(mint):
    g = requests.get(f"https://setae.vercel.app/api/guard/{mint}", timeout=10).json()
    if g.get("verdict") == "block":
        print("skip:", g["reasons"][0])
    return g.get("verdict") == "ok"
```

Or JavaScript:

```js
async function setaeOk(mint) {
  const g = await (await fetch(`https://setae.vercel.app/api/guard/${mint}`)).json();
  if (g.verdict === "block") console.log("skip:", g.reasons[0]);
  return g.verdict === "ok";
}
```

The MCP server, from the command line:

```bash
curl -s https://setae.vercel.app/api/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"guard","arguments":{"mint":"6N1Rj5Bhrv7NRuGGma8icdbgXrd8F9Tn5CVKHrrvxBcW"}}}'
```

**Trading on live quotes** ([rules](data/paper/rules.json)): a guarded bot (buys only launches scored 50% or more with no flag, sells on any flag), a careful bot (added 6 December: the same rules, and it also skips launches that began as a pool funded by their own creator) and a buy-everything bot, $100 a trade. Every buy and sell is priced from a live Jupiter quote, the amount Jupiter would have filled at that moment; only the transaction is not sent. First result, published as it is: the guarded bot's first three closed trades were launches scored 88–90% whose developers pulled 100% of the liquidity within an hour, each a total loss. That is the limit no guard can beat once it has bought, and it is what led to the creator-held liquidity caution: 8 of the guarded bot's first 10 total losses were launches that began as creator-funded PumpSwap pools. The careful bot tests that caution live, from 6 December on. A trade closes early only on a flag, so until the 24-hour sales begin the closed trades are the flagged losers by design; the bots page says so, and the fair comparison with the buy-everything baseline, which holds the same launches, starts once the 24-hour sales close.

## Claims and proof

- **The frozen model is the model that scores.** *Where:* `frozen_model.py` loads `web/model.json`; `forward.py` never retrains. *Proof:* `node web/forward_parity.mjs` rescores every committed forward score with the site's scorer and the exported trees: all 737 scores of 5–6 December match with a difference of 0.0 (model and volume baseline) on 6 December, and the script covers each new day as it is committed; every score records `model_sha`.
- **The pre-registration came before the fresh data.** *Where:* GitHub's own server-side push record ([repository activity](https://github.com/joezzy-web3/Setae/activity)), which a commit date cannot backdate. *Proof:* `795771c` (pre-registration) was received by GitHub at 2026-12-05 13:58:48 UTC; `b12d086` (the last code change, the fresh test script) at 15:42:01 UTC; `e014ed5` (the fresh result) at 15:52:06 UTC. The fresh cohort was collected in between: `study/fresh_pipeline.sh` runs six parallel workers over CoinGecko's paid API, and each launch needs only a few calls (its pools, the trades of its first 30 minutes, its candles and liquidity events, then one page of trades for day 2 and one for day 8), so 1,232 launches take under two hours.
- **Nothing in the study changed between the pre-registration and the fresh test.** *Where:* [`data/study/PREREG_CHECK.md`](data/study/PREREG_CHECK.md). *Proof:* `git diff --diff-filter=M --stat 795771c b12d086` lists only `.gitignore` (6 ignore rules); every other change in between is a new file.
- **The fresh test ran once.** *Where:* `study/fresh_test.py` refuses to run if `data/study/fresh_result.json` exists; that file is committed, so a rerun would show in git.
- **A day's scores cannot be edited after their root is attested without it showing.** *Where:* `forward.py` (`merkle`, leaf v2). *Proof:* changing one launch's `t0` by 60 seconds changes the root; `python forward.py verify <date>` and `node sas/verify_root.mjs <date>` compare scores, root file and chain.
- **The site scores like the forward test.** *Where:* `web/lib/features.mjs` (exact Python rounding and float summation), `web/lib/score.mjs`. *Proof:* `study/parity.py`, `web/parity.mjs`, `web/features_parity.mjs`: all match on the 1,197 study launches.
- **A partial read is never presented as a tested read.** *Where:* `forward.py` (unscored log), `web/lib/guard.mjs` (caution).
- **A mispriced trade cannot raise an alert.** *Where:* `watch.py` drops anomalous trades, as the study does.
- **Late-indexed trades are not missed.** *Where:* `watch.py` re-reads the last 20 minutes every hour and de-duplicates by transaction.
- **An alert is never issued twice or left behind.** *Where:* `sas/status_sync.mjs` reads the chain before creating and before closing. *Proof:* the decision function `sync()` is tested on issue, unchanged, a second incident (close and re-issue) and expiry (close).
- **A NEAR AI note never says more than the data.** *Where:* `near_ai.py`. *Proof:* a forged signer, a changed reply, a missing nonce, an invented number and a link are each rejected in tests, and the note falls back to the template.
- **Token names cannot steer an AI agent.** *Where:* `watch.py` and `web/lib/launch.mjs` keep letters of any language, digits and `. $ _ -`, at most 24 characters; the MCP instructions mark tool text as untrusted.

## Repository map

| Path | What it is | Entry point |
|---|---|---|
| `forward.py` | Hourly scoring with the frozen model, day-2 grading, daily Merkle roots | `python forward.py score` · `grade` · `root <date>` · `verify <date>` |
| `watch.py`, `near_ai.py` | The 48-hour watcher and its NEAR AI incident notes | `python watch.py` · `python watch.py probe <mint>` |
| `notify.py` | Telegram alerts: posts each new incident and fast liquidity flag to [t.me/setae_alerts](https://t.me/setae_alerts) | `python notify.py watch` · `fast` |
| `peg.py` | Peg and depth watch for stablecoins, tokenized stocks and RWAs | `python peg.py run` |
| `fast.py` | Fast lane and the three paper-trading bots | `python fast.py` |
| `cg.py`, `tp_features.py`, `frozen_model.py` | Shared CoinGecko client, signal code and the frozen model loader | imported |
| `video_data.py` | 1-minute candles saved for the demo video | `python video_data.py <mint>` |
| `sas/` | Solana Attestation Service scripts: schema setup, daily roots, alerts, read-back | `node sas/verify_root.mjs <date>`, `node sas/read_alert.mjs <mint>` |
| `web/` | The Next.js site, guard API and MCP server | `cd web && npm run dev` |
| `study/` | The research pipeline, in run order | [`study/README.md`](study/README.md) |
| `data/` | Everything the system produced: study results, daily scores and roots, incidents, bots | committed by the workflows |
| `.github/workflows/` | The hourly forward test, watcher, peg watch, fast lane and site deploy | runs on GitHub Actions |
| `prereg.md` | The pre-registration, frozen in commit `795771c` | |
| `scratch/` | First-day API probes, kept for the record; nothing uses them | |

## Run your own

Needs Python 3.12, Node 22 and a CoinGecko API key (Analyst plan or above for the onchain endpoints). NEAR AI and a Solana keypair are optional.

```bash
git clone https://github.com/joezzy-web3/Setae && cd Setae
cp .env.example .env              # add COINGECKO_API_KEY (and NEAR_AI_API_KEY for AI notes)
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
npm ci --ignore-scripts           # Solana Attestation Service scripts
```

| Step | Command |
|---|---|
| Score new launches, grade, build and check a root | `python forward.py score` · `python forward.py grade` · `python forward.py root 2026-12-06` · `python forward.py verify 2026-12-06` |
| Watcher, peg watch, fast lane | `python watch.py` · `python peg.py run` · `python fast.py` |
| Probe one token (read-only) | `python watch.py probe <mint>` |
| Solana devnet setup (needs `ISSUER_KEYPAIR_PATH` in `.env`) | `npm run sas:setup` · `npm run sas:selftest` · `node sas/daily_root.mjs <date>` · `node sas/status_sync.mjs` |
| Read a root back from devnet (no key) | `node sas/verify_root.mjs <date>` |
| Website | `cd web && npm ci && COINGECKO_API_KEY=... npm run dev` |
| Rebuild the study (hours of API calls) | From the repository root, `PYTHONPATH=. python study/<script>.py` in the order listed in [`study/README.md`](study/README.md): `collect2` → `label` → `strict` → `features2` → `test_signals` / `report_card` → `modelsel`; fresh cohort: `sh study/fresh_pipeline.sh` → `study/fresh_test.py`. Settings are read from environment variables named at the top of each script |

In GitHub Actions the secrets are `COINGECKO_API_KEY`, `ISSUER_KEYPAIR` (the keypair JSON) and `NEAR_AI_API_KEY`; each run writes them to a file only it can read and deletes them at the end. Manual workflows: `near-check` (one NEAR AI note, verified), `watch-probe` (one token, read-only), `peg-discover` (asset discovery).

## Architecture

```mermaid
flowchart LR
  CG[(CoinGecko API)] --> S[Study: 1,197 launches] --> P[Pre-registration 795771c] --> F[One-shot fresh test: 1,232 launches, PASS]
  P --> M[Frozen model web/model.json]
  CG --> FT[Forward test, hourly] --> M
  FT -->|daily Merkle root| SOL[(Solana devnet: SAS)]
  FT --> W[Watcher, 48 h] -->|incidents| SOL
  W --> N[NEAR AI note, signature checked]
  CG --> PG[Peg and depth watch] -->|alerts| SOL
  JUP[(Jupiter quotes)] --> PG
  JUP --> FL[Fast lane and three bots]
  RPC[(Solana mainnet RPC)] --> W
  M --> SITE[setae.vercel.app]
  W --> G[Guard API and MCP server]
  FL --> G
  SOL --> BOT[Any bot: alert from the mint]
```

## Security notes

- **Secrets** never enter the repository or the browser: the CoinGecko key is used only in server code (`web/lib/cg.mjs` is `server-only`); workflows write keys to a file only the run can read and delete it in an `always()` step; workflow inputs reach scripts through environment variables and are validated first.
- **Abuse of the API key** is limited twice: a Vercel Firewall rule allows 60 requests a minute per IP on `/api/*`, and the app allows each visitor 30 different tokens per 10 minutes (repeat reads are cached and count toward a cap of 120). Mints are validated before either.
- **NEAR AI notes** are checked by signature: it must recover to a key in NEAR's attestation report for our fresh nonce. Checking the hardware quote itself is left to NEAR's own verifier, so we save the nonce that lets anyone run it.
- **Attestations** are on Solana devnet during the hackathon; the same scripts target mainnet by changing the RPC.

### Security reviews

**5 December 2026: our own review and two external reviews**, each finding checked against the code before any change. Fixed in commit "Audit fixes":

- The Merkle leaf now commits the launch time, venue, completeness, model, model file and features (before, the launch time could change after attestation without changing the root).
- The scorer loads the exported frozen trees instead of retraining each hour; dependencies are pinned.
- Partial first-30-minute windows are no longer scored.
- The daily root step reads the chain before creating, refuses a conflicting root, and can no longer stop the run.
- NEAR AI notes: nonce echo required, links and markup refused, and the site states which key signed and what is not re-verified.
- The watcher drops anomalous trades and re-reads 20 minutes to catch late indexing; token names are cleaned before any AI, note or agent output.
- The guard gives caution on partial reads, a missing developer wallet and unreadable watcher data; scores are shown with their observed fresh-test rate instead of as a "chance".
- Cache times shortened where data can still change; mints validated before rate limiting.

Not adopted, with the reason: rejecting gateway-signed NEAR notes (it would turn every note into a template; honest labelling is the fix); an ASCII-only name filter (it erased non-English token names); a model digest check (loading the exact exported model is stronger).

## Scope, by design

- **Reads start at minute 30.** That is the window the model passed its fresh test on, so no score is shown from an untested signal. A launch read earlier says how many minutes to wait.
- **Liquidity pulls are watched on PumpSwap and Meteora DAMM v2**, the pools CoinGecko reports liquidity events for. Pulls elsewhere are not seen, and the watcher page says so.
- **Developer checks need CoinGecko to know the developer wallet.** When it does not, the guard gives caution instead of a clean ok.
- **Wallet links are one hop** (the developer, or the developer's own funder), and wallets with 300+ transactions are not traced, so exchanges and bots never create a false link.
- **Warnings are placed before the pull, and protect every buyer after it.** A pull done in one transaction finishes before anyone can react, so Setae warns at minute 30: Model B scores rug risk from the first 30 minutes, and in its live test every pull with an on-chain time (167 of 167 in its pre-registered test) came after that warning. Each launch page shows a live $100 round-trip quote, so an emptied pool reads "$0 back" the moment it happens; once the watcher sees a pull, every bot that asks the guard gets `block`, and the alert sits on Solana. The guard also never approves a flagged token, flags creator-held PumpSwap liquidity before entry, and sells on slower drains; the bots' results count every loss, avoided or not.
- **The bots trade on live quotes without sending transactions**, so their record is real market prices with no funds at risk. A live bot would also pay network fees and could fill slightly worse.
- **Each forward run samples the newest ~20 pools per venue**, so the forward test is a large, continuous sample of new launches rather than every launch on Solana.

## Timeline

| Date | Built |
|---|---|
| 4 Dec | Repository, CoinGecko endpoint tests, exchange coverage, trade pagination, first labelling |
| 5 Dec | Study population and bias check; held-out signal test; kill rule; new signals; model selection; **pre-registration (13:58 UTC)**; Solana attestation setup and self-test; forward test on GitHub Actions; frozen model export with Python/JS parity; website; **fresh test PASS (15:52 UTC)**; launch read; rename to Setae; watcher with NEAR AI notes and Solana alerts; developer-linked wallets; Read a launch; peg and depth watch; guard API, MCP server, fast lane and bots; two external security reviews and fixes |
| 6 Dec | Official forward test begins; first daily root attested; guard and Telegram alerts with linked wallets; bots side by side |
| 7 Dec | Developer holding on reads and alerts; judging-week schedule |
| 8 Dec | **Pre-registration 2** (launchpad at the same score); live day-2 rate on launch pages; `sas/read_alert.mjs` |
| 9 Dec | **Pre-registration 3** (Model B, rug risk) frozen 08:05 UTC; one headline population; clustered ranges |
| 10–12 Dec | Model B shown on the site (not in any verdict); $100 round-trip quote; homepage live feed; share cards for X and Telegram |
| 13 Dec | Removals valued on the SOL/USDC side; five mispriced alerts corrected and re-sealed, old figures kept; forward scoreboard and day-by-day strip |
| 15 Dec | **Both tests passed**: launchpad (35.7% vs 1.4%) and Model B (0.950 vs 0.766); high rug risk turns the guard's ok into caution |

Full history: `git log`. Data commits are made by `github-actions[bot]`.

---

Data by [CoinGecko API](https://www.coingecko.com/en/api). Built by [@joezzyweb3](https://x.com/joezzyweb3). Not financial advice.
