// GUERRA SC: arquivamento LOCAL de partidas (sem nuvem, sem analytics).
// O original enviava registros e dados de analytics para um bucket R2/S3.
// Aqui os registros completos (sem IP/ID persistente) vao para a pasta
// definida em GAME_ARCHIVE_DIR.
import fs from "fs/promises";
import path from "path";
import { GameRecord, GameID } from "../core/Schemas";
import { getServerConfigFromServer } from "../core/configuration/ConfigLoader";
import { logger } from "./Logger";

const config = getServerConfigFromServer();
const log = logger.child({ component: "Archive" });

// GUERRA SC (fase 4): desligado por padrao em producao (no Render o disco e
// apagado a cada reinicio). GAME_ARCHIVE_DIR=<pasta> liga; "" ou "off" desliga.
function archiveDirectory(): string {
  const env = process.env.GAME_ARCHIVE_DIR;
  if (env !== undefined) {
    return ["", "off", "0", "false"].includes(env.trim().toLowerCase())
      ? ""
      : env;
  }
  return process.env.GAME_ENV === "dev"
    ? path.resolve(process.cwd(), "game-archive")
    : "";
}

function safeId(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, "");
}

export async function archive(gameRecord: GameRecord) {
  const archiveDir = archiveDirectory();
  if (!archiveDir) return;
  if (gameRecord.turns.length == 0) return;
  try {
    gameRecord.gitCommit = config.gitCommit();
    const recordCopy = JSON.parse(JSON.stringify(gameRecord));
    recordCopy.players.forEach((p) => {
      p.ip = "REDACTED";
      p.persistentID = "REDACTED";
    });
    await fs.mkdir(archiveDir, { recursive: true });
    await fs.writeFile(
      path.join(archiveDir, safeId(recordCopy.info.gameID) + ".json"),
      JSON.stringify(recordCopy),
    );
    log.info(`${gameRecord.info.gameID}: game record written to ${archiveDir}`);
  } catch (error) {
    log.error(`${gameRecord.info.gameID}: archive error: ${error}`);
  }
}

export async function readGameRecord(
  gameId: GameID,
): Promise<GameRecord | null> {
  const archiveDir = archiveDirectory();
  if (!archiveDir) return null;
  try {
    const body = await fs.readFile(
      path.join(archiveDir, safeId(gameId) + ".json"),
      "utf8",
    );
    return JSON.parse(body) as GameRecord;
  } catch {
    return null;
  }
}

export async function gameRecordExists(gameId: GameID): Promise<boolean> {
  return (await readGameRecord(gameId)) != null;
}
