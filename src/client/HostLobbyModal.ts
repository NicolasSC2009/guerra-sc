// GUERRA SC (fase 3): criar sala privada com as opcoes basicas.
import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { GameMode, maxBotsForMap } from "../core/game/Game";
import { GameConfig, GameInfo } from "../core/Schemas";
import { generateID } from "../core/Util";
import { getServerConfigFromClient } from "../core/configuration/ConfigLoader";
import "./components/baseComponents/Modal";
import "./components/GameSetupForm";
import { GameSetup, loadSetup } from "./components/GameSetupForm";
import { JoinLobbyEvent } from "./Main";
import { translateText } from "./Utils";

@customElement("host-lobby-modal")
export class HostLobbyModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };
  @state() private setup: GameSetup = loadSetup();
  @state() private lobbyId = "";
  @state() private copied: "" | "code" | "link" = "";
  @state() private players: string[] = [];
  @state() private error = "";

  private playersInterval: number | null = null;
  private putTimer: number | null = null;

  createRenderRoot() {
    return this;
  }

  render() {
    return html`
      <o-modal title=${translateText("host_modal.title")}>
        ${this.error
          ? html`<div class="gs-msg gs-msg--error">${this.error}</div>`
          : ""}
        <div class="gs-section">
          <span class="gs-label">${translateText("host_modal.code")}</span>
          <div class="gs-code-box">
            <div class="gs-code" id="lobby-code">${this.lobbyId || "…"}</div>
            <button
              type="button"
              class="gs-btn gs-btn--secondary gs-btn--sm"
              @click=${() => this.copy("code")}
              ?disabled=${!this.lobbyId}
            >
              ${this.copied === "code"
                ? translateText("host_modal.copied")
                : translateText("host_modal.copy_code")}
            </button>
            <button
              type="button"
              class="gs-btn gs-btn--secondary gs-btn--sm"
              @click=${() => this.copy("link")}
              ?disabled=${!this.lobbyId}
            >
              ${this.copied === "link"
                ? translateText("host_modal.copied")
                : translateText("host_modal.copy_link")}
            </button>
          </div>
          <div class="gs-hint">${translateText("host_modal.share_hint")}</div>
        </div>

        <game-setup-form
          .setup=${this.setup}
          @setup-change=${(e: CustomEvent<GameSetup>) => {
            this.setup = e.detail;
            this.schedulePut();
          }}
        ></game-setup-form>

        <div class="gs-section">
          <span class="gs-label"
            >${translateText("host_modal.players", {
              n: this.players.length,
            })}</span
          >
          <div class="gs-players">
            ${this.players.map(
              (p, i) =>
                html`<span class="gs-player-tag ${i === 0 ? "is-host" : ""}"
                  >${p}</span
                >`,
            )}
          </div>
        </div>

        <div class="gs-modal-actions">
          <button
            id="start-private-game"
            type="button"
            class="gs-btn gs-btn--primary gs-btn--lg"
            @click=${this.startGame}
            ?disabled=${!this.lobbyId}
          >
            ${this.players.length <= 1
              ? translateText("host_modal.start_alone")
              : translateText("host_modal.start")}
          </button>
        </div>
      </o-modal>
    `;
  }

  public open() {
    this.setup = loadSetup();
    this.lobbyId = "";
    this.players = [];
    this.error = "";
    this.modalEl?.open();
    createLobby()
      .then((lobby) => {
        this.lobbyId = lobby.gameID;
        this.putGameConfig();
        this.dispatchEvent(
          new CustomEvent("join-lobby", {
            detail: { gameID: this.lobbyId } as JoinLobbyEvent,
            bubbles: true,
            composed: true,
          }),
        );
      })
      .catch(() => {
        this.error = translateText("host_modal.error_create");
      });
    this.playersInterval = window.setInterval(() => this.pollPlayers(), 1000);
  }

  public close() {
    this.modalEl?.close();
    this.copied = "";
    if (this.playersInterval !== null) {
      clearInterval(this.playersInterval);
      this.playersInterval = null;
    }
    if (this.putTimer !== null) {
      clearTimeout(this.putTimer);
      this.putTimer = null;
    }
  }

  private schedulePut() {
    if (this.putTimer !== null) clearTimeout(this.putTimer);
    this.putTimer = window.setTimeout(() => {
      this.putTimer = null;
      this.putGameConfig();
    }, 250);
  }

  private async putGameConfig() {
    if (!this.lobbyId) return;
    const s = this.setup;
    const isTeam = s.mode === GameMode.Team;
    const config = await getServerConfigFromClient();
    await fetch(
      `${window.location.origin}/${config.workerPath(this.lobbyId)}/api/game/${this.lobbyId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameMap: s.map,
          gameMode: s.mode,
          playerTeams: isTeam ? 2 : undefined,
          donateGold: isTeam,
          donateTroops: isTeam,
          difficulty: s.difficulty,
          disableNPCs: false,
          disabledUnits: [],
          bots: Math.min(s.bots, maxBotsForMap(s.map)),
          infiniteGold: false,
          infiniteTroops: false,
          instantBuild: false,
        } satisfies Partial<GameConfig>),
      },
    ).catch(() => {});
  }

  private async startGame() {
    if (!this.lobbyId) return;
    if (this.putTimer !== null) {
      clearTimeout(this.putTimer);
      this.putTimer = null;
    }
    await this.putGameConfig();
    const id = this.lobbyId;
    this.close();
    const config = await getServerConfigFromClient();
    await fetch(
      `${window.location.origin}/${config.workerPath(id)}/api/start_game/${id}`,
      { method: "POST", headers: { "Content-Type": "application/json" } },
    );
  }

  private async copy(what: "code" | "link") {
    const text =
      what === "code"
        ? this.lobbyId.toUpperCase()
        : `${location.origin}/join/${this.lobbyId}`;
    try {
      await navigator.clipboard.writeText(text);
      this.copied = what;
      setTimeout(() => (this.copied = ""), 2000);
    } catch (err) {
      console.warn(`Falha ao copiar: ${err}`);
    }
  }

  private async pollPlayers() {
    if (!this.lobbyId) return;
    const config = await getServerConfigFromClient();
    fetch(`/${config.workerPath(this.lobbyId)}/api/game/${this.lobbyId}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    })
      .then((response) => response.json())
      .then((data: GameInfo) => {
        this.players = data.clients?.map((p) => p.username) ?? [];
      })
      .catch(() => {});
  }
}

async function createLobby(): Promise<GameInfo> {
  const config = await getServerConfigFromClient();
  const id = generateID();
  const response = await fetch(
    `/${config.workerPath(id)}/api/create_game/${id}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    },
  );
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return (await response.json()) as GameInfo;
}
