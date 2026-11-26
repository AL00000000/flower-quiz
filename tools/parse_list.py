"""hananokotoba.com の花言葉一覧ページ(tools/cache/list.html)を flowers_raw.json に変換。"""
import re, json, html
t = open("tools/cache/list.html", encoding="utf-8").read()
rows = re.findall(r'<td><a href="(https://hananokotoba\.com/[^"]+)"[^>]*><strong>(.*?)</strong></a>(.*?)</td>', t, re.S)
out = []
for url, name, body in rows:
    name = html.unescape(re.sub(r"<[^>]+>", "", name)).strip()
    parts = re.split(r"<br\s*/?>", body)
    general, variants = [], {}
    for p in parts:
        p = html.unescape(re.sub(r"<[^>]+>", "", p)).strip()
        if not p: continue
        m = re.match(r"【(.*?)】(.*)", p) or re.match(r"≪(.*?)≫(.*)", p)
        if not m: continue
        words = re.findall(r"「(.*?)」", m.group(2))
        if m.group(1) == "全般": general += words
        else: variants[m.group(1)] = words
    out.append({"name": name, "url": url, "general": general, "variants": variants})
json.dump(out, open("tools/cache/flowers_raw.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out), "flowers;", sum(1 for f in out if f["general"]), "with general")
import collections
c = collections.Counter(len(f["general"]) for f in out); print(sorted(c.items()))
print([f["name"] for f in out if not f["general"]][:30])
