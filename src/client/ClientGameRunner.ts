import { PlayerID, GameMapType, Difficulty, GameType } from "../core/game/Game";
import { EventBus } from "../core/EventBus";
import { performAction } from "./graphics/BuildActions";
import { createRenderer, GameRenderer } from "./graphics/GameRenderer";
import { InputHandler, MouseUpEvent } from "./InputHandler";
import {
  ClientID,
  GameConfig,
  GameID,
  ServerMessage,
  PlayerRecord,
  GameRecord,
  GameStartInfo,
} from "../core/Schemas";
import { loadTerrainMap } from "../core/game/TerrainMapLoader";
import { terrainMapFileLoader } from "../core/game/TerrainMapFileLoader";
import {
  SendAttackIntentEvent,
  SendHashEvent,
  SendSpawnIntentEvent,
  Transport,
} from "./Transport";
import { createCanvas, translateText } from "./Utils";
import {
  ErrorUpdate,
  GameUpdateType,
  HashUpdate,
  WinUpdate,
} from "../core/game/GameUpdates";
import { WorkerClient } from "../core/worker/WorkerClient";
import { ServerConfig } from "../core/configuration/Config";
import { getConfig } from "../core/configuration/ConfigLoader";
import { GameView, PlayerView } from "../core/game/GameView";
import { GameUpdateViewData } from "../core/game/GameUpdates";
import { UserSettings } from "../core/game/UserSettings";
import { LocalPersistantStats } from "./LocalPersistantStats";
import { createGameRecord } from "../core/Util";
import { getPersistentIDFromCookie } from "./Main";

export interface LobbyConfig {
  serverConfig: ServerConfig;
  flag: () => string;
  playerName: () => string;
  clientID: ClientID;
  playerID: PlayerID;
  persistentID: string;
  gameID: GameID;
  // GameConfig only exists when playing a singleplayer game.
  gameConfig?: GameConfig;
  // GameRecord exists when replaying an archived game.
  gameRecord?: GameRecord;
  // Preenchido quando o servidor (ou o LocalServer) inicia a partida.
  gameStartInfo?: GameStartInfo;
}

export function joinLobby(
  lobbyConfig: LobbyConfig,
  onjoin: () => void,
): () => void {
  const eventBus = new EventBus();

  console.log(
    `joinging lobby: gameID: ${lobbyConfig.gameID}, clientID: ${lobbyConfig.clientID}, persistentID: ${lobbyConfig.persistentID}`,
  );

  const userSettings: UserSettings = new UserSettings();
  LocalPersistantStats.startGame(
    lobbyConfig.gameID,
    lobbyConfig.playerID,
    lobbyConfig.gameConfig,
  );

  const transport = new Transport(lobbyConfig, eventBus);

  const onconnect = () => {
    console.log(`Joined game lobby ${lobbyConfig.gameID}`);
    transport.joinGame(0);
  };
  const onmessage = (message: ServerMessage) => {
    if (message.type == "start") {
      console.log("lobby: game started");
      onjoin();
      // For multiplayer games, GameConfig is not known until game starts.
      lobbyConfig.gameStartInfo = message.gameStartInfo;
      lobbyConfig.gameConfig = message.gameStartInfo.config;
      createClientGame(lobbyConfig, eventBus, transport, userSettings).then(
        (r) => r.start(),
      );
    }
  };
  transport.connect(onconnect, onmessage);
  return () => {
    console.log("leaving game");
    transport.leaveGame();
  };
}

export async function createClientGame(
  lobbyConfig: LobbyConfig,
  eventBus: EventBus,
  transport: Transport,
  userSettings: UserSettings,
): Promise<ClientGameRunner> {
  const config = await getConfig(lobbyConfig.gameConfig, userSettings);

  const gameStartInfo = lobbyConfig.gameStartInfo!;
  const gameMap = await loadTerrainMap(
    lobbyConfig.gameConfig.gameMap,
    terrainMapFileLoader,
  );
  const worker = new WorkerClient(gameStartInfo, lobbyConfig.clientID);
  await worker.initialize();
  const gameView = new GameView(
    worker,
    config,
    gameMap,
    lobbyConfig.clientID,
    gameStartInfo.gameID,
    gameStartInfo.players,
  );
  transport.setTileResolver((c) => gameView.ref(c.x, c.y));

  console.log("going to init path finder");
  console.log("inited path finder");
  const canvas = createCanvas();
  const gameRenderer = createRenderer(
    canvas,
    gameView,
    eventBus,
    lobbyConfig.clientID,
  );

  console.log(
    `creating private game got difficulty: ${lobbyConfig.gameConfig.difficulty}`,
  );

  return new ClientGameRunner(
    lobbyConfig,
    eventBus,
    gameRenderer,
    new InputHandler(canvas, eventBus),
    transport,
    worker,
    gameView,
  );
}

