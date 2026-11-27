// GUERRA SC: tela "Sobre" com o aviso de copyright MIT (obrigatorio pela
// licenca) e as fontes dos dados dos mapas.
import { LitElement, html } from "lit";
import { customElement, query } from "lit/decorators.js";
import "./components/baseComponents/Modal";

@customElement("about-modal")
export class AboutModal extends LitElement {
  @query("o-modal") private modalEl!: HTMLElement & {
    open: () => void;
    close: () => void;
  };

  createRenderRoot() {
    return this; // light DOM (usa o CSS global)
  }

  render() {
    return html`
      <o-modal title="Sobre" translationKey="about.title">
        <div class="about-content">
          <h3>GUERRA SC</h3>
          <p>
            Jogo de estratégia de território em Santa Catarina. Baseado no
            OpenFront (MIT) — código do OpenFront até o commit 9866dbb
            (25/03/2025), a última versão inteiramente sob licença MIT.
          </p>
          <h4>Licença do código (MIT)</h4>
          <pre class="about-license">
MIT License

Portions Copyright (c) 2024 WarFront.io Team
Copyright (c) 2025 OpenFront.io Team
Copyright (c) 2026 GUERRA SC (modificações)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.</pre
          >
          <h4>Dados dos mapas</h4>
          <ul>
            <li>
              Limites municipais e bairros: IBGE (Malha Municipal 2022, Censo
              2022), via pacote geobr (Ipea).
            </li>
            <li>
              Relevo: ANADEM v1 (ANA e IPH/UFRGS; Laipelt et al., 2024),
              derivado do Copernicus DEM © DLR/Airbus.
            </li>
            <li>Rios: Base Hidrográfica Ottocodificada 2017 (ANA).</li>
          </ul>
          <p>
            Ícones, bandeiras e sprites: desenhos próprios do projeto (MIT).
          </p>
        </div>
      </o-modal>
    `;
  }

  public open() {
    this.modalEl?.open();
  }

  public close() {
    this.modalEl?.close();
  }
}
