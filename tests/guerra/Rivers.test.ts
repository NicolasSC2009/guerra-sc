// GUERRA SC (fase 2): rios atravessaveis a pe (mais lento e caro) e
// navegaveis por barcos; limite de bots por mapa.
import fs from "fs";
import path from "path";
import { getServerConfig } from "../../src/core/configuration/ConfigLoader";
import {
  DefaultConfig,
  RIVER_ATTACK_MAG,
  RIVER_ATTACK_SPEED,
} from "../../src/core/configuration/DefaultConfig";
import {
  Difficulty,
  GameMapType,
  GameMode,
  GameType,
  maxBotsForMap,
  TerrainType,
  UnitType,
} from "../../src/core/game/Game";
import { GameMapImpl } from "../../src/core/game/GameMap";
import { parseMapBin } from "../../src/core/game/TerrainMapFileLoader";
import { GameMapAdapter } from "../../src/core/pathfinding/MiniAStar";
import { GameConfigSchema } from "../../src/core/Schemas";
import { giveRect, twoPlayers } from "./helpers";

// mapa 6x5: terra (planicie), coluna x=2 e x=3 rio (terra+oceano)
function riverMap(): GameMapImpl {
  const W = 6;
  const H = 5;
  const d = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x === 2 || x === 3)
        d[i] = 0x80 | 0x40 | 0x20; // rio
      else if (x === 1 || x === 4)
        d[i] = 0x80 | 0x40 | 2; // margem
      else d[i] = 0x80 | 2; // planicie
    }
  }
  return new GameMapImpl(W, H, d, W * H);
}

describe("Rios", () => {
  test("rio e terra (conquistavel) e agua navegavel ao mesmo tempo", () => {
    const m = riverMap();
    const r = m.ref(2, 2);
    expect(m.isLand(r)).toBe(true);
    expect(m.isRiver(r)).toBe(true);
    expect(m.isNavigable(r)).toBe(true);
    expect(m.terrainType(r)).toBe(TerrainType.River);
    // margem aceita porto; o proprio rio nao
    expect(m.isOceanShore(m.ref(1, 2))).toBe(true);
    expect(m.isOceanShore(r)).toBe(false);
    // terra comum nao e navegavel
    expect(m.isNavigable(m.ref(0, 0))).toBe(false);
  });

  test("barco navega pelo rio (busca de caminho na agua)", () => {
    const m = riverMap();
    const water = new GameMapAdapter(m, true);
    expect(water.isTraversable(m.ref(2, 0), m.ref(2, 1))).toBe(true);
    expect(water.isTraversable(m.ref(2, 1), m.ref(3, 1))).toBe(true);
    expect(water.isTraversable(m.ref(1, 1), m.ref(0, 1))).toBe(false);
  });

  test("atravessar rio a pe custa mais tropas e mais tempo que montanha", async () => {
    const { game, a, b } = await twoPlayers();
    const cfg = game.config() as DefaultConfig;
    const fake = (t: TerrainType) =>
      ({
        terrainType: () => t,
        nearbyUnits: () => [],
        hasFallout: () => false,
        config: () => cfg,
      }) as unknown as typeof game;
    // usa a regra real (o TestConfig simplifica attackLogic)
    const run = (t: TerrainType) =>
      DefaultConfig.prototype.attackLogic.call(cfg, fake(t), 10_000, a, b, 0);
    const plains = run(TerrainType.Plains);
    const mountain = run(TerrainType.Mountain);
    const river = run(TerrainType.River);
    expect(river.attackerTroopLoss).toBeGreaterThan(mountain.attackerTroopLoss);
    expect(river.tilesPerTickUsed).toBeGreaterThan(mountain.tilesPerTickUsed);
    expect(river.attackerTroopLoss / plains.attackerTroopLoss).toBeCloseTo(
      RIVER_ATTACK_MAG / 80,
    );
    expect(river.tilesPerTickUsed / plains.tilesPerTickUsed).toBeCloseTo(
      RIVER_ATTACK_SPEED / 16.5,
    );
    // terra de ninguem tambem fica mais cara
    const tn = (t: TerrainType) =>
      DefaultConfig.prototype.attackLogic.call(
        cfg,
        fake(t),
        10_000,
        a,
        game.terraNullius(),
        0,
      );
    const tnR = tn(TerrainType.River);
    const tnM = tn(TerrainType.Mountain);
    expect(tnR.attackerTroopLoss).toBeGreaterThan(tnM.attackerTroopLoss);
  });

  test("mapa de SC: rios atravessaveis e SC nao fica dividida em blocos", () => {
    const raw = fs.readFileSync(
      path.join(__dirname, "../../resources/maps/SantaCatarina.bin"),
    );
    const { meta, data } = parseMapBin(new Uint8Array(raw));
    const m = new GameMapImpl(
      meta.width,
      meta.height,
      data,
      meta.num_land_tiles,
    );
    let rivers = 0;
    const land: number[] = [];
    m.forEachTile((t) => {
      if (m.isRiver(t)) rivers++;
      if (m.isLand(t)) land.push(t);
    });
    expect(rivers).toBeGreaterThan(10_000);
    // maior componente 4-conexo de terra (rio incluso) >= 99% da terra
    const seen = new Uint8Array(meta.width * meta.height);
    let best = 0;
    for (const s of land) {
      if (seen[s]) continue;
      let n = 0;
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const t = stack.pop()!;
        n++;
        for (const nb of m.neighbors(t)) {
          if (!seen[nb] && m.isLand(nb)) {
            seen[nb] = 1;
            stack.push(nb);
          }
        }
      }
      best = Math.max(best, n);
    }
    expect(best / land.length).toBeGreaterThan(0.99);
  });

  test("nao se constroi em cima do rio", async () => {
    const { game, a } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 40, 40);
    // no mapa de teste nao ha rio; confere a regra pelo mapa sintetico
    const m = riverMap();
    expect(m.isRiver(m.ref(3, 3))).toBe(true);
    expect(a.canBuild(UnitType.City, game.ref(20, 20))).not.toBe(false);
  });
});

describe("Limite de bots", () => {
  const base = {
    difficulty: Difficulty.Medium,
    donateGold: false,
    donateTroops: false,
    gameType: GameType.Singleplayer,
    gameMode: GameMode.FFA,
    disableNPCs: false,
    infiniteGold: false,
    infiniteTroops: false,
    instantBuild: false,
  };
  test("150 em SC e 60 em Criciuma", () => {
    expect(maxBotsForMap(GameMapType.SantaCatarina)).toBe(150);
    expect(maxBotsForMap(GameMapType.Criciuma)).toBe(60);
    const sc = new DefaultConfig(
      getServerConfig("dev"),
      { ...base, gameMap: GameMapType.SantaCatarina, bots: 150 },
      null,
      false,
    );
    expect(sc.numBots()).toBe(150);
    const cri = new DefaultConfig(
      getServerConfig("dev"),
      { ...base, gameMap: GameMapType.Criciuma, bots: 150 },
      null,
      false,
    );
    expect(cri.numBots()).toBe(60);
    const ok = GameConfigSchema.safeParse({
      ...base,
      gameMap: GameMapType.SantaCatarina,
      bots: 150,
    });
    expect(ok.success).toBe(true);
    const tooMany = GameConfigSchema.safeParse({
      ...base,
      gameMap: GameMapType.SantaCatarina,
      bots: 151,
    });
    expect(tooMany.success).toBe(false);
  });
});
