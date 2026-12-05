"""Short incident notes from NEAR AI Cloud, kept only when they can be checked.
A note is used only if (1) NEAR's TEE signature over the exact request and response checks out
and was made by a signing address from NEAR's attestation report, and (2) every number in the
note appears in the facts we computed. Otherwise the caller falls back to a template note."""
import hashlib, json, os, re, ssl, time, urllib.request, urllib.parse

def _ssl():
    try:
        import certifi  # up-to-date certificate bundle; some local Pythons lack NEAR's issuer
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()
CTX = _ssl()

BASE = os.environ.get("NEAR_AI_BASE_URL", "https://cloud-api.near.ai/v1").rstrip("/")
MODELS = [m.strip() for m in os.environ.get("NEAR_AI_MODELS", "deepseek/deepseek-v3.2").split(",") if m.strip()]
SYSTEM = ("You write incident notes for Solana traders. Write 2 or 3 short plain sentences using only the facts given. "
          "Copy every number exactly as written in the facts. Do not add numbers, advice, predictions or opinions.")
sha = lambda b: hashlib.sha256(b).hexdigest()
LAST = []  # why the last attempt fell back, per model (no secrets), for debugging
MAX_NOTES = int(os.environ.get("NEAR_AI_MAX_NOTES", "4"))   # per run: each signed note takes 30-60 s
_used = [0]

def _req(method, path, body=None, timeout=60):
    key = os.environ.get("NEAR_AI_API_KEY", "")
    req = urllib.request.Request(BASE + path, data=body, method=method,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "setae/0.1"})
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as r:
        return r.read()

def numbers(text):  # compared by value, so "$1" matches "$1.00"
    return {str(float(n.replace(",", "").rstrip("."))) for n in re.findall(r"\d[\d,]*\.?\d*", text)}

def _recover(text, signature):
    from eth_account import Account
    from eth_account.messages import encode_defunct
    return Account.recover_message(encode_defunct(text=text), signature=signature).lower()

def write_note(facts):
    """Returns {"text", "source": "near-ai", "model", "verified": True, "proof": {...}} or None."""
    LAST.clear()
    if not os.environ.get("NEAR_AI_API_KEY"): LAST.append(("-", "no NEAR_AI_API_KEY")); return None
    if _used[0] >= MAX_NOTES: LAST.append(("-", "note limit for this run reached")); return None
    _used[0] += 1
    facts_text = json.dumps(facts, indent=1)
    allowed = numbers(facts_text) | numbers("2 30 48")
    for model in MODELS:
        try:
            nonce = os.urandom(32).hex()
            rep = json.loads(_req("GET", "/attestation/report?" + urllib.parse.urlencode(
                {"model": model, "signing_algo": "ecdsa", "nonce": nonce})))
            model_addrs = {a.get("signing_address", "").lower() for a in rep.get("model_attestations") or []}
            gateway_addr = ((rep.get("gateway_attestation") or {}).get("signing_address") or "").lower()
            body = json.dumps({"model": model, "temperature": 0.2, "max_tokens": 220, "messages": [
                {"role": "system", "content": SYSTEM}, {"role": "user", "content": "Facts:\n" + facts_text}]}).encode()
            raw = _req("POST", "/chat/completions", body)
            out = json.loads(raw)
            text = (out["choices"][0]["message"].get("content") or "").strip()
            if not text or len(text) > 700: LAST.append((model, "empty or overlong reply")); continue
            sig = None
            for _ in range(4):
                try:
                    sig = json.loads(_req("GET", f"/signature/{out['id']}?" + urllib.parse.urlencode(
                        {"model": model, "signing_algo": "ecdsa"}))); break
                except Exception: time.sleep(2)
            if not sig: LAST.append((model, "signature not found")); continue
            parts = sig["text"].split(":")
            kind = sig.get("signature_kind") or ("provider_tee" if len(parts) == 3 else "gateway")
            hashes_ok = parts[-2:] == [sha(body), sha(raw)] and (len(parts) == 2 or parts[0] == model)
            expected = model_addrs if kind == "provider_tee" else {gateway_addr}
            signer = _recover(sig["text"], sig["signature"])
            if not (hashes_ok and signer in expected):
                LAST.append((model, f"signature check failed: hashes_ok={hashes_ok} signer_in_report={signer in expected} kind={kind}")); continue
            if not numbers(text) <= allowed: LAST.append((model, f"unsupported numbers {sorted(numbers(text) - allowed)}")); continue
            return {"text": text, "source": "near-ai", "model": model, "verified": True, "proof": {
                "chat_id": out["id"], "signed_text": sig["text"], "signature": sig["signature"], "signer": signer,
                "signature_kind": kind, "attestation_nonce": nonce, "request_sha256": sha(body), "response_sha256": sha(raw)}}
        except Exception as e:
            LAST.append((model, f"{type(e).__name__}: {str(e)[:120]}")); continue
    return None
