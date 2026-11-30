// GUERRA SC (fase 2): projetil da Antiaerea. Persegue o aviao/drone e o
// derruba ao alcancar. Aviao derrubado perde as tropas que levava.
import {
  Execution,
  Game,
  MessageType,
  Player,
  Unit,
  UnitType,
} from "../game/Game";
import { TileRef } from "../game/GameMap";
import { AirPathFinder } from "../pathfinding/PathFinding";
import { PseudoRandom } from "../PseudoRandom";

export class AntiAirMissileExecution implements Execution {
  private active = true;
  private pathFinder: AirPathFinder;
  private missile: Unit | undefined;
  private mg: Game;
  private speed = 0;

  constructor(
    private spawn: TileRef,
    private _owner: Player,
    private ownerUnit: Unit,
    private target: Unit,
  ) {}

  init(mg: Game, ticks: number): void {
    this.mg = mg;
    this.pathFinder = new AirPathFinder(mg, new PseudoRandom(mg.ticks()));
    this.speed = mg.config().defaultSamMissileSpeed();
  }

  tick(ticks: number): void {
    this.missile ??= this._owner.buildUnit(UnitType.SAMMissile, this.spawn, {});
    if (!this.missile.isActive()) {
      this.active = false;
      return;
    }
    if (
      !this.target.isActive() ||
      !this.ownerUnit.isActive() ||
      this.target.owner() === this._owner
    ) {
      if (this.target.isActive()) this.target.setTargetedBySAM(false);
      this.missile.delete(false);
      this.active = false;
      return;
    }
    for (let i = 0; i < this.speed; i++) {
      const next = this.pathFinder.nextTile(
        this.missile.tile(),
        this.target.tile(),
      );
      if (next === true) {
        const what =
          this.target.type() === UnitType.Airplane ? "avião" : "drone";
        this.mg.displayMessage(
          `Antiaérea derrubou um ${what} de ${this.target.owner().displayName()}`,
          MessageType.SAM_HIT,
          this._owner.id(),
        );
        this.mg.displayMessage(
          `Seu ${what} foi derrubado pela antiaérea de ${this._owner.displayName()}`,
          MessageType.AIRCRAFT_SHOT_DOWN,
          this.target.owner().id(),
        );
        // as tropas do aviao se perdem (nao voltam ao dono)
        this.target.delete(false, this._owner);
        this.missile.delete(false);
        this.active = false;
        return;
      }
      this.missile.move(next);
    }
  }

  isActive(): boolean {
    return this.active;
  }

  activeDuringSpawnPhase(): boolean {
    return false;
  }
}
