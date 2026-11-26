"""images.json の thumb を images/<id>.jpg (幅最大640, JPEG) に保存。既存はスキップ。"""
import json, os, io, re, time, urllib.request, urllib.error, hashlib
from PIL import Image
UA = "flower-quiz-builder/0.1 (https://github.com/; personal quiz app)"
c = json.load(open("tools/cache/images.json", encoding="utf-8"))
os.makedirs("images", exist_ok=True)
def fid(name): return hashlib.md5(name.encode()).hexdigest()[:10]
n = 0
for name, v in c.items():
    if not v.get("thumb"): continue
    out = f"images/{fid(name)}.jpg"
    if os.path.exists(out) and v.get("saved_from") == v["thumb"]: continue
    url = re.sub(r"/\d+px-", "/500px-", v["thumb"])
    for i in range(6):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60).read(); break
        except urllib.error.HTTPError as e:
            if e.code != 429: print("ERR", name, e); b = None; break
            time.sleep(15 * (i + 1))
    if not b: continue
    im = Image.open(io.BytesIO(b)).convert("RGB")
    im.thumbnail((640, 640))
    im.save(out, "JPEG", quality=80, optimize=True)
    v["img"] = out; v["saved_from"] = v["thumb"]; n += 1
    if n % 20 == 0: json.dump(c, open("tools/cache/images.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    time.sleep(0.5)
json.dump(c, open("tools/cache/images.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("downloaded", n)
