import json, sys
from PIL import Image, ImageDraw, ImageFont
d = json.load(open("flowers.json", encoding="utf-8"))
sel = [f for f in d if (sys.argv[1] == "famous") == f["famous"]]
font = ImageFont.truetype("C:/Windows/Fonts/meiryo.ttc", 18)
W, H, C = 200, 170, 8
for p in range(0, len(sel), 48):
    part = sel[p:p+48]; rows = (len(part) + C - 1) // C
    sheet = Image.new("RGB", (W * C, H * rows), "white"); dr = ImageDraw.Draw(sheet)
    for i, f in enumerate(part):
        im = Image.open(f["img"]); im.thumbnail((W - 6, H - 30))
        x, y = (i % C) * W, (i // C) * H
        sheet.paste(im, (x + 3, y + 3)); dr.text((x + 4, y + H - 26), f["name"], fill="black", font=font)
    out = f"{sys.argv[2]}/sheet_{sys.argv[1]}_{p//48}.jpg"; sheet.save(out, quality=70); print(out)
