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
