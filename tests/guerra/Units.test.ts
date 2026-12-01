// GUERRA SC (fase 2): niveis, mina na ferrovia, Antimissil x Antiaerea,
// Missil Ronaldo, Drone e Aviao.
import { AirplaneExecution } from "../../src/core/execution/AirplaneExecution";
import { AntiAirExecution } from "../../src/core/execution/AntiAirExecution";
import { DroneExecution } from "../../src/core/execution/DroneExecution";
import { NukeExecution } from "../../src/core/execution/NukeExecution";
import { SAMLauncherExecution } from "../../src/core/execution/SAMLauncherExecution";
import { TrainExecution } from "../../src/core/execution/TrainExecution";
import { UpgradeStructureExecution } from "../../src/core/execution/UpgradeStructureExecution";
import { UnitType } from "../../src/core/game/Game";
import { TrainStation } from "../../src/core/game/TrainStation";
import { giveRect, ticks, twoPlayers } from "./helpers";

describe("Niveis", () => {
  test("construir perto vira upgrade; custo e efeito da Cidade", async () => {
    const { game, a } = await twoPlayers({ infiniteGold: false });
    giveRect(game, a, 0, 0, 40, 40);
    a.addGold(10_000_000n);
    const city = a.buildUnit(UnitType.City, game.ref(20, 20), {});
    const before = game.config().maxTroops(a);
    // clicar perto da cidade oferece upgrade
    const bu = a
      .buildableUnits(game.ref(22, 21))
      .find((b) => b.type === UnitType.City)!;
    expect(bu.canUpgrade).toBe(city.id());
    // 2a cidade/nivel: metade do preco normal da 1a (125 mil / 2)
    expect(bu.cost).toBe(62_500n);
    const gold = a.gold();
    game.addExecution(new UpgradeStructureExecution(a, city.id()));
    ticks(game, 2);
    expect(city.level()).toBe(2);
    // ganha renda passiva (100/tick) enquanto isso
    expect(gold - a.gold()).toBeGreaterThan(61_500n);
    expect(gold - a.gold()).toBeLessThanOrEqual(62_500n);
    expect(game.config().maxTroops(a) - before).toBe(250_000);
    // sem limite de nivel
    for (let i = 0; i < 5; i++) {
      game.addExecution(new UpgradeStructureExecution(a, city.id()));
      ticks(game, 1);
    }
    expect(city.level()).toBe(7);
  });

  test("Aeroporto e Antiaerea sobem de nivel", async () => {
    const { game, a } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 40, 40);
    const ap = a.buildUnit(UnitType.Airport, game.ref(10, 10), {});
    const aa = a.buildUnit(UnitType.AntiAir, game.ref(30, 30), {});
    game.addExecution(new UpgradeStructureExecution(a, ap.id()));
    game.addExecution(new UpgradeStructureExecution(a, aa.id()));
    ticks(game, 2);
    expect(ap.level()).toBe(2);
    expect(aa.level()).toBe(2);
    // nivel do aeroporto = avioes simultaneos
    expect((a as any).airplaneCapacity()).toBe(2);
  });
});

describe("Ferrovia", () => {
  test("ganho por parada: 10/25/35 mil, -5 mil a partir da 10a, minimo 5 mil", async () => {
    const { game } = await twoPlayers();
    const c = game.config();
    expect(c.trainGold("self", 1)).toBe(10_000n);
    expect(c.trainGold("other", 1)).toBe(25_000n);
    expect(c.trainGold("team", 1)).toBe(25_000n);
    expect(c.trainGold("ally", 1)).toBe(35_000n);
    expect(c.trainGold("ally", 10)).toBe(30_000n);
    expect(c.trainGold("ally", 12)).toBe(20_000n);
    expect(c.trainGold("other", 10)).toBe(20_000n);
    expect(c.trainGold("self", 30)).toBe(5_000n);
  });

  test("trem que para na mina de carvao rende dinheiro (cidade e porto tambem)", async () => {
    const { game, a, b } = await twoPlayers();
    giveRect(game, a, 0, 0, 40, 40);
    for (const type of [UnitType.Factory, UnitType.City, UnitType.Port]) {
      const u = a.buildUnit(type, game.ref(20, 20), {});
      const station = new TrainStation(game, u);
      const train = {
        owner: () => a,
        stopsMade: () => 1,
      } as unknown as TrainExecution;
      const g0 = a.gold();
      station.onTrainStop(train);
      expect(a.gold() - g0).toBe(10_000n);
      // trem de outro jogador: os dois recebem
      const trainB = {
        owner: () => b,
        stopsMade: () => 1,
      } as unknown as TrainExecution;
      const ga = a.gold();
      const gb = b.gold();
      station.onTrainStop(trainB);
      expect(a.gold() - ga).toBe(25_000n);
      expect(b.gold() - gb).toBe(25_000n);
      u.delete(false);
    }
  });
});

