// GUERRA SC (fase 2): Antiaerea. Mesmo funcionamento do Antimissil (alcance,
// recarga e niveis), mas so mira Aviao e Drone; nao derruba misseis.
import { Execution, Game, isUnit, Player, Unit, UnitType } from "../game/Game";
import { TileRef } from "../game/GameMap";
import { AntiAirMissileExecution } from "./AntiAirMissileExecution";

export const ANTI_AIR_TARGETS = [UnitType.Airplane, UnitType.Drone];

export class AntiAirExecution implements Execution {
  private mg: Game;
  private active = true;

  constructor(
    private player: Player,
    private tile: TileRef | null,
    private aa: Unit | null = null,
  ) {
    if (aa !== null) this.tile = aa.tile();
  }

  init(mg: Game, ticks: number): void {
    this.mg = mg;
  }

  tick(ticks: number): void {
    if (this.aa === null) {
      if (this.tile === null) throw new Error("tile is null");
      const spawn = this.player.canBuild(UnitType.AntiAir, this.tile);
      if (spawn === false) {
        console.warn("cannot build anti air");
        this.active = false;
        return;
      }
      this.aa = this.player.buildUnit(UnitType.AntiAir, spawn, {});
    }
    if (!this.aa.isActive()) {
      this.active = false;
      return;
    }
    if (this.player !== this.aa.owner()) {
      this.player = this.aa.owner();
    }

    // recarga: cada disparo volta depois de SAMCooldown ticks
    const frontTime = this.aa.missileTimerQueue()[0];
    if (
      frontTime !== undefined &&
      this.mg.ticks() - frontTime >= this.mg.config().SAMCooldown()
    ) {
      this.aa.reloadMissile();
    }
    if (this.aa.isInCooldown()) {
      return;
    }

    const range = this.mg.config().samRange(this.aa.level());
    const targets = this.mg
      .nearbyUnits(this.aa.tile(), range, ANTI_AIR_TARGETS, ({ unit }) => {
        return (
          isUnit(unit) &&
          unit.isActive() &&
          unit.owner() !== this.player &&
          !this.player.isFriendly(unit.owner()) &&
          !unit.targetedBySAM()
        );
      })
      .sort((a, b) => a.distSquared - b.distSquared);
    if (targets.length === 0) {
      return;
    }
    const target = targets[0].unit as Unit;
    this.aa.launch();
    target.setTargetedBySAM(true);
    this.mg.addExecution(
      new AntiAirMissileExecution(this.aa.tile(), this.player, this.aa, target),
    );
  }

  isActive(): boolean {
    return this.active;
  }

  activeDuringSpawnPhase(): boolean {
    return false;
  }
}
