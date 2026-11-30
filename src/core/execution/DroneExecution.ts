import { possessive, unitName } from "../game/UnitNames";
// GUERRA SC (fase 2): Drone. Sai da Base de misseis (usa uma vaga de
// disparo), voa ate o ponto escolhido e tira 1 nivel da construcao de maior
// nivel num raio de 20 tiles (nivel 1 -> destruida). Nao e interceptado pelo
// Antimissil; a Antiaerea o derruba.
import {
  Execution,
  Game,
  isStructureType,
  MessageType,
  Player,
  Unit,
  UnitType,
} from "../game/Game";
import { TileRef } from "../game/GameMap";
import { AirPathFinder } from "../pathfinding/PathFinding";
import { PseudoRandom } from "../PseudoRandom";

export class DroneExecution implements Execution {
  private active = true;
  private mg: Game;
  private drone: Unit | null = null;
  private pathFinder: AirPathFinder;

  constructor(
    private player: Player,
    private dst: TileRef,
    private src: TileRef | null = null,
  ) {}

  init(mg: Game, ticks: number): void {
    this.mg = mg;
    if (!mg.isValidRef(this.dst)) {
      this.active = false;
      return;
    }
    this.pathFinder = new AirPathFinder(mg, new PseudoRandom(ticks + this.dst));
  }

  tick(ticks: number): void {
    if (!this.active) return;
    if (this.drone === null) {
      const spawn = this.src ?? this.player.canBuild(UnitType.Drone, this.dst);
      if (spawn === false) {
        console.warn("cannot launch drone");
        this.active = false;
        return;
      }
      this.drone = this.player.buildUnit(UnitType.Drone, spawn, {
        targetTile: this.dst,
      });
      const silo = this.player
        .units(UnitType.MissileSilo)
        .find((s) => s.tile() === spawn);
      silo?.launch();
      const target = this.mg.owner(this.dst);
      if (target.isPlayer() && target !== this.player) {
        this.mg.displayIncomingUnit(
          this.drone.id(),
          `Drone de ${this.player.displayName()} a caminho`,
          MessageType.DRONE_INBOUND,
          target.id(),
        );
      }
      return;
    }
    if (!this.drone.isActive()) {
      this.active = false;
      return;
    }
    for (let i = 0; i < this.mg.config().droneSpeed(); i++) {
      const next = this.pathFinder.nextTile(this.drone.tile(), this.dst);
      if (next === true) {
        this.strike();
        return;
      }
      this.drone.move(next);
    }
  }

  // Exposto para testes: escolhe o alvo do drone.
  static findTarget(mg: Game, player: Player, center: TileRef): Unit | null {
    const r = mg.config().droneSearchRadius();
    const candidates = mg
      .nearbyUnits(center, r, Object.values(UnitType))
      .filter(({ unit }) => {
        if (!unit.isActive()) return false;
        const t = unit.type();
        if (!isStructureType(t) || t === UnitType.Construction) return false;
        const owner = unit.owner();
        return owner !== player && !player.isFriendly(owner);
      })
      .sort(
        (a, b) =>
          b.unit.level() - a.unit.level() || a.distSquared - b.distSquared,
      );
    return candidates.length > 0 ? candidates[0].unit : null;
  }

  private strike() {
    if (this.drone === null) return;
    const target = DroneExecution.findTarget(this.mg, this.player, this.dst);
    if (target !== null) {
      const owner = target.owner();
      const lvl = target.level();
      target.decreaseLevel(this.player);
      const destroyed = lvl <= 1;
      this.mg.displayMessage(
        destroyed
          ? `Drone destruiu ${unitName(target.type())} de ${owner.displayName()}`
          : `Drone baixou ${unitName(target.type())} de ${owner.displayName()} para o nível ${lvl - 1}`,
        MessageType.DRONE_HIT,
        this.player.id(),
      );
      this.mg.displayMessage(
        destroyed
          ? `Um drone de ${this.player.displayName()} destruiu ${possessive(target.type())} ${unitName(target.type())}`
          : `Um drone de ${this.player.displayName()} baixou o nível ${possessive(target.type()) === "sua" ? "da sua" : "do seu"} ${unitName(target.type())}`,
        MessageType.UNIT_DESTROYED,
        owner.id(),
      );
      target.touch?.();
    } else {
      this.mg.displayMessage(
        `O drone não achou construção inimiga no alvo`,
        MessageType.ATTACK_FAILED,
        this.player.id(),
      );
    }
    this.drone.setReachedTarget();
    this.drone.delete(false);
    this.active = false;
  }

  owner(): Player {
    return this.player;
  }

  isActive(): boolean {
    return this.active;
  }

  activeDuringSpawnPhase(): boolean {
    return false;
  }
}
