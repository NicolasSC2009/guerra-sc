#!/usr/bin/env python3
"""Gera os recursos graficos proprios do GUERRA SC (icones SVG, sprites 16x16
das construcoes, bandeiras geometricas, favicon).

Todos os desenhos abaixo foram feitos do zero para este projeto (formas
geometricas simples) e ficam sob a mesma licenca MIT do codigo. Nenhum arquivo
de imagem do OpenFront e usado. Os NOMES dos arquivos foram mantidos iguais aos
originais para nao precisar mexer nos imports do cliente.

Uso:  python3 tools/make_assets.py
"""
import json
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, "resources", "images")
BUILD = os.path.join(IMG, "buildings")
FLAGS = os.path.join(ROOT, "resources", "flags")


def svg(body: str, size: int = 24) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" '
        f'width="{size}" height="{size}">{body}</svg>\n'
    )


# --- formas (usam {c} como cor) -------------------------------------------
SHAPES = {
    "sword": '<path d="M19 3h2v2L10 16l-2-2z" fill="{c}"/>'
    '<path d="M5 13l6 6-1.5 1.5-2-2L5 21l-2-2 2.5-2.5-2-2z" fill="{c}"/>',
    "shield": '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="{c}"/>',
    "city": '<path d="M3 21V10h5V6h4V3h4v8h5v10z" fill="{c}"/>'
    '<path d="M13 6h2v2h-2zM5 13h2v2H5zM10 9h2v2h-2zM18 14h2v2h-2zM14 12h2v2h-2z" fill="#0004"/>',
    "anchor": '<circle cx="12" cy="4.5" r="2.5" fill="none" stroke="{c}" stroke-width="2"/>'
    '<path d="M11 7h2v12.5c2.5-.4 4.5-2.3 5-4.5h-2l3-4 3 4h-2c-.7 4-4.4 7-8 7s-7.3-3-8-7H2l3-4 3 4H6c.5 2.2 2.5 4.1 5 4.5zM8 10h8v2H8z" fill="{c}"/>',
    "boat": '<path d="M2 14h20l-3 6H5z" fill="{c}"/><path d="M11 3h2v10h-2z" fill="{c}"/>'
    '<path d="M13 4l6 7h-6z" fill="{c}"/>',
    "battleship": '<path d="M1 14h22l-3 5H4z" fill="{c}"/><path d="M6 10h10v4H6z" fill="{c}"/>'
    '<path d="M9 6h4v4H9zM16 11h6v1h-6z" fill="{c}"/>',
    "silo": '<path d="M4 21h16v-3H4z" fill="{c}"/><path d="M10 18V7l2-5 2 5v11z" fill="{c}"/>'
    '<path d="M8 18l2-4v4zM16 18l-2-4v4z" fill="{c}"/>',
    "sam": '<path d="M3 21h18v-3H3z" fill="{c}"/><path d="M6 18l9-11 2 1.6-9 11z" fill="{c}"/>'
    '<path d="M15 4l4-1-1 4z" fill="{c}"/>',
    "nuke": '<circle cx="12" cy="12" r="2" fill="{c}"/>'
    '<path d="M12 12L7.5 4.2A9 9 0 0 1 16.5 4.2zM12 12l9 0a9 9 0 0 1-4.5 7.8zM12 12l-4.5 7.8A9 9 0 0 1 3 12z" fill="{c}"/>',
    "mushroom": '<path d="M5 11c0-4 3-7 7-7s7 3 7 7c0 2-2 3-4 3h-6c-2 0-4-1-4-3z" fill="{c}"/>'
    '<path d="M10 14h4v5h-4z" fill="{c}"/><path d="M4 20h16v2H4z" fill="{c}"/>',
    "mirv": '<path d="M12 2l3 5h-2v6h-2V7H9z" fill="{c}"/><path d="M5 9l3 5H6v6H4v-6H2z" fill="{c}"/>'
    '<path d="M19 9l3 5h-2v6h-2v-6h-2z" fill="{c}"/>',
    "alliance": '<circle cx="8.5" cy="12" r="5" fill="none" stroke="{c}" stroke-width="2.5"/>'
    '<circle cx="15.5" cy="12" r="5" fill="none" stroke="{c}" stroke-width="2.5"/>',
    "alliance_request": '<circle cx="8.5" cy="13" r="5" fill="none" stroke="{c}" stroke-width="2.5"/>'
    '<circle cx="15.5" cy="13" r="5" fill="none" stroke="{c}" stroke-width="2.5" stroke-dasharray="3 2"/>'
    '<circle cx="20" cy="4" r="3" fill="#f5b800"/>',
    "traitor": '<path d="M12 21l-8.5-8.5A5 5 0 0 1 12 6a5 5 0 0 1 8.5 6.5z" fill="{c}"/>'
    '<path d="M12 6l-2 5 3 2-2 6" fill="none" stroke="#000" stroke-width="1.6"/>',
    "target": '<circle cx="12" cy="12" r="7" fill="none" stroke="{c}" stroke-width="2"/>'
    '<circle cx="12" cy="12" r="2.5" fill="{c}"/>'
    '<path d="M11 1h2v6h-2zM11 17h2v6h-2zM1 11h6v2H1zM17 11h6v2h-6z" fill="{c}"/>',
    "embargo": '<circle cx="12" cy="12" r="9" fill="none" stroke="{c}" stroke-width="2.5"/>'
    '<path d="M5.6 7.4l1.8-1.8 11 11-1.8 1.8z" fill="{c}"/>'
    '<text x="12" y="16" font-size="10" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="{c}">$</text>',
    "donate": '<circle cx="12" cy="8" r="5" fill="{c}"/>'
    '<path d="M2 16h6l3 2h5v2H4l-2-1z" fill="{c}"/><path d="M16 15l5-2 1 2-5 3z" fill="{c}"/>',
    "emoji": '<circle cx="12" cy="12" r="9" fill="none" stroke="{c}" stroke-width="2"/>'
    '<circle cx="9" cy="10" r="1.5" fill="{c}"/><circle cx="15" cy="10" r="1.5" fill="{c}"/>'
    '<path d="M7.5 14a5 5 0 0 0 9 0z" fill="{c}"/>',
    "build": '<path d="M3 6l5-3 4 2-2 2 1 1-2 2-1-1-2 2z" fill="{c}"/>'
    '<path d="M10 10l2-2 9 9-2 2z" fill="{c}"/>',
    "info": '<circle cx="12" cy="12" r="10" fill="{c}"/>'
    '<path d="M11 10h2v8h-2zM11 6h2v2h-2z" fill="#000"/>',
    "x": '<path d="M5 3.5L3.5 5 10.5 12 3.5 19 5 20.5 12 13.5 19 20.5 20.5 19 13.5 12 20.5 5 19 3.5 12 10.5z" fill="{c}"/>',
    "crown": '<path d="M3 18L2 7l5 4 5-7 5 7 5-4-1 11z" fill="{c}"/><path d="M3 19h18v2H3z" fill="{c}"/>',
    "disabled": '<circle cx="12" cy="12" r="9" fill="none" stroke="{c}" stroke-width="2.5"/>'
    '<path d="M5.6 7.4l1.8-1.8 11 11-1.8 1.8z" fill="{c}"/>',
    "coin": '<circle cx="12" cy="12" r="10" fill="#f5b800"/><circle cx="12" cy="12" r="7" fill="none" stroke="#c78f00" stroke-width="1.5"/>'
    '<text x="12" y="16.5" font-size="11" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="#8a6200">$</text>',
    "question": '<circle cx="12" cy="12" r="10" fill="{c}"/>'
    '<text x="12" y="17" font-size="14" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="#000">?</text>',
    # --- GUERRA SC fase 2 ---
    "mine": '<path d="M2 21l5-9h10l5 9z" fill="{c}"/><path d="M8 21l2-5h4l2 5z" fill="#0006"/>'
    '<path d="M4 4c3-2 7-2 10 0l-1 1.5C10.5 4 7.5 4 5 5.5z" fill="{c}"/><path d="M8.6 4.6l1.8-.6 3 7-1.8.6z" fill="{c}"/>'
    '<circle cx="18" cy="6" r="2.2" fill="{c}"/><circle cx="20.5" cy="9" r="1.5" fill="{c}"/>',
    "airport": '<path d="M9 21V11h6v10z" fill="{c}"/><path d="M7 7h10l-1 4H8z" fill="{c}"/>'
    '<path d="M9 8h6v2H9z" fill="#0006"/><path d="M11 3h2v4h-2z" fill="{c}"/><path d="M3 21h18v1.5H3z" fill="{c}"/>',
    "plane": '<path d="M11 2h2l1 7 8 4v2l-8-2-.5 5 2.5 2v1.5l-4-1-4 1V20l2.5-2-.5-5-8 2v-2l8-4z" fill="{c}"/>',
    "drone": '<circle cx="5" cy="5" r="3" fill="none" stroke="{c}" stroke-width="1.6"/>'
    '<circle cx="19" cy="5" r="3" fill="none" stroke="{c}" stroke-width="1.6"/>'
    '<circle cx="5" cy="19" r="3" fill="none" stroke="{c}" stroke-width="1.6"/>'
    '<circle cx="19" cy="19" r="3" fill="none" stroke="{c}" stroke-width="1.6"/>'
    '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="{c}" stroke-width="2"/><rect x="9" y="9" width="6" height="6" rx="1" fill="{c}"/>',
    "antiair": '<path d="M3 21h18v-3H3z" fill="{c}"/><path d="M7 18l1.5-6h7l1.5 6z" fill="{c}"/>'
    '<path d="M9.5 12.5L15 3l1.6.9-5.5 9.6zM12.5 12.5L18 3l1.6.9-5.5 9.6z" fill="{c}"/>',
    "poison": '<circle cx="12" cy="11" r="7.5" fill="{c}"/><circle cx="9" cy="10" r="2" fill="#000"/>'
    '<circle cx="15" cy="10" r="2" fill="#000"/><path d="M10 14.5h4l-.5 2h-3z" fill="#000"/>'
    '<path d="M8 18h8v3H8z" fill="{c}"/><path d="M10 18v3M12 18v3M14 18v3" stroke="#000" stroke-width=".8"/>',
    "train": '<rect x="4" y="3" width="16" height="13" rx="3" fill="{c}"/><rect x="6.5" y="5.5" width="11" height="4" fill="#0006"/>'
    '<circle cx="8" cy="13" r="1.4" fill="#000"/><circle cx="16" cy="13" r="1.4" fill="#000"/>'
    '<path d="M7 16l-3 5h2l2-3h8l2 3h2l-3-5z" fill="{c}"/>',
}

