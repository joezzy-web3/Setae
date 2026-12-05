#!/usr/bin/env bash
# Builds the FRESH held-out set: launches 31-45 days old. Quiet mode: nothing about outcomes is printed.
set -e
export TP_QUIET=1
export TP_OUT=data/cohort3 TP_HMIN=744 TP_HMAX=1080
python collect2.py 3 3000 6
export TP_COHORT=data/cohort3 TP_TABLE=data/study/fresh.csv TP_AGE_MIN=31 TP_AGE_MAX=46
python label.py
export TP_STRICT=data/study/fresh_strict.csv
python strict.py
export TP_V2=data/study/fresh_v2.csv
python features2.py
echo "Fresh set ready. Run the one-shot test with:  python fresh_test.py"
