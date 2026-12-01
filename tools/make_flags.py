#!/usr/bin/env python3
"""GUERRA SC (fase 3): instala as bandeiras das cidades de SC no jogo.

Le data/flags/cidades.json e data/flags/sources.json, copia os PNGs 64x43
(data/flags/<id IBGE>.png) para resources/flags/ e grava a lista usada pelo
seletor de bandeiras em src/client/data/flags.json. So entram as cidades com
status "encontrada" (Brusque e Imbituba ficam de fora).
"""
import json
import os
import shutil
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "flags")
OUT = os.path.join(ROOT, "resources", "flags")


def sort_key(name: str) -> str:
    return unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode().lower()


def main():
    sources = json.load(open(os.path.join(DATA, "sources.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    flags = []
    for s in sources:
        if s.get("status") != "encontrada":
            continue
        src = os.path.join(DATA, f"{s['id']}.png")
        if not os.path.exists(src):
            continue
        shutil.copyfile(src, os.path.join(OUT, f"{s['id']}.png"))
        flags.append(
            {
                "code": s["id"],
                "name": s["cidade"],
                "license": s.get("licenca"),
                "author": s.get("autor"),
                "url": s.get("url_origem"),
            }
        )
    flags.sort(key=lambda f: sort_key(f["name"]))
    # "sem bandeira": quadro tracejado 3:2
    with open(os.path.join(OUT, "xx.svg"), "w") as f:
        f.write(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 43" width="64" height="43">'
            '<rect x="2" y="2" width="60" height="39" fill="none" stroke="#888" stroke-width="3" '
            'stroke-dasharray="6 4"/></svg>\n'
        )
    with open(os.path.join(ROOT, "src", "client", "data", "flags.json"), "w", encoding="utf-8") as f:
        json.dump(flags, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"{len(flags)} bandeiras em resources/flags/")


if __name__ == "__main__":
    main()
