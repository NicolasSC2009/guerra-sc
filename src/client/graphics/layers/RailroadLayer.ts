// GUERRA SC (fase 2): desenha os trilhos da ferrovia (cidades, portos e
// minas de carvao). Escrito para este projeto (MIT).
import { GameUpdateType, RailroadUpdate } from "../../../core/game/GameUpdates";
import { GameView } from "../../../core/game/GameView";
import { Layer } from "./Layer";

export class RailroadLayer implements Layer {
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  // um tile pode ter mais de um trilho passando
  private count = new Map<number, number>();

  constructor(private game: GameView) {}

  shouldTransform(): boolean {
    return true;
  }

  init() {
    this.redraw();
  }

  redraw() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.game.width();
    this.canvas.height = this.game.height();
    this.context = this.canvas.getContext("2d")!;
    for (const t of this.count.keys()) this.paint(t);
  }

  private paint(t: number) {
    const x = this.game.x(t);
    const y = this.game.y(t);
    this.context.clearRect(x, y, 1, 1);
    if ((this.count.get(t) ?? 0) <= 0) return;
    // dormentes alternados para dar textura de ferrovia
    this.context.fillStyle = (x + y) % 2 === 0 ? "#3b2a1e" : "#6b5440";
    this.context.fillRect(x, y, 1, 1);
  }

  tick() {
    const updates = this.game.updatesSinceLastTick()?.[
      GameUpdateType.RailroadEvent
    ] as RailroadUpdate[] | undefined;
    if (!updates) return;
    for (const u of updates) {
      for (const rt of u.railTiles) {
        const n = (this.count.get(rt.tile) ?? 0) + (u.isActive ? 1 : -1);
        if (n <= 0) this.count.delete(rt.tile);
        else this.count.set(rt.tile, n);
        this.paint(rt.tile);
      }
    }
  }

  renderLayer(context: CanvasRenderingContext2D) {
    context.drawImage(
      this.canvas,
      -this.game.width() / 2,
      -this.game.height() / 2,
      this.game.width(),
      this.game.height(),
    );
  }
}