ICONS = {
    # nome do arquivo: (forma, cor)
    "SwordIcon.svg": ("sword", "#222"),
    "SwordIconWhite.svg": ("sword", "#fff"),
    "ShieldIcon.svg": ("shield", "#222"),
    "ShieldIconWhite.svg": ("shield", "#fff"),
    "CityIcon.svg": ("city", "#222"),
    "CityIconWhite.svg": ("city", "#fff"),
    "PortIcon.svg": ("anchor", "#fff"),
    "AnchorIcon.svg": ("anchor", "#222"),
    "BoatIcon.svg": ("boat", "#222"),
    "BoatIconWhite.svg": ("boat", "#fff"),
    "BattleshipIconWhite.svg": ("battleship", "#fff"),
    "MissileSiloIconWhite.svg": ("silo", "#fff"),
    "SamLauncherIconWhite.svg": ("sam", "#fff"),
    "NukeIconWhite.svg": ("nuke", "#fff"),
    "NukeIconRed.svg": ("nuke", "#e02020"),
    "MushroomCloudIconWhite.svg": ("mushroom", "#fff"),
    "MIRVIcon.svg": ("mirv", "#fff"),
    "AllianceIcon.svg": ("alliance", "#3fbf3f"),
    "AllianceIconWhite.svg": ("alliance", "#fff"),
    "AllianceRequestIcon.svg": ("alliance_request", "#3fbf3f"),
    "TraitorIcon.svg": ("traitor", "#e02020"),
    "TraitorIconWhite.svg": ("traitor", "#fff"),
    "TargetIcon.svg": ("target", "#e02020"),
    "TargetIconWhite.svg": ("target", "#fff"),
    "EmbargoIcon.svg": ("embargo", "#e08020"),
    "DonateIconWhite.svg": ("donate", "#fff"),
    "EmojiIconWhite.svg": ("emoji", "#fff"),
    "BuildIconWhite.svg": ("build", "#fff"),
    "InfoIcon.svg": ("info", "#fff"),
    "XIcon.svg": ("x", "#fff"),
    "CrownIcon.svg": ("crown", "#f5b800"),
    "DisabledIcon.svg": ("disabled", "#e02020"),
    "GoldCoinIcon.svg": ("coin", "#f5b800"),
    "QuestionMarkIcon.svg": ("question", "#fff"),
    # GUERRA SC fase 2
    "CoalMineIconWhite.svg": ("mine", "#fff"),
    "AirportIconWhite.svg": ("airport", "#fff"),
    "AirplaneIconWhite.svg": ("plane", "#fff"),
    "DroneIconWhite.svg": ("drone", "#fff"),
    "AntiAirIconWhite.svg": ("antiair", "#fff"),
    "RonaldoIconWhite.svg": ("poison", "#7dff5a"),
    "TrainIconWhite.svg": ("train", "#fff"),
}

