# GUERRA SC

Jogo de estratégia em tempo real de conquista de território, no estilo FrontWars: território aberto em pixels, sem fronteiras de município. Há dois mapas reais: **Santa Catarina** e **Criciúma**.

**Baseado no OpenFront (MIT).** O código parte do OpenFront no commit `9866dbb` (25/03/2025), a última versão do projeto inteira sob licença MIT. Copyright original: OpenFront.io Team (e WarFront.io Team). O aviso MIT completo está em `LICENSE` e na tela **Sobre** do jogo. A auditoria de licenças, com a explicação de por que a base não é o `9d5c108`, está em [`LICENSES.md`](LICENSES.md). As fontes e o processamento dos mapas estão em [`data/MAPS.md`](data/MAPS.md).

## Requisitos

- Node 22 (testado com 22.23) e npm 10
- Para regerar os mapas e ícones: Python 3 com numpy, scipy, rasterio, shapely e Pillow
- Para o teste de fumaça: Playwright (Python) e Google Chrome

```bash
npm ci
```

## Comandos

| Objetivo                             | Comando                                                                                                        | Resultado                                                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desenvolvimento (cliente + servidor) | `npm run dev`                                                                                                  | cliente em http://localhost:9000 (webpack-dev-server, com proxy de `/api` e `/w0..` para o servidor) e servidor de jogo em :3000, com `GAME_ENV=dev`                                    |
| Só o cliente                         | `npm run start:client`                                                                                         | :9000                                                                                                                                                                                   |
| Só o servidor (dev)                  | `npm run start:server-dev`                                                                                     | :3000 (tsx, sem compilar); serve `static/`, a API de salas e o WebSocket                                                                                                                |
| **Build de produção (online)**       | `npm run build` e depois `npm start`                                                                           | cliente em `static/` (com `.br`/`.gz`), servidor em `build/server.mjs`; tudo em http://localhost:3000 (`PORT` muda a porta). Deploy no Render: [`DEPLOY.md`](DEPLOY.md)                 |
| Teste ponta a ponta online           | `python3 tools/deploy/e2e_online.py http://127.0.0.1:3000`                                                     | 3 navegadores numa sala privada (link, código, queda e reconexão) e 2 numa partida pública; mede memória/CPU do servidor                                                                |
| Pacote para upload                   | `npm run upload-pack`                                                                                          | `guerra-sc.zip` e `upload-github/parte-N` (até 95 arquivos cada, para o "Upload files" do GitHub)                                                                                       |
| **Build estático (só modo solo)**    | `npm run build-static`                                                                                         | `dist/`: arquivos estáticos, caminhos relativos, sem servidor                                                                                                                           |
| Testes                               | `npm test`                                                                                                     | Jest: testes do núcleo portados do `9d5c108` + `tests/guerra/*` (preços, níveis, mina, Antimíssil × Antiaérea, Ronaldo, Drone, Avião, rios, limite de bots)                             |
| Regerar os mapas                     | `python3 tools/maps/build_maps.py all`                                                                         | `resources/maps/*` e `data/preview/*`                                                                                                                                                   |
| Regerar ícones e sprites             | `python3 tools/make_assets.py`                                                                                 | `resources/images`                                                                                                                                                                      |
| Bandeiras das cidades e arte do menu | `python3 tools/make_flags.py` e `python3 tools/make_menu_assets.py`                                            | `resources/flags`, `src/client/data/flags.json`, `resources/images/menu`                                                                                                                |
| Teste de fumaça                      | `python3 -m http.server 8790 --directory dist &` e depois `python3 tools/smoke_test.py http://127.0.0.1:8790/` | partida solo nos dois mapas: constrói cada prédio, sobe nível, lança cada míssil, drone e avião, espera trem e navio mercante; capturas em `screenshots/` (`--map Criciuma` roda um só) |
| Testar com CSP                       | `python3 tools/serve_csp.py 8791 [--relaxed]` e depois `python3 tools/smoke_test.py http://127.0.0.1:8791/`    | serve `dist/` com CSP restritiva                                                                                                                                                        |

### Modo solo sem servidor

A partida solo roda **toda no navegador**. O `LocalServer` (`src/client/LocalServer.ts`) faz o papel do servidor: gera os turnos a cada 100 ms, e a simulação roda num Web Worker (`src/core/worker`).