export class ClientGameRunner {
  private myPlayer: PlayerView;
  private isActive = false;

  private turnsSeen = 0;
  private hasJoined = false;

  constructor(
    private lobby: LobbyConfig,
    private eventBus: EventBus,
    private renderer: GameRenderer,
    private input: InputHandler,
    private transport: Transport,
    private worker: WorkerClient,
    private gameView: GameView,
  ) {}

  private saveGame(update: WinUpdate) {
    const players: PlayerRecord[] = [
      {
        persistentID: getPersistentIDFromCookie(),
        username: this.lobby.playerName(),
        clientID: this.lobby.clientID,
        stats: update.allPlayersStats[this.lobby.clientID],
      },
    ];
    const record = createGameRecord(
      this.lobby.gameID,
      this.lobby.gameConfig,
      players,
      // Not saving turns locally
      [],
      LocalPersistantStats.startTime(),
      Date.now(),
      update.winner,
      this.lobby.serverConfig,
    );
    LocalPersistantStats.endGame(record);
  }

  public start() {
    console.log("starting client game");
    this.isActive = true;
    this.eventBus.on(MouseUpEvent, (e) => this.inputEvent(e));

    this.renderer.initialize();
    this.input.initialize();
    // GUERRA SC: gancho somente-leitura para o teste de fumaca (?gsc_test)
    if (new URLSearchParams(window.location.search).has("gsc_test")) {
      (window as unknown as Record<string, unknown>).__gscTest = {
        game: this.gameView,
        transform: this.renderer.transformHandler,
        uiState: this.renderer.uiState,
      };
    }
    this.worker.start((gu: GameUpdateViewData | ErrorUpdate) => {
      if ("errMsg" in gu) {
        showErrorModal(
          gu.errMsg,
          gu.stack,
          this.lobby.gameID,
          this.lobby.clientID,
        );
        this.stop(true);
        return;
      }
      gu.updates[GameUpdateType.Hash].forEach((hu: HashUpdate) => {
        this.eventBus.emit(new SendHashEvent(hu.tick, hu.hash));
      });
      this.gameView.update(gu);
      this.renderer.tick();

      if (gu.updates[GameUpdateType.Win].length > 0) {
        this.saveGame(gu.updates[GameUpdateType.Win][0]);
      }
    });
    const worker = this.worker;
    const keepWorkerAlive = () => {
      worker.sendHeartbeat();
      requestAnimationFrame(keepWorkerAlive);
    };
    requestAnimationFrame(keepWorkerAlive);

    const onconnect = () => {
      console.log("Connected to game server!");
      this.transport.joinGame(this.turnsSeen);
    };
    const onmessage = (message: ServerMessage) => {
      if (message.type == "start") {
        this.hasJoined = true;
        console.log("starting game!");
        for (const turn of message.turns) {
          if (turn.turnNumber < this.turnsSeen) {
            continue;
          }
          while (turn.turnNumber - 1 > this.turnsSeen) {
            this.worker.sendTurn({
              turnNumber: this.turnsSeen,
              intents: [],
            });
            this.turnsSeen++;
          }
          this.worker.sendTurn(turn);
          this.turnsSeen++;
        }
      }
      if (message.type == "desync") {
        showErrorModal(
          `desync from server: ${JSON.stringify(message)}`,
          "",
          this.lobby.gameID,
          this.lobby.clientID,
          true,
          translateText("game.desync"),
        );
      }
      if (message.type == "turn") {
        if (!this.hasJoined) {
          this.transport.joinGame(0);
          return;
        }
        if (this.turnsSeen != message.turn.turnNumber) {
          console.error(
            `got wrong turn have turns ${this.turnsSeen}, received turn ${message.turn.turnNumber}`,
          );
        } else {
          this.worker.sendTurn(message.turn);
          this.turnsSeen++;
        }
      }
    };
    this.transport.connect(onconnect, onmessage);
  }

