// GUERRA SC: servidor em UM processo e UMA porta (PORT), feito para o plano
// gratuito do Render (512 MB, 0,1 CPU, HTTPS/WSS terminado pelo Render).
//
// O OpenFront original usava um processo mestre (porta 3000), varios workers
// (portas 3001+) e um nginx na frente para mandar /wN/... para cada worker.
// Aqui tudo fica no mesmo processo:
//   - cliente compilado (static/)            GET /, /js/..., /join/<codigo>
//   - API das salas                          /api/... e /wN/api/... (prefixo ignorado)
//   - WebSocket das partidas                 qualquer caminho (o cliente usa /w0)
//   - rodizio das partidas publicas          (sem HTTP interno)
//   - health check                           GET /healthz
import http from "http";
import express, { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { WebSocket, WebSocketServer } from "ws";
import { getServerConfigFromServer } from "../core/configuration/ConfigLoader";
import { GameEnv } from "../core/configuration/Config";
import { Difficulty, GameMapType, GameMode, GameType } from "../core/game/Game";
import { GameConfig, GameRecord, LogSeverity } from "../core/Schemas";
import { generateID } from "../core/Util";
import { readGameRecord } from "./Archive";
import { Client } from "./Client";
import { GameManager } from "./GameManager";
import { botCap, clampBots, loadLimits } from "./Limits";
import { logger } from "./Logger";
import { findStaticDir, staticFiles } from "./StaticFiles";
import { slog } from "./StructuredLog";

// Sem GAME_ENV, o servidor roda como producao (o padrao do nucleo e "dev").
process.env.GAME_ENV ??= "prod";
const config = getServerConfigFromServer();
const limits = loadLimits();
const log = logger.child({ component: "Server" });
const gm = new GameManager(config, log, limits);
const startedAt = Date.now();

const MESSAGES: Record<string, string> = {
  not_found: "Sala não encontrada. Confira o código ou crie outra sala.",
  game_full: "A sala está cheia.",
  game_already_started: "Essa partida já começou.",
  too_many_from_ip: "Muitas conexões do mesmo endereço nesta sala.",
  server_full:
    "O servidor está cheio (limite de salas ou jogadores). Tente de novo em alguns minutos.",
  invalid_id: "Código de sala inválido.",
};

// Os codigos de sala nao diferenciam maiusculas de minusculas.
function canonicalId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const id = raw.trim().toLowerCase();
  return /^[a-z0-9]{8}$/.test(id) ? id : null;
}

function oneOf<T extends string>(
  values: Record<string, T>,
  v: unknown,
): T | undefined {
  return Object.values(values).includes(v as T) ? (v as T) : undefined;
}

// ---------------------------------------------------------------- HTTP ----
const app = express();
app.disable("x-powered-by");
// Atras do proxy do Render: o IP do jogador vem no X-Forwarded-For.
app.set("trust proxy", true);

// Prefixo herdado /wN/ (o cliente monta /w0/api/...): so remove.
app.use((req, _res, next) => {
  const m = req.url.match(/^\/w\d+(\/.*)?$/);
  if (m) req.url = m[1] || "/";
  next();
});

app.get("/healthz", (_req, res) => {
  const mem = process.memoryUsage();
  res.setHeader("Cache-Control", "no-store");
  res.json({
    ok: true,
    uptimeS: Math.round((Date.now() - startedAt) / 1000),
    ...gm.stats(),
    clients: gm.activeClients(),
    rssMB: Math.round(mem.rss / 1048576),
    heapMB: Math.round(mem.heapUsed / 1048576),
  });
});

const api = express.Router();
api.use(
  rateLimit({
    windowMs: 1000,
    max: limits.apiRequestsPerSecond,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { trustProxy: false, xForwardedForHeader: false },
  }),
);
api.use(express.json({ limit: "64kb" }));
api.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

api.get("/env", (_req, res) => {
  res.json({ game_env: process.env.GAME_ENV || "prod" });
});

// Limites que o menu pode mostrar (ex.: maximo do controle de bots).
api.get("/limits", (_req, res) => {
  res.json({
    maxBots: {
      [GameMapType.SantaCatarina]: botCap(limits, GameMapType.SantaCatarina),
      [GameMapType.Criciuma]: botCap(limits, GameMapType.Criciuma),
    },
    maxPlayersPerGame: limits.maxPlayersPerGame,
    maxGames: limits.maxGames,
    publicLobbySeconds: limits.publicLobbyMs / 1000,
  });
});

api.get("/public_lobbies", (_req, res) => {
  // Sem esperar o timer: a proxima partida aparece assim que a anterior sai.
  schedulePublicGame();
  res.json({ lobbies: gm.publicLobbiesInfo() });
});

