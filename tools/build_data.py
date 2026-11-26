"""flowers_raw.json + images.json → flowers.json (アプリが読むデータ)"""
import json, re, hashlib, os
raw = json.load(open("tools/cache/flowers_raw.json", encoding="utf-8"))
img = json.load(open("tools/cache/images.json", encoding="utf-8"))
FAMOUS = set(open("tools/famous.txt", encoding="utf-8").read().split())
def stem(n): return re.split(r"（| / ", n)[0].strip()
def fid(name): return hashlib.md5(name.encode()).hexdigest()[:10]
seen_url, out = set(), []
for f in raw:
    if f["url"] in seen_url or not f["general"]: continue
    s = stem(f["name"]); v = img.get(s) or {}
    if not v.get("img") or not os.path.exists(v["img"]): continue
    seen_url.add(f["url"])
    aka = [a.strip() for a in re.findall(r"（(.*?)）", f["name"])] + [a.strip() for a in f["name"].split(" / ")[1:]]
    out.append({
        "id": fid(s), "name": s, "aka": aka,
        "words": list(dict.fromkeys(f["general"])),
        "variants": f["variants"],
        "src": f["url"],
        "img": v["img"],
        "photo": {"file": v["file"], "page": v.get("page"), "license": v.get("license"), "artist": v.get("artist") or v.get("credit") or ""},
        "wiki": v.get("wiki"),
        "famous": s in FAMOUS,
    })
out.sort(key=lambda x: x["name"])
json.dump(out, open("flowers.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "flowers,", sum(x["famous"] for x in out), "famous")
print("famous not found:", sorted(FAMOUS - {x["name"] for x in out}))
