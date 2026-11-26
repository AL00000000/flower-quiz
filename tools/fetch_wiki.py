"""ja.wikipediaの各花の記事本文から「花言葉」を含む文を抜き出す(生データ確認用)。"""
import json, re, sys, time, urllib.request, urllib.parse, urllib.error, os
UA = "flower-quiz-builder/0.1 (https://github.com/; personal quiz app)"
FLOWERS = sys.argv[1].split(",")
def get(params):
    url = "https://ja.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for i in range(6):
        try:
            return json.load(urllib.request.urlopen(req, timeout=30))
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(10 * (i + 1))
    raise RuntimeError("429 repeated")
os.makedirs("tools/cache", exist_ok=True)
try: out = json.load(open("tools/cache/wiki_raw.json",encoding="utf-8"))
except Exception: out = {}
for f in FLOWERS:
    if f in out: continue
    d = get({"action":"query","prop":"extracts|pageimages","explaintext":1,"titles":f,"redirects":1,"format":"json","pithumbsize":800,"piprop":"thumbnail|name"})
    p = list(d["query"]["pages"].values())[0]
    txt = p.get("extract","")
    sents = [s for s in re.split(r"(?<=。)|\n", txt) if "花言葉" in s]
    out[f] = {"title": p.get("title"), "sents": sents, "image": p.get("pageimage"), "thumb": (p.get("thumbnail") or {}).get("source")}
    json.dump(out, open("tools/cache/wiki_raw.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
    time.sleep(2)
os.makedirs("tools/cache", exist_ok=True)
json.dump(out, open("tools/cache/wiki_raw.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
for f in FLOWERS:
    v = out[f]
    print("==", f, "->", v["title"], v["image"])
    for s in v["sents"]: print("   ", s.strip()[:300])
