// GUERRA SC: limites do servidor, pensados para o plano gratuito do Render
// (512 MB de RAM e 0,1 CPU). A simulacao roda nos navegadores; o servidor so
// junta as ordens dos jogadores em "turnos" (10 por segundo) e repassa. Por
// isso o custo por sala e pequeno, mas cada sala ativa tem um timer de 100 ms
// e guarda todos os turnos na memoria ate acabar.
//
// Todos os valores podem ser trocados por variaveis de ambiente (ver
// DEPLOY.md, secao "Variaveis de ambiente").
import { GameMapType, maxBotsForMap } from "../core/game/Game";

function envInt(name: string, def: number, min = 0, max = 1_000_000): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return def;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function envBool(name: string, def: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return def;
  return !["0", "false", "nao", "não", "no", "off"].includes(
    raw.trim().toLowerCase(),
  );
}

export interface Limits {
  /** Salas ao mesmo tempo (privadas + publica), contando as que esperam. */
  maxGames: number;
  /** Jogadores humanos por sala. */
  maxPlayersPerGame: number;
  /** Jogadores conectados no servidor inteiro. */
  maxTotalClients: number;
  /** Conexoes do mesmo IP numa sala publica (0 = sem limite). Na escola todos
   * saem pelo mesmo IP, entao o padrao e sem limite. */
  maxClientsPerIp: number;
  /** Fator aplicado ao maximo de bots de cada mapa (100 = 150 SC / 60 Criciuma). */
  botsPercent: number;
  /** Partida publica: liga/desliga o rodizio. */
  publicGames: boolean;
  /** Partida publica: contagem regressiva em ms. */
  publicLobbyMs: number;
  /** Partida publica: maximo de humanos. */
  publicMaxPlayers: number;
  /** Partida publica: bots por mapa. */
  publicBots: Record<GameMapType, number>;
  /** Sala privada que nunca comecou some depois disso (ms). */
  lobbyIdleMs: number;
  /** Tempo que uma partida espera alguem voltar quando todos caem (ms). */
  reconnectGraceMs: number;
  /** Duracao maxima de uma partida (ms). */
  maxGameMs: number;
  /** Requisicoes /api por segundo por IP (a escola inteira divide 1 IP). */
  apiRequestsPerSecond: number;
}

export function loadLimits(): Limits {
  const botsPercent = envInt("BOTS_PERCENT", 100, 0, 100);
  const cap = (map: GameMapType) =>
    Math.floor((maxBotsForMap(map) * botsPercent) / 100);
  return {
    maxGames: envInt("MAX_GAMES", 6, 1, 100),
    maxPlayersPerGame: envInt("MAX_PLAYERS_PER_GAME", 30, 1, 200),
    maxTotalClients: envInt("MAX_TOTAL_CLIENTS", 80, 1, 1000),
    maxClientsPerIp: envInt("MAX_CLIENTS_PER_IP", 0, 0, 1000),
    botsPercent,
    publicGames: envBool("PUBLIC_GAMES", true),
    publicLobbyMs: envInt("PUBLIC_LOBBY_SECONDS", 60, 10, 3600) * 1000,
    publicMaxPlayers: envInt("PUBLIC_MAX_PLAYERS", 20, 2, 200),
    publicBots: {
      [GameMapType.SantaCatarina]: Math.min(
        cap(GameMapType.SantaCatarina),
        envInt("PUBLIC_BOTS_SC", 80, 0, 1000),
      ),
      [GameMapType.Criciuma]: Math.min(
        cap(GameMapType.Criciuma),
        envInt("PUBLIC_BOTS_CRICIUMA", 30, 0, 1000),
      ),
    },
    lobbyIdleMs: envInt("LOBBY_IDLE_MINUTES", 45, 1, 24 * 60) * 60_000,
    reconnectGraceMs: envInt("RECONNECT_GRACE_SECONDS", 120, 10, 3600) * 1000,
    maxGameMs: envInt("MAX_GAME_MINUTES", 180, 5, 24 * 60) * 60_000,
    apiRequestsPerSecond: envInt("API_REQUESTS_PER_SECOND", 200, 5, 100_000),
  };
}

/** Maximo de bots permitido numa sala desse mapa (respeita BOTS_PERCENT). */
export function botCap(limits: Limits, map: GameMapType): number {
  return Math.floor((maxBotsForMap(map) * limits.botsPercent) / 100);
}

export function clampBots(
  limits: Limits,
  map: GameMapType,
  bots: unknown,
): number | undefined {
  if (typeof bots !== "number" || !Number.isFinite(bots)) return undefined;
  return Math.max(0, Math.min(botCap(limits, map), Math.floor(bots)));
}
