"""各花のWikipedia記事の代表画像(pageimage)と、Commonsのライセンス情報を取得 → tools/cache/images.json"""
import json, re, time, urllib.request, urllib.parse, urllib.error, sys
UA = "flower-quiz-builder/0.1 (https://github.com/; personal quiz app)"
def api(host, params):
    params = dict(params, format="json", formatversion=2)
    url = f"https://{host}/w/api.php?" + urllib.parse.urlencode(params)
    for i in range(6):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 * (i + 1))
    raise RuntimeError("429")
raw = json.load(open("tools/cache/flowers_raw.json", encoding="utf-8"))
MANUAL = json.load(open("tools/title_overrides.json", encoding="utf-8"))
def stem(n): return re.split(r"（| / ", n)[0].strip()
try: cache = json.load(open("tools/cache/images.json", encoding="utf-8"))
except Exception: cache = {}
names = []
for f in raw:
    s = stem(f["name"])
    if s not in names: names.append(s)
todo = [n for n in names if not (cache.get(n) or {}).get("file")]
def lookup(titles_by_name):
    titles = list(titles_by_name.values())
    for i in range(0, len(titles), 40):
        chunk = titles[i:i+40]
        d = api("ja.wikipedia.org", {"action": "query", "titles": "|".join(chunk), "redirects": 1,
                "prop": "pageimages|pageprops", "piprop": "name", "ppprop": "disambiguation"})
        q = d["query"]; norm = {x["from"]: x["to"] for x in q.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in q.get("redirects", [])}
        pages = {p["title"]: p for p in q["pages"]}
        for n, t in titles_by_name.items():
            if t not in chunk: continue
            tt = norm.get(t, t); tt = redir.get(tt, tt); p = pages.get(tt, {})
            dis = "disambiguation" in (p.get("pageprops") or {})
            cache[n] = {"wiki": tt if not p.get("missing") else None, "file": None if dis else p.get("pageimage"), "disambig": dis}
        time.sleep(1)
lookup({n: MANUAL.get(n, n) for n in todo})
# 2回目: 見つからないものは「〜属」で
miss = {n: n + "属" for n in names if not cache[n].get("file") and n not in MANUAL}
lookup(miss)
# 手動で差し替える画像（イラスト・旗・果実などになっていたもの）
for n, f in json.load(open("tools/image_overrides.json", encoding="utf-8")).items():
    if n in cache and cache[n].get("file") != f:
        cache[n] = {"wiki": cache[n].get("wiki"), "file": f, "disambig": False}
# ライセンス
files = sorted({v["file"] for v in cache.values() if v.get("file") and "license" not in v})
lic = {}
for i in range(0, len(files), 40):
    chunk = files[i:i+40]
    d = api("commons.wikimedia.org", {"action": "query", "titles": "|".join("File:" + f for f in chunk),
            "prop": "imageinfo", "iiprop": "url|extmetadata|mime", "iiurlwidth": 720})
    for p in d["query"]["pages"]:
        ii = (p.get("imageinfo") or [{}])[0]; m = ii.get("extmetadata", {})
        g = lambda k: re.sub(r"<[^>]+>", "", (m.get(k) or {}).get("value", "")).strip()
        lic[p["title"][5:].replace(" ", "_")] = {"thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "mime": ii.get("mime"),
            "license": g("LicenseShortName"), "artist": g("Artist")[:120], "credit": g("Credit")[:120]}
    time.sleep(1)
for n, v in cache.items():
    f = v.get("file")
    if f and f in lic: v.update(lic[f])
json.dump(cache, open("tools/cache/images.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
ok = [n for n in names if cache[n].get("thumb")]
print(len(ok), "/", len(names), "with image")
print("missing:", [n for n in names if not cache[n].get("thumb")])
