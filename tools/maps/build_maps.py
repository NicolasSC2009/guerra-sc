#!/usr/bin/env python3
"""Gera os mapas do GUERRA SC no formato binario do OpenFront (9866dbb).

Saidas em resources/maps/:
  <Nome>.bin       terreno, 1 byte por pixel (formato de TerrainMapGenerator.ts)
  <Nome>Mini.bin   mapa reduzido 1/2 (mesma regra do gerador original)
  <Nome>Thumb.png  miniatura (cores do gerador original)
  <Nome>.json      nacoes, nomes de bots e rotulos de lugares
e em data/preview/<Nome>.png uma previa colorida em resolucao cheia.

Formato do byte (src/core/game/GameMap.ts):
  bit7 = terra, bit6 = litoral (terra vizinha de agua ou agua vizinha de terra),
  bit5 = oceano (agua navegavel por portos/navios de guerra; agua sem este bit
  e "lago"), bits0-4 = magnitude (terra: 0-30 -> <10 planicie, 10-19
  planalto/colina, >=20 montanha; agua: ceil(dist_manhattan_ao_litoral/2)).

Uso: python3 tools/maps/build_maps.py [sc|criciuma|all]
Ver data/MAPS.md para fontes, decisoes e limiares.
"""
import json
import math
import os
import sys

import numpy as np
import rasterio
from rasterio import features
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from scipy import ndimage
from shapely.geometry import shape, mapping
from shapely.affinity import affine_transform
from shapely.ops import unary_union
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_SRC = os.environ.get("GUERRA_SC_DATA", "/home/claude/guerra-sc")
OUT = os.path.join(ROOT, "resources", "maps")
PREVIEW = os.path.join(ROOT, "data", "preview")

N4 = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)

# ---------------------------------------------------------------------------
# Configuracao dos mapas
# ---------------------------------------------------------------------------
SC = dict(
    name="SantaCatarina",
    # Retangulo: limites do DEM (-53.9..-48.3 / -29.4..-25.9) + mar a leste.
    lon_min=-53.90,
    lon_max=-48.10,
    lat_min=-29.40,
    lat_max=-25.90,
    width=2000,
    dem=os.path.join(DATA_SRC, "data_front", "sc-elevacao.tif"),
    # Limiares de altitude (m) -> tipo de terreno do jogo.
    # planicie: < 500 m | planalto/colina: 500-1100 m | montanha: >= 1100 m
    elev_breaks=(500.0, 1100.0, 1800.0),
    river_file=os.path.join(DATA_SRC, "data_front", "sc-rios.geojson"),
    river_classes=(1, 2),
    river_width_px={1: 3.0, 2: 2.0},  # diametro do traco em pixels
    min_river_component=25,
    min_lake=30,
    min_island=30,
    num_nations=40,
    nation_min_dist=55,
)

CRI = dict(
    name="Criciuma",
    lon_min=-49.50,
    lon_max=-49.22,
    lat_min=-28.88,
    lat_max=-28.61,
    width=1600,
    dem=os.path.join(DATA_SRC, "data_front", "criciuma-elevacao.tif"),
    # Relevo local (0-300 m): planicie < 60 m | colina 60-150 m | morro >= 150 m
    elev_breaks=(60.0, 150.0, 300.0),
    river_file=os.path.join(DATA_SRC, "data_front", "criciuma-rios.geojson"),
    river_min_area_km2=100,  # so trechos com area de drenagem >= 100 km2
    river_width_px=2.0,
    min_river_component=15,
    min_lake=30,
    min_island=30,
    num_nations=30,
    nation_min_dist=90,
)