# Favicon / logotipo proprio: escudo verde e vermelho (cores livres) com "G".
FAVICON = (
    '<path d="M12 1l10 3.5v7c0 6-4.3 10.5-10 12.5C6.3 22 2 17.5 2 11.5v-7z" fill="#1c7a3a"/>'
    '<path d="M12 1l10 3.5v7c0 6-4.3 10.5-10 12.5z" fill="#c62828"/>'
    '<text x="12" y="16.5" font-size="12" text-anchor="middle" font-family="sans-serif" '
    'font-weight="bold" fill="#fff">G</text>'
)

# --- sprites 16x16 (mascara alfa; o jogo pinta com a cor do dono) ----------
SPRITES = {
    "cityAlt1.png": [
        "................",
        "................",
        "......####......",
        "......#..#......",
        "..###.#..#......",
        "..#.#.#..#.###..",
        "..#.#.#..#.#.#..",
        "..#.###..###.#..",
        "..#..........#..",
        "..#.##.##.##.#..",
        "..#..........#..",
        "..############..",
        "................",
        "................",
        "................",
        "................",
    ],
    "fortAlt2.png": [
        "................",
        "................",
        "...#.#.##.#.#...",
        "...##########...",
        "...#........#...",
        "...#........#...",
        "...#...##...#...",
        "...#..####..#...",
        "...#..####..#...",
        "....#.####.#....",
        ".....#....#.....",
        "......#..#......",
        ".......##.......",
        "................",
        "................",
        "................",
    ],
    "port1.png": [
        "................",
        "................",
        ".......##.......",
        "......#..#......",
        ".......##.......",
        ".....######.....",
        ".......##.......",
        ".......##.......",
        "..#....##....#..",
        ".###...##...###.",
        "..##...##...##..",
        "...###.##.###...",
        ".....######.....",
        "................",
        "................",
        "................",
    ],
    "silo1.png": [
        "................",
        "................",
        ".......##.......",
        "......####......",
        "......#..#......",
        "......#..#......",
        "......#..#......",
        "......#..#......",
        "......#..#......",
        ".....##..##.....",
        "....#.#..#.#....",
        "...##########...",
        "...#........#...",
        "...##########...",
        "................",
        "................",
    ],
    "silo4.png": [
        "................",
        "................",
        "..........###...",
        ".........#.##...",
        "........#.#.#...",
        ".......#.#......",
        "......#.#.......",
        ".....#.#........",
        "....#.#.........",
        "...#.#..........",
        "...##...........",
        "..############..",
        "..#..........#..",
        "..############..",
        "................",
        "................",
    ],
}
# GUERRA SC fase 2: mina de carvao, aeroporto e antiaerea
SPRITES["mine1.png"] = [
    "................",
    "................",
    "...##......##...",
    "....##....##....",
    ".....##..##.....",
    "......####......",
    "......####......",
    ".....##..##.....",
    "....##....##....",
    "...##......##...",
    "................",
    "..############..",
    "...#........#...",
    "....########....",
    ".....#....#.....",
    "................",
]
SPRITES["airport1.png"] = [
    "................",
    ".......##.......",
    ".......##.......",
    "......####......",
    "......####......",
    "..############..",
    ".##############.",
    "......####......",
    ".......##.......",
    ".......##.......",
    "......####......",
    ".....######.....",
    "................",
    "..############..",
    "................",
    "................",
]
SPRITES["antiair1.png"] = [
    "................",
    "........#....#..",
    ".......#....#...",
    "......#....#....",
    ".....#....#.....",
    "....#....#......",
    "...##...##......",
    "...#######......",
    "..#########.....",
    "..##.....##.....",
    "..#########.....",
    "..############..",
    "..#..........#..",
    "..############..",
    "................",
    "................",
]
SPRITES["antiair1-reloading.png"] = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "...##...........",
    "...#######......",
    "..#########.....",
    "..##.....##.....",
    "..#########.....",
    "..############..",
    "..#..........#..",
    "..############..",
    "................",
    "................",
]

