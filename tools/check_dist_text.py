#!/usr/bin/env python3
"""GUERRA SC: confere que os arquivos de texto de um build sao texto de fato.

Alguns hosts recusam .js/.css/... que tenham bytes binarios (NUL ou de
controle). Varre a pasta (padrao: dist/) e falha se algum arquivo de texto
tiver byte 0x00-0x1F (exceto \\t \\n \\r), 0x7F, ou nao for UTF-8 valido.

Uso: python3 tools/check_dist_text.py [pasta]
"""
import os
import sys

TEXT_EXTS = {".js", ".css", ".html", ".json", ".svg", ".txt", ".map"}
ALLOWED = {0x09, 0x0A, 0x0D}


def check(path):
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


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else "dist"
    if not os.path.isdir(root):
        print(f"pasta nao encontrada: {root}")
        return 2
    checked = 0
    bad = []
    for dirpath, _, names in os.walk(root):
        for name in sorted(names):
            if os.path.splitext(name)[1].lower() not in TEXT_EXTS:
                continue
            path = os.path.join(dirpath, name)
            checked += 1
            err = check(path)
            if err:
                bad.append((path, err))
    for path, err in bad:
        print(f"FALHA {path}: {err}")
    print(f"{checked} arquivos de texto verificados, {len(bad)} com problema")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
