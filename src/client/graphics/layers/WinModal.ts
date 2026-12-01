import { translateText } from "../../Utils";
import { LitElement, html } from "lit";
import { goToMenu } from "../../Utils";
import { customElement, property, state } from "lit/decorators.js";
import { Player } from "../../../core/game/Game";
import { ClientID } from "../../../core/Schemas";
import { GameView, PlayerView } from "../../../core/game/GameView";
import { Layer } from "./Layer";
import { GameUpdateType } from "../../../core/game/GameUpdates";
import { PseudoRandom } from "../../../core/PseudoRandom";
import { simpleHash } from "../../../core/Util";
import { EventBus } from "../../../core/EventBus";
import { SendWinnerEvent } from "../../Transport";

@customElement("win-modal")
export class WinModal extends LitElement implements Layer {
  public game: GameView;
  public eventBus: EventBus;

  private rand: PseudoRandom;

  private hasShownDeathModal = false;

  @state()
  isVisible = false;

  private _title: string;
  private won: boolean;
  private died = false;

  // Override to prevent shadow DOM creation
  createRenderRoot() {
    return this;
  }

  // GUERRA SC (fase 3): estilos em page.css (.gs-win*), sem <style> injetado
  // no <head> (CSP sem 'unsafe-inline').
  render() {
    if (!this.isVisible) return html``;
    return html`
      <div
        class="gs-win ${this.won ? "is-won" : "is-lost"}"
        id="win-modal"
        role="dialog"
        aria-modal="true"
      >
        <div class="gs-win__kicker">
          ${this.won
            ? translateText("win_modal.kicker_won")
            : translateText("win_modal.kicker_lost")}
        </div>
        <h2 class="gs-win__title">${this._title || ""}</h2>
        <p class="gs-win__text">
          ${translateText(
            this.won
              ? "win_modal.text_won"
              : this.died
                ? "win_modal.text_died"
                : "win_modal.text_other",
          )}
        </p>
        <div class="gs-win__actions">
          <button
            type="button"
            class="gs-btn gs-btn--primary"
            @click=${this._handleExit}
          >
            ${translateText("win_modal.exit")}
          </button>
          <button
            type="button"
            class="gs-btn gs-btn--secondary"
            @click=${this.hide}
          >
            ${translateText("win_modal.keep")}
          </button>
        </div>
      </div>
    `;
  }

  /** mostra o resultado (tambem usado pelo teste de fumaca) */
  showResult(won: boolean, title: string) {
    this.won = won;
    this._title = title;
    this.show();
  }

  show() {
    this.isVisible = true;
    this.requestUpdate();
  }

  hide() {
    this.isVisible = false;
    this.requestUpdate();
  }

  private _handleExit() {
    this.hide();
    goToMenu();
  }

  init() {
    this.rand = new PseudoRandom(simpleHash(this.game.myClientID()));
  }

  tick() {
    const myPlayer = this.game.myPlayer();
    if (
      !this.hasShownDeathModal &&
      myPlayer &&
      !this.game.inSpawnPhase() &&
      !myPlayer.isAlive()
    ) {
      this.hasShownDeathModal = true;
      this._title = translateText("win_modal.died");
      this.won = false;
      this.died = true;
      this.show();
    }
    this.game.updatesSinceLastTick()[GameUpdateType.Win].forEach((wu) => {
      this.eventBus.emit(new SendWinnerEvent(wu.winner, wu.allPlayersStats));
      const me = this.game.myPlayer();
      const iWon =
        me !== null &&
        ((wu.winner?.[0] === "player" && wu.winner[1] === me.clientID()) ||
          (wu.winner?.[0] === "team" && wu.winner[1] === me.team()));
      if (iWon) {
        this._title = translateText("win_modal.you_won");
        this.won = true;
      } else {
        this._title = translateText("win_modal.other_won", {
          player: wu.winnerName ?? "?",
        });
        this.won = false;
        this.died = !(me?.isAlive() ?? false);
      }
      this.show();
    });
  }

  renderLayer(context: CanvasRenderingContext2D) {}

  shouldTransform(): boolean {
    return false;
  }
}
