// GUERRA SC: painel do jogador (escrito para este projeto, MIT).
// Mostra tropas, dinheiro (R$), proporcao de ataque e contadores de unidades.
import { LitElement, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { EventBus } from "../../../core/EventBus";
import { UnitType } from "../../../core/game/Game";
import { GameView } from "../../../core/game/GameView";
import { ClientID } from "../../../core/Schemas";
import { AttackRatioEvent } from "../../InputHandler";
import { renderGold, renderTroops, translateText } from "../../Utils";
import { PANEL_COUNTERS } from "../UnitCatalog";
import { UIState } from "../UIState";
import { Layer } from "./Layer";

@customElement("control-panel")
export class ControlPanel extends LitElement implements Layer {
  public game: GameView;
  public clientID: ClientID;
  public eventBus: EventBus;
  public uiState: UIState;

  @state() private attackRatio = 0.2;
  @state() private _troops = 0;
  @state() private _maxTroops = 0;
  @state() private _troopRate = 0;
  @state() private _gold = 0n;
  @state() private _goldPerSecond = 0n;
  @state() private _isVisible = false;
  @state() private _counts: { icon: string; label: string; n: number }[] = [];

  init() {
    this.attackRatio = 0.2;
    this.uiState.attackRatio = this.attackRatio;
    this.eventBus.on(AttackRatioEvent, (event) => {
      let r = Math.round(this.attackRatio * 100 + event.attackRatio) / 100;
      r = Math.min(1, Math.max(0.01, r));
      if (r === 0.11 && this.attackRatio === 0.01) r = 0.1;
      this.attackRatio = r;
      this.uiState.attackRatio = r;
    });
  }

  tick() {
    const player = this.game.myPlayer();
    if (player === null || !player.isAlive() || this.game.inSpawnPhase()) {
      this._isVisible = false;
      return;
    }
    this._isVisible = true;
    const config = this.game.config();
    this._troops = player.troops();
    this._maxTroops = config.maxTroops(player);
    this._troopRate = config.troopIncreaseRate(player) * 10;
    this._gold = player.gold();
    this._goldPerSecond = config.goldAdditionRate(player) * 10n;
    if (this.game.ticks() % 5 === 0) {
      this._counts = PANEL_COUNTERS.map((c) => ({
        icon: c.icon,
        label: translateText(c.nameKey),
        n: c.levels
          ? player.totalUnitLevels(c.type)
          : c.type === UnitType.Train
            ? player.units(c.type).filter((u) => u.trainType() === "Engine")
                .length
            : player.units(c.type).length,
      })).filter((c) => c.n > 0);
    }
  }

  renderLayer(): void {}
  shouldTransform(): boolean {
    return false;
  }

  render() {
    if (!this._isVisible) return html``;
    const troopPct =
      this._maxTroops > 0
        ? Math.min(100, (this._troops / this._maxTroops) * 100)
        : 0;
    return html`
      <div
        class="gsc-panel w-full text-sm lg:w-72 bg-gray-800/80 p-2 pr-3 lg:p-3 shadow-lg lg:rounded-lg backdrop-blur text-white"
        @contextmenu=${(e: Event) => e.preventDefault()}
      >
        <div class="bg-black/30 mb-2 p-2 rounded">
          <div class="flex justify-between mb-1">
            <span class="font-bold"
              >${translateText("control_panel.troops")}</span
            >
            <span translate="no"
              >${renderTroops(this._troops)} / ${renderTroops(this._maxTroops)}
              <span class="text-green-400"
                >(+${renderTroops(this._troopRate)}/s)</span
              ></span
            >
          </div>
          <div class="h-1.5 bg-white/20 rounded mb-2">
            <div
              class="h-1.5 bg-blue-500 rounded"
              style=${styleMap({ width: `${troopPct}%` })}
            ></div>
          </div>
          <div class="flex justify-between">
            <span class="font-bold"
              >${translateText("control_panel.gold")}</span
            >
            <span translate="no" class="text-yellow-300"
              >${renderGold(this._gold)}
              <span class="text-green-400"
                >(+${renderGold(this._goldPerSecond)}/s)</span
              ></span
            >
          </div>
        </div>
        <div class="mb-2">
          <label class="block mb-1" translate="no"
            >${translateText("control_panel.attack_ratio")}:
            ${(this.attackRatio * 100).toFixed(0)}%
            (${renderTroops(
              (this.game?.myPlayer()?.troops() ?? 0) * this.attackRatio,
            )})</label
          >
          <input
            id="attack-ratio"
            type="range"
            min="1"
            max="100"
            class="w-full accent-red-500 cursor-pointer"
            .value=${(this.attackRatio * 100).toString()}
            @input=${(e: Event) => {
              this.attackRatio =
                parseInt((e.target as HTMLInputElement).value) / 100;
              this.uiState.attackRatio = this.attackRatio;
            }}
          />
        </div>
        ${this._counts.length > 0
          ? html`<div
              class="gsc-counters flex flex-wrap gap-1"
              id="unit-counters"
            >
              ${this._counts.map(
                (c) =>
                  html`<div
                    class="flex items-center gap-1 bg-black/30 rounded px-1.5 py-0.5"
                    title=${c.label}
                  >
                    <img src=${c.icon} alt=${c.label} class="w-4 h-4" />
                    <span translate="no">${c.n}</span>
                  </div>`,
              )}
            </div>`
          : ""}
      </div>
    `;
  }

  createRenderRoot() {
    return this;
  }
}
