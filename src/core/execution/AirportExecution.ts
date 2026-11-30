// GUERRA SC (fase 2): Aeroporto. Nivel = numero de avioes simultaneos.
import { Execution, Game, Player, Unit, UnitType } from "../game/Game";
import { TileRef } from "../game/GameMap";

export class AirportExecution implements Execution {
  private active = true;
  private mg: Game;
  private airport: Unit | null = null;

  constructor(
    private player: Player,
    private tile: TileRef,
  ) {}

  init(mg: Game, ticks: number): void {
    this.mg = mg;
  }

  tick(ticks: number): void {
    if (this.airport === null) {
      const spawn = this.player.canBuild(UnitType.Airport, this.tile);
      if (spawn === false) {
        console.warn(`cannot build airport at ${this.tile}`);
        this.active = false;
        return;
      }
      this.airport = this.player.buildUnit(UnitType.Airport, spawn, {});
    }
    if (!this.airport.isActive()) {
      this.active = false;
      return;
    }
    if (this.player !== this.airport.owner()) {
      this.player = this.airport.owner();
    }
  }

  isActive(): boolean {
    return this.active;
  }

  activeDuringSpawnPhase(): boolean {
    return false;
  }
}