# recarregando: mesmo lancador, sem o missil (so a base e o trilho)
SPRITES["silo4-reloading.png"] = [
    "................",
    "................",
    "................",
    "................",
    "................",
    ".......#........",
    "......#.........",
    ".....#..........",
    "....#...........",
    "...#............",
    "...##...........",
    "..############..",
    "..#..........#..",
    "..############..",
    "................",
    "................",
]

# --- bandeiras geometricas (3:4 retrato, como o jogo espera) ---------------
# (codigo, nome, desenho)
FLAG_DEFS = [
    ("verde-branco", "Verde e branco", [("h", ["#1c7a3a", "#ffffff"])]),
    ("vermelho-branco", "Vermelho e branco", [("h", ["#c62828", "#ffffff"])]),
    ("tricolor-sc", "Tricolor verde/branco/vermelho", [("h", ["#1c7a3a", "#ffffff", "#c62828"])]),
    ("azul-amarelo", "Azul e amarelo", [("v", ["#1e4fa0", "#f5c400"])]),
    ("preto-amarelo", "Preto e amarelo", [("v", ["#111111", "#f5c400"])]),
    ("azul-branco", "Azul e branco", [("h", ["#1e4fa0", "#ffffff", "#1e4fa0"])]),
    ("laranja-preto", "Laranja e preto", [("h", ["#f07800", "#111111"])]),
    ("roxo-branco", "Roxo e branco", [("v", ["#6a1b9a", "#ffffff", "#6a1b9a"])]),
    ("estrela-verde", "Estrela em campo verde", [("h", ["#1c7a3a"]), ("star", "#ffffff")]),
    ("estrela-azul", "Estrela em campo azul", [("h", ["#1e4fa0"]), ("star", "#f5c400")]),
    ("cruz-vermelha", "Cruz vermelha", [("h", ["#ffffff"]), ("cross", "#c62828")]),
    ("cruz-azul", "Cruz azul", [("h", ["#ffffff"]), ("cross", "#1e4fa0")]),
    ("diagonal", "Diagonal verde e vermelho", [("diag", ["#1c7a3a", "#c62828"])]),
    ("circulo", "Circulo amarelo", [("h", ["#c62828"]), ("circle", "#f5c400")]),
]


