import json, os, time, urllib.request, urllib.parse, urllib.error

def load_env(path=".env"):
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())

if os.path.exists(".env"): load_env()
BASE = os.environ.get("COINGECKO_BASE_URL", "https://pro-api.coingecko.com/api/v3")
KEY = os.environ["COINGECKO_API_KEY"]
HEADERS = {"x-cg-pro-api-key": KEY, "accept": "application/json", "User-Agent": "setae/0.1"}

def get(path, params=None, tries=5):
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, headers=HEADERS)
    for i in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429 and i < tries - 1:
                time.sleep(3 * (i + 1)); continue   # rate limited: back off 3, 6, 9, 12 s
            try: body = json.load(e)
            except Exception: body = {"error": f"HTTP {e.code}"}
            return e.code, body
        except Exception as e:
            return 0, {"error": type(e).__name__}
    return 0, {}
