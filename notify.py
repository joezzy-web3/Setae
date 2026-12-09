"""Telegram alerts: posts each new watcher incident and each fast liquidity flag to the Setae alerts channel.
Run after the watcher (python notify.py watch) and after the fast lane (python notify.py fast). Each source keeps its own
sent list in data/notify/, so the two workflows never edit the same file. Nothing older than 3 hours is sent, so the
first run, or a run after a pause, does not flood the channel. With no TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT set it does nothing."""
import glob, html, json, os, sys, time, urllib.parse, urllib.request

TOKEN, CHAT = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip(), os.environ.get("TELEGRAM_CHAT", "").strip()
SITE, MAX_AGE = "https://setae.vercel.app", 3 * 3600
D = "data/notify"; os.makedirs(D, exist_ok=True)
jl = lambda p: [json.loads(l) for l in open(p) if l.strip()] if os.path.exists(p) else []
esc = lambda s: html.escape(str(s), quote=False)
KIND = {"liquidity_pulled": "Liquidity pulled", "dev_sold": "Developer selling", "linked_sold": "Linked wallets selling"}

def send(text):
    body = urllib.parse.urlencode({"chat_id": CHAT, "text": text, "parse_mode": "HTML", "disable_web_page_preview": "true"}).encode()
    try:
        with urllib.request.urlopen(f"https://api.telegram.org/bot{TOKEN}/sendMessage", body, timeout=20) as r:
            return json.load(r).get("ok", False)
    except Exception as e:  # never print the URL: it holds the token
        print("telegram: send failed:", type(e).__name__); return False

def money(v):
    return f"${v / 1e9:.1f}B" if v >= 1e9 else f"${v / 1e6:.1f}M" if v >= 1e6 else f"${round(v / 1e3)}K" if v >= 1e3 else f"${round(v)}"

_MKT = {}
def market_line(mint):
    """'Now: market cap · liquidity · developer holding'. One CoinGecko call per token per run, so two
    alerts about the same token in one run always show the same numbers; empty if unavailable."""
    if mint not in _MKT: _MKT[mint] = _market_line(mint)
    return _MKT[mint]

def _market_line(mint):
    if not os.environ.get("COINGECKO_API_KEY"): return ""
    try:
        from cg import get
        st, d = get(f"/onchain/networks/solana/tokens/{mint}")
        a = (d.get("data") or {}).get("attributes", {}) if st == 200 else {}
        n = lambda x: float(x) if x not in (None, "") else None
        val, liq = n(a.get("market_cap_usd")) or n(a.get("fdv_usd")), n(a.get("total_reserve_in_usd"))
        if not val or liq is None: return ""
        empty = " · almost nothing left in the pool to sell into" if liq < 100 else ""
        dev = ""
        st2, d2 = get(f"/onchain/networks/solana/tokens/{mint}/info")
        if st2 == 200:
            h = ((d2.get("data") or {}).get("attributes") or {}).get("developer_holding_percentage")
            if h not in (None, ""): dev = f" · developer holds {float(h):.1f}%"
        return f"Now: market cap {money(val)} · liquidity {money(liq)}{empty}{dev}"
    except Exception:
        return ""

def names():
    out = {}
    for r in jl("data/paper/trades.jsonl"): out[r["mint"]] = r.get("name")
    if os.path.exists("data/paper/open.json"):
        for r in json.load(open("data/paper/open.json")): out[r["mint"]] = r.get("name")
    if os.path.exists("data/watch/state.json"):
        for m, s in json.load(open("data/watch/state.json")).items(): out[m] = s.get("name") or out.get(m)
    return out

def hours(h):
    h = float(h)
    if h < 1: return f"{round(h * 60)} minutes"
    return "1 hour" if round(h, 1) == 1 else f"{h:.1f} hours".replace(".0 hours", " hours")

short = lambda m: f"{m[:4]}…{m[-4:]}"

def title(kind, f):
    t = f"{f.get('token', '?')} ({short(f['mint'])})" if f.get("mint") else f.get("token", "?")   # many tokens share a name
    when = f"{hours(f['hours_after_launch'])} after launch"
    if kind == "liquidity_pulled":
        return f"{t}: {f['liquidity_removed']} pulled, {f['share_of_pool_liquidity_removed']} of the pool, {when}"
    if kind == "dev_sold":
        return f"{t}: developer sold {f['developer_sold']}, {f['share_of_all_selling']} of all selling, {when}"
    if kind == "linked_sold":
        return f"{t}: developer-linked wallets sold {f['linked_wallets_sold']}, {when}"
    return f"{t}: {KIND.get(kind, kind)}"

