// GUERRA SC (fase 2): catalogo das construcoes e armas para a interface do
// jogo (barra de construcao, menu de alvo, painel do jogador). Escrito para
// este projeto (MIT).
import airplaneIcon from "../../../resources/images/AirplaneIconWhite.svg";
import airportIcon from "../../../resources/images/AirportIconWhite.svg";
import antiAirIcon from "../../../resources/images/AntiAirIconWhite.svg";
import warshipIcon from "../../../resources/images/BattleshipIconWhite.svg";
import boatIcon from "../../../resources/images/BoatIconWhite.svg";
import cityIcon from "../../../resources/images/CityIconWhite.svg";
import mineIcon from "../../../resources/images/CoalMineIconWhite.svg";
import droneIcon from "../../../resources/images/DroneIconWhite.svg";
import mirvIcon from "../../../resources/images/MIRVIcon.svg";
import siloIcon from "../../../resources/images/MissileSiloIconWhite.svg";
import fabioIcon from "../../../resources/images/NukeIconWhite.svg";
import portIcon from "../../../resources/images/PortIcon.svg";
import ronaldoIcon from "../../../resources/images/RonaldoIconWhite.svg";
import samIcon from "../../../resources/images/SamLauncherIconWhite.svg";
import shieldIcon from "../../../resources/images/ShieldIconWhite.svg";
import trainIcon from "../../../resources/images/TrainIconWhite.svg";
import { UnitType } from "../../core/game/Game";
import { translateText } from "../Utils";

export type CatalogKind = "structure" | "weapon" | "ship" | "aircraft";

export interface CatalogItem {
  type: UnitType;
  icon: string;
  nameKey: string; // chave de traducao (pt-BR.json -> units.*)
  descKey: string;
  kind: CatalogKind;
  // tecla de atalho (KeyboardEvent.code) e o rotulo mostrado
  hotkey?: string;
  hotkeyLabel?: string;
  // mostra a quantidade (ou a soma dos niveis) no botao
  countable?: boolean;
}

export const CATALOG: CatalogItem[] = [
  {
    type: UnitType.City,
    icon: cityIcon,
    nameKey: "units.city",
    descKey: "units.city_desc",
    kind: "structure",
    hotkey: "Digit1",
    hotkeyLabel: "1",
    countable: true,
  },
  {
    type: UnitType.Factory,
    icon: mineIcon,
    nameKey: "units.factory",
    descKey: "units.factory_desc",
    kind: "structure",
    hotkey: "Digit2",
    hotkeyLabel: "2",
    countable: true,
  },
  {
    type: UnitType.Port,
    icon: portIcon,
    nameKey: "units.port",
    descKey: "units.port_desc",
    kind: "structure",
    hotkey: "Digit3",
    hotkeyLabel: "3",
    countable: true,
  },
  {
    type: UnitType.DefensePost,
    icon: shieldIcon,
    nameKey: "units.defense_post",
    descKey: "units.defense_post_desc",
    kind: "structure",
    hotkey: "Digit4",
    hotkeyLabel: "4",
    countable: true,
  },
  {
    type: UnitType.MissileSilo,
    icon: siloIcon,
    nameKey: "units.missile_silo",
    descKey: "units.missile_silo_desc",
    kind: "structure",
    hotkey: "Digit5",
    hotkeyLabel: "5",
    countable: true,
  },
  {
    type: UnitType.SAMLauncher,
    icon: samIcon,
    nameKey: "units.sam",
    descKey: "units.sam_desc",
    kind: "structure",
    hotkey: "Digit6",
    hotkeyLabel: "6",
    countable: true,
  },
  {
    type: UnitType.AntiAir,
    icon: antiAirIcon,
    nameKey: "units.anti_air",
    descKey: "units.anti_air_desc",
    kind: "structure",
    hotkey: "KeyZ",
    hotkeyLabel: "Z",
    countable: true,
  },
  {
    type: UnitType.Airport,
    icon: airportIcon,
    nameKey: "units.airport",
    descKey: "units.airport_desc",
    kind: "structure",
    hotkey: "KeyX",
    hotkeyLabel: "X",
    countable: true,
  },
  {
    type: UnitType.Warship,
    icon: warshipIcon,
    nameKey: "units.warship",
    descKey: "units.warship_desc",
    kind: "ship",
    hotkey: "Digit7",
    hotkeyLabel: "7",
    countable: true,
  },
  {
    type: UnitType.AtomBomb,
    icon: fabioIcon,
    nameKey: "units.atom_bomb",
    descKey: "units.atom_bomb_desc",
    kind: "weapon",
    hotkey: "Digit8",
    hotkeyLabel: "8",
  },
  {
    type: UnitType.RonaldoMissile,
    icon: ronaldoIcon,
    nameKey: "units.ronaldo",
    descKey: "units.ronaldo_desc",
    kind: "weapon",
    hotkey: "Digit9",
    hotkeyLabel: "9",
  },
  {
    type: UnitType.MIRV,
    icon: mirvIcon,
    nameKey: "units.mirv",
    descKey: "units.mirv_desc",
    kind: "weapon",
    hotkey: "Digit0",
    hotkeyLabel: "0",
  },
  {
    type: UnitType.Drone,
    icon: droneIcon,
    nameKey: "units.drone",
    descKey: "units.drone_desc",
    kind: "weapon",
    hotkey: "KeyV",
    hotkeyLabel: "V",
  },
  {
    type: UnitType.Airplane,
    icon: airplaneIcon,
    nameKey: "units.airplane",
    descKey: "units.airplane_desc",
    kind: "aircraft",
    hotkey: "KeyB",
    hotkeyLabel: "B",
  },
];