  public stop(saveFullGame: boolean = false) {
    this.worker.cleanup();
    this.isActive = false;
    this.transport.leaveGame(saveFullGame);
  }

  private inputEvent(event: MouseUpEvent) {
    if (!this.isActive) {
      return;
    }
    const cell = this.renderer.transformHandler.screenToWorldCoordinates(
      event.x,
      event.y,
    );
    if (!this.gameView.isValidCoord(cell.x, cell.y)) {
      return;
    }
    console.log(`clicked cell ${cell}`);
    const tile = this.gameView.ref(cell.x, cell.y);
    if (
      this.gameView.isLand(tile) &&
      !this.gameView.hasOwner(tile) &&
      this.gameView.inSpawnPhase()
    ) {
      this.eventBus.emit(new SendSpawnIntentEvent(cell));
      return;
    }
    if (this.gameView.inSpawnPhase()) {
      return;
    }
    if (this.myPlayer == null) {
      this.myPlayer = this.gameView.playerByClientID(this.lobby.clientID);
      if (this.myPlayer == null) {
        return;
      }
    }
    const ghost = this.renderer.uiState.ghostItem ?? null;
    this.myPlayer.actions(tile).then((actions) => {
      // GUERRA SC: item escolhido na barra de construcao -> constroi/lanca
      if (ghost !== null) {
        performAction(
          ghost,
          tile,
          actions.buildableUnits,
          this.gameView,
          this.eventBus,
          this.renderer.uiState,
        );
        this.renderer.uiState.ghostItem = null;
        return;
      }
      if (actions.canAttack) {
        this.eventBus.emit(
          new SendAttackIntentEvent(
            this.gameView.owner(tile).id(),
            this.myPlayer.troops() * this.renderer.uiState.attackRatio,
          ),
        );
      }
    });
  }
}

function showErrorModal(
  errMsg: string,
  stack: string,
  gameID: GameID,
  clientID: ClientID,
  closable = false,
  heading = translateText("game.crashed"),
) {
  const errorText = `Error: ${errMsg}\nStack: ${stack}`;

  if (document.querySelector("#error-modal")) {
    return;
  }

  // GUERRA SC (fase 3): janela de erro com classes (sem estilo inline).
  const modal = document.createElement("div");
  modal.id = "error-modal";
  modal.className = "gs-error-modal";
  const content = `${heading}\n game id: ${gameID}, client id: ${clientID}\nCopie o texto abaixo ao relatar o erro:\n${errorText}`;

  const title = document.createElement("h2");
  title.textContent = heading;
  const pre = document.createElement("pre");
  pre.textContent = content;

  const actions = document.createElement("div");
  actions.className = "gs-error-modal__actions";
  const button = document.createElement("button");
  button.className = "gs-btn gs-btn--secondary gs-btn--sm";
  button.textContent = translateText("game.copy");
  button.addEventListener("click", () => {
    navigator.clipboard
      .writeText(content)
      .then(() => (button.textContent = translateText("game.copied")))
      .catch(() => (button.textContent = translateText("game.copy_failed")));
  });
  const reload = document.createElement("button");
  reload.className = "gs-btn gs-btn--primary gs-btn--sm";
  reload.textContent = translateText("game.reload");
  reload.addEventListener("click", () => window.location.reload());
  actions.appendChild(button);
  if (closable) {
    const closeButton = document.createElement("button");
    closeButton.className = "gs-btn gs-btn--ghost gs-btn--sm";
    closeButton.textContent = translateText("game.close");
    closeButton.addEventListener("click", () => modal.remove());
    actions.appendChild(closeButton);
  } else {
    actions.appendChild(reload);
  }

  modal.appendChild(title);
  modal.appendChild(pre);
  modal.appendChild(actions);
  document.body.appendChild(modal);
}