# ---------------------------------------------------------------------------
def grid(cfg):
    lat0 = math.radians((cfg["lat_min"] + cfg["lat_max"]) / 2)
    W = cfg["width"]
    dx = (cfg["lon_max"] - cfg["lon_min"]) / W
    dy = dx * math.cos(lat0)  # pixels "quadrados" em km (equiretangular)
    H = int(round((cfg["lat_max"] - cfg["lat_min"]) / dy))
    H -= H % 2  # par, para o mini-mapa 1/2 nao perder linha
    assert W % 2 == 0
    transform = from_origin(cfg["lon_min"], cfg["lat_max"], dx, dy)
    return W, H, dx, dy, transform


def lonlat_to_px(transform, lon, lat):
    col, row = ~transform * (lon, lat)
    return col, row


def to_pixel_geom(geom, transform):
    inv = ~transform
    # shapely affine: [a, b, d, e, xoff, yoff]
    return affine_transform(geom, [inv.a, inv.b, inv.d, inv.e, inv.c, inv.f])


def load_dem(cfg, W, H, transform):
    out = np.full((H, W), -9999.0, np.float32)
    with rasterio.open(cfg["dem"]) as src:
        upsample = abs(transform.a) < src.res[0]
        reproject(
            source=rasterio.band(src, 1),
            destination=out,
            dst_transform=transform,
            dst_crs="EPSG:4326",
            src_nodata=-9999.0,
            dst_nodata=-9999.0,
            resampling=Resampling.bilinear if upsample else Resampling.average,
        )
    return out


def components(mask, structure=N4):
    lab, n = ndimage.label(mask, structure=structure)
    sizes = ndimage.sum(mask, lab, index=np.arange(1, n + 1)) if n else np.array([])
    return lab, n, sizes


def remove_small(mask, min_size):
    lab, n, sizes = components(mask)
    if n == 0:
        return mask
    keep = np.zeros(n + 1, bool)
    keep[1:] = sizes >= min_size
    return keep[lab]


def four_connect(mask):
    """Torna 4-conexas as ligacoes so diagonais (para rios de 1 px)."""
    m = mask.copy()
    a = m[:-1, :-1]
    b = m[:-1, 1:]
    c = m[1:, :-1]
    d = m[1:, 1:]
    diag1 = a & d & ~b & ~c
    diag2 = b & c & ~a & ~d
    m[:-1, 1:] |= diag1  # preenche o canto superior direito
    m[:-1, :-1] |= diag2
    return m


def elev_to_magnitude(elev, breaks):
    """Altitude (m) -> magnitude 0..30 em tres faixas lineares."""
    b1, b2, b3 = breaks
    e = np.clip(elev, 0, None)
    mag = np.where(
        e < b1,
        e / b1 * 9.999,
        np.where(
            e < b2,
            10 + (e - b1) / (b2 - b1) * 9.999,
            20 + np.clip((e - b2) / (b3 - b2), 0, 1) * 10,
        ),
    )
    return np.floor(mag).astype(np.int32)


def rasterize_rivers(feats, transform, W, H, width_of):
    out = np.zeros((H, W), bool)
    shapes = []
    for f in feats:
        g = to_pixel_geom(shape(f["geometry"]), transform)
        w = width_of(f["properties"])
        shapes.append((g.buffer(w / 2.0, cap_style=1), 1))
    if shapes:
        r = features.rasterize(
            shapes, out_shape=(H, W), fill=0, all_touched=False, dtype="uint8"
        )
        out = r.astype(bool)
        # linhas finas: tambem o traco central com all_touched (continuidade)
        center = features.rasterize(
            [(to_pixel_geom(shape(f["geometry"]), transform), 1) for f in feats],
            out_shape=(H, W),
            fill=0,
            all_touched=True,
            dtype="uint8",
        ).astype(bool)
        out |= center
    return four_connect(out)


