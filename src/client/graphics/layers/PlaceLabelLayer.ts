// GUERRA SC (fase 3): rotulos discretos com os nomes das cidades (mapa de SC)
// e dos bairros (Criciuma), a partir de `places` no JSON do mapa. Aparecem
// conforme o zoom; os mais importantes primeiro (populacao), sem sobrepor.
import { GameMapType } from "../../../core/game/Game";
import { GameView } from "../../../core/game/GameView";
import { terrainMapFileLoader } from "../../../core/game/TerrainMapFileLoader";
import { loadTerrainMap } from "../../../core/game/TerrainMapLoader";
import { TransformHandler } from "../TransformHandler";
import { Layer } from "./Layer";

interface Place {
  name: string;
  x: number;
  y: number;
  pop: number;
}

export class PlaceLabelLayer implements Layer {
  private places: Place[] = [];
  private placed: number[] = []; // x0,y0,x1,y1 ...

  constructor(
    private game: GameView,
    private transform: TransformHandler,
  ) {}

  shouldTransform(): boolean {
    return false;
  }

  init() {
    const map = this.game.config().gameConfig().gameMap;
    loadTerrainMap(map, terrainMapFileLoader)
      .then((data) => {
        const raw = (data.manifest.places ?? []) as {
          name: string;
          coordinates: [number, number];
          population?: number;
        }[];
        this.places = raw
          .map((p) => ({
            name: p.name,
            x: p.coordinates[0],
            y: p.coordinates[1],
            pop: p.population ?? 0,
          }))
          .sort((a, b) => b.pop - a.pop || a.name.localeCompare(b.name));
      })
      .catch(() => (this.places = []));
  }

  private taken = new Set<string>();

  tick() {
    // a cada ~1 s: lugares cujo nome ja aparece como jogador vivo
    // ("Republica de X", "Tribo de X") nao ganham rotulo repetido
    if (this.game.ticks() % 10 !== 0) return;
    const taken = new Set<string>();
    for (const p of this.game.playerViews()) {
      if (!p.isAlive()) continue;
      const m = /^(?:República|Tribo) de (.+)$/.exec(p.name());
      if (m) taken.add(m[1]);
    }
    this.taken = taken;
  }

  renderLayer(ctx: CanvasRenderingContext2D) {
    const settings = this.game.config().userSettings();
    if (!this.places.length || (settings && !settings.placeLabels())) return;
    const scale = this.transform.scale;
    const isCity =
      this.game.config().gameConfig().gameMap === GameMapType.SantaCatarina;
    // quantos rotulos cabem neste zoom (o resto aparece ao aproximar)
    const minScale = isCity ? 0.45 : 0.9;
    if (scale < minScale) return;
    const budget = Math.round(
      Math.min(60, Math.max(6, (isCity ? 14 : 10) * scale * scale)),
    );
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const size = Math.round(Math.min(14, 10 + scale * 0.8));
    const dark = settings?.darkMode() ?? false;
    ctx.save();
    ctx.font = `600 ${size}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = dark ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.55)";
    ctx.fillStyle = dark ? "rgba(235,235,235,0.7)" : "rgba(30,30,30,0.62)";
    this.placed.length = 0;
    let shown = 0;
    const pad = 6;
    for (const p of this.places) {
      if (shown >= budget) break;
      if (this.taken.has(p.name)) continue;
      const c = this.transform.worldToCanvas(p.x + 0.5, p.y + 0.5);
      if (c.x < -50 || c.y < -20 || c.x > w + 50 || c.y > h + 20) continue;
      const tw = ctx.measureText(p.name).width;
      const x0 = c.x - tw / 2 - pad;
      const x1 = c.x + tw / 2 + pad;
      const y0 = c.y - size / 2 - pad;
      const y1 = c.y + size / 2 + pad;
      let hit = false;
      for (let i = 0; i < this.placed.length; i += 4) {
        if (
          x0 < this.placed[i + 2] &&
          x1 > this.placed[i] &&
          y0 < this.placed[i + 3] &&
          y1 > this.placed[i + 1]
        ) {
          hit = true;
          break;
        }
      }
      if (hit) continue;
      this.placed.push(x0, y0, x1, y1);
      ctx.strokeText(p.name, c.x, c.y);
      ctx.fillText(p.name, c.x, c.y);
      shown++;
    }
    ctx.restore();
  }
}
