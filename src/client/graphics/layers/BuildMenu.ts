// GUERRA SC (fase 2): menu de construcao/alvo aberto num tile (botao direito
// -> construir, ou atalho). Lista construcoes, misseis, drone e aviao com o
// preco em R$; se ja ha construcao igual perto, o botao vira "subir nivel".
// Escrito para este projeto (MIT).
import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { EventBus } from "../../../core/EventBus";
import {
  BuildableUnit,
  PlayerActions,
  UnitType,
} from "../../../core/game/Game";
import { TileRef } from "../../../core/game/GameMap";
import { GameView } from "../../../core/game/GameView";
import { renderPrice, translateText } from "../../Utils";
import { actionState, performAction } from "../BuildActions";
import { CATALOG, CatalogItem } from "../UnitCatalog";
import { UIState } from "../UIState";
import { Layer } from "./Layer";

@customElement("build-menu")
export class BuildMenu extends LitElement implements Layer {
  public game: GameView;
  public eventBus: EventBus;
  public uiState: UIState;
  private clickedTile: TileRef;
  private playerActions: PlayerActions | null = null;

  @state() private _hidden = true;

  static styles = css`
    :host {
      display: block;
    }
    .build-menu {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 9999;
      background: #1e1e1eee;
      padding: 12px;
      box-shadow: 0 0 20px rgba(0, 0, 0, 0.5);
      border-radius: 10px;
      max-width: 95vw;
      max-height: 90vh;
      overflow-y: auto;
      color: #fff;
      font-family: system-ui, sans-serif;
    }
    .title {
      font-weight: bold;
      margin: 0 0 8px 4px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
      gap: 8px;
      width: min(760px, 90vw);
    }
    .item {
      position: relative;
      border: 2px solid #444;
      background: #2c2c2c;
      color: #fff;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 8px 6px;
      gap: 3px;
      font: inherit;
    }
    .item:not(:disabled):hover {
      background: #3a3a3a;
      border-color: #888;
    }
    .item:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .item img {
      width: 30px;
      height: 30px;
    }
    .name {
      font-size: 13px;
      font-weight: bold;
      text-align: center;
    }
    .desc {
      font-size: 10px;
      color: #bbb;
      text-align: center;
      line-height: 1.2;
    }
    .cost {
      font-size: 13px;
      color: #ffd54a;
    }
    .item:disabled .cost {
      color: #ff6b6b;
    }
    .tag {
      font-size: 10px;
      background: #2e7d32;
      border-radius: 6px;
      padding: 0 5px;
    }
    .tag.launch {
      background: #b71c1c;
    }
    .key {
      position: absolute;
      top: 3px;
      left: 5px;
      font-size: 10px;
      color: #aaa;
    }
    .count {
      position: absolute;
      top: -8px;
      right: -6px;
      background: #2c2c2c;
      border: 1px solid #555;
      border-radius: 99px;
      padding: 0 6px;
      font-size: 11px;
    }
    .hidden {
      display: none !important;
    }
  `;

  tick() {
    if (!this._hidden) this.refresh();
  }

  private buildable(type: UnitType): BuildableUnit | undefined {
    return this.playerActions?.buildableUnits.find((b) => b.type === type);
  }

  private visibleItems(): CatalogItem[] {
    const config = this.game?.config();
    return CATALOG.filter((c) => !config?.isUnitDisabled(c.type));
  }

  private count(item: CatalogItem): number {
    const p = this.game?.myPlayer();
    if (!p) return 0;
    return item.type === UnitType.Warship || item.type === UnitType.DefensePost
      ? p.units(item.type).length
      : p.totalUnitLevels(item.type);
  }

  private onSelect(item: CatalogItem) {
    if (this.playerActions === null) return;
    performAction(
      item.type,
      this.clickedTile,
      this.playerActions.buildableUnits,
      this.game,
      this.eventBus,
      this.uiState,
    );
    this.hideMenu();
  }

  render() {
    return html`
      <div
        class="build-menu ${this._hidden ? "hidden" : ""}"
        id="build-menu"
        @contextmenu=${(e: Event) => e.preventDefault()}
      >
        <div class="title">${translateText("build_menu.title")}</div>
        <div class="grid">
          ${this.visibleItems().map((item) => {
            const bu = this.buildable(item.type);
            const st = actionState(bu);
            const cost = bu?.cost ?? 0n;
            return html`
              <button
                class="item"
                data-unit=${item.type}
                ?disabled=${st === "unavailable"}
                title=${translateText(item.descKey)}
                @click=${() => this.onSelect(item)}
              >
                ${item.hotkeyLabel
                  ? html`<span class="key">${item.hotkeyLabel}</span>`
                  : ""}
                ${item.countable && this.count(item) > 0
                  ? html`<span class="count">${this.count(item)}</span>`
                  : ""}
                <img src=${item.icon} alt="" />
                <span class="name">${translateText(item.nameKey)}</span>
                <span class="cost" translate="no"
                  >${cost === 0n
                    ? translateText("build_menu.free")
                    : renderPrice(cost)}</span
                >
                ${st === "upgrade"
                  ? html`<span class="tag"
                      >${translateText("build_menu.upgrade")}</span
                    >`
                  : st === "launch"
                    ? html`<span class="tag launch"
                        >${translateText("build_menu.launch")}</span
                      >`
                    : ""}
                <span class="desc">${translateText(item.descKey)}</span>
              </button>
            `;
          })}
        </div>
      </div>
    `;
  }

  hideMenu() {
    this._hidden = true;
    this.requestUpdate();
  }

  showMenu(clickedTile: TileRef) {
    this.clickedTile = clickedTile;
    this._hidden = false;
    this.refresh();
  }

  private refresh() {
    const me = this.game.myPlayer();
    if (me === null) return;
    me.actions(this.clickedTile).then((actions) => {
      this.playerActions = actions;
      this.requestUpdate();
    });
  }

  get isVisible() {
    return !this._hidden;
  }
}