# ---------------------------------------------------------------------------
def build_terrain(cfg, region_geom, sea_from_east):
    W, H, dx, dy, transform = grid(cfg)
    print(f"[{cfg['name']}] grade {W}x{H}, pixel {dy * 111.32:.3f} km")
    region = features.rasterize(
        [(mapping(region_geom), 1)], out_shape=(H, W), transform=transform, fill=0
    ).astype(bool)
    dem = load_dem(cfg, W, H, transform)
    nodata = dem <= -9000

    # Agua dentro da regiao: espelhos d'agua que a malha IBGE inclui nos
    # municipios (baias, lagoas costeiras) aparecem no ANADEM com altitude 0.
    inner_water = region & ~nodata & (dem <= 0.5)
    inner_water = remove_small(inner_water, cfg["min_lake"])

    # Fora da regiao: mar (ligado a borda leste, sem dado/altitude 0) ou
    # territorio estrangeiro (PR, RS, Argentina, municipios vizinhos).
    sea = np.zeros((H, W), bool)
    if sea_from_east:
        cand = ~region & (nodata | (dem <= 0.5))
        lab, n, _ = components(cand)
        east = np.unique(lab[:, -1])
        sea = np.isin(lab, east[east > 0])
        # a agua interna ligada ao mar e mar
    foreign = ~region & ~sea

    # Rios
    rivers_geo = json.load(open(cfg["river_file"]))["features"]
    if "river_classes" in cfg:
        feats = [f for f in rivers_geo if f["properties"]["classe"] in cfg["river_classes"]]
        width_of = lambda p: cfg["river_width_px"][p["classe"]]
    else:
        feats = [
            f
            for f in rivers_geo
            if (f["properties"]["areaMontanteKm2"] or 0) >= cfg["river_min_area_km2"]
        ]
        width_of = lambda p: cfg["river_width_px"]
    river = rasterize_rivers(feats, transform, W, H, width_of)
    near_region = ndimage.binary_dilation(region, iterations=3)
    river &= near_region
    # trechos de rio isolados e curtos (pedacos que mal entram no estado)
    other_water = inner_water | sea
    lab, n, sizes = components(river)
    if n:
        touches = np.zeros(n + 1, bool)
        touches[np.unique(lab[ndimage.binary_dilation(other_water, N4) & river])] = True
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= cfg["min_river_component"]
        keep |= touches
        keep[0] = False
        river = keep[lab]
    print(f"[{cfg['name']}] {len(feats)} trechos de rio -> {river.sum()} px de agua")

    land = region & ~inner_water & ~river
    # ilhas minusculas viram agua (regra do gerador original: < 30 px)
    small_land = land & ~remove_small(land, cfg["min_island"])
    land &= ~small_land
    water = ~land

    # Oceano (navegavel): componentes de agua (sem o estrangeiro) que contem
    # mar ou rio. Agua estrangeira e lagoas isoladas ficam como "lago".
    navig = water & ~(foreign & ~river)
    lab, n, _ = components(navig)
    seeds = np.unique(lab[(sea | river) & navig])
    ocean = np.isin(lab, seeds[seeds > 0])
    lakes_inner = water & ~ocean & ~foreign
    print(
        f"[{cfg['name']}] terra {land.sum()} px; oceano {ocean.sum()}; "
        f"lago interno {lakes_inner.sum()}; fora da regiao (lago) {(water & ~ocean & foreign).sum()}"
    )
    return dict(
        W=W, H=H, transform=transform, region=region, dem=dem, land=land,
        ocean=ocean, river=river, foreign=foreign, inner_water=inner_water,
    )


