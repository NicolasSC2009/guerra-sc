// GUERRA SC (fase 3): partida solo com as opcoes basicas.
import { LitElement, html } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import { GameMode, GameType, maxBotsForMap } from "../core/game/Game";
import { generateID } from "../core/Util";
import "./components/baseComponents/Modal";
import "./components/GameSetupForm";
import { GameSetup, loadSetup } from "./components/GameSetupForm";
import { JoinLobbyEvent } from "./Main";
import { translateText } from "./Utils";

@customElement("single-player-modal")
export class SinglePlayerModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };
  @state() private setup: GameSetup = loadSetup();

  createRenderRoot() {
    return this; // light DOM
  }

  render() {
    return html`
      <o-modal title=${translateText("single_modal.title")}>
        <game-setup-form
          .setup=${this.setup}
          @setup-change=${(e: CustomEvent<GameSetup>) =>
            (this.setup = e.detail)}
        ></game-setup-form>
        <div class="gs-modal-actions">
          <button
            id="start-single-player"
            type="button"
            class="gs-btn gs-btn--primary gs-btn--lg"
            @click=${this.startGame}
          >
            ${translateText("single_modal.start")}
          </button>
        </div>
      </o-modal>
    `;
  }

  public open() {
    this.setup = loadSetup();
    this.modalEl?.open();
  }

  public close() {
    this.modalEl?.close();
  }

  private startGame() {
    const s = this.setup;
    const isTeam = s.mode === GameMode.Team;
    // So para o teste de fumaca (?gsc_test): tudo gratis e instantaneo.
    const cheats = new URLSearchParams(window.location.search).has("gsc_test");
    this.dispatchEvent(
      new CustomEvent("join-lobby", {
        detail: {
          gameID: generateID(),
          gameConfig: {
            gameMap: s.map,
            gameType: GameType.Singleplayer,
            gameMode: s.mode,
            playerTeams: isTeam ? 2 : undefined,
            difficulty: s.difficulty,
            disableNPCs: false,
            // Como no FrontWars: doacoes ligadas no modo Times.
            donateGold: isTeam,
            donateTroops: isTeam,
            bots: Math.min(s.bots, maxBotsForMap(s.map)),
            infiniteGold: cheats,
            infiniteTroops: cheats,
            instantBuild: cheats,
            disabledUnits: [],
          },
        } as unknown as JoinLobbyEvent,
        bubbles: true,
        composed: true,
      }),
    );
    this.close();
  }
}
