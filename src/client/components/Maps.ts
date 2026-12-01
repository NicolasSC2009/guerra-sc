import { GameMapType, maxBotsForMap } from "../../core/game/Game";
import { translateText } from "../Utils";

// GUERRA SC: nomes e descricoes curtas dos mapas (miniaturas em
// utilities/Maps.ts).
export const MapDescription: Record<keyof typeof GameMapType, string> = {
  SantaCatarina: "Santa Catarina",
  Criciuma: "Criciúma",
};

export function mapKeyOf(map: GameMapType): keyof typeof GameMapType {
  return (Object.keys(GameMapType) as (keyof typeof GameMapType)[]).find(
    (k) => GameMapType[k] === map,
  )!;
}

export function mapName(map: GameMapType): string {
  const key = mapKeyOf(map);
  if (!key) return String(map);
  const t = translateText(`map.${key.toLowerCase()}`);
  return t.startsWith("map.") ? MapDescription[key] : t;
}

export function mapSubtitle(map: GameMapType): string {
  return translateText(
    map === GameMapType.Criciuma ? "map.criciuma_sub" : "map.santacatarina_sub",
    { bots: maxBotsForMap(map) },
  );
}