def pack(t, cfg):
    W, H, land, ocean, dem = t["W"], t["H"], t["land"], t["ocean"], t["dem"]
    water = ~land
    pad_l = np.pad(land, 1, constant_values=False)
    pad_w = np.pad(water, 1, constant_values=False)

    def any_nb(p):
        return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]

    shore = (land & any_nb(pad_w)) | (water & any_nb(pad_l))
    # magnitude da terra pela altitude; pixels sem dado -> vizinho mais proximo
    elev = dem.copy()
    bad = elev <= -9000
    if bad.any():
        idx = ndimage.distance_transform_edt(bad, return_distances=False, return_indices=True)
        elev = elev[tuple(idx)]
    land_mag = elev_to_magnitude(elev, cfg["elev_breaks"])
    # agua: distancia manhattan ate a agua de litoral (como o original)
    shore_water = water & shore
    dist = ndimage.distance_transform_cdt(~shore_water, metric="taxicab").astype(np.int32)
    water_mag = np.minimum(np.ceil(dist / 2.0), 31).astype(np.int32)
    # GUERRA SC (fase 2): rio dentro da regiao = "terra + oceano" (bits 7 e 5).
    # Tropas atravessam a pe (mais devagar/caro) e barcos navegam nele.
    # Rios fora da regiao (divisa) e rios dentro de baias continuam agua.
    river_land = t["river"] & t["region"] & ~land & ocean & ~t["inner_water"]
    t["river_land"] = river_land
    b = np.zeros((H, W), np.uint8)
    b |= np.where(land | river_land, 0x80, 0).astype(np.uint8)
    b |= np.where(shore, 0x40, 0).astype(np.uint8)
    b |= np.where(ocean, 0x20, 0).astype(np.uint8)
    mag = np.where(land, np.minimum(land_mag, 31), water_mag)
    mag = np.where(river_land, 0, mag)
    b |= mag.astype(np.uint8)
    t["byte"] = b
    t["land_mag"] = land_mag
    t["shore"] = shore
    t["water_dist"] = dist
    return b


def header(W, H):
    return bytes([W & 0xFF, (W >> 8) & 0xFF, H & 0xFF, (H >> 8) & 0xFF])


def mini(b):
    """Reproduz createMiniMap: no bloco 2x2, o 1o pixel de agua na ordem
    (x,y),(x,y+1),(x+1,y),(x+1,y+1); sem agua, o ultimo pixel."""
    H, W = b.shape
    order = [b[0::2, 0::2], b[1::2, 0::2], b[0::2, 1::2], b[1::2, 1::2]]
    res = order[3].copy()
    chosen = np.zeros(res.shape, bool)
    for o in order:
        # navegavel: agua ou rio (terra+oceano)
        is_water = ((o & 0x80) == 0) | ((o & 0xA0) == 0xA0)
        take = is_water & ~chosen
        res[take] = o[take]
        chosen |= take
    return res


def thumb_colors(m):
    """Mesmas cores de getThumbnailColor (TerrainMapGenerator.ts)."""
    H, W = m.shape
    rgba = np.zeros((H, W, 4), np.uint8)
    land = ((m & 0x80) > 0) & ((m & 0xA0) != 0xA0)  # rio (terra+oceano) = agua
    shore = (m & 0x40) > 0
    mag = (m & 0x1F).astype(np.int32)
    # agua: no original a magnitude da agua e a distancia (nao a do byte);
    # aproximamos com 2*valor do byte.
    wmag = mag * 2
    adj = 11 - np.minimum(wmag / 2, 10) - 10
    w = ~land
    rgba[w & shore] = (100, 143, 255, 0)
    ws = w & ~shore
    rgba[ws, 0] = np.maximum(70 + adj[ws], 0)
    rgba[ws, 1] = np.maximum(132 + adj[ws], 0)
    rgba[ws, 2] = np.maximum(180 + adj[ws], 0)
    rgba[ws, 3] = 0
    ls = land & shore
    rgba[ls] = (204, 203, 158, 255)
    li = land & ~shore
    p = li & (mag < 10)
    rgba[p, 0] = 190
    rgba[p, 1] = 220 - 2 * mag[p]
    rgba[p, 2] = 138
    rgba[p, 3] = 255
    h = li & (mag >= 10) & (mag < 20)
    rgba[h, 0] = 200 + 2 * mag[h]
    rgba[h, 1] = 183 + 2 * mag[h]
    rgba[h, 2] = 138 + 2 * mag[h]
    rgba[h, 3] = 255
    mt = li & (mag >= 20)
    v = np.floor(230 + mag[mt] / 2).astype(np.uint8)
    rgba[mt, 0] = v
    rgba[mt, 1] = v
    rgba[mt, 2] = v
    rgba[mt, 3] = 255
    return rgba