def flag_svg(parts) -> str:
    W, H = 30, 40
    out = []
    for kind, arg in parts:
        if kind in ("h", "v"):
            n = len(arg)
            for i, col in enumerate(arg):
                if kind == "h":
                    out.append(f'<rect x="0" y="{H * i / n:.2f}" width="{W}" height="{H / n + 0.1:.2f}" fill="{col}"/>')
                else:
                    out.append(f'<rect x="{W * i / n:.2f}" y="0" width="{W / n + 0.1:.2f}" height="{H}" fill="{col}"/>')
        elif kind == "star":
            out.append(f'<path d="M15 10l2.9 8.9H27l-7.5 5.4 2.9 8.9-7.4-5.4-7.4 5.4 2.9-8.9L3 18.9h9.1z" fill="{arg}"/>')
        elif kind == "cross":
            out.append(f'<rect x="12" y="0" width="6" height="{H}" fill="{arg}"/><rect x="0" y="17" width="{W}" height="6" fill="{arg}"/>')
        elif kind == "diag":
            out.append(f'<rect width="{W}" height="{H}" fill="{arg[0]}"/><path d="M{W} 0V{H}H0z" fill="{arg[1]}"/>')
        elif kind == "circle":
            out.append(f'<circle cx="15" cy="20" r="8" fill="{arg}"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{"".join(out)}</svg>\n'


def main():
    os.makedirs(IMG, exist_ok=True)
    os.makedirs(BUILD, exist_ok=True)
    os.makedirs(FLAGS, exist_ok=True)
    for name, (shape, color) in ICONS.items():
        with open(os.path.join(IMG, name), "w") as f:
            f.write(svg(SHAPES[shape].replace("{c}", color)))
    with open(os.path.join(IMG, "Favicon.svg"), "w") as f:
        f.write(svg(FAVICON, 64))

    for name, rows in SPRITES.items():
        assert len(rows) == 16 and all(len(r) == 16 for r in rows), name
        im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == "#":
                    im.putpixel((x, y), (255, 255, 255, 255))
        im.save(os.path.join(BUILD, name))

    # "mapa aleatorio": quadro escuro com um ponto de interrogacao em pixels
    im = Image.new("RGBA", (200, 100), (40, 40, 40, 255))
    q = [
        "..####..",
        ".##..##.",
        ".....##.",
        "....##..",
        "...##...",
        "...##...",
        "........",
        "...##...",
    ]
    for y, row in enumerate(q):
        for x, ch in enumerate(row):
            if ch == "#":
                for dy in range(10):
                    for dx in range(10):
                        im.putpixel((60 + x * 10 + dx, 10 + y * 10 + dy), (200, 200, 200, 255))
    im.save(os.path.join(IMG, "RandomMap.png"))

    # "xx" = sem bandeira (o seletor mostra este quadro vazio)
    with open(os.path.join(FLAGS, "xx.svg"), "w") as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 40" width="30" height="40">'
                '<rect x="1" y="1" width="28" height="38" fill="none" stroke="#999" stroke-width="2" stroke-dasharray="4 3"/></svg>\n')
    countries = [{"code": "xx", "name": "Nenhuma"}]
    for code, name, parts in FLAG_DEFS:
        with open(os.path.join(FLAGS, code + ".svg"), "w") as f:
            f.write(flag_svg(parts))
        countries.append({"code": code, "continent": "Geral", "name": name})
    with open(os.path.join(ROOT, "src", "client", "data", "countries.json"), "w") as f:
        json.dump(countries, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"{len(ICONS) + 1} icones, {len(SPRITES)} sprites, {len(FLAG_DEFS)} bandeiras")


if __name__ == "__main__":
    main()
