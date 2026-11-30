import { GameEnv, ServerConfig } from "../../src/core/configuration/Config";
import { GameMapType } from "../../src/core/game/Game";
import { GameID } from "../../src/core/Schemas";

// GUERRA SC: configuracao de servidor para os testes (sem servicos externos).
export class TestServerConfig implements ServerConfig {
  domain(): string {
    return "localhost";
  }
  subdomain(): string {
    return "";
  }
  turnIntervalMs(): number {
    return 100;
  }
  gameCreationRate(): number {
    return 1000;
  }
  lobbyMaxPlayers(_map: GameMapType): number {
    return 10;
  }
  numWorkers(): number {
    return 1;
  }
  workerIndex(_gameID: GameID): number {
    return 0;
  }
  workerPath(_gameID: GameID): string {
    return "w0";
  }
  workerPort(_gameID: GameID): number {
    return 3001;
  }
  workerPortByIndex(_workerID: number): number {
    return 3001;
  }
  env(): GameEnv {
    return GameEnv.Dev;
  }
  adminToken(): string {
    return "test";
  }
  adminHeader(): string {
    return "x-admin-key";
  }
  gitCommit(): string {
    return "0000000000000000000000000000000000000000";
  }
}
