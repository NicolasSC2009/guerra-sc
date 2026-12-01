// GUERRA SC (fase 3): Instrucoes — regras, todas as construcoes e armas
// (precos e efeitos como implementados em DefaultConfig) e atalhos.
import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { UnitType } from "../core/game/Game";
import boatIcon from "../../resources/images/BoatIconWhite.svg";
import "./components/baseComponents/Modal";
import { CATALOG } from "./graphics/UnitCatalog";
import { kbd, shortcutsTable } from "./Shortcuts";
import { translateText } from "./Utils";

type Tab = "rules" | "buildings" | "weapons" | "keys";

// chave de traducao (instructions.*) por tipo de unidade
const INFO_KEY: Partial<Record<UnitType, string>> = {
  [UnitType.City]: "city",
  [UnitType.Factory]: "factory",
  [UnitType.Port]: "port",
  [UnitType.DefensePost]: "defense",
  [UnitType.SAMLauncher]: "sam",
  [UnitType.AntiAir]: "anti_air",
  [UnitType.MissileSilo]: "silo",
  [UnitType.Airport]: "airport",
  [UnitType.Warship]: "warship",
  [UnitType.AtomBomb]: "fabio",
  [UnitType.MIRV]: "isac",
  [UnitType.RonaldoMissile]: "ronaldo",
  [UnitType.Drone]: "drone",
  [UnitType.Airplane]: "airplane",
};

@customElement("help-modal")
export class HelpModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };
  @state() private tab: Tab = "rules";

  createRenderRoot() {
    return this;
  }

  public open(tab: Tab = "rules") {
    this.tab = tab;
    this.modalEl?.open();
  }

  public close() {
    this.modalEl?.close();
  }

  private unitRows(kinds: string[]) {
    return CATALOG.filter((c) => kinds.includes(c.kind)).map((c) => {
      const k = INFO_KEY[c.type];
      return html`<tr>
        <td class="gs-nowrap">
          <img class="gs-icon" src=${c.icon} alt="" />
          <b>${translateText(c.nameKey)}</b>
        </td>
        <td class="gs-nowrap">${c.hotkeyLabel ? kbd([c.hotkeyLabel]) : ""}</td>
        <td class="gs-nowrap">${translateText(`instructions.${k}_price`)}</td>
        <td>${translateText(`instructions.${k}_effect`)}</td>
      </tr>`;
    });
  }

  private table(rows: unknown) {
    return html`<table class="gs-table">
      <thead>
        <tr>
          <th>${translateText("instructions.col_name")}</th>
          <th>${translateText("instructions.col_key")}</th>
          <th>${translateText("instructions.col_price")}</th>
          <th>${translateText("instructions.col_effect")}</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>`;
  }

  private tabBtn(t: Tab, key: string) {
    return html`<button
      type="button"
      data-tab=${t}
      class="gs-tab ${this.tab === t ? "is-active" : ""}"
      @click=${() => (this.tab = t)}
    >
      ${translateText(key)}
    </button>`;
  }

  private rules() {
    const p = (k: string) => html`<p>${translateText(k)}</p>`;
    return html`
      <h3>${translateText("instructions.goal_title")}</h3>
      ${p("instructions.goal")}
      <h3>${translateText("instructions.start_title")}</h3>
      ${p("instructions.start")}
      <h3>${translateText("instructions.expand_title")}</h3>
      ${p("instructions.expand")} ${p("instructions.terrain")}
      <h3>${translateText("instructions.economy_title")}</h3>
      ${p("instructions.economy")} ${p("instructions.levels")}
      <h3>${translateText("instructions.rail_title")}</h3>
      ${p("instructions.rail")}
      <h3>${translateText("instructions.diplomacy_title")}</h3>
      ${p("instructions.diplomacy")} ${p("instructions.donate")}
      <h3>${translateText("instructions.bots_title")}</h3>
      ${p("instructions.bots")}
    `;
  }

  render() {
    return html`
      <o-modal title=${translateText("instructions.title")} wide>
        <div class="gs-tabs">
          ${this.tabBtn("rules", "instructions.tab_rules")}
          ${this.tabBtn("buildings", "instructions.tab_buildings")}
          ${this.tabBtn("weapons", "instructions.tab_weapons")}
          ${this.tabBtn("keys", "instructions.tab_keys")}
        </div>
        <div class="gs-doc" id="instructions-body">
          ${this.tab === "rules" ? this.rules() : ""}
          ${this.tab === "buildings"
            ? html`${this.table(this.unitRows(["structure"]))}
                <p class="gs-hint">
                  ${translateText("instructions.build_hint")}
                </p>`
            : ""}
          ${this.tab === "weapons"
            ? html`${this.table(
                  html`${this.unitRows(["weapon", "aircraft", "ship"])}
                    <tr>
                      <td class="gs-nowrap">
                        <img class="gs-icon" src=${boatIcon} alt="" />
                        <b>${translateText("units.transport")}</b>
                      </td>
                      <td></td>
                      <td class="gs-nowrap">
                        ${translateText("instructions.transport_price")}
                      </td>
                      <td>${translateText("instructions.transport_effect")}</td>
                    </tr>`,
                )}
                <p class="gs-hint">
                  ${translateText("instructions.weapon_hint")}
                </p>`
            : ""}
          ${this.tab === "keys" ? shortcutsTable() : ""}
        </div>
      </o-modal>
    `;
  }
}