No build estático (`STATIC_SOLO`):

- a configuração vem da compilação, sem `fetch('/api/env')`;
- os botões de multijogador e a lista de salas ficam escondidos;
- o roteador `/join/...` fica desligado;
- as traduções vão dentro do bundle JS; os mapas saem como arquivos separados em `dist/binary/` e são baixados com `fetch` (caminho relativo). O host do build estático não aceita `.bin`, então no build estático cada mapa sai como `binary/<nome>.<hash>.bin.txt` com o conteúdo em base64 puro ASCII (loader `tools/webpack/base64-loader.cjs`) e o carregador (`TerrainMapFileLoader.ts`) decodifica quando a URL termina em `.txt`; o build de produção (`npm run build`) continua servindo `.bin` (com `.br`/`.gz`). Nenhum `.js` leva bytes binários: alguns hosts recusam `.js` com bytes NUL/de controle. `python3 tools/check_dist_text.py dist` confere o build: falha se algum arquivo tiver extensão fora da lista aceita pelo host (texto, `.wasm`, imagens, fontes, mídia), se algum arquivo de texto tiver byte de controle ou não for UTF-8, ou se algum `.bin.txt` não for base64 válido de um mapa.

Qualquer host estático serve, inclusive num subdiretório (`publicPath: auto`). O teste de fumaça confere que **nenhuma requisição sai da origem**: não há CDN, analytics, anúncios, Discord nem telemetria.

### Iframe com CSP: estado atual (fase 3)

O `dist/index.html` **não tem script nem `<style>` inline**, e desde a fase 3 o cliente também **não usa atributos `style=`**:

- o `WinModal` não injeta mais `<style>` no `<head>` (estilos em `page.css`, classes `.gs-win*`); os outros componentes com shadow DOM usam `static styles` do lit (`adoptedStyleSheets`, permitido pela CSP);
- o `styleMap` do lit grava `style="..."` na primeira renderização (bloqueado). Foi trocado pela diretiva `cspStyle` (`src/client/utilities/CspStyle.ts`), que sempre usa `element.style.setProperty` (CSSOM, permitido);
- a barra de progresso do tutorial usa `data-w` + classes; a janela de erro usa classes.

Testado com `tools/serve_csp.py` (`default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'`): **o teste de fumaça inteiro passa sem nenhum erro no console** (menu, modais, tutorial, partidas nos dois mapas). **Não é preciso `'unsafe-inline'`.** Resta uma violação de `script-src` _relatada_ (não é erro no console nem quebra nada): uma biblioteca do bundle testa se `new Function("")` é permitido dentro de `try/catch` e segue sem ele.

O iframe precisa de `worker-src 'self'`, ou de `script-src 'self'` como fallback, para o Web Worker da simulação.

## Interface (fase 3)

