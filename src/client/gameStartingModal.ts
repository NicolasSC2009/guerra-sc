// GUERRA SC (fase 3): aviso "partida comecando" enquanto o mapa carrega.
import { LitElement, html, css } from "lit";
import { customElement, state } from "lit/decorators.js";
import { translateText } from "./Utils";

@customElement("game-starting-modal")
export class GameStartingModal extends LitElement {
  @state()
  isVisible = false;

  static styles = css`
    .modal {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 9999;
      width: min(360px, calc(100vw - 24px));
      padding: 20px 22px;
      background: rgba(10, 10, 10, 0.96);
      border: 1px solid #333;
      border-top: 4px solid #e01010;
      color: #f4f4f4;
      text-align: center;
      font-family: system-ui, "Segoe UI", Roboto, Arial, sans-serif;
    }
    h2 {
      margin: 0 0 8px;
      font-family:
        "Anton", Impact, "Arial Narrow Bold", "Arial Black", sans-serif;
      font-weight: 400;
      font-size: 28px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    p {
      margin: 0;
      color: #a8a8a8;
      font-size: 14px;
    }
    .bar {
      height: 3px;
      margin-top: 14px;
      background: #2a2a2a;
      overflow: hidden;
    }
    .bar::after {
      content: "";
      display: block;
      width: 40%;
      height: 100%;
      background: #e01010;
      animation: slide 1.1s ease-in-out infinite;
    }
    @keyframes slide {
      from {
        transform: translateX(-100%);
      }
      to {
        transform: translateX(250%);
      }
    }
  `;

  render() {
    if (!this.isVisible) return html``;
    return html`
      <div class="modal" role="status">
        <h2>${translateText("game.starting")}</h2>
        <p>${translateText("game.starting_text")}</p>
        <div class="bar"></div>
      </div>
    `;
  }

  show() {
    this.isVisible = true;
    this.requestUpdate();
  }

  hide() {
    this.isVisible = false;
    this.requestUpdate();
  }
}
