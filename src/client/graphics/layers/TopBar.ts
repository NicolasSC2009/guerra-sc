// GUERRA SC: barra superior (celular). Tropas e dinheiro em R$.
import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { GameView } from "../../../core/game/GameView";
import { renderGold, renderTroops, translateText } from "../../Utils";
import { Layer } from "./Layer";

@customElement("top-bar")
export class TopBar extends LitElement implements Layer {
  public game: GameView;
  private isVisible = false;

  createRenderRoot() {
    return this;
  }

  init() {
    this.isVisible = true;
    this.requestUpdate();
  }

  tick() {
    this.requestUpdate();
  }

  render() {
    if (!this.isVisible) return html``;
    const me = this.game?.myPlayer();
    if (!me?.isAlive() || this.game?.inSpawnPhase()) return html``;
    const config = this.game.config();
    return html`
      <div
        class="fixed top-0 z-50 bg-gray-800/70 text-white text-sm p-1 rounded-ee-sm grid grid-cols-1 sm:grid-cols-2 w-1/2 sm:w-2/3 md:w-1/2 lg:hidden backdrop-blur"
      >
        <div class="flex items-center space-x-1 whitespace-nowrap">
          <span class="font-bold"
            >${translateText("control_panel.troops")}:</span
          >
          <span translate="no"
            >${renderTroops(me.troops())} /
            ${renderTroops(config.maxTroops(me))}</span
          >
        </div>
        <div class="flex items-center space-x-1 whitespace-nowrap">
          <span class="font-bold">${translateText("control_panel.gold")}:</span>
          <span translate="no"
            >${renderGold(me.gold())}
            (+${renderGold(config.goldAdditionRate(me) * 10n)}/s)</span
          >
        </div>
      </div>
    `;
  }
}
