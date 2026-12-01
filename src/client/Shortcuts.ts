// GUERRA SC (fase 3): lista dos atalhos de teclado (Configuracoes e
// Instrucoes). As teclas da barra de construcao vem do UnitCatalog.
import { html, TemplateResult } from "lit";
import { CATALOG } from "./graphics/UnitCatalog";
import { translateText } from "./Utils";

export const GENERAL_SHORTCUTS: { keys: string[]; action: string }[] = [
  { keys: ["W", "A", "S", "D"], action: "shortcuts.move" },
  { keys: ["Q", "E"], action: "shortcuts.zoom" },
  { keys: ["Roda do mouse"], action: "shortcuts.zoom" },
  { keys: ["C"], action: "shortcuts.center" },
  { keys: ["T", "Y"], action: "shortcuts.ratio" },
  { keys: ["Espaço"], action: "shortcuts.terrain" },
  { keys: ["Esc"], action: "shortcuts.cancel" },
  { keys: ["Shift", "+ roda"], action: "shortcuts.ratio" },
  { keys: ["Ctrl", "+ clique"], action: "shortcuts.ctrl_click" },
  { keys: ["Botão direito"], action: "shortcuts.right_click" },
  { keys: ["Alt", "R"], action: "shortcuts.refresh" },
];

export function kbd(keys: string[]): TemplateResult {
  return html`${keys.map(
    (k, i) =>
      html`${i > 0 ? " " : ""}<span class="gs-kbd"
          >${k === "Espaço" ? translateText("shortcuts.space") : k}</span
        >`,
  )}`;
}

export function shortcutsTable(): TemplateResult {
  return html`
    <table class="gs-table">
      <thead>
        <tr>
          <th>${translateText("shortcuts.key")}</th>
          <th>${translateText("shortcuts.action")}</th>
        </tr>
      </thead>
      <tbody>
        ${GENERAL_SHORTCUTS.map(
          (s) =>
            html`<tr>
              <td class="gs-nowrap">${kbd(s.keys)}</td>
              <td>${translateText(s.action)}</td>
            </tr>`,
        )}
        ${CATALOG.filter((c) => c.hotkeyLabel).map(
          (c) =>
            html`<tr>
              <td class="gs-nowrap">${kbd([c.hotkeyLabel!])}</td>
              <td>
                ${translateText("shortcuts.build", {
                  item: translateText(c.nameKey),
                })}
              </td>
            </tr>`,
        )}
      </tbody>
    </table>
  `;
}
