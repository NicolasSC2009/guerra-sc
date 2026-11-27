import { consolex } from "../Consolex";
import { UserSettings } from "../game/UserSettings";
import { GameConfig } from "../Schemas";
import { Config, GameEnv, ServerConfig } from "./Config";
import { DefaultConfig } from "./DefaultConfig";
import { DevConfig, DevServerConfig } from "./DevConfig";
import { preprodConfig } from "./PreprodConfig";
import { prodConfig } from "./ProdConfig";

export let cachedSC: ServerConfig = null;

export async function getConfig(
  gameConfig: GameConfig,
  userSettings: UserSettings | null = null,
): Promise<Config> {
  const sc = await getServerConfigFromClient();
  switch (sc.env()) {
    case GameEnv.Dev:
      return new DevConfig(sc, gameConfig, userSettings);
    case GameEnv.Preprod:
    case GameEnv.Prod:
      consolex.log("using prod config");
      return new DefaultConfig(sc, gameConfig, userSettings);
    default:
      throw Error(`unsupported server configuration: ${process.env.GAME_ENV}`);
  }
}
export async function getServerConfigFromClient(): Promise<ServerConfig> {
  if (cachedSC) {
    return cachedSC;
  }
  // GUERRA SC: no build estatico (STATIC_SOLO) nao ha servidor; usa o
  // ambiente definido na compilacao. Com servidor, pergunta /api/env e, se
  // falhar, cai no ambiente da compilacao.
  let gameEnv: string = process.env.GAME_ENV;
  if (!process.env.STATIC_SOLO) {
    try {
      const response = await fetch("/api/env");
      if (response.ok) {
        const config = await response.json();
        gameEnv = config.game_env;
      }
    } catch (e) {
      consolex.warn(`/api/env indisponivel, usando ${gameEnv}`);
    }
  }
  cachedSC = getServerConfig(gameEnv);
  return cachedSC;
}
export function getServerConfigFromServer(): ServerConfig {
  const gameEnv = process.env.GAME_ENV;
  return getServerConfig(gameEnv);
}
export function getServerConfig(gameEnv: string) {
  switch (gameEnv) {
    case "dev":
      consolex.log("using dev server config");
      return new DevServerConfig();
    case "staging":
      consolex.log("using preprod server config");
      return preprodConfig;
    case "prod":
      consolex.log("using prod server config");
      return prodConfig;
    default:
      throw Error(`unsupported server configuration: ${gameEnv}`);
  }
}
