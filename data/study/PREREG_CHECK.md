# Checking the pre-registration

The pre-registration was frozen in commit `795771c` (2026-12-05 14:58 +01:00) before the fresh cohort was collected.
The fresh test (`fresh_test.py`) records the code commit it ran on: `b12d086` (2026-12-05 16:41 +01:00).

Between those two commits **no code, data or pre-registration file was modified**; the only modified file is `.gitignore`
(6 added lines that keep generated files out of git). Only new files were added (the forward test and its
shared feature, model-export and parity code), so the frozen study code, feature list, model settings and
pass rule are the ones that ran:

```
git diff --diff-filter=M --stat 795771c b12d086    # lists only .gitignore (6 insertions)
git diff --stat 795771c b12d086 -- '*.py' prereg.md '*.sh'
 dump_feature_check.py |  10 ++++      (new)
 export_train.py       |  18 ++++++    (new)
 forward.py            | 161 +++++++   (new)
 parity.py             |  18 ++++++    (new)
 tp_features.py        |  46 +++++++   (new)
 tp_model.py           |  38 +++++++   (new)
```

What protects the result: `fresh_test.py` refuses to run if `data/study/fresh_result.json` exists, and that file is
committed, so a rerun would show in the git history. The fresh cohort's raw trades are not in the repo (they are
large CoinGecko pulls); `fresh_pipeline.sh` rebuilds them with an API key.

The model that scores live is the exported trees in `web/model.json`, loaded by `frozen_model.py` (Python) and
`web/lib/score.mjs` (the site). Every forward score records the file's SHA-256 prefix (`model_sha`), and the
exported trees reproduce the committed forward scores exactly (difference 0.0 on all 255 scores of 5 December).

One known difference, stated rather than hidden: in the study, a developer's earlier launches (`dev_prior`) were
counted within each cohort; live, they are counted from a longer registry of launches seen since collection began.
Live rows are therefore more often non-zero (about 22% vs 11%). The measured effect on scores is small (mean change
0.023 on those rows).

**6 December 2026:** the study scripts moved from the repository root into `study/` and the first-day probes into `scratch/`, with their content unchanged (`git log --follow study/<file>` shows each file's history). The frozen model file `web/model.json` and `prereg.md` were not touched.
