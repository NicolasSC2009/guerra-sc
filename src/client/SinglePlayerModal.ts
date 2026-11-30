import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import {
  Difficulty,
  Duos,
  GameMapType,
  GameMode,
  GameType,
  maxBotsForMap,
  Quads,
  Trios,
  UnitType,
} from "../core/game/Game";
import { TeamCountConfig } from "../core/Schemas";
import { generateID as generateID } from "../core/Util";
import "./components/Difficulties";
import "./components/baseComponents/Modal";
import "./components/baseComponents/Button";
import { DifficultyDescription } from "./components/Difficulties";
import "./components/Maps";
import randomMap from "../../resources/images/RandomMap.png";
import { JoinLobbyEvent } from "./Main";
import { translateText } from "../client/Utils";

@customElement("single-player-modal")
export class SinglePlayerModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };
  @state() private selectedMap: GameMapType = GameMapType.SantaCatarina;
  @state() private selectedDifficulty: Difficulty = Difficulty.Medium;
  @state() private disableNPCs: boolean = false;
  @state() private disableNukes: boolean = false;
  @state() private bots: number = 100;
  @state() private gameMode: GameMode = GameMode.FFA;
  @state() private teamCount: TeamCountConfig = 2;
  @state() private infiniteGold: boolean = false;
  @state() private infiniteTroops: boolean = false;
  @state() private instantBuild: boolean = false;
  @state() private useRandomMap: boolean = false;

  render() {
    return html`
      <o-modal title=${translateText("single_modal.title")}>
        <div class="options-layout">
          <!-- Map Selection -->
          <div class="options-section">
            <div class="option-title">${translateText("single_modal.map")}</div>
            <div class="option-cards">
              ${Object.entries(GameMapType)
                .filter(([key]) => isNaN(Number(key)))
                .map(
                  ([key, value]) => html`
                    <div
                      @click=${function () {
                        this.handleMapSelection(value);
                      }}
                    >
                      <map-display
                        .mapKey=${key}
                        .selected=${!this.useRandomMap &&
                        this.selectedMap === value}
                        .translation=${translateText(
                          `map.${key.toLowerCase()}`,
                        )}
                      ></map-display>
                    </div>
                  `,
                )}
              <div
                class="option-card random-map ${this.useRandomMap
                  ? "selected"
                  : ""}"
                @click=${this.handleRandomMapToggle}
              >
                <div class="option-image">
                  <img
                    src=${randomMap}
                    alt="Random Map"
                    style="width:100%; aspect-ratio: 4/2; object-fit:cover; border-radius:8px;"
                  />
                </div>
                <div class="option-card-title">
                  ${translateText("map.random")}
                </div>
              </div>
            </div>
          </div>

          <!-- Difficulty Selection -->
          <div class="options-section">
            <div class="option-title">
              ${translateText("single_modal.difficulty")}
            </div>
            <div class="option-cards">
              ${Object.entries(Difficulty)
                .filter(([key]) => isNaN(Number(key)))
                .map(
                  ([key, value]) => html`
                    <div
                      class="option-card ${this.selectedDifficulty === value
                        ? "selected"
                        : ""}"
                      @click=${() => this.handleDifficultySelection(value)}
                    >
                      <difficulty-display
                        .difficultyKey=${key}
                      ></difficulty-display>
                      <p class="option-card-title">
                        ${translateText(
                          `difficulty.${DifficultyDescription[key]}`,
                        )}
                      </p>
                    </div>
                  `,
                )}
            </div>
          </div>

          <!-- Modo de jogo -->
          <div class="options-section">
            <div class="option-title">
              ${translateText("single_modal.mode")}
            </div>
            <div class="option-cards">
              ${[GameMode.FFA, GameMode.Team].map(
                (m) => html`
                  <div
                    class="option-card ${this.gameMode === m ? "selected" : ""}"
                    @click=${() => (this.gameMode = m)}
                  >
                    <div class="option-card-title">
                      ${translateText(
                        m === GameMode.FFA
                          ? "single_modal.mode_ffa"
                          : "single_modal.mode_teams",
                      )}
                    </div>
                  </div>
                `,
              )}
            </div>
            ${this.gameMode === GameMode.Team
              ? html`<div class="option-cards">
                  ${(
                    [2, 3, 4, 5, 6, 7, Duos, Trios, Quads] as TeamCountConfig[]
                  ).map(
                    (t) => html`
                      <div
                        class="option-card ${this.teamCount === t
                          ? "selected"
                          : ""}"
                        @click=${() => (this.teamCount = t)}
                      >
                        <div class="option-card-title">
                          ${typeof t === "number"
                            ? translateText("single_modal.n_teams", { n: t })
                            : translateText(`single_modal.teams_${t}`)}
                        </div>
                      </div>
                    `,
                  )}
                </div>`
              : ""}
          </div>

          <!-- Game Options -->
          <div class="options-section">
            <div class="option-title">
              ${translateText("single_modal.options_title")}
            </div>
            <div class="option-cards">
              <label for="bots-count" class="option-card">
                <input
                  type="range"
                  id="bots-count"
                  min="0"
                  max="${maxBotsForMap(this.selectedMap)}"
                  step="1"
                  @input=${this.handleBotsChange}
                  @change=${this.handleBotsChange}
                  .value="${this.bots}"
                />
                <div class="option-card-title">
                  <span>${translateText("single_modal.bots")}</span>${this
                    .bots == 0
                    ? translateText("single_modal.bots_disabled")
                    : this.bots}
                </div>
              </label>

              <label
                for="disable-npcs"
                class="option-card ${this.disableNPCs ? "selected" : ""}"
              >
                <div class="checkbox-icon"></div>
                <input
                  type="checkbox"
                  id="disable-npcs"
                  @change=${this.handleDisableNPCsChange}
                  .checked=${this.disableNPCs}
                />
                <div class="option-card-title">
                  ${translateText("single_modal.disable_nations")}
                </div>
              </label>
              <label
                for="instant-build"
                class="option-card ${this.instantBuild ? "selected" : ""}"
              >
                <div class="checkbox-icon"></div>
                <input
                  type="checkbox"
                  id="instant-build"
                  @change=${this.handleInstantBuildChange}
                  .checked=${this.instantBuild}
                />
                <div class="option-card-title">
                  ${translateText("single_modal.instant_build")}
                </div>
              </label>

              <label
                for="infinite-gold"
                class="option-card ${this.infiniteGold ? "selected" : ""}"
              >
                <div class="checkbox-icon"></div>
                <input
                  type="checkbox"
                  id="infinite-gold"
                  @change=${this.handleInfiniteGoldChange}
                  .checked=${this.infiniteGold}
                />
                <div class="option-card-title">
                  ${translateText("single_modal.infinite_gold")}
                </div>
              </label>

              <label
                for="infinite-troops"
                class="option-card ${this.infiniteTroops ? "selected" : ""}"
              >
                <div class="checkbox-icon"></div>
                <input
                  type="checkbox"
                  id="infinite-troops"
                  @change=${this.handleInfiniteTroopsChange}
                  .checked=${this.infiniteTroops}
                />
                <div class="option-card-title">
                  ${translateText("single_modal.infinite_troops")}
                </div>
              </label>

              <label
                for="disable-nukes"
                class="option-card ${this.disableNukes ? "selected" : ""}"
              >
                <div class="checkbox-icon"></div>
                <input
                  type="checkbox"
                  id="disable-nukes"
                  @change=${this.handleDisableNukesChange}
                  .checked=${this.disableNukes}
                />
                <div class="option-card-title">
                  ${translateText("single_modal.disable_nukes")}
                </div>
              </label>
            </div>
          </div>
        </div>

        <o-button
          title=${translateText("single_modal.start")}
          @click=${this.startGame}
          blockDesktop
        ></o-button>
      </o-modal>
    `;
  }

  createRenderRoot() {
    return this; // light DOM
  }

  public open() {
    this.modalEl?.open();
    this.useRandomMap = false;
  }

  public close() {
    this.modalEl?.close();
  }

  private handleRandomMapToggle() {
    this.useRandomMap = true;
  }

  private handleMapSelection(value: GameMapType) {
    this.selectedMap = value;
    this.bots = Math.min(this.bots, maxBotsForMap(value));
    this.useRandomMap = false;
  }

  private handleDifficultySelection(value: Difficulty) {
    this.selectedDifficulty = value;
  }

  private handleBotsChange(e: Event) {
    const value = parseInt((e.target as HTMLInputElement).value);
    if (isNaN(value) || value < 0 || value > maxBotsForMap(this.selectedMap)) {
      return;
    }
    this.bots = value;
  }

  private handleInstantBuildChange(e: Event) {
    this.instantBuild = Boolean((e.target as HTMLInputElement).checked);
  }

  private handleInfiniteGoldChange(e: Event) {
    this.infiniteGold = Boolean((e.target as HTMLInputElement).checked);
  }

  private handleInfiniteTroopsChange(e: Event) {
    this.infiniteTroops = Boolean((e.target as HTMLInputElement).checked);
  }

  private handleDisableNPCsChange(e: Event) {
    this.disableNPCs = Boolean((e.target as HTMLInputElement).checked);
  }

  private handleDisableNukesChange(e: Event) {
    this.disableNukes = Boolean((e.target as HTMLInputElement).checked);
  }

  private getRandomMap(): GameMapType {
    const maps = Object.values(GameMapType);
    const randIdx = Math.floor(Math.random() * maps.length);
    return maps[randIdx] as GameMapType;
  }

  private startGame() {
    // If random map is selected, choose a random map now
    if (this.useRandomMap) {
      this.selectedMap = this.getRandomMap();
    }
    const bots = Math.min(this.bots, maxBotsForMap(this.selectedMap));
    const isTeam = this.gameMode === GameMode.Team;

    console.log(
      `Starting single player game with map: ${GameMapType[this.selectedMap]}${this.useRandomMap ? " (Randomly selected)" : ""}`,
    );

    this.dispatchEvent(
      new CustomEvent("join-lobby", {
        detail: {
          gameID: generateID(),
          gameConfig: {
            gameMap: this.selectedMap,
            gameType: GameType.Singleplayer,
            gameMode: this.gameMode,
            playerTeams: isTeam ? this.teamCount : undefined,
            difficulty: this.selectedDifficulty,
            disableNPCs: this.disableNPCs,
            // Como no FrontWars: doacoes ligadas no modo Times.
            donateGold: isTeam,
            donateTroops: isTeam,
            bots,
            infiniteGold: this.infiniteGold,
            infiniteTroops: this.infiniteTroops,
            instantBuild: this.instantBuild,
            disabledUnits: this.disableNukes
              ? [
                  UnitType.MissileSilo,
                  UnitType.AtomBomb,
                  UnitType.MIRV,
                  UnitType.SAMLauncher,
                ]
              : [],
          },
        } as unknown as JoinLobbyEvent,
        bubbles: true,
        composed: true,
      }),
    );
    this.close();
  }
}
