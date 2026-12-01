// GUERRA SC: icones das construcoes desenhados na TELA (nao no mapa), com
// tamanho pequeno e constante que cresce pouco com o zoom: forma simples
// (circulo, losango, quadrado, hexagono, octogono) preenchida com a cor do
// dono, contorno fino escuro e um pictograma branco nitido no centro. O nivel
// aparece num selo pequeno. Estados: construindo (cinza, contorno tracejado)
// e recarregando (cor apagada e anel amarelo com o progresso da recarga).
//
// Os pictogramas sao desenhos proprios deste projeto (caminhos SVG simples num
// quadro de 24x24), sob a licenca MIT do GUERRA SC; nenhuma imagem do
// OpenFront/FrontWars e usada.
import { colord } from "colord";
import { Theme } from "../../../core/configuration/Config";
import { EventBus } from "../../../core/EventBus";
import { UnitType } from "../../../core/game/Game";
import { GameUpdateType } from "../../../core/game/GameUpdates";
import { GameView, UnitView } from "../../../core/game/GameView";
import { TransformHandler } from "../TransformHandler";
import { Layer } from "./Layer";

type Shape = "circle" | "diamond" | "square" | "hexagon" | "octagon" | "shield";

interface IconDef {
  shape: Shape;
  // pictograma em coordenadas 0..24 (centro 12,12)
  glyph: string;
  // partes desenhadas so com contorno (ex.: argola da ancora)
  strokeGlyph?: string;
  // janelas vazadas (regra par-impar)
  evenOdd?: boolean;
}

const ICONS: Partial<Record<UnitType, IconDef>> = {
  // predios baixos e um alto
  [UnitType.City]: {
    shape: "circle",
    glyph:
      "M3.5 20v-9l2.6-2 2.6 2v9zM9.6 20V6.4l2.9-2.9 2.9 2.9V20zM16.4 20v-7.6h4.1V20z" +
      "M11.4 8h2.2v2h-2.2zM11.4 12h2.2v2h-2.2zM5 13h2.2v2H5zM17.4 14h2.1v2h-2.1z",
    evenOdd: true,
  },
  // picareta
  [UnitType.Factory]: {
    shape: "diamond",
    glyph:
      "M4.6 9.4C8.4 5.6 15.6 5.6 19.4 9.4l-1.5 1.4C14.9 8 9.1 8 6.1 10.8z" +
      "M10.8 7.4h2.4v11.5h-2.4z",
  },
  // ancora
  [UnitType.Port]: {
    shape: "circle",
    glyph:
      "M11 7.8h2v9.4c1.7-.3 3-1.3 3.7-2.7h-1.6l2.6-3 2.6 3h-1.5c-.9 3-3.7 5-6.8 5s-5.9-2-6.8-5H3.7l2.6-3 2.6 3H7.3c.7 1.4 2 2.4 3.7 2.7z" +
      "M8.6 9.2h6.8v1.8H8.6z",
    strokeGlyph: "M12 3.6a1.9 1.9 0 1 0 0.01 0z",
  },
  // escudo com faixa
  [UnitType.DefensePost]: {
    shape: "hexagon",
    glyph:
      "M12 4.5l6 2.2v4.6c0 3.7-2.5 6.4-6 7.7-3.5-1.3-6-4-6-7.7V6.7z" +
      "M12 7v10.6c2.3-1.1 3.9-3.2 3.9-6V8.4z",
  },
  // foguete de pe
  [UnitType.MissileSilo]: {
    shape: "square",
    glyph:
      "M12 3.8c2.1 1.9 3.1 4.4 3.1 7.4v5.3H8.9v-5.3c0-3 1-5.5 3.1-7.4z" +
      "M8.9 12.5l-2.6 3v3.2h2.6zM15.1 12.5l2.6 3v3.2h-2.6z" +
      "M10.4 17.4h3.2l-.6 2.6h-2z",
  },
  // cupula sobre um missil (intercepta misseis)
  [UnitType.SAMLauncher]: {
    shape: "octagon",
    glyph:
      "M12 9.2c1.6 1.4 2.4 3.2 2.4 5.5V19H9.6v-4.3c0-2.3.8-4.1 2.4-5.5z" +
      "M9.6 15.6l-2 2.2V20h2zM14.4 15.6l2 2.2V20h-2z",
    strokeGlyph: "M3.6 12.4a8.4 8.4 0 0 1 16.8 0",
  },
  // mira (derruba avioes e drones)
  [UnitType.AntiAir]: {
    shape: "octagon",
    glyph:
      "M11 3.8h2v4.4h-2zM11 15.8h2v4.4h-2zM3.8 11h4.4v2H3.8zM15.8 11h4.4v2h-4.4z" +
      "M12 10.2a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6z",
    strokeGlyph: "M12 6.6a5.4 5.4 0 1 1 0 10.8a5.4 5.4 0 1 1 0-10.8z",
  },
  // aviao visto de cima
  [UnitType.Airport]: {
    shape: "shield",
    glyph:
      "M11 3.5h2l.8 5.7 6.2 3.3v1.8l-6.2-1.6-.4 4 2 1.6v1.4L12 19l-3.4.7v-1.4l2-1.6-.4-4-6.2 1.6v-1.8l6.2-3.3z",
  },
};

