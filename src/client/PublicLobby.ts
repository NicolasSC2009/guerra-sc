import { LitElement, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { GameMode } from "../core/game/Game";
import { mapName } from "./components/Maps";
import { getMapsImage } from "./utilities/Maps";
import { GameID, GameInfo } from "../core/Schemas";
import { translateText } from "../client/Utils";

@customElement("public-lobby")
export class PublicLobby extends LitElement {
  @state() private lobbies: GameInfo[] = [];
  @state() public isLobbyHighlighted: boolean = false;
  @state() private isButtonDebounced: boolean = false;
  private lobbiesInterval: number | null = null;
  private currLobby: GameInfo = null;
  private debounceDelay: number = 750;
  private lobbyIDToStart = new Map<GameID, number>();

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    // GUERRA SC: no build estatico (so solo) nao ha servidor de salas.
    if (process.env.STATIC_SOLO) return;
    this.fetchAndUpdateLobbies();
    this.lobbiesInterval = window.setInterval(
      () => this.fetchAndUpdateLobbies(),
      1000,
    );
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.lobbiesInterval !== null) {
      clearInterval(this.lobbiesInterval);
      this.lobbiesInterval = null;
    }
  }

  private async fetchAndUpdateLobbies(): Promise<void> {
    try {
      this.lobbies = await this.fetchLobbies();
      this.lobbies.forEach((l) => {
        // Store the start time on first fetch because endpoint is cached, causing
        // the time to appear irregular.
        if (!this.lobbyIDToStart.has(l.gameID)) {
          this.lobbyIDToStart.set(l.gameID, l.msUntilStart + Date.now());
        }
      });
    } catch (error) {
      console.error("Error fetching lobbies:", error);
    }
  }

  async fetchLobbies(): Promise<GameInfo[]> {
    try {
      const response = await fetch(`/api/public_lobbies`);
      if (!response.ok)
        throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data.lobbies;
    } catch (error) {
      console.error("Error fetching lobbies:", error);
      throw error;
    }
  }

  public stop() {
    if (this.lobbiesInterval !== null) {
      this.isLobbyHighlighted = false;
      clearInterval(this.lobbiesInterval);
      this.lobbiesInterval = null;
    }
  }

  render() {
    if (this.lobbies.length === 0) return html``;

    const lobby = this.lobbies[0];
    if (!lobby?.gameConfig) {
      return;
    }
    const timeRemaining = Math.max(
      0,
      Math.floor((this.lobbyIDToStart.get(lobby.gameID) - Date.now()) / 1000),
    );

    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    const timeDisplay =
      minutes > 0
        ? `${minutes}:${String(seconds).padStart(2, "0")}`
        : `${seconds}s`;
    const cfg = lobby.gameConfig;
    const mode =
      cfg.gameMode === GameMode.Team
        ? translateText("game_setup.mode_teams")
        : translateText("game_setup.mode_ffa");

    return html`
      <button
        type="button"
        id="public-lobby-card"
        @click=${() => this.lobbyClicked(lobby)}
        ?disabled=${this.isButtonDebounced}
        class="gs-lobby-card ${this.isLobbyHighlighted ? "is-joined" : ""}"
      >
        <img src="${getMapsImage(cfg.gameMap)}" alt="" />
        <div>
          <div class="gs-lobby-card__kicker">
            ${this.isLobbyHighlighted
              ? translateText("public_lobby.joined")
              : translateText("public_lobby.next")}
          </div>
          <div class="gs-lobby-card__map">${mapName(cfg.gameMap)}</div>
          <div class="gs-lobby-card__meta">
            ${mode} · ${lobby.numClients}/${cfg.maxPlayers}
            ${translateText("public_lobby.players")}
          </div>
        </div>
        <div>
          <div class="gs-lobby-card__timer">${timeDisplay}</div>
          <span class="gs-lobby-card__cta"
            >${this.isLobbyHighlighted
              ? translateText("public_lobby.leave")
              : translateText("public_lobby.join")}</span
          >
        </div>
      </button>
    `;
  }

  leaveLobby() {
    this.isLobbyHighlighted = false;
    this.currLobby = null;
  }

  private lobbyClicked(lobby: GameInfo) {
    if (this.isButtonDebounced) {
      return;
    }

    // Set debounce state
    this.isButtonDebounced = true;

    // Reset debounce after delay
    setTimeout(() => {
      this.isButtonDebounced = false;
    }, this.debounceDelay);

    if (this.currLobby == null) {
      this.isLobbyHighlighted = true;
      this.currLobby = lobby;
      this.dispatchEvent(
        new CustomEvent("join-lobby", {
          detail: lobby,
          bubbles: true,
          composed: true,
        }),
      );
    } else {
      this.dispatchEvent(
        new CustomEvent("leave-lobby", {
          detail: { lobby: this.currLobby },
          bubbles: true,
          composed: true,
        }),
      );
      this.leaveLobby();
    }
  }
}
