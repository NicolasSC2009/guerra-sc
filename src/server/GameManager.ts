import { ServerConfig } from "../core/configuration/Config";
import { GameConfig, GameID, GameInfo } from "../core/Schemas";
import { Client } from "./Client";
import { GamePhase, GameServer } from "./GameServer";
import { Difficulty, GameMapType, GameType, GameMode } from "../core/game/Game";
import { Logger } from "winston";
import { Limits, clampBots } from "./Limits";

export class GameManager {
  private games: Map<GameID, GameServer> = new Map();

  constructor(
    private config: ServerConfig,
    private log: Logger,
    private limits: Limits,
  ) {
    setInterval(() => this.tick(), 1000);
  }

  public game(id: GameID): GameServer | null {
    return this.games.get(id) ?? null;
  }

  /** null = entrou; string = motivo da recusa; "not_found" = sala nao existe. */
  addClient(client: Client, gameID: GameID, lastTurn: number): string | null {
    const game = this.games.get(gameID);
    if (!game) return "not_found";
    return game.addClient(client, lastTurn);
  }

  canCreateGame(): boolean {
    return this.games.size < this.limits.maxGames;
  }

  /** Cria a sala ou devolve null se o limite de salas foi atingido. */
  createGame(
    id: GameID,
    gameConfig: Partial<GameConfig> | undefined,
  ): GameServer | null {
    const existing = this.games.get(id);
    if (existing) return existing;
    if (!this.canCreateGame()) return null;
    const merged: GameConfig = {
      gameMap: GameMapType.SantaCatarina,
      gameType: GameType.Private,
      difficulty: Difficulty.Medium,
      gameMode: GameMode.FFA,
      donateGold: false,
      donateTroops: false,
      disableNPCs: false,
      disabledUnits: [],
      infiniteGold: false,
      infiniteTroops: false,
      instantBuild: false,
      bots: 100,
      ...(gameConfig ?? {}),
    } as GameConfig;
    merged.bots = clampBots(this.limits, merged.gameMap, merged.bots) ?? 0;
    const game = new GameServer(
      id,
      this.log,
      Date.now(),
      this.config,
      merged,
      this.limits,
    );
    this.games.set(id, game);
    return game;
  }

  /** Partidas publicas ainda na contagem regressiva. */
  publicLobbies(): GameServer[] {
    const now = Date.now();
    return [...this.games.values()].filter(
      (g) => g.isPublic() && !g.hasStarted() && g.startTime() > now,
    );
  }

  publicLobbiesInfo(): GameInfo[] {
    const now = Date.now();
    return this.publicLobbies().map((g) => ({
      gameID: g.id,
      numClients: g.numClients(),
      gameConfig: g.gameConfig,
      msUntilStart: g.startTime() - now,
    }));
  }

  activeGames(): number {
    return this.games.size;
  }

  activeClients(): number {
    let totalClients = 0;
    this.games.forEach((game: GameServer) => {
      totalClients += game.activeClients.length;
    });
    return totalClients;
  }

  stats() {
    let lobbies = 0;
    let running = 0;
    for (const g of this.games.values()) {
      if (g.hasStarted()) running++;
      else lobbies++;
    }
    return { games: this.games.size, lobbies, running };
  }

  tick() {
    const active = new Map<GameID, GameServer>();
    for (const [id, game] of this.games) {
      let phase: GamePhase;
      try {
        phase = game.phase();
      } catch (error) {
        this.log.error(`error computing phase of game ${id}: ${error}`);
        phase = GamePhase.Finished;
      }
      if (phase == GamePhase.Active) {
        if (!game.hasStarted()) {
          try {
            game.start();
          } catch (error) {
            this.log.error(`error starting game ${id}: ${error}`);
          }
        }
      }

      if (phase == GamePhase.Finished) {
        try {
          game.end();
        } catch (error) {
          this.log.error(`error ending game ${id}: ${error}`);
        }
      } else {
        active.set(id, game);
      }
    }
    this.games = active;
  }
}
