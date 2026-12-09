# The study

The research behind Setae: 1,197 Solana launches, the signal report card, model selection, the pre-registration and the one-shot fresh test. Results are in [`../data/study/`](../data/study/); the pre-registration is [`../prereg.md`](../prereg.md).

Run every script from the repository root with `PYTHONPATH=.` (they share `cg.py` and `tp_features.py` with the live system). Settings are read from environment variables named at the top of each script. The scripts moved here from the repository root on 6 December 2026, unchanged (`git log --follow study/<file>`).

| Step | Script | Output |
|---|---|---|
| 1. Collect launches (CoinGecko megafilter, trades, pools, liquidity events) | `collect2.py` | `data/cohort*/` (not committed: large) |
| 2. Label outcomes: still trading on day 2 and day 8, and the dollar rule | `label.py` | `data/study/*.csv` |
| 3. Strict labels (trades and wallets) | `strict.py` | `data/study/*_strict.csv` |
| 4. Signals from the first 30 minutes | `features2.py` (helpers in `stats.py`) | `data/study/*_v2.csv` |
| 5. Each signal tested on held-out launches, with bootstrap ranges | `test_signals.py`, `report_card.py` | `data/study/report_card.json` |
| 6. Population bias check | `biascheck.py` | printed |
| 7. Eight candidate models, 3-fold time split, selection rule written first | `modelsel.py` | `data/study/modelsel.json` |
| 8. Freeze: `prereg.md` committed (`795771c`) | | |
| 9. Fresh cohort, collected after the freeze | `fresh_pipeline.sh` | `data/study/fresh*.csv` |
| 10. One-shot fresh test (refuses to run twice) | `fresh_test.py` | `data/study/fresh_result.json` |
| 11. Export the frozen trees for the site and the forward test; parity checks | `tp_model.py`, `export_train.py`, `parity.py`, `dump_feature_check.py` | `web/model.json` |
| 12. Forward test robustness: clustered ranges by day and launchpad | `forward_robust.py` | `data/forward/robust.json` |
| 13. Pre-registration 2: launchpad at the same score | `venue_check.py` | printed |
| 14. Pre-registration 3: Model B (rug risk), built then frozen | `model_b_train.py`, `model_b_check.py` | `model_b.json`, printed |

Example: `PYTHONPATH=. python study/report_card.py`
