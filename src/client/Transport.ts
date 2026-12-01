import { setServerNotice } from "./ServerWake";
import { Config, ServerConfig } from "../core/configuration/Config";
import { EventBus, GameEvent } from "../core/EventBus";
import {
  AllianceRequest,
  AllPlayers,
  Cell,
  GameType,
  Player,
  PlayerID,
  PlayerType,
  Tick,
  UnitType,
} from "../core/game/Game";
import {
  ClientID,
  ClientIntentMessageSchema,
  ClientJoinMessageSchema,
  GameID,
  Intent,
  ServerMessage,
  ServerMessageSchema,
  ClientPingMessageSchema,
  GameConfig,
  ClientLogMessageSchema,
  ClientSendWinnerSchema,
  ClientMessageSchema,
  AllPlayersStats,
  Winner,
} from "../core/Schemas";
import { flattenedEmojiTable, replacer } from "../core/Util";
import { LobbyConfig } from "./ClientGameRunner";
import { LocalServer } from "./LocalServer";
import { PlayerView } from "../core/game/GameView";

export class PauseGameEvent implements GameEvent {
  constructor(public readonly paused: boolean) {}
}

export class SendAllianceRequestIntentEvent implements GameEvent {
  constructor(
    public readonly requestor: PlayerView,
    public readonly recipient: PlayerView,
  ) {}
}

export class SendBreakAllianceIntentEvent implements GameEvent {
  constructor(
    public readonly requestor: PlayerView,
    public readonly recipient: PlayerView,
  ) {}
}

export class SendAllianceReplyIntentEvent implements GameEvent {
  constructor(
    // The original alliance requestor
    public readonly requestor: PlayerView,
    public readonly recipient: PlayerView,
    public readonly accepted: boolean,
  ) {}
}

export class SendSpawnIntentEvent implements GameEvent {
  constructor(public readonly cell: Cell) {}
}

export class SendAttackIntentEvent implements GameEvent {
  constructor(
    public readonly targetID: PlayerID,
    public readonly troops: number,
  ) {}
}

export class SendBoatAttackIntentEvent implements GameEvent {
  constructor(
    public readonly targetID: PlayerID,
    public readonly cell: Cell,
    public readonly troops: number,
  ) {}
}

export class BuildUnitIntentEvent implements GameEvent {
  constructor(
    public readonly unit: UnitType,
    public readonly cell: Cell,
  ) {}
}

export class SendTargetPlayerIntentEvent implements GameEvent {
  constructor(public readonly targetID: PlayerID) {}
}

export class SendEmojiIntentEvent implements GameEvent {
  constructor(
    public readonly recipient: PlayerView | typeof AllPlayers,
    public readonly emoji: string,
  ) {}
}

export class SendDonateIntentEvent implements GameEvent {
  constructor(
    public readonly sender: PlayerView,
    public readonly recipient: PlayerView,
    public readonly troops: number | null,
  ) {}
}

export class SendDonateGoldIntentEvent implements GameEvent {
  constructor(
    public readonly recipient: PlayerView,
    public readonly gold: bigint | null,
  ) {}
}

export class SendUpgradeStructureIntentEvent implements GameEvent {
  constructor(
    public readonly unitId: number,
    public readonly unitType: UnitType,
  ) {}
}

export class SendAirplaneIntentEvent implements GameEvent {
  constructor(
    public readonly cell: Cell,
    public readonly troops: number | null,
  ) {}
}

export class SendDeleteUnitIntentEvent implements GameEvent {
  constructor(public readonly unitId: number) {}
}

export class SendAllianceExtensionIntentEvent implements GameEvent {
  constructor(public readonly recipient: PlayerView) {}
}

export class SendEmbargoIntentEvent implements GameEvent {
  constructor(
    public readonly sender: PlayerView,
    public readonly target: PlayerView,
    public readonly action: "start" | "stop",
  ) {}
}

