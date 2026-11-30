import { UnitType } from "../../core/game/Game";

export interface UIState {
  attackRatio: number;
  // GUERRA SC: item escolhido na barra de construcao (ou por atalho); o
  // proximo clique no mapa executa a acao. null = clique normal (ataque).
  ghostItem?: UnitType | null;
}
