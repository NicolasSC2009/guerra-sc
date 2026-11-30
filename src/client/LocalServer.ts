import { Config, GameEnv, ServerConfig } from "../core/configuration/Config";
import { GameEvent } from "../core/EventBus";
import {
  AllPlayersStats,
  ClientID,
  ClientMessage,
  ClientMessageSchema,
  GameConfig,
  GameID,
  GameRecord,
  GameRecordSchema,
  Intent,
  PlayerRecord,
  ServerMessage,
  ServerStartGameMessageSchema,
  ServerTurnMessageSchema,
  Turn,
  Winner,
} from "../core/Schemas";
import {
  createGameRecord,
  decompressGameRecord,
  generateID,
} from "../core/Util";
import { LobbyConfig } from "./ClientGameRunner";
import { getPersistentIDFromCookie } from "./Main";

export class LocalServer {
  private turns: Turn[] = [];
  private intents: Intent[] = [];
  private startedAt: number;

  private endTurnIntervalID;

  private paused = false;

  private winner: Winner = undefined;
  private allPlayersStats: AllPlayersStats = {};
  public lastRecord: GameRecord | null = null;

  constructor(
    private lobbyConfig: LobbyConfig,
    private clientConnect: () => void,
    private clientMessage: (message: ServerMessage) => void,
  ) {}

  start() {
    this.startedAt = Date.now();
    if (!this.lobbyConfig.gameRecord) {
      this.endTurnIntervalID = setInterval(
        () => this.endTurn(),
        this.lobbyConfig.serverConfig.turnIntervalMs(),
      );
    }
    this.clientConnect();
    if (this.lobbyConfig.gameRecord) {
      this.turns = decompressGameRecord(this.lobbyConfig.gameRecord).turns;
      console.log(`loaded turns: ${JSON.stringify(this.turns)}`);
    }
    const gameStartInfo = this.lobbyConfig.gameRecord
      ? {
          gameID: this.lobbyConfig.gameRecord.info.gameID,
          config: this.lobbyConfig.gameRecord.info.config,
          players: this.lobbyConfig.gameRecord.info.players,
        }
      : {
          gameID: this.lobbyConfig.gameID,
          config: this.lobbyConfig.gameConfig!,
          players: [
            {
              clientID: this.lobbyConfig.clientID,
              username: this.lobbyConfig.playerName(),
              flag: this.lobbyConfig.flag(),
            },
          ],
        };
    this.clientMessage(
      ServerStartGameMessageSchema.parse({
        type: "start",
        gameStartInfo,
        turns: this.turns,
      }),
    );
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  onMessage(message: string) {
    const clientMsg: ClientMessage = ClientMessageSchema.parse(
      JSON.parse(message),
    );
    if (clientMsg.type == "intent") {
      if (this.lobbyConfig.gameRecord) {
        // If we are replaying a game, we don't want to process intents
        return;
      }
      if (this.paused) {
        return;
      }
      this.intents.push(clientMsg.intent);
    }
    if (clientMsg.type == "hash") {
      if (!this.lobbyConfig.gameRecord) {
        // If we are playing a singleplayer then store hash.
        this.turns[clientMsg.turnNumber].hash = clientMsg.hash;
        return;
      }
      // If we are replaying a game then verify hash.
      const archivedHash = this.turns[clientMsg.turnNumber].hash;
      if (!archivedHash) {
        console.warn(
          `no archived hash found for turn ${clientMsg.turnNumber}, client hash: ${clientMsg.hash}`,
        );
        return;
      }
      if (archivedHash != clientMsg.hash) {
        console.error(
          `desync detected on turn ${clientMsg.turnNumber}, client hash: ${clientMsg.hash}, server hash: ${archivedHash}`,
        );
        this.clientMessage({
          type: "desync",
          turn: clientMsg.turnNumber,
          correctHash: archivedHash,
          clientsWithCorrectHash: 0,
          totalActiveClients: 1,
          yourHash: clientMsg.hash,
        });
      } else {
        console.log(
          `hash verified on turn ${clientMsg.turnNumber}, client hash: ${clientMsg.hash}, server hash: ${archivedHash}`,
        );
      }
    }
    if (clientMsg.type == "winner") {
      this.winner = clientMsg.winner;
      this.allPlayersStats = clientMsg.allPlayersStats;
    }
  }

  private endTurn() {
    if (this.paused) {
      return;
    }
    const pastTurn: Turn = {
      turnNumber: this.turns.length,
      intents: this.intents,
    };
    this.turns.push(pastTurn);
    this.intents = [];
    this.clientMessage({
      type: "turn",
      turn: pastTurn,
    });
  }

  public endGame(saveFullGame: boolean = false) {
    console.log("local server ending game");
    clearInterval(this.endTurnIntervalID);
    const players: PlayerRecord[] = [
      {
        persistentID: getPersistentIDFromCookie(),
        username: this.lobbyConfig.playerName(),
        clientID: this.lobbyConfig.clientID,
        stats: this.allPlayersStats[this.lobbyConfig.clientID],
      },
    ];
    const record = createGameRecord(
      this.lobbyConfig.gameID,
      this.lobbyConfig.gameConfig!,
      players,
      this.turns,
      this.startedAt,
      Date.now(),
      this.winner,
      this.lobbyConfig.serverConfig,
    );
    if (!saveFullGame) {
      // Clear turns because beacon only supports up to 64kb
      record.turns = [];
    }
    // GUERRA SC: o original enviava o registro da partida solo ao servidor
    // (sendBeacon /api/archive_singleplayer_game). Removido: nada sai do
    // navegador. O registro fica disponivel em memoria para uso futuro.
    this.lastRecord = record;
  }
}