def watch_items(now):
    state = json.load(open("data/watch/state.json")) if os.path.exists("data/watch/state.json") else {}
    for r in jl("data/watch/incidents.jsonl"):
        f, m = r["facts"], r["mint"]
        chain = (state.get(m) or {}).get("onchain") or {}
        lines = [f"🚨 <b>{esc(title(r['kind'], f))}</b>", "", esc(r["note"]["text"]), "",
                 f'<a href="{SITE}/token/{m}">Setae read</a>']
        ev = r.get("evidence") or []
        if ev:   # linked-wallet incidents: show who sold, each linked to the transaction that proves the link
            how = {"token": "got the token from the dev", "sol": "first SOL from the dev", "shared_funder": "same funder as the dev"}
            rows = [f'• <a href="https://solscan.io/account/{e["wallet"]}">{e["wallet"][:4]}…{e["wallet"][-4:]}</a> {how.get(e["how"], e["how"])}'
                    + (f' (<a href="https://solscan.io/tx/{e["tx"]}">proof</a>)' if e.get("tx") else "") for e in ev[:5]]
            total = int(str(f.get("linked_wallets_that_sold", len(ev))).replace(",", "") or len(ev))
            more = max(total, len(ev)) - len(rows)
            lines[-1:-1] = ["<b>Linked wallets that sold</b>"] + rows + ([f"…and {more} more"] if more > 0 else []) + [""]
        if chain.get("attestation"):
            lines[-1] += f' · <a href="https://explorer.solana.com/address/{chain["attestation"]}?cluster=devnet">Solana alert</a>'
        yield f"{m}:{r['kind']}", r["at"], "\n".join(lines)

def fast_items(now):
    st = json.load(open("data/fast/state.json")) if os.path.exists("data/fast/state.json") else {}
    nm = names()
    for m, s in st.items():
        fl = s.get("flag") or s.get("cleared")
        if not fl: continue
        drop = 1 - fl["after"] / fl["before"] if fl["before"] else 1
        text = (f"⚡ <b>{esc(nm.get(m) or "?")} ({short(m)}): liquidity down {drop:.0%} in minutes, ${fl['before']:,} to ${fl['after']:,}</b>\n\n"
                f"A sharp drop in pool liquidity. The full watcher confirms within the hour.\n\n"
                f'<a href="{SITE}/token/{m}">Setae read</a>')
        yield f"{m}:fast", fl["at"], text
    for m, s in st.items():
        c = s.get("cleared")
        if not c: continue
        text = (f"✅ <b>{esc(nm.get(m) or "?")} ({short(m)}): liquidity back to ${c['back_to']:,}</b>\n\nThe earlier drop (${c['before']:,} to ${c['after']:,}) "
                f"came back, so the flag is cleared. Often a pool moving to a new venue.\n\n"
                f'<a href="{SITE}/token/{m}">Setae read</a>')
        yield f"{m}:cleared:{c['at']}", c["cleared_at"], text

def main(source):
    if not (TOKEN and CHAT): print("telegram: not configured, skipped"); return
    now, path = int(time.time()), f"{D}/sent_{source}.json"
    sent = set(json.load(open(path))) if os.path.exists(path) else set()
    items = list((watch_items if source == "watch" else fast_items)(now))
    n = 0
    for key, at, text in sorted(items, key=lambda x: x[1]):
        if key in sent: continue
        if now - at > MAX_AGE: sent.add(key); continue   # too old to be news: record without sending
        ml = market_line(key.split(":")[0])
        if ml: text = text.replace("\n\n<a href=", f"\n\n{esc(ml)}\n\n<a href=", 1) if "\n\n<a href=" in text else text + "\n" + esc(ml)
        if send(text): sent.add(key); n += 1; time.sleep(1)
    json.dump(sorted(sent), open(path, "w"), indent=0)
    print(f"telegram: {n} sent ({source})")

def auc(scores, y):
    pos = [s for s, t in zip(scores, y) if t]; neg = [s for s, t in zip(scores, y) if not t]
    if not pos or not neg: return None
    return sum((p > q) + 0.5 * (p == q) for p in pos for q in neg) / (len(pos) * len(neg))

