#!/bin/sh
# Vercel's "ignored build step": exit 0 skips the build, exit 1 builds.
# Build only when the website, the study, the Solana scripts or a frozen rule changed since the last deployed commit.
# The hourly data commits are read live by the site, so they never need a build.
P="${VERCEL_GIT_PREVIOUS_SHA:-}"
[ -z "$P" ] && exit 1
# Vercel clones shallow: fetch more history if the last deployed commit is not in it; if still missing, build to be safe.
git cat-file -e "$P^{commit}" 2>/dev/null || git fetch -q --deepen=500 origin 2>/dev/null
git cat-file -e "$P^{commit}" 2>/dev/null || exit 1
git diff --quiet "$P" HEAD -- . ../data/study ../sas ../prereg.md ../data/watch/rules.json ../data/peg/rules.json ../data/peg/assets.json ../data/paper/rules.json && exit 0
exit 1