def preview(t, path):
    b = t["byte"]
    rgba = thumb_colors(b)
    rgba[..., 3] = 255
    # agua fora da regiao (lago estrangeiro) em cinza-azulado para conferencia
    lakefor = ((b & 0x80) == 0) & ((b & 0x20) == 0) & t["foreign"]
    rgba[lakefor] = (70, 80, 95, 255)
    Image.fromarray(rgba, "RGBA").save(path)


def snap_to_land(t, x, y, avoid=None, max_r=60):
    land = t["land"] & ~t["shore"]
    H, W = land.shape
    xi, yi = int(round(x)), int(round(y))
    for r in range(0, max_r):
        best = None
        for yy in range(max(0, yi - r), min(H, yi + r + 1)):
            for xx in range(max(0, xi - r), min(W, xi + r + 1)):
                if max(abs(xx - xi), abs(yy - yi)) != r:
                    continue
                if land[yy, xx]:
                    d = (xx - x) ** 2 + (yy - y) ** 2
                    if best is None or d < best[0]:
                        best = (d, xx, yy)
        if best:
            return best[1], best[2]
    return None


def select_nations(cands, n, min_dist):
    """cands: [(peso, nome, x, y)] ordenado por peso; escolha gulosa com
    distancia minima entre nacoes."""
    chosen = []
    for w, name, x, y in cands:
        if all((x - cx) ** 2 + (y - cy) ** 2 >= min_dist**2 for _, _, cx, cy in chosen):
            chosen.append((w, name, x, y))
        if len(chosen) >= n:
            break
    return chosen


def write_outputs(t, cfg, nations, bot_names, places):
    name = cfg["name"]
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(PREVIEW, exist_ok=True)
    b = t["byte"]
    H, W = b.shape
    with open(os.path.join(OUT, name + ".bin"), "wb") as f:
        f.write(header(W, H) + b.tobytes())
    m = mini(b)
    with open(os.path.join(OUT, name + "Mini.bin"), "wb") as f:
        f.write(header(m.shape[1], m.shape[0]) + m.tobytes())
    Image.fromarray(thumb_colors(m), "RGBA").save(os.path.join(OUT, name + "Thumb.png"), optimize=True)
    preview(t, os.path.join(PREVIEW, name + ".png"))
    info = {
        "name": name,
        "width": W,
        "height": H,
        "nations": nations,
        "botNames": bot_names,
        "places": places,
    }
    with open(os.path.join(OUT, name + ".json"), "w") as f:
        json.dump(info, f, ensure_ascii=False, indent=1)
        f.write("\n")
    land = (b >> 7 == 1) & ((b & 0xA0) != 0xA0)
    mag = b & 0x1F
    lm = mag[land]
    stats = {
        "largura": W,
        "altura": H,
        "pixelsTerra": int(land.sum()),
        "pctPlanicie": round(100 * float((lm < 10).mean()), 1),
        "pctPlanalto": round(100 * float(((lm >= 10) & (lm < 20)).mean()), 1),
        "pctMontanha": round(100 * float((lm >= 20).mean()), 1),
        "pixelsOceano": int(((b & 0x20) > 0).sum()),
        "pixelsRio": int(t["river"].sum()),
        "pixelsRioAtravessavel": int(t["river_land"].sum()),
        "nacoes": len(nations),
        "nomesBots": len(bot_names),
        "rotulos": len(places),
    }
    with open(os.path.join(ROOT, "data", f"{name}.stats.json"), "w") as f:
        json.dump(stats, f, ensure_ascii=False, indent=1)
    print(f"[{name}] {stats}")


