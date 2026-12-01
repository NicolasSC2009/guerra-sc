// GUERRA SC (fase 3): Configuracoes (idioma, graficos/desempenho, controles e
// atalhos). O jogo nao tem sons.
import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { UserSettings } from "../core/game/UserSettings";
import "./components/baseComponents/Modal";
import { applyTranslation, currentLang, LANGUAGES } from "./I18n";
import { shortcutsTable } from "./Shortcuts";
import { translateText } from "./Utils";

export class SettingsChangedEvent extends Event {
  constructor() {
    super("settings-changed", { bubbles: true, composed: true });
  }
}

@customElement("settings-modal")
export class SettingsModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };
  @state() private tab: "general" | "keys" = "general";
  private settings = new UserSettings();

  createRenderRoot() {
    return this;
  }

  public open(tab: "general" | "keys" = "general") {
    this.tab = tab;
    this.modalEl?.open();
    this.requestUpdate();
  }

  public close() {
    this.modalEl?.close();
  }

  private toggle(fn: () => void) {
    fn();
    this.requestUpdate();
    window.dispatchEvent(new SettingsChangedEvent());
  }

  private row(
    id: string,
    titleKey: string,
    descKey: string,
    on: boolean,
    toggle: () => void,
  ) {
    return html`<div class="gs-setting">
      <div class="gs-setting__text">
        <b>${translateText(titleKey)}</b>
        <span>${translateText(descKey)}</span>
      </div>
      <button
        type="button"
        id=${id}
        class="gs-switch ${on ? "is-on" : ""}"
        role="switch"
        aria-checked=${on ? "true" : "false"}
        aria-label=${translateText(titleKey)}
        @click=${() => this.toggle(toggle)}
      ></button>
    </div>`;
  }

  render() {
    const s = this.settings;
    return html`
      <o-modal title=${translateText("settings.title")}>
        <div class="gs-tabs">
          <button
            type="button"
            class="gs-tab ${this.tab === "general" ? "is-active" : ""}"
            @click=${() => (this.tab = "general")}
          >
            ${translateText("settings.tab_general")}
          </button>
          <button
            type="button"
            id="settings-tab-keys"
            class="gs-tab ${this.tab === "keys" ? "is-active" : ""}"
            @click=${() => (this.tab = "keys")}
          >
            ${translateText("settings.tab_keys")}
          </button>
        </div>
        ${this.tab === "general"
          ? html`
              <div class="gs-setting">
                <div class="gs-setting__text">
                  <b>${translateText("settings.language")}</b>
                  <span>${translateText("settings.language_desc")}</span>
                </div>
                <select
                  id="lang-selector"
                  class="gs-select"
                  aria-label=${translateText("settings.language")}
                  @change=${(e: Event) => {
                    const v = (e.target as HTMLSelectElement).value;
                    localStorage.setItem("lang", v);
                    applyTranslation(v);
                    this.requestUpdate();
                  }}
                >
                  ${Object.entries(LANGUAGES).map(
                    ([code, { name }]) =>
                      html`<option
                        value=${code}
                        ?selected=${code === currentLang()}
                      >
                        ${name}
                      </option>`,
                  )}
                </select>
              </div>
              ${this.row(
                "setting-lowfps",
                "settings.low_fps",
                "settings.low_fps_desc",
                s.lowFps(),
                () => s.toggleLowFps(),
              )}
              ${this.row(
                "setting-labels",
                "settings.labels",
                "settings.labels_desc",
                s.placeLabels(),
                () => s.togglePlaceLabels(),
              )}
              ${this.row(
                "setting-dark",
                "settings.dark",
                "settings.dark_desc",
                s.darkMode(),
                () => s.toggleDarkMode(),
              )}
              ${this.row(
                "setting-emojis",
                "settings.emojis",
                "settings.emojis_desc",
                s.emojis(),
                () => s.toggleEmojis(),
              )}
              ${this.row(
                "setting-leftclick",
                "settings.left_click",
                "settings.left_click_desc",
                s.leftClickOpensMenu(),
                () => s.toggleLeftClickOpenMenu(),
              )}
              <p class="gs-hint">${translateText("settings.no_sound")}</p>
            `
          : html`<div class="gs-doc">${shortcutsTable()}</div>`}
      </o-modal>
    `;
  }
}
