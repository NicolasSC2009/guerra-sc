// GUERRA SC: tela "Sobre" com o aviso de copyright MIT (obrigatorio pela
// licenca) e as fontes dos dados dos mapas.
import { LitElement, html } from "lit";
import { customElement, query } from "lit/decorators.js";
import "./components/baseComponents/Modal";
import { FLAGS, flagUrl } from "./Flags";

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
      <o-modal title="Sobre" wide>
        <div class="gs-doc">
          <h3>GUERRA SC</h3>
          <p>
            Jogo de estratégia de território em Santa Catarina e Criciúma.
            Baseado no OpenFront (MIT): o cliente vem do commit 9866dbb
            (25/03/2025), a última versão inteiramente sob licença MIT, e o
            núcleo das regras vem de src/core do commit 9d5c108 (MIT naquele
            commit). Não usa nenhum código de cliente GPL nem a marca, o
            logotipo ou as imagens do OpenFront ou do FrontWars.
          </p>
          <h3>Licença do código (MIT)</h3>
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
          <h3>Dados dos mapas</h3>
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
          <h3>Bandeiras das cidades</h3>
          <p>
            Bandeiras municipais de Santa Catarina obtidas do repositório
            <a
              href="https://github.com/StrategicProjects/flags-brasil"
              target="_blank"
              rel="noopener"
              >StrategicProjects/flags-brasil</a
            >
            (arquivos do Wikimedia Commons), reduzidas para 64×43 px. Salvo
            indicação abaixo, estão em domínio público segundo o repositório de
            origem.
          </p>
          <ul>
            <li>
              <b>Blumenau</b> — por Josedar (conversão para SVG), licença
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener"
                >CC BY-SA 4.0</a
              >;
              <a
                href="https://commons.wikimedia.org/wiki/File:Flag_of_Blumenau.svg"
                target="_blank"
                rel="noopener"
                >original</a
              >. A versão reduzida usada no jogo é distribuída sob a mesma
              licença.
            </li>
            <li>
              <b>Chapecó</b> — por Josedar (conversão da bandeira; desenho
              original de Lauro Sant'Anna e Homero M. Franco, Prefeitura de
              Chapecó), licença
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener"
                >CC BY-SA 4.0</a
              >;
              <a
                href="https://commons.wikimedia.org/wiki/File:Bandeira_de_chapeco.svg"
                target="_blank"
                rel="noopener"
                >original</a
              >. A versão reduzida usada no jogo é distribuída sob a mesma
              licença.
            </li>
            <li><b>São José</b> — por Sjofrk, CC0 (domínio público).</li>
            <li>
              <b>Florianópolis</b> — o autor do desenho avisa que ele pode não
              ser 100% exato.
            </li>
          </ul>
          <details>
            <summary>Lista completa (${FLAGS.length} bandeiras)</summary>
            <table class="gs-table">
              <tbody>
                ${FLAGS.map(
                  (f) =>
                    html`<tr>
                      <td class="gs-nowrap">
                        <img class="gs-icon" src=${flagUrl(f.code)} alt="" />
                        ${f.name}
                      </td>
                      <td>${f.license ?? ""}</td>
                      <td>${f.author ?? ""}</td>
                    </tr>`,
                )}
              </tbody>
            </table>
          </details>
          <h3>Arte</h3>
          <p>
            Logotipo, fundo do menu, ícones e sprites: desenhos próprios do
            projeto (MIT). As letras do logotipo foram desenhadas a partir da
            fonte Anton (SIL Open Font License); o jogo não baixa nem embute
            fontes.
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