export function catalogItem(type: UnitType): CatalogItem | undefined {
  return CATALOG.find((c) => c.type === type);
}

// Contadores do painel do jogador (levels: soma dos niveis)
export const PANEL_COUNTERS: {
  type: UnitType;
  icon: string;
  nameKey: string;
  levels: boolean;
}[] = [
  { type: UnitType.City, icon: cityIcon, nameKey: "units.city", levels: true },
  {
    type: UnitType.Factory,
    icon: mineIcon,
    nameKey: "units.factory",
    levels: true,
  },
  { type: UnitType.Port, icon: portIcon, nameKey: "units.port", levels: true },
  {
    type: UnitType.DefensePost,
    icon: shieldIcon,
    nameKey: "units.defense_post",
    levels: false,
  },
  {
    type: UnitType.MissileSilo,
    icon: siloIcon,
    nameKey: "units.missile_silo",
    levels: true,
  },
  {
    type: UnitType.SAMLauncher,
    icon: samIcon,
    nameKey: "units.sam",
    levels: true,
  },
  {
    type: UnitType.AntiAir,
    icon: antiAirIcon,
    nameKey: "units.anti_air",
    levels: true,
  },
  {
    type: UnitType.Airport,
    icon: airportIcon,
    nameKey: "units.airport",
    levels: true,
  },
  {
    type: UnitType.Warship,
    icon: warshipIcon,
    nameKey: "units.warship",
    levels: false,
  },
  {
    type: UnitType.TransportShip,
    icon: boatIcon,
    nameKey: "units.transport",
    levels: false,
  },
  {
    type: UnitType.Airplane,
    icon: airplaneIcon,
    nameKey: "units.airplane",
    levels: false,
  },
  {
    type: UnitType.Train,
    icon: trainIcon,
    nameKey: "units.train",
    levels: false,
  },
];

// GUERRA SC (fase 3): nome em portugues de qualquer tipo de unidade.
const OTHER_UNIT_KEYS: Partial<Record<UnitType, string>> = {
  [UnitType.TransportShip]: "units.transport",
  [UnitType.TradeShip]: "units.trade_ship",
  [UnitType.Train]: "units.train",
  [UnitType.Construction]: "units.construction",
  [UnitType.MIRVWarhead]: "units.warhead",
  [UnitType.SAMMissile]: "units.sam_missile",
  [UnitType.Shell]: "units.shell",
};

export function unitLabel(type: UnitType): string {
  const key = catalogItem(type)?.nameKey ?? OTHER_UNIT_KEYS[type];
  return key ? translateText(key) : String(type);
}
