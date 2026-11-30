// GUERRA SC (fase 2): desenha a nuvem de veneno do Missel Ronaldo
// (permanente). Escrito para este projeto (MIT).
import { GameView } from "../../../core/game/GameView";
import { Layer } from "./Layer";

export class PoisonLayer implements Layer {
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private image: ImageData;
  private dirty = false;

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
    this.image = this.context.createImageData(
      this.game.width(),
      this.game.height(),
    );
    this.game.forEachTile((t) => {
      if (this.game.hasPoison(t)) this.paint(t, true);
    });
    this.context.putImageData(this.image, 0, 0);
  }

  private paint(t: number, on: boolean) {
    const x = this.game.x(t);
    const y = this.game.y(t);
    const i = (y * this.game.width() + x) * 4;
    if (on) {
      // verde toxico, levemente pontilhado
      const dots = (x * 7 + y * 13) % 5 === 0;
      this.image.data[i] = dots ? 40 : 110;
      this.image.data[i + 1] = dots ? 160 : 230;
      this.image.data[i + 2] = dots ? 20 : 60;
      this.image.data[i + 3] = dots ? 200 : 120;
    } else {
      this.image.data[i + 3] = 0;
    }
    this.dirty = true;
  }

  tick() {
    for (const t of this.game.recentlyUpdatedTiles()) {
      const on = this.game.hasPoison(t);
      const x = this.game.x(t);
      const y = this.game.y(t);
      const i = (y * this.game.width() + x) * 4 + 3;
      if (on !== this.image.data[i] > 0) this.paint(t, on);
    }
    if (this.dirty) {
      this.context.putImageData(this.image, 0, 0);
      this.dirty = false;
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