describe("Antimissil x Antiaerea", () => {
  test("Antimissil nao derruba aviao nem drone", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 60, 0, 99, 99);
    const sam = b.buildUnit(UnitType.SAMLauncher, game.ref(70, 50), {});
    game.addExecution(new SAMLauncherExecution(b, null, sam));
    a.buildUnit(UnitType.Airport, game.ref(10, 50), {});
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 20), {});
    b.buildUnit(UnitType.City, game.ref(80, 50), {});
    game.addExecution(new AirplaneExecution(a, game.ref(75, 55), 1000));
    game.addExecution(new DroneExecution(a, game.ref(80, 50)));
    ticks(game, 80);
    expect(sam.isInCooldown()).toBe(false);
    expect(sam.missileTimerQueue().length).toBe(0);
    // aviao pousou (o tile virou do atacante), drone acertou a cidade
    expect(game.owner(game.ref(75, 55)) === a).toBe(true);
    expect(b.units(UnitType.City)).toHaveLength(0);
  });

  test("Antiaerea derruba aviao (tropas perdidas) e drone", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 60, 0, 99, 99);
    const aa = b.buildUnit(UnitType.AntiAir, game.ref(70, 50), {});
    const up = new UpgradeStructureExecution(b, aa.id());
    game.addExecution(up);
    ticks(game, 1);
    game.addExecution(new AntiAirExecution(b, null, aa));
    ticks(game, 1 + game.config().SAMCooldown()); // recarga do upgrade
    a.buildUnit(UnitType.Airport, game.ref(10, 50), {});
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 20), {});
    const city = b.buildUnit(UnitType.City, game.ref(80, 50), {});
    const bTiles = b.numTilesOwned();
    game.addExecution(new AirplaneExecution(a, game.ref(75, 55), 1000));
    game.addExecution(new DroneExecution(a, game.ref(80, 50)));
    ticks(game, 3);
    expect(a.units(UnitType.Airplane)).toHaveLength(1);
    ticks(game, 80);
    expect(a.units(UnitType.Airplane)).toHaveLength(0);
    expect(a.units(UnitType.Drone)).toHaveLength(0);
    // nada pousou: territorio e cidade de b intactos; sem ataque do aviao
    // (as 1000 tropas se perderam)
    expect(b.numTilesOwned()).toBe(bTiles);
    expect(game.owner(game.ref(75, 55)) === b).toBe(true);
    expect(city.isActive()).toBe(true);
    expect(a.outgoingAttacks()).toHaveLength(0);
  });

  test("Antiaerea nao mira misseis", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 60, 0, 99, 99);
    const aa = b.buildUnit(UnitType.AntiAir, game.ref(70, 50), {});
    game.addExecution(new AntiAirExecution(b, null, aa));
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 50), {});
    game.addExecution(
      new NukeExecution(UnitType.AtomBomb, a, game.ref(75, 50)),
    );
    ticks(game, 60);
    expect(aa.missileTimerQueue().length).toBe(0);
  });

  test("Antimissil intercepta o Missil Ronaldo", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 60, 0, 99, 99);
    const sam = b.buildUnit(UnitType.SAMLauncher, game.ref(80, 50), {});
    game.addExecution(new SAMLauncherExecution(b, null, sam));
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 50), {});
    game.addExecution(
      new NukeExecution(UnitType.RonaldoMissile, a, game.ref(80, 52)),
    );
    ticks(game, 80);
    expect(sam.missileTimerQueue().length).toBe(1);
    expect(game.hasPoison(game.ref(80, 52))).toBe(false);
  });

  test("alcance cresce com o nivel (70 no nivel 1)", async () => {
    const { game } = await twoPlayers();
    // TestConfig usa alcance base 20; a curva e a mesma
    const c = game.config();
    const base = c.defaultSamRange();
    expect(c.samRange(1)).toBeCloseTo(base);
    expect(c.samRange(2)).toBeGreaterThan(c.samRange(1));
    expect(c.samRange(3) - base).toBeCloseTo(20);
  });
});