api.post("/create_game/:id", (req, res) => {
  const id = canonicalId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid_id" });
  if (gm.game(id)) return res.status(409).json({ error: "already_exists" });
  if (gm.activeClients() >= limits.maxTotalClients || !gm.canCreateGame()) {
    log.warn(`create_game ${id} refused: server full`);
    return res
      .status(429)
      .json({ error: "server_full", message: MESSAGES.server_full });
  }
  // Pela API so se cria sala privada; as publicas sao do rodizio.
  const body = (req.body?.gameConfig ?? {}) as Partial<GameConfig>;
  const game = gm.createGame(id, {
    ...sanitizeConfig(body),
    gameType: GameType.Private,
  });
  if (!game) {
    return res
      .status(429)
      .json({ error: "server_full", message: MESSAGES.server_full });
  }
  log.info(`private lobby ${id} created (${gm.activeGames()} games)`);
  res.json(game.gameInfo());
});

api.post("/start_game/:id", (req, res) => {
  const id = canonicalId(req.params.id);
  const game = id ? gm.game(id) : null;
  if (!game) return res.status(404).json({ error: "not_found" });
  if (game.isPublic()) return res.status(400).json({ error: "is_public" });
  if (!game.hasStarted()) {
    log.info(`starting private game ${id} with ${game.numClients()} players`);
    game.start();
  }
  res.json({ success: true });
});

api.put("/game/:id", (req, res) => {
  const id = canonicalId(req.params.id);
  const game = id ? gm.game(id) : null;
  if (!game) return res.status(404).json({ error: "not_found" });
  if (game.isPublic() || req.body?.gameType == GameType.Public) {
    return res.status(400).json({ error: "is_public" });
  }
  if (game.hasStarted()) {
    return res.status(409).json({ error: "game_already_started" });
  }
  const update = sanitizeConfig(req.body ?? {});
  const map = update.gameMap ?? game.gameConfig.gameMap;
  // Bots: o pedido ou o valor atual, sempre limitado ao maximo do mapa.
  update.bots = clampBots(limits, map, update.bots ?? game.gameConfig.bots);
  game.updateGameConfig(update);
  res.json({ success: true, gameConfig: game.gameConfig });
});

api.get("/game/:id/exists", (req, res) => {
  const id = canonicalId(req.params.id);
  const game = id ? gm.game(id) : null;
  res.json({
    exists: game != null,
    started: game?.hasStarted() ?? false,
  });
});

api.get("/game/:id", (req, res) => {
  const id = canonicalId(req.params.id);
  const game = id ? gm.game(id) : null;
  if (!game) return res.status(404).json({ error: "not_found" });
  res.json(game.gameInfo());
});

api.get("/archived_game/:id", async (req, res) => {
  const id = canonicalId(req.params.id);
  const gameRecord: GameRecord | null = id ? await readGameRecord(id) : null;
  if (!gameRecord) {
    return res
      .status(404)
      .json({ success: false, error: "Game not found", exists: false });
  }
  if (
    config.env() != GameEnv.Dev &&
    gameRecord.gitCommit != config.gitCommit()
  ) {
    return res.status(409).json({
      success: false,
      error: "Version mismatch",
      exists: true,
      details: {
        expectedCommit: config.gitCommit(),
        actualCommit: gameRecord.gitCommit,
      },
    });
  }
  res.json({ success: true, exists: true, gameRecord });
});

api.use((_req, res) => res.status(404).json({ error: "not_found" }));
app.use("/api", api);

function sanitizeConfig(body: any): Partial<GameConfig> {
  const out: Partial<GameConfig> = {};
  const map = oneOf(GameMapType, body.gameMap);
  if (map) out.gameMap = map;
  const diff = oneOf(Difficulty, body.difficulty);
  if (diff) out.difficulty = diff;
  const mode = oneOf(GameMode, body.gameMode);
  if (mode) out.gameMode = mode;
  if (body.playerTeams === null || body.playerTeams === undefined) {
    if (mode === GameMode.FFA) out.playerTeams = undefined;
  } else if (
    typeof body.playerTeams === "number" ||
    typeof body.playerTeams === "string"
  ) {
    out.playerTeams = body.playerTeams;
  }
  for (const k of [
    "disableNPCs",
    "donateGold",
    "donateTroops",
    "infiniteGold",
    "infiniteTroops",
    "instantBuild",
  ] as const) {
    if (typeof body[k] === "boolean") out[k] = body[k];
  }
  if (Array.isArray(body.disabledUnits)) {
    out.disabledUnits = body.disabledUnits.filter(
      (u: unknown) => typeof u === "string",
    );
  }
  if (typeof body.bots === "number") out.bots = body.bots;
  return out;
}

const files = staticFiles(findStaticDir());
app.use(files.handler);
// Rotas do cliente (ex.: /join/abc12345) recebem o index.html.
app.get("*", (req, res, next) => {
  if (/\.[a-z0-9]{1,8}$/i.test(req.path)) {
    return res.status(404).type("text/plain").send("Not found");
  }
  files.sendIndex(req, res, next);
});

app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  log.error(`Error in ${req.method} ${req.path}: ${err?.message}`);
  slog({
    logKey: "server_error",
    msg: `Unhandled exception in ${req.method} ${req.path}: ${err?.message}`,
    severity: LogSeverity.Error,
    stack: err?.stack,
  });
  if (!res.headersSent) {
    res.status(500).json({ error: "An unexpected error occurred" });
  }
});

