// GUERRA SC (fase 2): barra de construcao (embaixo, no centro), como no
// FrontWars: icone, preco em R$ e tecla de atalho de cada construcao/arma.
// Clicar num item (ou apertar a tecla) escolhe o item; o proximo clique no
// mapa constroi/lanca ali. Esc cancela. Escrito para este projeto (MIT).
import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { EventBus } from "../../../core/EventBus";
import { BuildableUnit, UnitType } from "../../../core/game/Game";
import { TileRef } from "../../../core/game/GameMap";
import { GameView } from "../../../core/game/GameView";
import { CloseViewEvent, MouseMoveEvent } from "../../InputHandler";
import { renderGold, translateText } from "../../Utils";
import { TransformHandler } from "../TransformHandler";
import { CATALOG, CatalogItem, catalogItem } from "../UnitCatalog";
import { UIState } from "../UIState";
import { Layer } from "./Layer";

@customElement("build-bar")
export class BuildBar extends LitElement implements Layer {
  public game: GameView;
  public eventBus: EventBus;
  public uiState: UIState;
  public transformHandler: TransformHandler;

  @state() private buildables: BuildableUnit[] = [];
  @state() private ghost: UnitType | null = null;
  @state() private visible = false;
  @state() private mouse = { x: 0, y: 0 };
  private mouseTile: TileRef | null = null;

  static styles = css`
    :host {
      position: fixed;
      left: 50%;
      bottom: 6px;
      transform: translateX(-50%);
      z-index: 45;
      font-family: system-ui, sans-serif;
    }
    .bar {
      display: flex;
      gap: 3px;
      background: rgba(10, 10, 10, 0.9);
      border: 1px solid #2c2c2c;
      border-top: 2px solid #e01010;
      padding: 4px;
      box-shadow: 0 2px 12px #0008;
    }
    .sep {
      width: 1px;
      background: #555;
      margin: 2px 2px;
    }
    button {
      position: relative;
      width: 50px;
      height: 54px;
      border: 1px solid #333;
      background: #181818;
      color: #fff;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      padding: 2px 1px 3px;
      font: inherit;
    }
    button:hover {
      background: #261010;
      border-color: #e01010;
    }
    button.sel {
      border-color: #ff2b2b;
      background: #3a0808;
      box-shadow: 0 0 0 2px #e0101080 inset;
    }
    button.off img {
      opacity: 0.35;
    }
    button.off .cost {
      color: #ff7676;
    }
    img {
      width: 24px;
      height: 24px;
      margin-bottom: 2px;
    }
    .cost {
      font-size: 10px;
      color: #ffd54a;
      white-space: nowrap;
    }
    .key {
      position: absolute;
      top: 1px;
      left: 3px;
      font-size: 9px;
      color: #aaa;
    }
    .lvl {
      position: absolute;
      top: 1px;
      right: 3px;
      font-size: 9px;
      color: #8fd18f;
    }
    .tip {
      position: fixed;
      pointer-events: none;
      background: #0a0a0af0;
      border-left: 3px solid #e01010;
      color: #fff;
      font-size: 12px;
      padding: 4px 8px;
      white-space: nowrap;
    }
    @media (max-width: 1023px) {
      .bar {
        display: none;
      }
    }
  `;

  init() {
    this.eventBus.on(MouseMoveEvent, (e) => {
      this.mouse = { x: e.x, y: e.y };
      const cell = this.transformHandler.screenToWorldCoordinates(e.x, e.y);
      this.mouseTile = this.game.isValidCoord(cell.x, cell.y)
        ? this.game.ref(cell.x, cell.y)
        : null;
    });
    this.eventBus.on(CloseViewEvent, () => this.setGhost(null));
    window.addEventListener("keyup", (e) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if (!this.visible) return;
      const item = CATALOG.find((c) => c.hotkey === e.code);
      if (item === undefined) return;
      if (this.game.config().isUnitDisabled(item.type)) return;
      e.preventDefault();
      this.setGhost(this.ghost === item.type ? null : item.type);
    });
  }

  private setGhost(type: UnitType | null) {
    this.ghost = type;
    this.uiState.ghostItem = type;
  }

  tick() {
    const me = this.game.myPlayer();
    this.visible = me !== null && me.isAlive() && !this.game.inSpawnPhase();
    if (!this.visible) {
      if (this.ghost !== null) this.setGhost(null);
      return;
    }
    // o estado pode ter sido limpo por quem executou o clique
    if ((this.uiState.ghostItem ?? null) !== this.ghost) {
      this.ghost = this.uiState.ghostItem ?? null;
    }
    if (this.game.ticks() % 3 !== 0) return;
    const tile =
      this.mouseTile ??
      this.game.ref(
        Math.floor(this.game.width() / 2),
        Math.floor(this.game.height() / 2),
      );
    me!.actions(tile).then((a) => (this.buildables = a.buildableUnits));
  }

  renderLayer(): void {}
  shouldTransform(): boolean {
    return false;
  }

  private bu(type: UnitType): BuildableUnit | undefined {
    return this.buildables.find((b) => b.type === type);
  }

  private affordable(item: CatalogItem): boolean {
    const me = this.game.myPlayer();
    const bu = this.bu(item.type);
    if (!me || !bu) return false;
    return me.gold() >= bu.cost;
  }

  private levels(item: CatalogItem): number {
    const me = this.game.myPlayer();
    if (!me || !item.countable) return 0;
    return item.type === UnitType.Warship || item.type === UnitType.DefensePost
      ? me.units(item.type).length
      : me.totalUnitLevels(item.type);
  }

  private renderItem(item: CatalogItem) {
    const bu = this.bu(item.type);
    const cost = bu?.cost ?? 0n;
    const n = this.levels(item);
    return html`<button
      class="${this.ghost === item.type ? "sel" : ""} ${this.affordable(item)
        ? ""
        : "off"}"
      data-unit=${item.type}
      title="${translateText(item.nameKey)} (${item.hotkeyLabel ??
      ""}) - ${translateText(item.descKey)}"
      @click=${() => this.setGhost(this.ghost === item.type ? null : item.type)}
    >
      ${item.hotkeyLabel
        ? html`<span class="key">${item.hotkeyLabel}</span>`
        : ""}
      ${n > 0 ? html`<span class="lvl">${n}</span>` : ""}
      <img src=${item.icon} alt=${translateText(item.nameKey)} />
      <span class="cost" translate="no"
        >${cost === 0n
          ? translateText("build_menu.free")
          : renderGold(cost).replace("R$ ", "")}</span
      >
    </button>`;
  }

  render() {
    if (!this.visible) return html``;
    const items = CATALOG.filter(
      (c) => !this.game.config().isUnitDisabled(c.type),
    );
    const structures = items.filter((c) => c.kind === "structure");
    const others = items.filter((c) => c.kind !== "structure");
    const ghostItem = this.ghost !== null ? catalogItem(this.ghost) : undefined;
    return html`
      <div class="bar" id="build-bar">
        ${structures.map((i) => this.renderItem(i))}
        <div class="sep"></div>
        ${others.map((i) => this.renderItem(i))}
      </div>
      ${ghostItem
        ? html`<div
            class="tip"
            style=${styleMap({
              left: `${this.mouse.x + 14}px`,
              top: `${this.mouse.y + 14}px`,
            })}
          >
            ${translateText("build_bar.click_to", {
              item: translateText(ghostItem.nameKey),
            })}
          </div>`
        : ""}
    `;
  }
}