def scorecard(now):
    """Once a day, at the first run from 17:00 UTC: how the calls did for launches graded since the last card.
    Score groups as on each launch page: 70% and up (a stronger start than most), under 50% ('likely quiet'), and the
    close calls in between. Scores rank launches; they are not chances. Headline population only (forward.official)."""
    path = f"{D}/scorecard.json"
    st = json.load(open(path)) if os.path.exists(path) else {}
    day = time.strftime("%Y-%m-%d", time.gmtime(now))
    if time.gmtime(now).tm_hour < 17 or st.get("last_day") == day: return None, st, path
    since = st.get("last_at", now - 86400)
    g = [x for x in jl("data/forward/grades.jsonl") if since < x.get("graded_at", 0) <= now]
    sc = {r["mint"]: r for f in glob.glob("data/forward/scores/*.jsonl") for r in jl(f)}
    official = lambda r: r["t0"] >= 1796515200 and bool(r.get("trades_complete"))   # same rule as forward.official
    rows = [(sc[x["mint"]], x["alive_24h_strict"]) for x in g if x["mint"] in sc and official(sc[x["mint"]])]
    if len(rows) < 20: return None, st, path
    up = [(r, y) for r, y in rows if r["score"] >= 0.7]; dn = [(r, y) for r, y in rows if r["score"] < 0.5]
    mid = [(r, y) for r, y in rows if 0.5 <= r["score"] < 0.7]
    hu, hd, hm = sum(y for _, y in up), sum(1 - y for _, y in dn), sum(y for _, y in mid)
    am = auc([r["score"] for r, _ in rows], [y for _, y in rows]); av = auc([r["vol_score"] for r, _ in rows], [y for _, y in rows])
    days = sorted({time.strftime("%d %b", time.gmtime(r["t0"])) for r, _ in rows})
    p = lambda a, b: f"{a / b:.0%}" if b else "-"
    lines = [f"📋 <b>Day-2 scorecard: {len(rows)} launches checked</b>", "",
             f"Launched {' and '.join(days)}. Each call was committed on Solana before its day 2.", "",
             f"Scored <b>70% or more</b>: {len(up)} · {hu} kept trading ({p(hu, len(up))})",
             f"Called <b>likely quiet</b>: {len(dn)} · {hd} went quiet ({p(hd, len(dn))})",
             f"Called <b>a close call</b>: {len(mid)} · {hm} kept trading ({p(hm, len(mid))})", ""]
    alive = sum(y for _, y in rows)
    if am is not None and av is not None and alive >= 5 and len(rows) - alive >= 5:
        lines += [f"Ranking (AUC): model {am:.2f} · volume alone {av:.2f} · 0.50 is a coin flip", ""]
    else:   # AUC from one or two survivors only says where those few ranked
        lines += [f"{alive} of {len(rows)} kept trading: too few survivors to rank the calls yet.", ""]
    if all(time.gmtime(r["t0"]).tm_mday == 5 and time.gmtime(r["t0"]).tm_mon == 12 for r, _ in rows):
        lines += ["5 Dec was the warm-up day; the official test counts from 6 Dec.", ""]
    lines += [f'<a href="{SITE}/forward">Every call, hits and misses</a>']
    st.update(last_day=day, last_at=now)
    return "\n".join(lines), st, path

WELCOME = ("👋 <b>Setae alerts are live.</b>\n\nYou get a post here when Setae flags a new Solana launch: liquidity pulled, "
           "the developer selling, or wallets linked to the developer selling. Each post links to the launch on Setae and to its alert on Solana.\n\n"
           f'<a href="{SITE}">setae.vercel.app</a>')

if __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "scorecard":
    if not (TOKEN and CHAT): print("telegram: not configured, skipped"); sys.exit(0)
    text, st, path = scorecard(int(time.time()))
    if text and send(text): json.dump(st, open(path, "w"), indent=1); print("telegram: scorecard sent")
    else: print("telegram: no scorecard this run")
elif __name__ == "__main__" and len(sys.argv) > 1 and sys.argv[1] == "welcome":
    if not (TOKEN and CHAT): print("telegram: not configured"); sys.exit(1)
    ok = send(WELCOME); print("telegram: welcome", "sent" if ok else "failed"); sys.exit(0 if ok else 1)
elif __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "watch")
