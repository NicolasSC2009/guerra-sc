import { LitElement, html, css } from "lit";
import { customElement, property, state } from "lit/decorators.js";

// GUERRA SC (fase 3): janela no estilo do menu (preto/vermelho). Estilos
// via `static styles` (adoptedStyleSheets), compativel com CSP sem
// 'unsafe-inline'.
@customElement("o-modal")
export class OModal extends LitElement {
  @state() public isModalOpen = false;
  @property({ type: String }) title = "";
  @property({ type: String }) translationKey = "";
  @property({ type: Boolean }) wide = false;
  @property({ type: Boolean }) narrow = false;

  static styles = css`
    .c-modal {
      position: fixed;
      inset: 0;
      z-index: 1000;
      padding: 16px;
      background: rgba(0, 0, 0, 0.72);
      overflow-y: auto;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: fade 0.12s ease-out;
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    .c-modal__wrapper {
      position: relative;
      width: min(720px, 100%);
      max-height: calc(100dvh - 32px);
      display: flex;
      flex-direction: column;
      background: #111;
      border: 1px solid #2c2c2c;
      border-top: 3px solid #e01010;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.7);
      color: #f4f4f4;
    }
    .c-modal__wrapper.wide {
      width: min(980px, 100%);
    }
    .c-modal__wrapper.narrow {
      width: min(480px, 100%);
    }
    .c-modal__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px 12px 20px;
      border-bottom: 1px solid #2c2c2c;
      font-family:
        "Anton", Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black",
        sans-serif;
      font-size: 24px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .c-modal__close {
      flex: 0 0 auto;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: 1px solid #444;
      color: #ddd;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
    .c-modal__close:hover {
      border-color: #e01010;
      color: #fff;
      background: #2a0505;
    }
    .c-modal__content {
      position: relative;
      padding: 18px 20px 20px;
      overflow-y: auto;
      font-family:
        system-ui,
        -apple-system,
        "Segoe UI",
        Roboto,
        Arial,
        sans-serif;
    }
    @media (max-width: 600px) {
      .c-modal {
        padding: 0;
        align-items: stretch;
      }
      .c-modal__wrapper {
        max-height: 100dvh;
        width: 100%;
      }
      .c-modal__header {
        font-size: 20px;
      }
      .c-modal__content {
        padding: 14px;
      }
    }
  `;

  private onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && this.isModalOpen) {
      this.close();
    }
  };

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKey);
  }

  public open() {
    this.isModalOpen = true;
  }

  public close() {
    if (!this.isModalOpen) return;
    this.isModalOpen = false;
    this.dispatchEvent(
      new CustomEvent("modal-close", { bubbles: true, composed: true }),
    );
  }

  private onBackdrop(e: MouseEvent) {
    if (e.target === e.currentTarget) this.close();
  }

  render() {
    if (!this.isModalOpen) return html``;
    return html`
      <aside class="c-modal" @click=${this.onBackdrop}>
        <div
          class="c-modal__wrapper ${this.wide ? "wide" : ""} ${this.narrow
            ? "narrow"
            : ""}"
          role="dialog"
          aria-modal="true"
          aria-label=${this.title}
        >
          <header class="c-modal__header">
            <span>${this.title}</span>
            <button
              class="c-modal__close"
              aria-label="Fechar"
              title="Fechar"
              @click=${this.close}
            >
              ✕
            </button>
          </header>
          <section class="c-modal__content">
            <slot></slot>
          </section>
        </div>
      </aside>
    `;
  }
}
