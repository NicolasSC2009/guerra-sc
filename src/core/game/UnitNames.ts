// GUERRA SC: nomes em portugues das unidades, usados nas mensagens do motor.
import { UnitType } from "./Game";

const NAMES: Record<UnitType, string> = {
  [UnitType.TransportShip]: "Barco de transporte",
  [UnitType.Warship]: "Navio de guerra",
  [UnitType.Shell]: "Tiro",
  [UnitType.SAMMissile]: "Míssil interceptador",
  [UnitType.Port]: "Porto",
  [UnitType.AtomBomb]: "Míssil Fabio",
  [UnitType.TradeShip]: "Navio mercante",
  [UnitType.MissileSilo]: "Base de mísseis",
  [UnitType.DefensePost]: "Defesa",
  [UnitType.SAMLauncher]: "Antimíssil",
  [UnitType.City]: "Cidade",
  [UnitType.MIRV]: "Míssil Isac",
  [UnitType.MIRVWarhead]: "Ogiva do Míssil Isac",
  [UnitType.Construction]: "Obra",
  [UnitType.Train]: "Trem",
  [UnitType.Factory]: "Mina de carvão",
  [UnitType.RonaldoMissile]: "Míssil Ronaldo",
  [UnitType.Drone]: "Drone",
  [UnitType.Airport]: "Aeroporto",
  [UnitType.Airplane]: "Avião",
  [UnitType.AntiAir]: "Antiaérea",
};

export function unitName(type: UnitType): string {
  return NAMES[type] ?? type;
}

const FEMININE = new Set<UnitType>([
  UnitType.MissileSilo,
  UnitType.DefensePost,
  UnitType.City,
  UnitType.MIRVWarhead,
  UnitType.Construction,
  UnitType.Factory,
  UnitType.AntiAir,
]);

// "sua cidade" / "seu porto"; "destruída" / "destruído"
export function isFeminine(type: UnitType): boolean {
  return FEMININE.has(type);
}
export function possessive(type: UnitType): string {
  return isFeminine(type) ? "sua" : "seu";
}
export function genderize(type: UnitType, masc: string, fem: string): string {
  return isFeminine(type) ? fem : masc;
}