// ----------------------------------------------------------- WebSocket ----
const server = http.createServer(app);
// Conexoes HTTP keep-alive mais longas que o proxy do Render.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

const wss = new WebSocketServer({ server, maxPayload: 4 * 1024 * 1024 });
const alive = new WeakMap<WebSocket, boolean>();

wss.on("connection", (ws: WebSocket, req) => {
  alive.set(ws, true);
  ws.on("pong", () => alive.set(ws, true));
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (
    Array.isArray(forwarded)
      ? forwarded[0]
      : (forwarded ?? req.socket.remoteAddress ?? "unknown")
  )
    .split(",")[0]
    .trim();

  ws.on("message", (message) => {
    let clientMsg: any;
    try {
      clientMsg = JSON.parse(message.toString());
    } catch {
      return;
    }
    if (clientMsg?.type !== "join") return;
    try {
      const gameID = canonicalId(clientMsg.gameID);
      const game = gameID ? gm.game(gameID) : null;
      const reject = (reason: string) => {
        log.info(`join ${clientMsg.gameID} refused: ${reason}`);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "error",
              error: reason,
              message: MESSAGES[reason] ?? reason,
            }),
          );
          // 1000 = o cliente nao tenta reconectar.
          ws.close(1000, reason);
        }
      };
      if (!game) return reject("not_found");
      if (
        !game.hasClient(clientMsg.clientID) &&
        gm.activeClients() >= limits.maxTotalClients
      ) {
        return reject("server_full");
      }
      // GUERRA SC: sem login; o "token" e o persistentID (UUID).
      const client = new Client(
        clientMsg.clientID,
        clientMsg.token ?? clientMsg.persistentID,
        ip,
        clientMsg.username,
        ws,
        clientMsg.flag,
      );
      const refused = game.addClient(client, clientMsg.lastTurn ?? 0);
      if (refused) reject(refused);
    } catch (error) {
      log.warn(`error handling join from ${ip}: ${error}`.substring(0, 250));
    }
  });

  ws.on("error", (error: Error) => {
    if ((error as any).code === "WS_ERR_UNEXPECTED_RSV_1") ws.close(1002);
  });
});

// Ping do servidor a cada 25 s: mantem a conexao viva atras do proxy e
// derruba conexoes mortas (o cliente reconecta sozinho).
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (alive.get(ws) === false) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    try {
      ws.ping();
    } catch {
      // ignora
    }
  }
}, 25_000);
wss.on("close", () => clearInterval(heartbeat));

// ------------------------------------------------------ Partida publica ----
// Sempre ha uma partida publica em contagem regressiva, alternando os mapas.
const rotation: GameMapType[] = [
  GameMapType.SantaCatarina,
  GameMapType.Criciuma,
];
let rotationIndex = 0;

function schedulePublicGame() {
  if (!limits.publicGames) return;
  if (gm.publicLobbies().length > 0) return;
  if (!gm.canCreateGame()) return;
  const map = rotation[rotationIndex % rotation.length];
  rotationIndex++;
  const id = generateID().toLowerCase();
  gm.createGame(id, {
    gameMap: map,
    gameType: GameType.Public,
    gameMode: GameMode.FFA,
    difficulty: Difficulty.Medium,
    maxPlayers: Math.min(limits.publicMaxPlayers, limits.maxPlayersPerGame),
    bots: limits.publicBots[map],
    donateGold: false,
    donateTroops: false,
    infiniteGold: false,
    infiniteTroops: false,
    instantBuild: false,
    disableNPCs: false,
    disabledUnits: [],
  });
}
setInterval(schedulePublicGame, 1000);

// Registro de uso de memoria (a cada 60 s, so quando ha salas).
setInterval(() => {
  const s = gm.stats();
  if (s.running == 0 && gm.activeClients() == 0) return;
  const mem = process.memoryUsage();
  log.info(
    `status: ${s.games} salas (${s.running} em jogo), ${gm.activeClients()} jogadores, rss ${Math.round(mem.rss / 1048576)} MB`,
  );
}, 60_000);

// ---------------------------------------------------------------- Start ---
const PORT = parseInt(process.env.PORT || "3000", 10);
server.listen(PORT, () => {
  log.info(
    `GUERRA SC ouvindo na porta ${PORT} (env ${config.env()}, ${files.count} arquivos estaticos)`,
  );
  log.info(`limites: ${JSON.stringify(limits)}`);
  schedulePublicGame();
});

function shutdown(signal: string) {
  log.info(`${signal} recebido, encerrando`);
  for (const ws of wss.clients) {
    try {
      ws.close(1012, "server restarting");
    } catch {
      // ignora
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("uncaughtException", (err) => {
  log.error(`uncaught exception: ${err?.stack ?? err}`);
});
process.on("unhandledRejection", (reason) => {
  log.error(`unhandled rejection: ${reason}`);
});