describe("Missil Ronaldo", () => {
  test("veneno permanente raio 30: impede construir e nao mata tropas", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 40, 0, 99, 99);
    const city = b.buildUnit(UnitType.City, game.ref(70, 50), {});
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 50), {});
    const troopsB = b.troops();
    const tilesB = b.numTilesOwned();
    game.addExecution(
      new NukeExecution(UnitType.RonaldoMissile, a, game.ref(70, 50)),
    );
    ticks(game, 60);
    expect(a.units(UnitType.RonaldoMissile)).toHaveLength(0);
    expect(game.hasPoison(game.ref(70, 50))).toBe(true);
    expect(game.hasPoison(game.ref(70, 79))).toBe(true); // dist 29
    expect(game.hasPoison(game.ref(70, 82))).toBe(false); // dist 32
    expect(b.numTilesOwned()).toBe(tilesB);
    expect(b.troops()).toBeGreaterThanOrEqual(troopsB);
    expect(city.isActive()).toBe(true);
    // nao constroi nem sobe nivel dentro da nuvem
    expect(b.canBuild(UnitType.Port, game.ref(60, 50))).toBe(false);
    expect(b.canBuild(UnitType.DefensePost, game.ref(66, 55))).toBe(false);
    expect(b.findUnitToUpgrade(UnitType.City, game.ref(70, 50))).toBe(false);
    // fora da nuvem pode
    expect(b.canBuild(UnitType.DefensePost, game.ref(95, 5))).not.toBe(false);
    // permanente
    ticks(game, 300);
    expect(game.hasPoison(game.ref(70, 50))).toBe(true);
  });
});

describe("Drone", () => {
  test("tira 1 nivel da maior construcao no raio 20; nivel 1 e destruida", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 40, 0, 99, 99);
    a.buildUnit(UnitType.MissileSilo, game.ref(10, 50), {});
    const small = b.buildUnit(UnitType.City, game.ref(70, 50), {});
    const big = b.buildUnit(UnitType.Port, game.ref(80, 60), {});
    big.increaseLevel();
    big.increaseLevel(); // nivel 3
    const far = b.buildUnit(UnitType.Factory, game.ref(95, 95), {});
    far.increaseLevel();
    far.increaseLevel();
    far.increaseLevel(); // nivel 4, mas fora do raio
    game.addExecution(new DroneExecution(a, game.ref(72, 52)));
    ticks(game, 40);
    expect(big.level()).toBe(2);
    expect(small.level()).toBe(1);
    expect(far.level()).toBe(4);
    // a base de misseis gastou uma vaga
    expect(a.units(UnitType.MissileSilo)[0].missileTimerQueue().length).toBe(1);
    // drone num alvo de nivel 1 destroi
    game.addExecution(
      new DroneExecution(a, game.ref(70, 45), game.ref(10, 50)),
    );
    ticks(game, 40);
    expect(big.level()).toBe(1);
    game.addExecution(
      new DroneExecution(a, game.ref(70, 45), game.ref(10, 50)),
    );
    ticks(game, 40);
    expect(small.isActive() && big.isActive()).toBe(false);
  });
});

describe("Aviao", () => {
  test("leva 1/5 das tropas por cima de tudo e desembarca atacando", async () => {
    const { game, a, b } = await twoPlayers({ infiniteGold: true });
    giveRect(game, a, 0, 0, 30, 99);
    giveRect(game, b, 60, 0, 99, 99);
    // sem aeroporto nao ha aviao
    expect(a.canBuild(UnitType.Airplane, game.ref(80, 50))).toBe(false);
    a.buildUnit(UnitType.Airport, game.ref(10, 50), {});
    const troops0 = a.troops();
    game.addExecution(new AirplaneExecution(a, game.ref(80, 50)));
    ticks(game, 2);
    expect(a.units(UnitType.Airplane)).toHaveLength(1);
    const carried = a.units(UnitType.Airplane)[0].troops();
    expect(Math.abs(carried - troops0 / 5) / (troops0 / 5)).toBeLessThan(0.05);
    // nivel 1 = 1 aviao por vez
    expect(a.canBuild(UnitType.Airplane, game.ref(80, 50))).toBe(false);
    const bTiles = b.numTilesOwned();
    ticks(game, 60);
    expect(a.units(UnitType.Airplane)).toHaveLength(0);
    expect(game.owner(game.ref(80, 50)) === a).toBe(true);
    expect(b.numTilesOwned()).toBeLessThan(bTiles);
    expect(a.outgoingAttacks().length).toBeGreaterThan(0);
  });
});