- **Identidade:** preto, vermelho (`#e01010`) e branco, títulos em caixa alta com fonte pesada (`Anton`/`Impact`/`Arial Black` do sistema; nenhuma fonte é baixada), botões com cantos cortados. Logotipo e fundo (SC em pontos vermelhos com a grade de meridianos) gerados por `tools/make_menu_assets.py`. Tokens em `src/client/styles/layout/page.css` (`--gs-*`).
- **Menu** (`index.html`, `Main.ts`): barra lateral (Início, Configurações, Sobre; vira barra de baixo no celular), bandeira + nome, logotipo, cartão "Próxima partida pública" (só com servidor), Um jogador, Criar sala / Entrar em sala (só com servidor), Tutorial, Instruções.
- **Criar partida** (`components/GameSetupForm.ts`, usado por `SinglePlayerModal` e `HostLobbyModal`): mapa, modo (Todos contra todos / Times = 2 times), bots (até 150 em SC, 60 em Criciúma) e dificuldade; a última escolha fica salva. Com `?gsc_test` a partida solo liga dinheiro/tropas infinitos e construção instantânea (só para o teste de fumaça).
- **Bandeiras:** `FlagInput.ts` + `Flags.ts` (29 cidades; ver `LICENSES.md` seção 8).
- **Configurações** (`SettingsModal.ts`, também pela engrenagem dentro do jogo): idioma, modo desempenho (30 quadros/s), nomes dos lugares, mapa escuro, emojis, clique esquerdo abre o menu; aba Atalhos (`Shortcuts.ts`). Sem som.
- **Instruções** (`HelpModal.ts`): regras, construções e armas com preços/efeitos de `DefaultConfig`, atalhos. Textos em `resources/lang/pt-BR.json` (`instructions.*`).
- **Tutorial** (`TutorialOverlay.ts`): partida em Criciúma (12 bots, sem nações, tudo grátis, construção instantânea) com 14 passos que avançam sozinhos quando o jogador faz a ação.
- **Mapa:** `PlaceLabelLayer.ts` desenha os nomes de `places` conforme o zoom, sem sobrepor e sem repetir o nome de quem está vivo no mapa; a água fora da região (`TerrainType.Lake`) aparece cinza com hachura nos temas (`PastelTheme*.ts`).
- **Ícones das construções** (`StructureLayer.ts`): desenhados na tela, não no mapa: pequenos (10 a 22 px conforme o zoom), sólidos, com a cor do dono um pouco mais escura, contorno fino e pictograma branco próprio (cidade, picareta, âncora, escudo, foguete, cúpula antimíssil, mira antiaérea, avião). Nível num selo no canto; construindo = cinza com contorno tracejado; recarregando = cor apagada com anel amarelo de progresso. Capturas: `python3 tools/icon_shots.py` (grava `screenshots/icons-*.png`).
- **HUD:** mesmos componentes da fase 2, recoloridos (CSS em `page.css` e `static styles`); tela de vitória/derrota nova (`WinModal.ts`).

## Regras e unidades (fase 2)

O motor é o do OpenFront `9d5c108` (o mesmo do FrontWars), portado de `src/core` (MIT; ver `LICENSES.md`), com as mudanças do GUERRA SC. Preços em reais. Armas e navios custam como no FrontWars; **as construções começam mais baratas**: sendo normal(n) o preço FrontWars da n-ésima unidade/nível (n = 0 a primeira), a 1ª custa normal(0)/4, a 2ª normal(0)/2 e a partir da 3ª normal(n−2). Conta unidades + níveis (Mina e Porto juntos); a barra de construção mostra sempre o próximo preço (`structureCostWrapper` em `DefaultConfig.ts`).

| Item            | Tecla | Preço                                                                  | Efeito                                                     |
| --------------- | ----- | ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| Cidade          | 1     | R$ 31,25 mil → 62,5 mil → 125 mil → 250 mil → 500 mil → R$ 1 mi (teto) | +250 mil de população máxima por nível                     |
| Mina de carvão  | 2     | igual à Cidade, contando junto com o Porto                             | gera trens; trem que para nela rende dinheiro              |
| Porto           | 3     | idem                                                                   | navios mercantes; barcos no mar e nos rios                 |
| Defesa          | 4     | R$ 12,5 → 25 → 50 → 100 → 150 → 200 → 250 mil                          | raio 30: 5× tropas e 3× tempo para conquistar              |
| Base de mísseis | 5     | R$ 250 mil → 500 mil → R$ 1 mi                                         | nível = mísseis/drones simultâneos; recarga 7,5 s          |
| Antimíssil      | 6     | R$ 375 mil → 750 mil → 1,5 mi → R$ 3 mi                                | intercepta os mísseis Fabio, Isac (ogivas) e Ronaldo       |
| Antiaérea       | Z     | R$ 281,25 mil → 562,5 mil → 1,125 mi → R$ 2,25 mi                      | derruba aviões e drones                                    |
| Aeroporto       | X     | R$ 250 mil → 500 mil → R$ 1 mi                                         | nível = aviões simultâneos                                 |
| Navio de guerra | 7     | R$ 250 mil, +250 mil, até R$ 1 mi                                      | como no FrontWars                                          |
| Míssil Fabio    | 8     | R$ 750 mil                                                             | cratera: raio 12 tudo, até 30 metade                       |
| Míssil Ronaldo  | 9     | R$ 1,5 mi                                                              | nuvem de veneno permanente (raio 30): ninguém constrói     |
| Míssil Isac     | 0     | R$ 35 mi                                                               | várias ogivas espalhadas                                   |
| Drone           | V     | R$ 400 mil                                                             | −1 nível na maior construção inimiga num raio de 20        |
| Avião           | B     | grátis                                                                 | leva 1/5 das tropas por cima de tudo e desembarca atacando |

