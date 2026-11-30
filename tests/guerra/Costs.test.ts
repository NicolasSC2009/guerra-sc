// GUERRA SC (fase 2): precos e escalas de cada item (iguais ao FrontWars /
// OpenFront 9d5c108, em R$) e itens novos.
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
    expect(cost(UnitType.City)).toBe(125n * K);
    expect(cost(UnitType.Factory)).toBe(125n * K);
    expect(cost(UnitType.Port)).toBe(125n * K);
    expect(cost(UnitType.DefensePost)).toBe(50n * K);
    expect(cost(UnitType.SAMLauncher)).toBe(1_500n * K);
    expect(cost(UnitType.AntiAir)).toBe(1_125n * K);
    expect(cost(UnitType.MissileSilo)).toBe(1n * M);
    expect(cost(UnitType.AtomBomb)).toBe(750n * K);
    expect(cost(UnitType.MIRV)).toBe(35n * M);
    expect(cost(UnitType.RonaldoMissile)).toBe(1_500n * K);
    expect(cost(UnitType.Drone)).toBe(400n * K);
    expect(cost(UnitType.Airport)).toBe(1n * M);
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

    // Cidade dobra ate 1 mi
    const seen: bigint[] = [];
    for (let i = 0; i < 5; i++) {
      seen.push(cost(UnitType.City));
      build(UnitType.City, 5 + i * 18, 5);
    }
    expect(seen).toEqual([125n * K, 250n * K, 500n * K, 1n * M, 1n * M]);

    // Mina e Porto contam juntos
    expect(cost(UnitType.Factory)).toBe(125n * K);
    build(UnitType.Port, 5, 25);
    expect(cost(UnitType.Factory)).toBe(250n * K);
    build(UnitType.Factory, 25, 25);
    expect(cost(UnitType.Port)).toBe(500n * K);

    // Defesa +50 mil ate 250 mil
    const def: bigint[] = [];
    for (let i = 0; i < 6; i++) {
      def.push(cost(UnitType.DefensePost));
      build(UnitType.DefensePost, 5 + i * 16, 40);
    }
    expect(def).toEqual([50n, 100n, 150n, 200n, 250n, 250n].map((v) => v * K));

    // Antimissil 1,5 -> 3 mi; Antiaerea 1,125 -> 2,25 mi (25% mais barata)
    build(UnitType.SAMLauncher, 45, 25);
    expect(cost(UnitType.SAMLauncher)).toBe(3n * M);
    build(UnitType.SAMLauncher, 65, 25);
    expect(cost(UnitType.SAMLauncher)).toBe(3n * M);
    build(UnitType.AntiAir, 85, 25);
    expect(cost(UnitType.AntiAir)).toBe(2_250n * K);
    build(UnitType.AntiAir, 85, 45);
    expect(cost(UnitType.AntiAir)).toBe(2_250n * K);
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
