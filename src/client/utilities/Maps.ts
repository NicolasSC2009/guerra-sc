import santaCatarina from "../../../resources/maps/SantaCatarinaThumb.png";
import criciuma from "../../../resources/maps/CriciumaThumb.png";

import { GameMapType } from "../../core/game/Game";

export function getMapsImage(map: GameMapType): string {
  switch (map) {
    case GameMapType.SantaCatarina:
      return santaCatarina;
    case GameMapType.Criciuma:
      return criciuma;
    default:
      return "";
  }
}
