// GUERRA SC (fase 2): Aviao de transporte. Gratis; o numero de avioes no ar
// e limitado pela soma dos niveis dos Aeroportos. Leva 1/5 das tropas (como
// o barco) em linha reta, por cima de terra ou agua, e desembarca atacando.
// Se a Antiaerea o derrubar, as tropas se perdem.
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
import { AttackExecution } from "./AttackExecution";

export class AirplaneExecution implements Execution {
  private active = true;
  private mg: Game;
  private plane: Unit | null = null;
  private pathFinder: AirPathFinder;

  constructor(
    private player: Player,
    private dst: TileRef,
    private troops: number | null = null,
  ) {}

  init(mg: Game, ticks: number): void {
    this.mg = mg;
    if (!mg.isValidRef(this.dst) || !mg.isLand(this.dst)) {
      this.active = false;
      return;
    }
    if (mg.owner(this.dst) === this.player) {
      // desembarcar no proprio territorio nao faz sentido
      this.active = false;
      return;
    }
    this.pathFinder = new AirPathFinder(mg, new PseudoRandom(ticks + this.dst));
  }

  tick(ticks: number): void {
    if (!this.active) return;
    if (this.plane === null) {
      const spawn = this.player.canBuild(UnitType.Airplane, this.dst);
      if (spawn === false) {
        this.mg.displayMessage(
          `Nenhum avião disponível (aviões no ar: ${this.player.unitCount(UnitType.Airplane)})`,
          MessageType.ATTACK_FAILED,
          this.player.id(),
        );
        this.active = false;
        return;
      }
      let troops =
        this.troops ?? this.mg.config().airplaneAttackAmount(this.player);
      troops = Math.min(troops, this.player.troops());
      if (troops < 1) {
        this.active = false;
        return;
      }
      this.plane = this.player.buildUnit(UnitType.Airplane, spawn, {
        troops,
        targetTile: this.dst,
      });
      const target = this.mg.owner(this.dst);
      if (target.isPlayer()) {
        this.mg.displayIncomingUnit(
          this.plane.id(),
          `Avião de ${this.player.displayName()} a caminho`,
          MessageType.AIRPLANE_INBOUND,
          target.id(),
        );
      }
      return;
    }
    if (!this.plane.isActive()) {
      // derrubado: as tropas ja foram perdidas
      this.active = false;
      return;
    }
    for (let i = 0; i < this.mg.config().airplaneSpeed(); i++) {
      const next = this.pathFinder.nextTile(this.plane.tile(), this.dst);
      if (next === true) {
        this.land();
        return;
      }
      this.plane.move(next);
    }
  }

  private land() {
    if (this.plane === null) return;
    const troops = this.plane.troops();
    const target = this.mg.owner(this.dst);
    if (target === this.player) {
      this.player.addTroops(troops);
    } else if (target.isPlayer() && this.player.isFriendly(target)) {
      // alvo virou aliado no caminho: tropas voltam
      this.player.addTroops(troops);
    } else {
      // desembarca atacando (como o barco de transporte)
      this.player.conquer(this.dst);
      this.player.addLandingZone(this.dst);
      this.mg.addExecution(
        new AttackExecution(
          troops,
          this.player,
          target.isPlayer() ? target.id() : null,
          this.dst,
          false,
        ),
      );
    }
    this.plane.setReachedTarget();
    this.plane.delete(false);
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
