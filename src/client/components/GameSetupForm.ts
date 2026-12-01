// GUERRA SC (fase 3): opcoes basicas de partida (solo e sala): mapa, modo,
// numero de bots e dificuldade. Usado por SinglePlayerModal e HostLobbyModal.
import { LitElement, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import {
  Difficulty,
  GameMapType,
  GameMode,
  maxBotsForMap,
} from "../../core/game/Game";
import { getMapsImage } from "../utilities/Maps";
import { mapName, mapSubtitle } from "./Maps";
import { translateText } from "../Utils";

export interface GameSetup {
  map: GameMapType;
  mode: GameMode;
  bots: number;
  difficulty: Difficulty;
}

export const DEFAULT_BOTS: Record<string, number> = {
  [GameMapType.SantaCatarina]: 100,
  [GameMapType.Criciuma]: 40,
};

const SETUP_KEY = "gameSetup";

export function loadSetup(): GameSetup {
  const def: GameSetup = {
    map: GameMapType.SantaCatarina,
    mode: GameMode.FFA,
    bots: DEFAULT_BOTS[GameMapType.SantaCatarina],
    difficulty: Difficulty.Medium,
  };
  try {
    const s = JSON.parse(localStorage.getItem(SETUP_KEY) ?? "null");
    if (!s) return def;
    const map = Object.values(GameMapType).includes(s.map) ? s.map : def.map;
    return {
      map,
      mode: s.mode === GameMode.Team ? GameMode.Team : GameMode.FFA,
      bots: Math.max(
        0,
        Math.min(maxBotsForMap(map), Number(s.bots) || def.bots),
      ),
      difficulty: Object.values(Difficulty).includes(s.difficulty)
        ? s.difficulty
        : def.difficulty,
    };
  } catch {
    return def;
  }
}

export function saveSetup(s: GameSetup) {
  localStorage.setItem(SETUP_KEY, JSON.stringify(s));
}

const DIFFICULTIES: Difficulty[] = [
  Difficulty.Easy,
  Difficulty.Medium,
  Difficulty.Hard,
  Difficulty.Impossible,
];

@customElement("game-setup-form")
export class GameSetupForm extends LitElement {
  @property({ attribute: false }) setup: GameSetup = loadSetup();

  createRenderRoot() {
    return this;
  }

  private update_(patch: Partial<GameSetup>) {
    const next = { ...this.setup, ...patch };
    if (patch.map && patch.map !== this.setup.map) {
      // ao trocar de mapa, mantem a proporcao e respeita o limite
      next.bots = Math.min(
        maxBotsForMap(next.map),
        Math.round(
          (this.setup.bots / maxBotsForMap(this.setup.map)) *
            maxBotsForMap(next.map),
        ),
      );
    }
    this.setup = next;
    saveSetup(next);
    this.dispatchEvent(
      new CustomEvent("setup-change", { detail: next, bubbles: true }),
    );
  }

  render() {
    const s = this.setup;
    const max = maxBotsForMap(s.map);
    return html`
      <div class="gs-section">
        <span class="gs-label">${translateText("game_setup.map")}</span>
        <div class="gs-choices">
          ${[GameMapType.SantaCatarina, GameMapType.Criciuma].map(
            (m) => html`
              <button
                type="button"
                class="gs-choice gs-map-choice ${s.map === m
                  ? "is-selected"
                  : ""}"
                data-map=${m}
                @click=${() => this.update_({ map: m })}
              >
                <img src=${getMapsImage(m)} alt="" />
                <span>${mapName(m)}</span>
                <small>${mapSubtitle(m)}</small>
              </button>
            `,
          )}
        </div>
      </div>

      <div class="gs-section">
        <span class="gs-label">${translateText("game_setup.mode")}</span>
        <div class="gs-choices">
          ${[GameMode.FFA, GameMode.Team].map(
            (m) => html`
              <button
                type="button"
                class="gs-choice ${s.mode === m ? "is-selected" : ""}"
                data-mode=${m}
                @click=${() => this.update_({ mode: m })}
              >
                <span
                  >${translateText(
                    m === GameMode.FFA
                      ? "game_setup.mode_ffa"
                      : "game_setup.mode_teams",
                  )}</span
                >
                <small
                  >${translateText(
                    m === GameMode.FFA
                      ? "game_setup.mode_ffa_sub"
                      : "game_setup.mode_teams_sub",
                  )}</small
                >
              </button>
            `,
          )}
        </div>
      </div>

      <div class="gs-section">
        <label class="gs-label" for="bots-count"
          >${translateText("game_setup.bots")}</label
        >
        <div class="gs-range-row">
          <input
            id="bots-count"
            class="gs-range"
            type="range"
            min="0"
            max=${max}
            step="1"
            .value=${String(s.bots)}
            @input=${(e: Event) =>
              this.update_({
                bots: parseInt((e.target as HTMLInputElement).value) || 0,
              })}
          />
          <span class="gs-range-value">${s.bots}</span>
        </div>
        <div class="gs-hint">
          ${translateText("game_setup.bots_hint", { max })}
        </div>
      </div>

      <div class="gs-section">
        <span class="gs-label">${translateText("game_setup.difficulty")}</span>
        <div class="gs-choices">
          ${DIFFICULTIES.map(
            (d) => html`
              <button
                type="button"
                class="gs-choice ${s.difficulty === d ? "is-selected" : ""}"
                data-difficulty=${d}
                @click=${() => this.update_({ difficulty: d })}
              >
                <span>${translateText(`difficulty.${d.toLowerCase()}`)}</span>
              </button>
            `,
          )}
        </div>
      </div>
    `;
  }
}
