// GUERRA SC (fase 2): executa a acao de um item do catalogo num tile
// (construir, subir nivel, lancar missil/drone ou mandar aviao).
import { EventBus } from "../../core/EventBus";
import { BuildableUnit, Cell, UnitType } from "../../core/game/Game";
import { TileRef } from "../../core/game/GameMap";
import { GameView } from "../../core/game/GameView";
import {
  BuildUnitIntentEvent,
  SendAirplaneIntentEvent,
  SendUpgradeStructureIntentEvent,
} from "../Transport";
import { UIState } from "./UIState";

export type ActionState = "build" | "upgrade" | "launch" | "unavailable";

export function actionState(bu: BuildableUnit | undefined): ActionState {
  if (bu === undefined) return "unavailable";
  if (bu.canUpgrade !== false) return "upgrade";
  if (bu.canBuild !== false) {
    return [
      UnitType.AtomBomb,
      UnitType.MIRV,
      UnitType.RonaldoMissile,
      UnitType.Drone,
      UnitType.Airplane,
    ].includes(bu.type)
      ? "launch"
      : "build";
  }
  return "unavailable";
}

export function performAction(
  type: UnitType,
  tile: TileRef,
  buildables: BuildableUnit[],
  game: GameView,
  eventBus: EventBus,
  uiState: UIState,
): boolean {
  const bu = buildables.find((b) => b.type === type);
  const state = actionState(bu);
  if (bu === undefined || state === "unavailable") return false;
  const cell = new Cell(game.x(tile), game.y(tile));
  const me = game.myPlayer();
  if (type === UnitType.Airplane) {
    // o aviao leva sempre 1/5 das tropas (regra do motor quando troops = null)
    const troops = null;
    eventBus.emit(new SendAirplaneIntentEvent(cell, troops));
    return true;
  }
  if (state === "upgrade" && bu.canUpgrade !== false) {
    eventBus.emit(new SendUpgradeStructureIntentEvent(bu.canUpgrade, type));
    return true;
  }
  eventBus.emit(new BuildUnitIntentEvent(type, cell));
  return true;
}
