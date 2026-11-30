// GUERRA SC: utilitarios dos testes da fase 2.
import { SpawnExecution } from "../../src/core/execution/SpawnExecution";
import { Game, Player, PlayerInfo, PlayerType } from "../../src/core/game/Game";
import { GameConfig } from "../../src/core/Schemas";
import { setup } from "../util/Setup";

export async function twoPlayers(
  cfg: Partial<GameConfig> = {},
  map = "plains",
): Promise<{ game: Game; a: Player; b: Player }> {
  const game = await setup(map, { instantBuild: true, ...cfg });
  const ia = new PlayerInfo("atacante", PlayerType.Human, null, "a_id");
  const ib = new PlayerInfo("defensor", PlayerType.Human, null, "b_id");
  game.addPlayer(ia);
  game.addPlayer(ib);
  game.addExecution(new SpawnExecution(ia, game.ref(10, 10)));
  game.addExecution(new SpawnExecution(ib, game.ref(70, 70)));
  while (game.inSpawnPhase()) game.executeNextTick();
  const a = game.player("a_id");
  const b = game.player("b_id");
  return { game, a, b };
}

// da ao jogador um retangulo de territorio
export function giveRect(
  game: Game,
  p: Player,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const t = game.ref(x, y);
      if (game.isLand(t) && game.owner(t) !== p) p.conquer(t);
    }
  }
}

export function ticks(game: Game, n: number) {
  for (let i = 0; i < n; i++) game.executeNextTick();
}
