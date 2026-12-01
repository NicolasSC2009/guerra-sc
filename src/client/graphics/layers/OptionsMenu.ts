import { LitElement, html } from "lit";
import { goToMenu, translateText } from "../../Utils";
import { customElement, state } from "lit/decorators.js";
import { EventBus } from "../../../core/EventBus";
import { PauseGameEvent } from "../../Transport";
import { GameType } from "../../../core/game/Game";
import { GameView } from "../../../core/game/GameView";
import { Layer } from "./Layer";
import { GameUpdateType } from "../../../core/game/GameUpdates";
import { UserSettings } from "../../../core/game/UserSettings";
import { AlternateViewEvent, RefreshGraphicsEvent } from "../../InputHandler";

const secondsToHms = (d: number): string => {
  const h = Math.floor(d / 3600);
  const m = Math.floor((d % 3600) / 60);
  const s = Math.floor((d % 3600) % 60);
  let time = d === 0 ? "-" : `${s}s`;
  if (m > 0) time = `${m}m` + time;
  if (h > 0) time = `${h}h` + time;
  return time;
};

@customElement("options-menu")
export class OptionsMenu extends LitElement implements Layer {
  public game: GameView;
  public eventBus: EventBus;
  private userSettings: UserSettings = new UserSettings();

  @state()
  private showPauseButton: boolean = true;

  @state()
  private isPaused: boolean = false;

  @state()
  private timer: number = 0;

  @state()
  private showSettings: boolean = false;

  private isVisible = false;

  private hasWinner = false;

  @state()
  private alternateView: boolean = false;

  private onTerrainButtonClick() {
    this.alternateView = !this.alternateView;
    this.eventBus.emit(new AlternateViewEvent(this.alternateView));
    this.requestUpdate();
  }

  private onExitButtonClick() {
    const isAlive = this.game.myPlayer()?.isAlive();
    if (isAlive) {
      const isConfirmed = confirm(translateText("game.exit_confirm"));
      if (!isConfirmed) return;
    }
    goToMenu();
  }

  createRenderRoot() {
    return this;
  }

  private onSettingsButtonClick() {
    (
      document.querySelector("settings-modal") as unknown as {
        open: () => void;
      } | null
    )?.open();
  }

  private onPauseButtonClick() {
    this.isPaused = !this.isPaused;
    this.eventBus.emit(new PauseGameEvent(this.isPaused));
  }

  private onToggleEmojisButtonClick() {
    this.userSettings.toggleEmojis();
    this.requestUpdate();
  }

  private onToggleDarkModeButtonClick() {
    this.userSettings.toggleDarkMode();
    this.requestUpdate();
    this.eventBus.emit(new RefreshGraphicsEvent());
  }

  private onToggleLeftClickOpensMenu() {
    this.userSettings.toggleLeftClickOpenMenu();
  }

  init() {
    // GUERRA SC: as Configuracoes (janela) avisam aqui para redesenhar
    // (mapa escuro etc.).
    window.addEventListener("settings-changed", () =>
      this.eventBus.emit(new RefreshGraphicsEvent()),
    );
    this.showPauseButton =
      this.game.config().gameConfig().gameType == GameType.Singleplayer;
    this.isVisible = true;
    this.requestUpdate();
  }

  tick() {
    this.hasWinner =
      this.hasWinner ||
      this.game.updatesSinceLastTick()[GameUpdateType.Win].length > 0;
    if (this.game.inSpawnPhase()) {
      this.timer = 0;
    } else if (!this.hasWinner && this.game.ticks() % 10 == 0) {
      this.timer++;
    }
    this.isVisible = true;
    this.requestUpdate();
  }

  render() {
    if (!this.isVisible) {
      return html``;
    }
    return html`
      <div class="gs-options" @contextmenu=${(e: Event) => e.preventDefault()}>
        ${this.showPauseButton
          ? html`<button
              type="button"
              class="gs-options__btn"
              id="pause-button"
              title=${translateText(
                this.isPaused ? "game.resume" : "game.pause",
              )}
              aria-label=${translateText(
                this.isPaused ? "game.resume" : "game.pause",
              )}
              @click=${this.onPauseButtonClick}
            >
              ${this.isPaused ? "▶" : "❚❚"}
            </button>`
          : ""}
        <div class="gs-options__timer" title=${translateText("game.time")}>
          ${secondsToHms(this.timer)}
        </div>
        <button
          type="button"
          class="gs-options__btn"
          id="game-settings-button"
          title=${translateText("game.settings")}
          aria-label=${translateText("game.settings")}
          @click=${this.onSettingsButtonClick}
        >
          ⚙
        </button>
        <button
          type="button"
          class="gs-options__btn gs-options__btn--exit"
          id="exit-button"
          title=${translateText("game.exit")}
          aria-label=${translateText("game.exit")}
          @click=${this.onExitButtonClick}
        >
          ✕
        </button>
      </div>
    `;
  }
}
