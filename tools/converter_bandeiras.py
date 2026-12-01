"""Converte uma bandeira (SVG ou raster) para PNG 64x43, mantendo a proporcao e preenchendo com transparencia.
Uso: python3 -I converter_bandeiras.py <entrada> <saida.png>
"""
import subprocess, sys, os, tempfile
from PIL import Image

W, H = 64, 43
src, dst = sys.argv[1], sys.argv[2]

if src.lower().endswith(".svg"):
    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    tmp.close()
    subprocess.run(["rsvg-convert", "-w", "640", "-a", "-b", "none", "-o", tmp.name, src], check=True)
    img = Image.open(tmp.name).convert("RGBA")
    os.unlink(tmp.name)
else:
    img = Image.open(src).convert("RGBA")

scale = min(W / img.width, H / img.height)
nw, nh = max(1, round(img.width * scale)), max(1, round(img.height * scale))
img = img.resize((nw, nh), Image.LANCZOS)
canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
canvas.paste(img, ((W - nw) // 2, (H - nh) // 2), img)
canvas.save(dst, "PNG", optimize=True)
print(dst, canvas.size, "fit", nw, "x", nh)
