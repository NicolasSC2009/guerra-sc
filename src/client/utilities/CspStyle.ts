// GUERRA SC (fase 3): estilos dinamicos compativeis com CSP sem
// 'unsafe-inline'. O styleMap do lit grava o atributo style="..." na primeira
// renderizacao (bloqueado por style-src 'self'); esta diretiva sempre usa o
// CSSOM (element.style.setProperty), que a CSP permite.
// Uso: <div ${cspStyle({ width: "10%" })}></div> (nomes em kebab-case).
import { noChange } from "lit";
import {
  Directive,
  directive,
  ElementPart,
  PartInfo,
  PartType,
} from "lit/directive.js";

class CspStyleDirective extends Directive {
  private prev = new Set<string>();

  constructor(partInfo: PartInfo) {
    super(partInfo);
    if (partInfo.type !== PartType.ELEMENT) {
      throw new Error("cspStyle deve ser usado como diretiva de elemento");
    }
  }

  render(_styles: Record<string, string | undefined>) {
    return noChange;
  }

  update(part: ElementPart, [styles]: [Record<string, string | undefined>]) {
    const el = part.element as HTMLElement;
    for (const k of this.prev) {
      if (styles[k] === undefined) el.style.removeProperty(k);
    }
    this.prev.clear();
    for (const [k, v] of Object.entries(styles)) {
      if (v === undefined) continue;
      el.style.setProperty(k, v);
      this.prev.add(k);
    }
    return noChange;
  }
}

export const cspStyle = directive(CspStyleDirective);