export class CancelAttackIntentEvent implements GameEvent {
  constructor(
    public readonly playerID: PlayerID,
    public readonly attackID: string,
  ) {}
}

export class SendWinnerEvent implements GameEvent {
  constructor(
    public readonly winner: Winner,
    public readonly allPlayersStats: AllPlayersStats,
  ) {}
}
export class SendHashEvent implements GameEvent {
  constructor(
    public readonly tick: Tick,
    public readonly hash: number,
  ) {}
}

export class MoveWarshipIntentEvent implements GameEvent {
  constructor(
    public readonly unitId: number,
    public readonly tile: number,
  ) {}
}

export class Transport {
  private socket: WebSocket;

  private localServer: LocalServer;

  private buffer: string[] = [];

  private onconnect: () => void;
  private onmessage: (msg: ServerMessage) => void;

  private pingInterval: number | null = null;
  // GUERRA SC (fase 4): reconexao com espera crescente (internet da escola).
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private stopped = false;
  private isLocal: boolean;
  private tileOf: (cell: Cell) => number = () => {
    throw new Error("mapa ainda nao carregado");
  };

  setTileResolver(fn: (cell: Cell) => number) {
    this.tileOf = fn;
  }

  constructor(
    private lobbyConfig: LobbyConfig,
    private eventBus: EventBus,
  ) {
    // If gameRecord is not null, we are replaying an archived game.
    // For multiplayer games, GameConfig is not known until game starts.
    this.isLocal =
      lobbyConfig.gameRecord != null ||
      lobbyConfig.gameConfig?.gameType == GameType.Singleplayer;

    this.eventBus.on(SendAllianceRequestIntentEvent, (e) =>
      this.onSendAllianceRequest(e),
    );
    this.eventBus.on(SendAllianceReplyIntentEvent, (e) =>
      this.onAllianceRequestReplyUIEvent(e),
    );
    this.eventBus.on(SendBreakAllianceIntentEvent, (e) =>
      this.onBreakAllianceRequestUIEvent(e),
    );
    this.eventBus.on(SendSpawnIntentEvent, (e) =>
      this.onSendSpawnIntentEvent(e),
    );
    this.eventBus.on(SendAttackIntentEvent, (e) => this.onSendAttackIntent(e));
    this.eventBus.on(SendBoatAttackIntentEvent, (e) =>
      this.onSendBoatAttackIntent(e),
    );
    this.eventBus.on(SendTargetPlayerIntentEvent, (e) =>
      this.onSendTargetPlayerIntent(e),
    );
    this.eventBus.on(SendEmojiIntentEvent, (e) => this.onSendEmojiIntent(e));
    this.eventBus.on(SendDonateIntentEvent, (e) => this.onSendDonateIntent(e));
    this.eventBus.on(SendEmbargoIntentEvent, (e) =>
      this.onSendEmbargoIntent(e),
    );
    this.eventBus.on(SendDonateGoldIntentEvent, (e) =>
      this.sendIntent({
        type: "donate_gold",
        clientID: this.lobbyConfig.clientID,
        recipient: e.recipient.id(),
        gold: e.gold,
      }),
    );
    this.eventBus.on(SendUpgradeStructureIntentEvent, (e) =>
      this.sendIntent({
        type: "upgrade_structure",
        clientID: this.lobbyConfig.clientID,
        unit: e.unitType,
        unitId: e.unitId,
      }),
    );
    this.eventBus.on(SendAirplaneIntentEvent, (e) =>
      this.sendIntent({
        type: "airplane",
        clientID: this.lobbyConfig.clientID,
        dst: this.tileOf(e.cell),
        troops: e.troops,
      }),
    );
    this.eventBus.on(SendDeleteUnitIntentEvent, (e) =>
      this.sendIntent({
        type: "delete_unit",
        clientID: this.lobbyConfig.clientID,
        unitId: e.unitId,
      }),
    );
    this.eventBus.on(SendAllianceExtensionIntentEvent, (e) =>
      this.sendIntent({
        type: "allianceExtension",
        clientID: this.lobbyConfig.clientID,
        recipient: e.recipient.id(),
      }),
    );
    this.eventBus.on(BuildUnitIntentEvent, (e) => this.onBuildUnitIntent(e));

    this.eventBus.on(PauseGameEvent, (e) => this.onPauseGameEvent(e));
    this.eventBus.on(SendWinnerEvent, (e) => this.onSendWinnerEvent(e));
    this.eventBus.on(SendHashEvent, (e) => this.onSendHashEvent(e));
    this.eventBus.on(CancelAttackIntentEvent, (e) =>
      this.onCancelAttackIntentEvent(e),
    );
    this.eventBus.on(MoveWarshipIntentEvent, (e) => {
      this.onMoveWarshipEvent(e);
    });
  }

