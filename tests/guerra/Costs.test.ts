// GUERRA SC: precos e escalas de cada item (base FrontWars / OpenFront
// 9d5c108, em R$) e itens novos. Construcoes comecam mais baratas: sendo
// normal(n) o preco da n-esima unidade/nivel, custo(0) = normal(0)/4,
// custo(1) = normal(0)/2 e custo(n>=2) = normal(n-2). Armas e navios nao mudam.
import { UnitType } from "../../src/core/game/Game";
import { giveRect, twoPlayers } from "./helpers";

const M = 1_000_000n;
const K = 1_000n;

describe("Precos", () => {
  test("Hidrogenio nao existe", () => {
    expect(Object.values(UnitType)).not.toContain("Hydrogen Bomb");
    expect((UnitType as Record<string, string>).HydrogenBomb).toBeUndefined();
  });

  test("precos fixos e iniciais", async () => {
    const { game, a } = await twoPlayers();
    const cost = (t: UnitType) => game.unitInfo(t).cost(a);
    expect(cost(UnitType.City)).toBe(31_250n);
    expect(cost(UnitType.Factory)).toBe(31_250n);
    expect(cost(UnitType.Port)).toBe(31_250n);
    expect(cost(UnitType.DefensePost)).toBe(12_500n);
    expect(cost(UnitType.SAMLauncher)).toBe(375n * K);
    expect(cost(UnitType.AntiAir)).toBe(281_250n);
    expect(cost(UnitType.MissileSilo)).toBe(250n * K);
    expect(cost(UnitType.AtomBomb)).toBe(750n * K);
    expect(cost(UnitType.MIRV)).toBe(35n * M);
    expect(cost(UnitType.RonaldoMissile)).toBe(1_500n * K);
    expect(cost(UnitType.Drone)).toBe(400n * K);
    expect(cost(UnitType.Airport)).toBe(250n * K);
    expect(cost(UnitType.Airplane)).toBe(0n);
    expect(cost(UnitType.Warship)).toBe(250n * K);
    expect(cost(UnitType.TransportShip)).toBe(0n);
    expect(game.config().boatMaxNumber()).toBe(3);
  });

  test("escalas por quantidade construida", async () => {
    const { game, a } = await twoPlayers();
    giveRect(game, a, 0, 0, 99, 49);
    const cost = (t: UnitType) => game.unitInfo(t).cost(a);
    const build = (t: UnitType, x: number, y: number) =>
      a.buildUnit(t, game.ref(x, y), {});

    // Cidade: 31,25 -> 62,5 -> 125 -> 250 -> 500 mil -> 1 mi (teto)
    const seen: bigint[] = [];
    for (let i = 0; i < 7; i++) {
      seen.push(cost(UnitType.City));
      build(UnitType.City, 5 + (i % 5) * 18, i < 5 ? 5 : 15);
    }
    expect(seen).toEqual([
      31_250n,
      62_500n,
      125n * K,
      250n * K,
      500n * K,
      1n * M,
      1n * M,
    ]);

    // Mina e Porto contam juntos
    expect(cost(UnitType.Factory)).toBe(31_250n);
    build(UnitType.Port, 5, 25);
    expect(cost(UnitType.Factory)).toBe(62_500n);
    build(UnitType.Factory, 25, 25);
    expect(cost(UnitType.Port)).toBe(125n * K);
    build(UnitType.Port, 45, 25);
    expect(cost(UnitType.Factory)).toBe(250n * K);

    // Defesa 12,5 -> 25 -> 50 -> 100 -> 150 -> 200 -> 250 mil
    const def: bigint[] = [];
    for (let i = 0; i < 8; i++) {
      def.push(cost(UnitType.DefensePost));
      build(UnitType.DefensePost, 5 + (i % 6) * 16, i < 6 ? 40 : 47);
    }
    expect(def).toEqual([
      12_500n,
      25_000n,
      50_000n,
      100_000n,
      150_000n,
      200_000n,
      250_000n,
      250_000n,
    ]);
  });

  test("escalas das construcoes caras", async () => {
    const { game, a } = await twoPlayers();
    giveRect(game, a, 0, 0, 99, 49);
    const cost = (t: UnitType) => game.unitInfo(t).cost(a);
    const seq = (t: UnitType, n: number) => {
      const out: bigint[] = [];
      for (let i = 0; i < n; i++) {
        out.push(cost(t));
        a.buildUnit(t, game.ref(5 + i * 18, 5 + (out.length % 2) * 20), {});
      }
      return out;
    };
    // Antimissil 375 mil -> 750 mil -> 1,5 mi -> 3 mi
    expect(seq(UnitType.SAMLauncher, 5)).toEqual([
      375n * K,
      750n * K,
      1_500n * K,
      3n * M,
      3n * M,
    ]);
    // Antiaerea 281,25 mil -> 562,5 mil -> 1,125 mi -> 2,25 mi
    expect(seq(UnitType.AntiAir, 5)).toEqual([
      281_250n,
      562_500n,
      1_125n * K,
      2_250n * K,
      2_250n * K,
    ]);
  });

  test("Base de misseis e Aeroporto: 250 mil -> 500 mil -> 1 mi", async () => {
    const { game, a } = await twoPlayers();
    giveRect(game, a, 0, 0, 99, 49);
    const cost = (t: UnitType) => game.unitInfo(t).cost(a);
    for (const t of [UnitType.MissileSilo, UnitType.Airport]) {
      const out: bigint[] = [];
      for (let i = 0; i < 4; i++) {
        out.push(cost(t));
        a.buildUnit(
          t,
          game.ref(5 + i * 22, t === UnitType.Airport ? 30 : 8),
          {},
        );
      }
      expect(out).toEqual([250n * K, 500n * K, 1n * M, 1n * M]);
    }
  });

  test("niveis contam como unidades", async () => {
    const { game, a } = await twoPlayers();
    giveRect(game, a, 0, 0, 99, 49);
    const city = a.buildUnit(UnitType.City, game.ref(20, 20), {});
    expect(game.unitInfo(UnitType.City).cost(a)).toBe(62_500n);
    a.upgradeUnit(city);
    expect(game.unitInfo(UnitType.City).cost(a)).toBe(125n * K);
  });

  test("navio de guerra 250 mil, +250 mil ate 1 mi", async () => {
    const { game, a } = await twoPlayers();
    const cost = () => game.unitInfo(UnitType.Warship).cost(a);
    const seen: bigint[] = [];
    for (let i = 0; i < 5; i++) {
      seen.push(cost());
      a.buildUnit(UnitType.Warship, game.ref(10, 10), {
        patrolTile: game.ref(10, 10),
      });
    }
    expect(seen).toEqual([250n, 500n, 750n, 1000n, 1000n].map((v) => v * K));
  });
});
