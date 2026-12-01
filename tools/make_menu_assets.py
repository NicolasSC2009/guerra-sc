#!/usr/bin/env python3
"""GUERRA SC (fase 3): arte do menu, desenhada para este projeto (MIT).

Gera, na identidade da referencia visual (preto, vermelho e branco, letras
pesadas "gastas"):
  resources/images/menu/logo.png   titulo "GUERRA SC" com uma bomba no meio
  resources/images/menu/bg-sc.png  silhueta de SC em pontos vermelhos com a
                                   grade de meridianos/paralelos (fundo do menu)

As letras sao rasterizadas com a fonte Anton (SIL OFL); a imagem resultante
nao embute a fonte. Requer Pillow, numpy e scipy.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "resources", "images", "menu")
FONT = "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"
RED = (225, 16, 16)
rng = np.random.default_rng(42)


def roughen(mask: np.ndarray, amount=0.42, scale=2.2, holes=0.0006) -> np.ndarray:
    """Bordas irregulares e falhas de tinta, como carimbo gasto."""
    m = ndimage.gaussian_filter(mask.astype(float), 2.0)
    noise = ndimage.gaussian_filter(rng.random(mask.shape), scale)
    noise = (noise - noise.mean()) / (noise.std() + 1e-9)
    out = (m + amount * 0.18 * noise) > 0.5
    # pequenas falhas dentro das letras
    pits = rng.random(mask.shape) < holes
    pits = ndimage.binary_dilation(pits, iterations=2)
    out &= ~pits
    return out


def draw_bomb(size: int) -> np.ndarray:
    """Bomba de aviao vista de frente (aletas em cima, simbolo radioativo)."""
    s = size
    im = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(im)
    cx = s / 2
    # aletas
    d.polygon([(cx - s * 0.30, s * 0.02), (cx - s * 0.08, s * 0.26), (cx - s * 0.30, s * 0.30)], fill=255)
    d.polygon([(cx + s * 0.30, s * 0.02), (cx + s * 0.08, s * 0.26), (cx + s * 0.30, s * 0.30)], fill=255)
    d.rectangle([cx - s * 0.025, s * 0.0, cx + s * 0.025, s * 0.2], fill=255)
    # corpo
    d.rectangle([cx - s * 0.16, s * 0.17, cx + s * 0.16, s * 0.30], fill=255)
    d.ellipse([cx - s * 0.30, s * 0.26, cx + s * 0.30, s * 0.98], fill=255)
    # simbolo radioativo vazado
    ccx, ccy, r = cx, s * 0.64, s * 0.22
    d.ellipse([ccx - r, ccy - r, ccx + r, ccy + r], fill=0)
    r2 = r * 0.86
    d.ellipse([ccx - r2, ccy - r2, ccx + r2, ccy + r2], fill=255)
    for a in (90, 210, 330):
        d.pieslice([ccx - r2 * 0.95, ccy - r2 * 0.95, ccx + r2 * 0.95, ccy + r2 * 0.95], -a - 30, -a + 30, fill=0)
    rc = r * 0.2
    d.ellipse([ccx - rc * 1.5, ccy - rc * 1.5, ccx + rc * 1.5, ccy + rc * 1.5], fill=255)
    d.ellipse([ccx - rc, ccy - rc, ccx + rc, ccy + rc], fill=0)
    return np.array(im) > 127


def make_logo():
    H = 220
    font = ImageFont.truetype(FONT, 190)
    parts = ["GUERRA", None, "SC"]
    widths = []
    for p in parts:
        if p is None:
            widths.append(int(H * 0.78))
        else:
            b = font.getbbox(p)
            widths.append(b[2] - b[0])
    gap = 26
    W = sum(widths) + gap * (len(parts) - 1) + 40
    canvas = np.zeros((H, W), bool)
    bomb_mask = np.zeros((H, W), bool)
    x = 20
    for p, w in zip(parts, widths):
        if p is None:
            b = draw_bomb(int(H * 0.86))
            y0 = int(H * 0.04)
            bomb_mask[y0 : y0 + b.shape[0], x + (w - b.shape[1]) // 2 : x + (w - b.shape[1]) // 2 + b.shape[1]] = b
        else:
            im = Image.new("L", (w + 20, H), 0)
            d = ImageDraw.Draw(im)
            bb = font.getbbox(p)
            d.text((-bb[0], (H - (bb[3] - bb[1])) // 2 - bb[1]), p, font=font, fill=255)
            canvas[:, x : x + w + 20] |= np.array(im)[:, : min(w + 20, W - x)] > 127
        x += w + gap
    canvas = roughen(canvas)
    bomb_mask = roughen(bomb_mask, amount=0.25, holes=0.0008)
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[canvas] = (255, 255, 255, 255)
    rgba[bomb_mask] = (*RED, 255)
    # sombra dura vermelha escura deslocada, para descolar do fundo
    shadow = ndimage.shift(canvas.astype(float), (6, 6), order=0) > 0.5
    sh = shadow & ~canvas & ~bomb_mask
    rgba[sh] = (120, 0, 0, 255)
    # falhas de tinta ficam transparentes (sem a sombra aparecendo dentro)
    holes = ndimage.binary_fill_holes(canvas) & ~canvas & ~bomb_mask
    rgba[holes] = (0, 0, 0, 0)
    img = Image.fromarray(rgba, "RGBA")
    img = img.crop(img.getbbox())
    img.save(os.path.join(OUT, "logo.png"), optimize=True)
    print("logo", img.size)


def make_background():
    path = os.path.join(ROOT, "resources", "maps", "SantaCatarina.bin")
    raw = np.fromfile(path, np.uint8)
    w = int(raw[0]) | (int(raw[1]) << 8)
    h = int(raw[2]) | (int(raw[3]) << 8)
    terr = raw[4:].reshape(h, w)
    land = (terr & 0x80) > 0
    step = 10
    scale = 0.75  # px de saida por px do mapa
    W, H = int(w * scale), int(h * scale)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # grade: meridianos e paralelos de 0,5 grau (mapa: lon -53,9..-48,1; lat -29,4..-25,9)
    lon0, lon1, lat0, lat1 = -53.9, -48.1, -29.4, -25.9
    for lon in np.arange(-53.5, -48.0, 0.5):
        x = (lon - lon0) / (lon1 - lon0) * W
        d.line([(x, 0), (x, H)], fill=(*RED, 70), width=1)
    for lat in np.arange(-29.0, -25.8, 0.5):
        y = (lat1 - lat) / (lat1 - lat0) * H
        d.line([(0, y), (W, y)], fill=(*RED, 70), width=1)
    r = step * scale * 0.26
    for y in range(step // 2, h, step):
        for x in range(step // 2, w, step):
            if land[y, x]:
                X, Y = x * scale, y * scale
                d.ellipse([X - r, Y - r, X + r, Y + r], fill=(*RED, 255))
    img.save(os.path.join(OUT, "bg-sc.png"), optimize=True)
    print("bg", img.size)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    make_logo()
    make_background()