def strength_for_pop(pop):
    if pop >= 250_000:
        return 3
    if pop >= 100_000:
        return 2
    return 1


# ---------------------------------------------------------------------------
def build_sc():
    cfg = SC
    g = json.load(open(os.path.join(DATA_SRC, "data", "sc-municipios.geojson")))
    region = unary_union([shape(f["geometry"]).buffer(0) for f in g["features"]])
    t = build_terrain(cfg, region, sea_from_east=True)
    pack(t, cfg)
    munis = json.load(open(os.path.join(DATA_SRC, "data", "municipios.json")))
    tr = t["transform"]
    cands = []
    places = []
    for m in munis:
        x, y = lonlat_to_px(tr, m["sede"][0], m["sede"][1])
        p = snap_to_land(t, x, y)
        if p is None:
            print("  sem terra perto da sede:", m["nome"])
            continue
        cands.append((m["populacao"], m["nome"], p[0], p[1]))
        places.append({"name": m["nome"], "coordinates": [int(p[0]), int(p[1])], "population": m["populacao"]})
    cands.sort(key=lambda c: -c[0])
    chosen = select_nations(cands, cfg["num_nations"], cfg["nation_min_dist"])
    chosen_names = {c[1] for c in chosen}
    nations = [
        {
            "coordinates": [int(x), int(y)],
            "name": f"República de {n}",
            "strength": strength_for_pop(w),
            "flag": "",
        }
        for w, n, x, y in chosen
    ]
    bots = sorted(f"Tribo de {c[1]}" for c in cands if c[1] not in chosen_names)
    write_outputs(t, cfg, nations, bots, places)


def build_criciuma():
    cfg = CRI
    full = os.path.join(DATA_SRC, "work", "sc_full.geojson")
    src = full if os.path.exists(full) else os.path.join(DATA_SRC, "data", "sc-municipios.geojson")
    g = json.load(open(src))
    feat = next(
        f for f in g["features"]
        if str(f["properties"].get("id") or f["properties"].get("code_muni") or "").startswith("4204608")
    )
    region = shape(feat["geometry"]).buffer(0)
    t = build_terrain(cfg, region, sea_from_east=False)
    pack(t, cfg)
    bairros = json.load(open(os.path.join(DATA_SRC, "data_front", "criciuma-bairros.geojson")))["features"]
    # bairros repartidos pelo limite de distrito: une as partes com mesmo nome
    by_name = {}
    for f in bairros:
        by_name.setdefault(f["properties"]["nome"], []).append(shape(f["geometry"]).buffer(0))
    tr = t["transform"]
    cands = []
    places = []
    for nome, geoms in by_name.items():
        geom = unary_union(geoms)
        if geom.geom_type == "MultiPolygon":
            geom = max(geom.geoms, key=lambda gg: gg.area)
        pt = geom.representative_point()
        x, y = lonlat_to_px(tr, pt.x, pt.y)
        p = snap_to_land(t, x, y)
        if p is None:
            print("  bairro sem terra:", nome)
            continue
        area = sum(gg.area for gg in geoms)
        cands.append((area, nome, p[0], p[1]))
        places.append({"name": nome, "coordinates": [int(p[0]), int(p[1])]})
    cands.sort(key=lambda c: -c[0])
    chosen = select_nations(cands, cfg["num_nations"], cfg["nation_min_dist"])
    chosen_names = {c[1] for c in chosen}
    nations = [
        {"coordinates": [int(x), int(y)], "name": f"República de {n}", "strength": 1, "flag": ""}
        for w, n, x, y in chosen
    ]
    bots = sorted(f"Tribo de {c[1]}" for c in cands if c[1] not in chosen_names)
    write_outputs(t, cfg, nations, bots, places)


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    if which in ("sc", "all"):
        build_sc()
    if which in ("criciuma", "all"):
        build_criciuma()
