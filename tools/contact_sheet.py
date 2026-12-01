import json, sys, os, subprocess, tempfile
from PIL import Image, ImageDraw
cid = json.load(open(sys.argv[1], encoding="utf-8"))
orig, out = sys.argv[2], sys.argv[3]
cols, cell_w, cell_h = 6, 200, 150
rows = (len(cid) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), "white")
d = ImageDraw.Draw(sheet)
for i, c in enumerate(cid):
    x, y = (i % cols) * cell_w, (i // cols) * cell_h
    path = None
    for ext in ("svg", "png"):
        p = os.path.join(orig, f"{c['id']}.{ext}")
        if os.path.exists(p):
            path = p; break
    if path.endswith(".svg"):
        t = tempfile.NamedTemporaryFile(suffix=".png", delete=False); t.close()
        subprocess.run(["rsvg-convert", "-w", "180", "-a", "-b", "white", "-o", t.name, path], check=True)
        im = Image.open(t.name).convert("RGB"); os.unlink(t.name)
    else:
        im = Image.open(path).convert("RGBA")
        bg = Image.new("RGB", im.size, "white"); bg.paste(im, mask=im.split()[3]); im = bg
    im.thumbnail((180, 110))
    sheet.paste(im, (x + (cell_w - im.width) // 2, y + 8))
    d.text((x + 4, y + cell_h - 22), f"{i+1}. {c['nome']}", fill="black")
sheet.save(out, "PNG")
print(out, sheet.size)
