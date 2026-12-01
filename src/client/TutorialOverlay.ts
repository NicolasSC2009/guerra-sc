// GUERRA SC (fase 3): tutorial = partida guiada curta (Criciuma, poucos bots,
// tudo gratis e construcao instantanea) com um passo a passo em sobreposicao.
// Cada passo avanca sozinho quando o jogador faz a acao, ou pelo botao.
import { LitElement, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { EventBus } from "../core/EventBus";
import {
  Difficulty,
  GameMapType,
  GameMode,
  GameType,
  UnitType,
} from "../core/game/Game";
import { GameView, PlayerView } from "../core/game/GameView";
import { generateID } from "../core/Util";
import { UIState } from "./graphics/UIState";
import { Layer } from "./graphics/layers/Layer";
import { JoinLobbyEvent } from "./Main";
import { translateText } from "./Utils";

interface Step {
  key: string; // tutorial.<key>_title / tutorial.<key>_text
  done?: (t: TutorialOverlay, me: PlayerView | null) => boolean;
}

function count(game: GameView, me: PlayerView, type: UnitType): number {
  return (
    me.units(type).length +
    me.units(UnitType.Construction).filter((u) => u.constructionType() === type)
      .length
  );
}

const STEPS: Step[] = [
  { key: "welcome" },
  {
    key: "spawn",
    done: (_t, me) => !!me && me.numTilesOwned() > 0,
  },
  {
    key: "expand",
    done: (t, me) =>
      !!me && !t.game.inSpawnPhase() && me.numTilesOwned() > t.baseTiles * 1.6,
  },
  {
    key: "ratio",
    done: (t) => t.uiState !== null && t.uiState.attackRatio !== t.baseRatio,
  },
  {
    key: "city",
    done: (t, me) => !!me && count(t.game, me, UnitType.City) > 0,
  },
  {
    key: "economy",
    done: (t, me) =>
      !!me &&
      count(t.game, me, UnitType.Factory) + count(t.game, me, UnitType.Port) >
        0,
  },
  { key: "rail" },
  {
    key: "defense",
    done: (t, me) => !!me && count(t.game, me, UnitType.DefensePost) > 0,
  },
  {
    key: "silo",
    done: (t, me) => !!me && count(t.game, me, UnitType.MissileSilo) > 0,
  },
  {
    key: "missile",
    done: (t, me) =>
      !!me &&
      me.units(
        UnitType.AtomBomb,
        UnitType.RonaldoMissile,
        UnitType.MIRV,
        UnitType.Drone,
      ).length > 0,
  },
  {
    key: "airport",
    done: (t, me) => !!me && count(t.game, me, UnitType.Airport) > 0,
  },
  {
    key: "airplane",
    done: (_t, me) => !!me && me.units(UnitType.Airplane).length > 0,
  },
  {
    key: "alliance",
    done: (_t, me) => !!me && me.allies().length > 0,
  },
  { key: "finish" },
];

@customElement("tutorial-overlay")
export class TutorialOverlay extends LitElement implements Layer {
  /** ligado pelo menu ao iniciar o tutorial */
  static pending = false;

  public game: GameView;
  public eventBus: EventBus;
  public uiState: UIState | null = null;

  @state() private active = false;
  @state() private step = 0;
  @state() private minimized = false;
  @state() private justDone = false;
  public baseTiles = 0;
  public baseRatio = 0.2;

  createRenderRoot() {
    return this;
  }

  /** evento para o menu iniciar a partida do tutorial */
  static startEvent(): CustomEvent {
    TutorialOverlay.pending = true;
    return new CustomEvent("join-lobby", {
      detail: {
        gameID: generateID(),
        gameConfig: {
          gameMap: GameMapType.Criciuma,
          gameType: GameType.Singleplayer,
          gameMode: GameMode.FFA,
          difficulty: Difficulty.Easy,
          disableNPCs: true,
          donateGold: false,
          donateTroops: false,
          bots: 12,
          infiniteGold: true,
          infiniteTroops: false,
          instantBuild: true,
          disabledUnits: [],
        },
      } as unknown as JoinLobbyEvent,
      bubbles: true,
      composed: true,
    });
  }

  init() {
    this.active = TutorialOverlay.pending;
    TutorialOverlay.pending = false;
    this.step = 0;
    this.baseRatio = this.uiState?.attackRatio ?? 0.2;
  }

  tick() {
    if (!this.active || !this.game) return;
    const me = this.game.myPlayer();
    const s = STEPS[this.step];
    if (s.key === "spawn" || this.baseTiles === 0) {
      this.baseTiles = Math.max(1, me?.numTilesOwned() ?? 0);
    }
    if (s.key === "ratio" && this.baseRatio < 0) {
      this.baseRatio = this.uiState?.attackRatio ?? 0.2;
    }
    if (s.done && !this.justDone && s.done(this, me)) {
      this.justDone = true;
      window.setTimeout(() => {
        this.justDone = false;
        this.next();
      }, 900);
    }
  }

  shouldTransform() {
    return false;
  }

  public next() {
    if (this.step < STEPS.length - 1) {
      this.step++;
      const k = STEPS[this.step].key;
      if (k === "expand") {
        this.baseTiles = Math.max(
          1,
          this.game?.myPlayer()?.numTilesOwned() ?? 1,
        );
      }
      if (k === "ratio") this.baseRatio = this.uiState?.attackRatio ?? 0.2;
      this.minimized = false;
    }
  }

  private prev() {
    if (this.step > 0) this.step--;
  }

  private close() {
    this.active = false;
  }

  render() {
    if (!this.active) return html``;
    const s = STEPS[this.step];
    const last = this.step === STEPS.length - 1;
    if (this.minimized) {
      return html`<button
        type="button"
        class="gs-tutorial-mini"
        @click=${() => (this.minimized = false)}
      >
        ${translateText("tutorial.title")} · ${this.step + 1}/${STEPS.length}
      </button>`;
    }
    return html`
      <div
        class="gs-tutorial ${this.justDone ? "is-done" : ""}"
        id="tutorial-panel"
        data-step=${s.key}
        role="dialog"
        aria-live="polite"
      >
        <div class="gs-tutorial__head">
          <span class="gs-tutorial__kicker"
            >${translateText("tutorial.title")} ·
            ${this.step + 1}/${STEPS.length}</span
          >
          <button
            type="button"
            class="gs-tutorial__x"
            title=${translateText("tutorial.minimize")}
            @click=${() => (this.minimized = true)}
          >
            –
          </button>
        </div>
        <h2 class="gs-tutorial__title">
          ${this.justDone ? "✓ " : ""}${translateText(
            `tutorial.${s.key}_title`,
          )}
        </h2>
        <p class="gs-tutorial__text">
          ${translateText(`tutorial.${s.key}_text`)}
        </p>
        <div class="gs-tutorial__progress">
          <span
            class="gs-tutorial__bar"
            data-w=${Math.round(((this.step + 1) / STEPS.length) * 20) * 5}
          ></span>
        </div>
        <div class="gs-tutorial__actions">
          <button
            type="button"
            class="gs-btn gs-btn--ghost gs-btn--sm"
            ?disabled=${this.step === 0}
            @click=${this.prev}
          >
            ${translateText("tutorial.back")}
          </button>
          ${last
            ? html`<button
                type="button"
                class="gs-btn gs-btn--primary gs-btn--sm"
                id="tutorial-close"
                @click=${this.close}
              >
                ${translateText("tutorial.close")}
              </button>`
            : html`<button
                type="button"
                class="gs-btn gs-btn--primary gs-btn--sm"
                id="tutorial-next"
                @click=${this.next}
              >
                ${s.done
                  ? translateText("tutorial.skip")
                  : translateText("tutorial.next")}
              </button>`}
        </div>
      </div>
    `;
  }
}
