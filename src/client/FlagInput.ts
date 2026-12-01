// GUERRA SC (fase 3): seletor de bandeira com as bandeiras das cidades de SC.
import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { FLAGS, flagName, flagUrl, isKnownFlag, NO_FLAG_URL } from "./Flags";
import { translateText } from "./Utils";
import "./components/baseComponents/Modal";

const flagKey = "flag";

@customElement("flag-input")
export class FlagInput extends LitElement {
  @state() private flag = "";
  @state() private search = "";
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    const stored = localStorage.getItem(flagKey) ?? "";
    // Bandeiras antigas (geometricas) deixam de valer.
    this.flag = isKnownFlag(stored) ? stored : "";
    if (!this.flag) localStorage.removeItem(flagKey);
  }

  public getCurrentFlag(): string {
    return this.flag;
  }

  public open() {
    this.search = "";
    this.modalEl?.open();
  }

  private setFlag(code: string) {
    this.flag = isKnownFlag(code) ? code : "";
    if (this.flag) localStorage.setItem(flagKey, this.flag);
    else localStorage.removeItem(flagKey);
    this.modalEl?.close();
    this.dispatchEvent(
      new CustomEvent("flag-change", {
        detail: { flag: this.flag },
        bubbles: true,
        composed: true,
      }),
    );
  }

  render() {
    const q = this.search.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const list = FLAGS.filter((f) =>
      f.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q),
    );
    const label = this.flag ? flagName(this.flag) : translateText("flags.none");
    return html`
      <button
        class="gs-flag-btn"
        id="flag-button"
        type="button"
        title="${translateText("flags.choose")}: ${label}"
        aria-label="${translateText("flags.choose")}"
        @click=${this.open}
      >
        <img src=${flagUrl(this.flag) || NO_FLAG_URL} alt=${label} />
      </button>
      <o-modal title=${translateText("flags.title")} wide>
        <div class="gs-section">
          <input
            class="gs-input"
            type="search"
            placeholder=${translateText("flags.search")}
            .value=${this.search}
            @input=${(e: Event) =>
              (this.search = (e.target as HTMLInputElement).value)}
          />
        </div>
        <div class="gs-flag-grid">
          ${q === ""
            ? html`<button
                type="button"
                class="gs-flag-item ${this.flag === "" ? "is-selected" : ""}"
                data-flag=""
                @click=${() => this.setFlag("")}
              >
                <img src=${NO_FLAG_URL} alt="" />
                <span>${translateText("flags.none")}</span>
              </button>`
            : ""}
          ${list.map(
            (f) => html`
              <button
                type="button"
                class="gs-flag-item ${this.flag === f.code
                  ? "is-selected"
                  : ""}"
                data-flag=${f.code}
                title=${f.name}
                @click=${() => this.setFlag(f.code)}
              >
                <img src=${flagUrl(f.code)} alt="" loading="lazy" />
                <span>${f.name}</span>
              </button>
            `,
          )}
        </div>
        <p class="gs-hint">${translateText("flags.credit_hint")}</p>
      </o-modal>
    `;
  }
}
