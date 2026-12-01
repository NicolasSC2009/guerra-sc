// GUERRA SC: carregador dos mapas do cliente. Os .bin sao emitidos pelo
// webpack como arquivos separados (asset/resource, pasta binary/) e baixados
// com fetch: embuti-los crus num chunk JS (binary-loader) gerava .js com
// bytes NUL/controle, recusados por hosts que validam o conteudo dos .js.
// No build estatico saem como .bin.txt em base64 (ver fetchBin abaixo).
// Os arquivos de resources/maps/ seguem o formato descrito em data/MAPS.md:
// <Nome>.bin e <Nome>Mini.bin com 4 bytes de cabecalho (largura e altura,
// uint16 LE) + 1 byte por pixel, e <Nome>.json com nations/botNames/places.
// Implementa a interface GameMapLoader do motor (portado do 9d5c108).
import { GameMapType } from "./Game";
import { GameMapLoader, MapData } from "./GameMapLoader";
import { MapManifest, MapMetadata, Nation } from "./TerrainMapLoader";

interface BinModule {
  // URL do arquivo emitido (relativa ao publicPath do build).
  default: string;
}

// Decodifica base64 (padrao, com ou sem "=" e espacos) para bytes.
export function decodeBase64(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, "");
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// No build estatico (`--env static`) o webpack emite os mapas como
// binary/<nome>.<hash>.bin.txt com o conteudo em base64 (o host nao aceita
// .bin); no build com servidor saem como .bin crus.
async function fetchBin(mod: Promise<BinModule>): Promise<Uint8Array> {
  const url = (await mod).default;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha ao baixar o mapa ${url}: HTTP ${res.status}`);
  }
  if (/\.txt(?:[?#]|$)/.test(url)) {
    return decodeBase64(await res.text());
  }
  return new Uint8Array(await res.arrayBuffer());
}

interface MapJson {
  nations: Nation[];
  botNames?: string[];
  places?: { name: string; coordinates: [number, number] }[];
}

const MAP_FILE_NAMES: Record<GameMapType, string> = {
  [GameMapType.SantaCatarina]: "SantaCatarina",
  [GameMapType.Criciuma]: "Criciuma",
};

export interface ParsedBin {
  meta: MapMetadata;
  data: Uint8Array;
}

export function parseMapBin(raw: string | Uint8Array): ParsedBin {
  const at = (i: number) =>
    typeof raw === "string" ? raw.charCodeAt(i) : raw[i];
  const width = (at(1) << 8) | at(0);
  const height = (at(3) << 8) | at(2);
  if (raw.length !== width * height + 4) {
    throw new Error(
      `Mapa invalido: ${raw.length} bytes para ${width}x${height} + 4`,
    );
  }
  const data = new Uint8Array(width * height);
  let land = 0;
  for (let i = 0; i < width * height; i++) {
    const b = at(i + 4);
    data[i] = b;
    if (b & 0b10000000) land++;
  }
  return { meta: { width, height, num_land_tiles: land }, data };
}

export class BundledGameMapLoader implements GameMapLoader {
  private maps = new Map<GameMapType, MapData>();

  getMapData(map: GameMapType): MapData {
    const cached = this.maps.get(map);
    if (cached) return cached;
    const fileName = MAP_FILE_NAMES[map];
    if (!fileName) throw new Error(`Mapa desconhecido: ${map}`);

    let all: Promise<{
      bin: ParsedBin;
      mini: ParsedBin;
      json: MapJson;
    }> | null = null;
    const load = () => {
      all ??= Promise.all([
        fetchBin(
          import(
            `../../../resources/maps/${fileName}.bin`
          ) as Promise<BinModule>,
        ),
        fetchBin(
          import(
            `../../../resources/maps/${fileName}Mini.bin`
          ) as Promise<BinModule>,
        ),
        import(`../../../resources/maps/${fileName}.json`) as Promise<{
          default: MapJson;
        }>,
      ]).then(([b, m, j]) => ({
        bin: parseMapBin(b),
        mini: parseMapBin(m),
        json: j.default,
      }));
      return all;
    };

    const data: MapData = {
      mapBin: async () => (await load()).bin.data,
      miniMapBin: async () => (await load()).mini.data,
      manifest: async (): Promise<MapManifest> => {
        const l = await load();
        return {
          name: fileName,
          map: l.bin.meta,
          mini_map: l.mini.meta,
          nations: l.json.nations,
          botNames: l.json.botNames ?? [],
          places: l.json.places ?? [],
        };
      },
      webpPath: async () =>
        (
          (await import(`../../../resources/maps/${fileName}Thumb.png`)) as {
            default: string;
          }
        ).default,
    };
    this.maps.set(map, data);
    return data;
  }
}

export const terrainMapFileLoader = new BundledGameMapLoader();