  private startPing() {
    if (this.isLocal || this.pingInterval) return;
    if (this.pingInterval == null) {
      this.pingInterval = window.setInterval(() => {
        if (this.socket != null && this.socket.readyState === WebSocket.OPEN) {
          this.sendMsg(
            JSON.stringify(
              ClientPingMessageSchema.parse({
                type: "ping",
                clientID: this.lobbyConfig.clientID,
                persistentID: this.lobbyConfig.persistentID,
                gameID: this.lobbyConfig.gameID,
              }),
            ),
          );
        }
      }, 5 * 1000);
    }
  }

  private stopPing() {
    if (this.pingInterval) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  public connect(
    onconnect: () => void,
    onmessage: (message: ServerMessage) => void,
  ) {
    if (this.isLocal) {
      this.connectLocal(onconnect, onmessage);
    } else {
      this.connectRemote(onconnect, onmessage);
    }
  }

  private connectLocal(
    onconnect: () => void,
    onmessage: (message: ServerMessage) => void,
  ) {
    this.localServer = new LocalServer(this.lobbyConfig, onconnect, onmessage);
    this.localServer.start();
  }

  private connectRemote(
    onconnect: () => void,
    onmessage: (message: ServerMessage) => void,
  ) {
    this.startPing();
    this.maybeKillSocket();
    const wsHost = window.location.host;
    const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const workerPath = this.lobbyConfig.serverConfig.workerPath(
      this.lobbyConfig.gameID,
    );
    this.socket = new WebSocket(`${wsProtocol}//${wsHost}/${workerPath}`);
    this.onconnect = onconnect;
    this.onmessage = onmessage;
    this.socket.onopen = () => {
      console.log("Connected to game server!");
      this.reconnectAttempts = 0;
      setServerNotice(null);
      while (this.buffer.length > 0) {
        console.log("sending dropped message");
        this.sendMsg(this.buffer.pop());
      }
      onconnect();
    };
    this.socket.onmessage = (event: MessageEvent) => {
      try {
        const serverMsg = ServerMessageSchema.parse(JSON.parse(event.data));
        if (serverMsg.type == "error") {
          setServerNotice(serverMsg.message ?? serverMsg.error, 12000);
        }
        this.onmessage(serverMsg);
      } catch (error) {
        console.error(
          `Failed to process server message ${event.data}: ${error}, ${error.stack}`,
        );
      }
    };
    this.socket.onerror = (err) => {
      console.error("Socket encountered error: ", err, "Closing socket");
      this.socket.close();
    };
    this.socket.onclose = (event: CloseEvent) => {
      console.log(
        `WebSocket closed. Code: ${event.code}, Reason: ${event.reason}`,
      );
      if (event.code != 1000 && !this.stopped) {
        // GUERRA SC: espera 0,5 s, 1 s, 2 s... ate 5 s entre tentativas.
        const delay = Math.min(500 * 2 ** this.reconnectAttempts, 5000);
        this.reconnectAttempts++;
        console.log(`reconnecting in ${delay} ms`);
        if (this.reconnectAttempts > 1) {
          setServerNotice("Conexão perdida. Reconectando…");
        }
        if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (!this.stopped) this.connect(onconnect, onmessage);
        }, delay);
      }
    };
  }

  joinGame(numTurns: number) {
    this.sendMsg(
      JSON.stringify(
        ClientJoinMessageSchema.parse({
          type: "join",
          gameID: this.lobbyConfig.gameID,
          clientID: this.lobbyConfig.clientID,
          lastTurn: numTurns,
          token: this.lobbyConfig.persistentID,
          username: this.lobbyConfig.playerName(),
          flag: this.lobbyConfig.flag() || undefined,
        }),
      ),
    );
  }

  leaveGame(saveFullGame: boolean = false) {
    if (this.isLocal) {
      this.localServer.endGame(saveFullGame);
      return;
    }
    this.stopPing();
    this.stopped = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    setServerNotice(null);
    if (this.socket.readyState === WebSocket.OPEN) {
      console.log("on stop: leaving game");
      this.socket.close();
    } else {
      console.log(
        "WebSocket is not open. Current state:",
        this.socket.readyState,
      );
      console.error("attempting reconnect");
    }
    this.socket.onclose = (event: CloseEvent) => {};
  }

  private onSendAllianceRequest(event: SendAllianceRequestIntentEvent) {
    this.sendIntent({
      type: "allianceRequest",
      clientID: this.lobbyConfig.clientID,
      recipient: event.recipient.id(),
    });
  }

  private onAllianceRequestReplyUIEvent(event: SendAllianceReplyIntentEvent) {
    this.sendIntent({
      type: "allianceRequestReply",
      clientID: this.lobbyConfig.clientID,
      requestor: event.requestor.id(),
      accept: event.accepted,
    });
  }

  private onBreakAllianceRequestUIEvent(event: SendBreakAllianceIntentEvent) {
    this.sendIntent({
      type: "breakAlliance",
      clientID: this.lobbyConfig.clientID,
      recipient: event.recipient.id(),
    });
  }

  private onSendSpawnIntentEvent(event: SendSpawnIntentEvent) {
    this.sendIntent({
      type: "spawn",
      clientID: this.lobbyConfig.clientID,
      tile: this.tileOf(event.cell),
    });
  }

  private onSendAttackIntent(event: SendAttackIntentEvent) {
    this.sendIntent({
      type: "attack",
      clientID: this.lobbyConfig.clientID,
      targetID: event.targetID,
      troops: event.troops,
    });
  }

  private onSendBoatAttackIntent(event: SendBoatAttackIntentEvent) {
    this.sendIntent({
      type: "boat",
      clientID: this.lobbyConfig.clientID,
      targetID: event.targetID,
      troops: event.troops,
      dst: this.tileOf(event.cell),
      src: null,
    });
  }

  private onSendTargetPlayerIntent(event: SendTargetPlayerIntentEvent) {
    this.sendIntent({
      type: "targetPlayer",
      clientID: this.lobbyConfig.clientID,
      target: event.targetID,
    });
  }

  private onSendEmojiIntent(event: SendEmojiIntentEvent) {
    this.sendIntent({
      type: "emoji",
      clientID: this.lobbyConfig.clientID,
      recipient:
        event.recipient == AllPlayers ? AllPlayers : event.recipient.id(),
      emoji: Math.max(0, flattenedEmojiTable.indexOf(event.emoji)),
    });
  }

  private onSendDonateIntent(event: SendDonateIntentEvent) {
    this.sendIntent({
      type: "donate_troops",
      clientID: this.lobbyConfig.clientID,
      recipient: event.recipient.id(),
      troops: event.troops,
    });
  }

  private onSendEmbargoIntent(event: SendEmbargoIntentEvent) {
    this.sendIntent({
      type: "embargo",
      clientID: this.lobbyConfig.clientID,
      targetID: event.target.id(),
      action: event.action,
    });
  }

  private onBuildUnitIntent(event: BuildUnitIntentEvent) {
    this.sendIntent({
      type: "build_unit",
      clientID: this.lobbyConfig.clientID,
      unit: event.unit,
      tile: this.tileOf(event.cell),
    });
  }

  private onPauseGameEvent(event: PauseGameEvent) {
    if (!this.isLocal) {
      console.log(`cannot pause multiplayer games`);
      return;
    }
    if (event.paused) {
      this.localServer.pause();
    } else {
      this.localServer.resume();
    }
  }

  private onSendWinnerEvent(event: SendWinnerEvent) {
    if (this.isLocal || this.socket.readyState === WebSocket.OPEN) {
      const msg = ClientSendWinnerSchema.parse({
        type: "winner",
        clientID: this.lobbyConfig.clientID,
        persistentID: this.lobbyConfig.persistentID,
        gameID: this.lobbyConfig.gameID,
        winner: event.winner,
        allPlayersStats: event.allPlayersStats,
      });
      this.sendMsg(JSON.stringify(msg, replacer));
    } else {
      console.log(
        "WebSocket is not open. Current state:",
        this.socket.readyState,
      );
      console.log("attempting reconnect");
    }
  }

  private onSendHashEvent(event: SendHashEvent) {
    if (this.isLocal || this.socket.readyState === WebSocket.OPEN) {
      const msg = ClientMessageSchema.parse({
        type: "hash",
        clientID: this.lobbyConfig.clientID,
        persistentID: this.lobbyConfig.persistentID,
        gameID: this.lobbyConfig.gameID,
        turnNumber: event.tick,
        hash: event.hash,
      });
      this.sendMsg(JSON.stringify(msg, replacer));
    } else {
      console.log(
        "WebSocket is not open. Current state:",
        this.socket.readyState,
      );
      console.log("attempting reconnect");
    }
  }

  private onCancelAttackIntentEvent(event: CancelAttackIntentEvent) {
    this.sendIntent({
      type: "cancel_attack",
      clientID: this.lobbyConfig.clientID,
      attackID: event.attackID,
    });
  }

  private onMoveWarshipEvent(event: MoveWarshipIntentEvent) {
    this.sendIntent({
      type: "move_warship",
      clientID: this.lobbyConfig.clientID,
      unitId: event.unitId,
      tile: event.tile,
    });
  }

  // Envia JSON com bigint convertido (doacao de ouro usa bigint).
  private sendIntent(intent: Intent) {
    if (this.isLocal || this.socket.readyState === WebSocket.OPEN) {
      const msg = ClientIntentMessageSchema.parse({
        type: "intent",
        clientID: this.lobbyConfig.clientID,
        persistentID: this.lobbyConfig.persistentID,
        gameID: this.lobbyConfig.gameID,
        intent: intent,
      });
      this.sendMsg(JSON.stringify(msg, replacer));
    } else {
      console.log(
        "WebSocket is not open. Current state:",
        this.socket.readyState,
      );
      console.log("attempting reconnect");
    }
  }

  private sendMsg(msg: string) {
    if (this.isLocal) {
      this.localServer.onMessage(msg);
    } else {
      if (
        this.socket.readyState == WebSocket.CLOSED ||
        this.socket.readyState == WebSocket.CLOSED
      ) {
        console.warn("socket not ready, closing and trying later");
        this.socket.close();
        this.socket = null;
        this.connectRemote(this.onconnect, this.onmessage);
        this.buffer.push(msg);
      } else {
        this.socket.send(msg);
      }
    }
  }

  private maybeKillSocket(): void {
    if (this.socket == null) {
      return;
    }
    // Remove all event listeners
    this.socket.onmessage = null;
    this.socket.onopen = null;
    this.socket.onclose = null;
    this.socket.onerror = null;

    // Close the connection if it's still open
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.close();
    }
    this.socket = null;
  }
}
