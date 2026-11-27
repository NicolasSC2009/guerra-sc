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

| Objetivo                             | Comando                                                                                                        | Resultado                                                                                                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desenvolvimento (cliente + servidor) | `npm run dev`                                                                                                  | cliente em http://localhost:9000 (webpack-dev-server, com proxy de `/api`, `/socket` e `/w0..` para o servidor) e servidor de jogo em :3000 (mestre) e :3001+ (workers), com `GAME_ENV=dev` |
| Só o cliente                         | `npm run start:client`                                                                                         | :9000                                                                                                                                                                                       |
| Só o servidor (dev)                  | `npm run start:server-dev`                                                                                     | :3000; serve `static/` e a API de salas                                                                                                                                                     |
| Build do cliente para o servidor     | `npm run build-prod`                                                                                           | `static/`; depois `npm run start:server` (ou `GAME_ENV=dev npm run start:server`) serve tudo em :3000                                                                                       |
| **Build estático (só modo solo)**    | `npm run build-static`                                                                                         | `dist/`: arquivos estáticos, caminhos relativos, sem servidor                                                                                                                               |
| Testes do OpenFront                  | `npm test`                                                                                                     | Jest (3 suítes)                                                                                                                                                                             |
| Regerar os mapas                     | `python3 tools/maps/build_maps.py all`                                                                         | `resources/maps/*` e `data/preview/*`                                                                                                                                                       |
| Regerar ícones, sprites e bandeiras  | `python3 tools/make_assets.py`                                                                                 | `resources/images`, `resources/flags`, `src/client/data/countries.json`                                                                                                                     |
| Teste de fumaça                      | `python3 -m http.server 8790 --directory dist &` e depois `python3 tools/smoke_test.py http://127.0.0.1:8790/` | partida solo nos dois mapas, capturas em `screenshots/`                                                                                                                                     |
| Testar com CSP                       | `python3 tools/serve_csp.py 8791 [--relaxed]` e depois `python3 tools/smoke_test.py http://127.0.0.1:8791/`    | serve `dist/` com CSP restritiva                                                                                                                                                            |

### Modo solo sem servidor

A partida solo roda **toda no navegador**. O `LocalServer` (`src/client/LocalServer.ts`) faz o papel do servidor: gera os turnos a cada 100 ms, e a simulação roda num Web Worker (`src/core/worker`).

No build estático (`STATIC_SOLO`):

- a configuração vem da compilação, sem `fetch('/api/env')`;
- os botões de multijogador e a lista de salas ficam escondidos;
- o roteador `/join/...` fica desligado;
- os mapas e as traduções vão dentro do bundle JS.

Qualquer host estático serve, inclusive num subdiretório (`publicPath: auto`). O teste de fumaça confere que **nenhuma requisição sai da origem**: não há CDN, analytics, anúncios, Discord nem telemetria.

### Iframe com CSP: estado atual

O `dist/index.html` **não tem script nem `<style>` inline**: os scripts inline do original foram para `src/client/I18n.ts` e `Main.ts`, e o CSS foi para `src/client/styles/layout/page.css`, extraído em `css/*.css` pelo `mini-css-extract-plugin`. Não há `eval`.

O webpack runtime tem um `new Function("return this")`, que só roda como fallback e não foi bloqueado no teste.

Testado com `tools/serve_csp.py`:

- `default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'`: **o jogo funciona** (spawn, expansão, bots). O console mostra violações de **estilo inline**: atributos `style="..."` em templates lit e o `<style>` que o `WinModal` injeta no `<head>`. Alguns detalhes visuais se perdem.
- Com `style-src 'self' 'unsafe-inline'` (`--relaxed`): **zero erros**.

Para tirar o `'unsafe-inline'` de `style-src`, a fase de interface precisa:

1. trocar o `<style>` injetado em `src/client/graphics/layers/WinModal.ts` pelo `static styles` do lit (`adoptedStyleSheets`);
2. trocar os atributos `style="..."` / `style=${...}` dos componentes lit (`HelpModal`, `SinglePlayerModal`, `HostLobbyModal`, `PlayerPanel`, `NameLayer`, `ClientGameRunner` e outros) por classes CSS ou pela `styleMap` do lit (que usa CSSOM e não é bloqueada).