Barra de construção embaixo (tela larga): clique num item ou aperte a tecla e depois clique no mapa (Esc cancela). Clicar com o item escolhido em cima de uma construção igual sobe o nível. Botão direito abre o menu radial (construir/alvo, info, barco, avião). A proporção de ataque passou para **T** (−10 %) e **Y** (+10 %). Rios: ver `data/MAPS.md`.

## Estrutura do código (para as próximas fases)

| Área                                                | Onde                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras, custos, economia, tropas, ataque            | `src/core/configuration/DefaultConfig.ts` (`unitInfo()`, que tem os custos de cada `UnitType`, `attackLogic`, `maxPopulation`, `goldAdditionRate`, `tradeShipGold` etc.), `DevConfig.ts` e `Config.ts` (interface)                                                                                                                              |
| Tipos de unidade e enums                            | `src/core/game/Game.ts` (`UnitType`, `GameMapType`, `PlayerType`, `Difficulty`)                                                                                                                                                                                                                                                                 |
| Execuções (ações e IA)                              | `src/core/execution/*` (ataque, barcos, cidade, porto, silo, SAM, navios, nações = `FakeHumanExecution`, bots = `BotExecution`/`BotSpawner`)                                                                                                                                                                                                    |
| Estado do jogo                                      | `src/core/game/GameImpl.ts`, `PlayerImpl.ts`, `UnitImpl.ts`, `GameMap.ts` (bits do terreno)                                                                                                                                                                                                                                                     |
| Simulação no worker                                 | `src/core/GameRunner.ts`, `src/core/worker/*`                                                                                                                                                                                                                                                                                                   |
| Esquemas das mensagens e da configuração da partida | `src/core/Schemas.ts`                                                                                                                                                                                                                                                                                                                           |
| Menu principal                                      | `src/client/index.html`, `Main.ts`, `I18n.ts`, `AboutModal.ts`, `SinglePlayerModal.ts`, `HostLobbyModal.ts`, `JoinPrivateLobbyModal.ts`, `PublicLobby.ts`, `UsernameInput.ts`, `FlagInput.ts`, `components/*`                                                                                                                                   |
| Interface dentro do jogo                            | `src/client/graphics/layers/*` (`BuildMenu`, `ControlPanel`, `Leaderboard`, `PlayerPanel`, `RadialMenu`, `NameLayer`, `StructureLayer`, `UnitLayer`, `TerrainLayer`, `WinModal`)                                                                                                                                                                |
| Cores e fonte                                       | `src/core/configuration/PastelTheme*.ts`                                                                                                                                                                                                                                                                                                        |
| Traduções                                           | `resources/lang/pt-BR.json` (padrão) e `en.json`; uso via `translateText()` (`src/client/Utils.ts`)                                                                                                                                                                                                                                             |
| Lobby e partida em rede (cliente)                   | `src/client/ClientGameRunner.ts`, `Transport.ts`                                                                                                                                                                                                                                                                                                |
| Servidor                                            | `src/server/Server.ts` (um processo, uma porta: site estático, API `/api/*` e `/wN/api/*`, WebSocket, rodízio da partida pública, `/healthz`), `GameServer.ts` (uma sala: turnos, reconexão), `GameManager.ts` (salas), `Limits.ts` (limites por variáveis de ambiente), `StaticFiles.ts`, `Archive.ts` (registro local, desligado em produção) |
| Mapas                                               | `resources/maps/*`, `tools/maps/build_maps.py`, `src/core/game/TerrainMapLoader.ts` / `TerrainMapFileLoader.ts`                                                                                                                                                                                                                                 |
| Deploy (fase 4)                                     | `render.yaml` (Blueprint do Render), `Dockerfile`, `tools/deploy/*`, guia em `DEPLOY.md`                                                                                                                                                                                                                                                        |

## Créditos

- Código-base: **OpenFront** (MIT), © 2025 OpenFront.io Team; derivado do WarFront.io, © 2024 WarFront.io Team.
- Dados dos mapas: IBGE (malhas 2022, Censo 2022), ANA (BHO 2017), ANADEM (ANA e IPH/UFRGS), Copernicus DEM © DLR/Airbus.
- Ícones, bandeiras, sprites e tradução pt-BR: deste projeto (MIT).