const CONSTRUCTION_FILL = colord({ r: 120, g: 120, b: 120 });
const RELOAD_RING = "#ffc61a";

interface Entry {
  unit: UnitView;
}

export class StructureLayer implements Layer {
  private theme: Theme;
  private units = new Map<number, Entry>();
  private sprites = new Map<string, HTMLCanvasElement>();
  private glyphPaths = new Map<UnitType, { fill: Path2D; stroke?: Path2D }>();

  constructor(
    private game: GameView,
    private eventBus: EventBus,
    private transform: TransformHandler,
  ) {
    this.theme = game.config().theme();
  }

  shouldTransform(): boolean {
    return false;
  }

  init() {
    this.redraw();
  }

  redraw() {
    this.theme = this.game.config().theme();
    this.sprites.clear();
    this.units.clear();
    for (const u of this.game.units()) this.track(u);
  }

  tick() {
    const updates = this.game.updatesSinceLastTick();
    if (!updates) return;
    for (const u of updates[GameUpdateType.Unit]) {
      const unit = this.game.unit(u.id);
      if (unit) this.track(unit);
      else this.units.delete(u.id);
    }
  }

  private static iconType(unit: UnitView): UnitType {
    return unit.constructionType() ?? unit.type();
  }

  private track(unit: UnitView) {
    if (!unit.isActive() || !(StructureLayer.iconType(unit) in ICONS)) {
      this.units.delete(unit.id());
      return;
    }
    this.units.set(unit.id(), { unit });
  }

  // lado do icone em pixels de tela, conforme o zoom
  static iconSize(scale: number): number {
    return Math.round(Math.max(10, Math.min(22, 10 + scale * 1.6)));
  }

  renderLayer(ctx: CanvasRenderingContext2D) {
    if (this.units.size === 0) return;
    const scale = this.transform.scale;
    const size = StructureLayer.iconSize(scale);
    const detailed = size >= 12;
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const half = size / 2 + 2;
    const levelSize = Math.max(7, Math.round(size * 0.48));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    // de cima para baixo: os de baixo ficam por cima
    const list: [number, number, UnitView][] = [];
    for (const { unit } of this.units.values()) {
      const t = unit.tile();
      const c = this.transform.worldToCanvas(
        this.game.x(t) + 0.5,
        this.game.y(t) + 0.5,
      );
      if (c.x < -half || c.y < -half || c.x > w + half || c.y > h + half) {
        continue;
      }
      list.push([Math.round(c.x), Math.round(c.y), unit]);
    }
    list.sort((a, b) => a[1] - b[1]);
    for (const [x, y, unit] of list) {
      const sprite = this.sprite(unit, size, detailed);
      const off = Math.floor(sprite.width / 2);
      ctx.drawImage(sprite, x - off, y - off);
      if (this.state(unit) === "reload") {
        this.drawReload(ctx, unit, x, y, size);
      }
      if (
        detailed &&
        unit.type() !== UnitType.Construction &&
        unit.level() > 1
      ) {
        this.drawLevel(
          ctx,
          unit.level(),
          x + size / 2,
          y + size / 2,
          levelSize,
        );
      }
    }
    ctx.restore();
  }

  private state(unit: UnitView): "build" | "reload" | "ok" {
    if (unit.type() === UnitType.Construction) return "build";
    const t = unit.type();
    if (
      (t === UnitType.SAMLauncher ||
        t === UnitType.AntiAir ||
        t === UnitType.MissileSilo) &&
      unit.isInCooldown()
    ) {
      return "reload";
    }
    return "ok";
  }

  private sprite(
    unit: UnitView,
    size: number,
    detailed: boolean,
  ): HTMLCanvasElement {
    const type = StructureLayer.iconType(unit);
    const state = this.state(unit);
    const owner = unit.owner();
    const key = `${type}|${state}|${owner.smallID()}|${size}|${detailed ? 1 : 0}`;
    let c = this.sprites.get(key);
    if (c) return c;
    if (this.sprites.size > 4000) this.sprites.clear();

    const base = this.theme.territoryColor(owner);
    // mais escura/saturada que o territorio; clara demais apaga o pictograma
    let fill = base.saturate(0.25).darken(0.1);
    for (let i = 0; i < 8 && fill.brightness() > 0.56; i++) {
      fill = fill.darken(0.05).saturate(0.05);
    }
    if (fill.brightness() < 0.2) fill = fill.lighten(0.08);
    let stroke: string = fill.darken(0.32).toHex();
    let dashed = false;
    if (state === "build") {
      fill = CONSTRUCTION_FILL;
      stroke = "#2b2b2b";
      dashed = true;
    } else if (state === "reload") {
      // apagado; o anel amarelo (desenhado por cima) mostra a recarga
      fill = fill.desaturate(0.6).darken(0.22);
      stroke = "#151515";
    }

    const def = ICONS[type]!;
    const pad = 2;
    const px = size + pad * 2;
    c = document.createElement("canvas");
    c.width = px;
    c.height = px;
    const g = c.getContext("2d")!;
    g.translate(pad, pad);
    // contorno de fora (1px claro/escuro) para destacar do territorio
    const outline = this.shapePath(def.shape, size);
    g.lineJoin = "round";
    g.fillStyle = fill.toRgbString();
    g.fill(outline);
    g.lineWidth = size >= 16 ? 1.5 : 1.2;
    g.strokeStyle = stroke;
    if (dashed) g.setLineDash([2.5, 1.8]);
    g.stroke(outline);
    g.setLineDash([]);

    if (detailed) {
      this.drawGlyph(g, type, def, size, state === "build" ? 0.75 : 1);
    }
    this.sprites.set(key, c);
    return c;
  }