Atribuições `element.style.x = ...` por JS são permitidas pela CSP.

O iframe precisa de `worker-src 'self'`, ou de `script-src 'self'` como fallback, para o Web Worker da simulação.

## Estrutura do código (para as próximas fases)

| Área                                                | Onde                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regras, custos, economia, tropas, ataque            | `src/core/configuration/DefaultConfig.ts` (`unitInfo()`, que tem os custos de cada `UnitType`, `attackLogic`, `maxPopulation`, `goldAdditionRate`, `tradeShipGold` etc.), `DevConfig.ts` e `Config.ts` (interface)                                                                                              |
| Tipos de unidade e enums                            | `src/core/game/Game.ts` (`UnitType`, `GameMapType`, `PlayerType`, `Difficulty`)                                                                                                                                                                                                                                 |
| Execuções (ações e IA)                              | `src/core/execution/*` (ataque, barcos, cidade, porto, silo, SAM, navios, nações = `FakeHumanExecution`, bots = `BotExecution`/`BotSpawner`)                                                                                                                                                                    |
| Estado do jogo                                      | `src/core/game/GameImpl.ts`, `PlayerImpl.ts`, `UnitImpl.ts`, `GameMap.ts` (bits do terreno)                                                                                                                                                                                                                     |
| Simulação no worker                                 | `src/core/GameRunner.ts`, `src/core/worker/*`                                                                                                                                                                                                                                                                   |
| Esquemas das mensagens e da configuração da partida | `src/core/Schemas.ts`                                                                                                                                                                                                                                                                                           |
| Menu principal                                      | `src/client/index.html`, `Main.ts`, `I18n.ts`, `AboutModal.ts`, `SinglePlayerModal.ts`, `HostLobbyModal.ts`, `JoinPrivateLobbyModal.ts`, `PublicLobby.ts`, `UsernameInput.ts`, `FlagInput.ts`, `components/*`                                                                                                   |
| Interface dentro do jogo                            | `src/client/graphics/layers/*` (`BuildMenu`, `ControlPanel`, `Leaderboard`, `PlayerPanel`, `RadialMenu`, `NameLayer`, `StructureLayer`, `UnitLayer`, `TerrainLayer`, `WinModal`)                                                                                                                                |
| Cores e fonte                                       | `src/core/configuration/PastelTheme*.ts`                                                                                                                                                                                                                                                                        |
| Traduções                                           | `resources/lang/pt-BR.json` (padrão) e `en.json`; uso via `translateText()` (`src/client/Utils.ts`)                                                                                                                                                                                                             |
| Lobby e partida em rede (cliente)                   | `src/client/ClientGameRunner.ts`, `Transport.ts`                                                                                                                                                                                                                                                                |
| Servidor                                            | `src/server/Server.ts` (cluster), `Master.ts` (API `/api/env`, `/api/public_lobbies`, rodízio de mapas, porta 3000), `Worker.ts` (salas, WebSocket, portas 3001+), `GameServer.ts`, `GameManager.ts`, `Archive.ts` (registro local em `./game-archive`; `GAME_ARCHIVE_DIR=""` desliga), `Gatekeeper.ts` (no-op) |
| Mapas                                               | `resources/maps/*`, `tools/maps/build_maps.py`, `src/core/game/TerrainMapLoader.ts` / `TerrainMapFileLoader.ts`                                                                                                                                                                                                 |
| Deploy herdado (rever na fase 4)                    | `Dockerfile`, `nginx.conf`, `supervisord.conf`                                                                                                                                                                                                                                                                  |

## Créditos

- Código-base: **OpenFront** (MIT), © 2025 OpenFront.io Team; derivado do WarFront.io, © 2024 WarFront.io Team.
- Dados dos mapas: IBGE (malhas 2022, Censo 2022), ANA (BHO 2017), ANADEM (ANA e IPH/UFRGS), Copernicus DEM © DLR/Airbus.
- Ícones, bandeiras, sprites e tradução pt-BR: deste projeto (MIT).
