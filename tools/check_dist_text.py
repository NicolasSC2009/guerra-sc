#!/usr/bin/env python3
"""GUERRA SC: confere que um build so tem arquivos aceitos pelo host estatico.

1. Extensoes: falha se algum arquivo tiver extensao fora da lista aceita pelo
   host do build estatico (texto, imagens, fontes e midia). `.bin` nao e
   aceito: no build estatico os mapas saem como `.bin.txt` em base64.
2. Conteudo: alguns hosts recusam .js/.css/... com bytes binarios. Falha se
   algum arquivo de texto tiver byte 0x00-0x1F (exceto \\t \\n \\r), 0x7F,
   ou nao for UTF-8 valido.
3. Mapas: os `binary/*.bin.txt` tem de ser base64 puro ASCII que decodifica.

Uso: python3 tools/check_dist_text.py [pasta] [--no-ext]
  --no-ext  pula a checagem de extensoes (ex.: para o build de producao,
            que serve .bin, .br e .gz pelo proprio servidor).
"""
import base64
import os
import re
import sys

TEXT_EXTS = {
    ".html", ".css", ".js", ".mjs", ".json", ".txt", ".csv", ".geojson",
    ".map", ".md", ".xml", ".webmanifest", ".svg",
}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".avif"}
FONT_EXTS = {".woff", ".woff2", ".ttf", ".otf", ".eot"}
MEDIA_EXTS = {".mp3", ".ogg", ".wav", ".m4a", ".aac", ".flac", ".opus",
              ".mp4", ".webm", ".ogv", ".mov"}
ALLOWED_EXTS = TEXT_EXTS | {".wasm"} | IMAGE_EXTS | FONT_EXTS | MEDIA_EXTS
ALLOWED = {0x09, 0x0A, 0x0D}
B64 = re.compile(rb"\A[A-Za-z0-9+/]*={0,2}\Z")


def check_text(path):
    with open(path, "rb") as f:
        data = f.read()
    for i, b in enumerate(data):
        if (b < 0x20 and b not in ALLOWED) or b == 0x7F:
            return f"byte de controle 0x{b:02x} na posicao {i}"
    try:
        data.decode("utf-8")
    except UnicodeDecodeError as e:
        return f"UTF-8 invalido: {e}"
    return None


def check_b64(path):
    with open(path, "rb") as f:
        data = f.read()
    if not B64.match(data) or len(data) % 4:
        return "nao e base64 puro (A-Z a-z 0-9 + / =, sem quebras)"
    raw = base64.b64decode(data, validate=True)
    if len(raw) < 4:
        return "mapa curto demais"
    w, h = raw[0] | raw[1] << 8, raw[2] | raw[3] << 8
    if len(raw) != w * h + 4:
        return f"mapa invalido: {len(raw)} bytes para {w}x{h} + 4"
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    check_ext = "--no-ext" not in sys.argv
    root = args[0] if args else "dist"
    if not os.path.isdir(root):
        print(f"pasta nao encontrada: {root}")
        return 2
    total = checked = maps = 0
    bad = []
    for dirpath, _, names in os.walk(root):
        for name in sorted(names):
            path = os.path.join(dirpath, name)
            ext = os.path.splitext(name)[1].lower()
            total += 1
            if check_ext and ext not in ALLOWED_EXTS:
                bad.append((path, f"extensao {ext or '(nenhuma)'} nao aceita"))
                continue
            if ext in TEXT_EXTS:
                checked += 1
                err = check_text(path)
                if err:
                    bad.append((path, err))
            if name.endswith(".bin.txt"):
                maps += 1
                err = check_b64(path)
                if err:
                    bad.append((path, err))
    for path, err in bad:
        print(f"FALHA {path}: {err}")
    print(
        f"{total} arquivos, {checked} de texto verificados, "
        f"{maps} mapas base64, {len(bad)} com problema"
        + ("" if check_ext else " (extensoes nao verificadas)")
    )
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