  private shapePath(shape: Shape, s: number): Path2D {
    const p = new Path2D();
    const m = 0.5; // meia linha de contorno
    const r = s / 2 - m;
    const cx = s / 2;
    const cy = s / 2;
    const poly = (n: number, rot: number, rr: number) => {
      for (let i = 0; i < n; i++) {
        const a = rot + (i * 2 * Math.PI) / n;
        const x = cx + rr * Math.cos(a);
        const y = cy + rr * Math.sin(a);
        if (i === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.closePath();
    };
    switch (shape) {
      case "circle":
        p.arc(cx, cy, r, 0, Math.PI * 2);
        break;
      case "diamond":
        poly(4, -Math.PI / 2, r * 1.08);
        break;
      case "square": {
        const k = r * 0.9;
        const q = Math.max(1, s * 0.12);
        p.roundRect(cx - k, cy - k, 2 * k, 2 * k, q);
        break;
      }
      case "hexagon":
        poly(6, -Math.PI / 2, r * 1.02);
        break;
      case "octagon":
        poly(8, Math.PI / 8, r * 1.02);
        break;
      case "shield": {
        // escudo arredondado em baixo (aeroporto)
        const k = r * 0.92;
        p.moveTo(cx - k, cy - k);
        p.lineTo(cx + k, cy - k);
        p.lineTo(cx + k, cy + k * 0.15);
        p.quadraticCurveTo(cx + k, cy + k, cx, cy + r);
        p.quadraticCurveTo(cx - k, cy + k, cx - k, cy + k * 0.15);
        p.closePath();
        break;
      }
    }
    return p;
  }

  private drawGlyph(
    g: CanvasRenderingContext2D,
    type: UnitType,
    def: IconDef,
    size: number,
    alpha: number,
  ) {
    let paths = this.glyphPaths.get(type);
    if (!paths) {
      paths = {
        fill: new Path2D(def.glyph),
        stroke: def.strokeGlyph ? new Path2D(def.strokeGlyph) : undefined,
      };
      this.glyphPaths.set(type, paths);
    }
    // o pictograma ocupa ~70% do icone
    const k = (size * 0.9) / 24;
    const o = (size - 24 * k) / 2;
    const draw = (color: string, dx: number, dy: number) => {
      g.save();
      g.translate(o + dx, o + dy);
      g.scale(k, k);
      g.fillStyle = color;
      g.fill(paths!.fill, def.evenOdd ? "evenodd" : "nonzero");
      if (paths!.stroke) {
        g.strokeStyle = color;
        g.lineWidth = 2.4;
        g.stroke(paths!.stroke);
      }
      g.restore();
    };
    g.globalAlpha = 0.4 * alpha;
    draw("#000", 0, size >= 16 ? 1 : 0.6);
    g.globalAlpha = alpha;
    draw("#fff", 0, 0);
    g.globalAlpha = 1;
  }

  // anel de recarga: parte cheia = quanto ja recarregou
  private drawReload(
    ctx: CanvasRenderingContext2D,
    unit: UnitView,
    x: number,
    y: number,
    size: number,
  ) {
    const r = size / 2 + 1.5;
    const p = Math.max(0, Math.min(1, unit.missileReadinesss()));
    ctx.lineWidth = size >= 16 ? 2.5 : 2;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = RELOAD_RING;
    ctx.beginPath();
    ctx.arc(
      x,
      y,
      r,
      -Math.PI / 2,
      -Math.PI / 2 + Math.max(0.15, p) * Math.PI * 2,
    );
    ctx.stroke();
  }

  private drawLevel(
    ctx: CanvasRenderingContext2D,
    level: number,
    x: number,
    y: number,
    fs: number,
  ) {
    const text = String(level);
    ctx.font = `bold ${fs}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tw = Math.ceil(ctx.measureText(text).width);
    const bw = Math.max(fs, tw + 4);
    const bh = fs + 1;
    const bx = Math.round(x - bw * 0.45);
    const by = Math.round(y - bh * 0.55);
    ctx.fillStyle = "rgba(15,15,15,0.88)";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, bx + bw / 2, by + bh / 2 + 0.5);
  }
}
