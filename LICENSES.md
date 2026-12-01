# Licenças do GUERRA SC

Auditoria feita em 27/11/2026 sobre o repositório `openfrontio/OpenFrontIO`, clonado inteiro (5.376 commits). A cópia completa, com todo o histórico, ficou fora do projeto, em `/home/claude/research/openfront-full.git`, só para consulta.

## 1. Versão-base: commit `9866dbb` (25/03/2025), não `9d5c108`

O OpenFront trocou de licença várias vezes. A linha do tempo está no `LICENSING.md` do HEAD (`5066ddc`) e confere com os arquivos de cada commit:

| Período                 | Commits                                                                             | Licença                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| até 25/03/2025          | até **`9866dbb`** ("Added map Pangaea (#320)")                                      | **MIT no projeto inteiro**                                                                                                                  |
| 25/03/2025 a 04/09/2025 | de `25d5cc3` ("Update client code to GPL", filho direto de `9866dbb`) até `9d5c108` | `src/client/` em **GPL v3**; o resto em MIT. Em `9d5c108`, `map-generator/` (trazido de outro repositório em `8bb3e64`) está em **AGPL v3** |
| depois de 04/09/2025    |                                                                                     | código em AGPL v3; recursos em CC BY-SA 4.0; `proprietary/` com todos os direitos reservados                                                |

Conferido com `git show 9d5c108:LICENSE`, `git show 9d5c108:src/client/LICENSE-GPL.txt` e `git show 9d5c108:map-generator/LICENSE`. **O commit `9d5c108` não é MIT por inteiro.** Por isso a página "about" do FrontWars diz que usa os "dois commits MIT" `9866dbb` e `9d5c108`, e que o segundo "não fornece código de cliente": o cliente do FrontWars vem de `9866dbb`.

**Escolha:** o projeto parte de **`9866dbb`**, a última versão em que todo o código, inclusive o cliente, está sob MIT. Tomar `9d5c108` inteiro traria um cliente GPL v3 e um gerador de mapas AGPL v3.

Consequência para a fase 2: os preços aprovados (iguais a `9d5c108`) e as mecânicas novas (fábrica, trens etc.) estão em `src/core/` de `9d5c108`, e essa pasta é **MIT** naquele commit. Dá para portá-los (`git show 9d5c108:src/core/...` no clone de referência), com atenção a dois pontos:

- não copiar nada de `src/client/` posterior a `9866dbb` (é GPL);
- não copiar nada de `map-generator/` (é AGPL).

A interface dessas mecânicas tem de ser escrita do zero. Os preços que já existem em `9866dbb` (`src/core/configuration/DefaultConfig.ts`) estão quase todos iguais; veja a seção 1.2 de `research/frontwars_regras.md`.

### Histórico git do projeto

O repositório `/home/claude/guerra-sc-front` começa num commit **órfão** com o código de `9866dbb` já limpo; o histórico do upstream não foi trazido. O histórico antigo continha recursos que removemos (por exemplo, o SDK do Steamworks em `electron/steam/` e as imagens), e assim nada disso é redistribuído junto com o `.git`. A origem fica registrada na mensagem do primeiro commit e neste arquivo.

## 2. Código mantido (MIT)

Todo o código de `src/`, `tests/`, os arquivos de configuração e `src/scripts/` (o gerador de mapas original, em TypeScript, MIT em `9866dbb`) estão sob MIT. Os avisos de copyright foram mantidos:

- `LICENSE`: aviso MIT original ("Copyright (c) 2025 OpenFront.io Team"), mais uma linha nossa para as modificações. O `LICENSE` de `9d5c108` acrescenta "Portions Copyright (c) 2024 WarFront.io Team"; o aviso também aparece na tela Sobre;
- tela **Sobre** (`src/client/AboutModal.ts`, botão "Sobre" no rodapé): texto MIT completo e o crédito "Baseado no OpenFront (MIT)";
- `README.md`: crédito e link para esta auditoria.

## 3. Removido do projeto

| Item                                                                                                                                                                                    | Motivo                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `resources/images/**`: 70 ícones/PNGs, logotipos `OpenFrontLogo*`, `EuropeBackground`, `TerrainMapFrontPage`, sprites de construções `buildings/**`, capturas de tela `helpModal/*.png` | marca OpenFront; procedência das imagens não documentada (alguns podem vir de pacotes de ícones de terceiros); o pedido era substituir por recursos próprios |
| `resources/flags/**` (355 bandeiras de países, estados dos EUA e reinos medievais)                                                                                                      | bandeiras de terceiros, sem licença declarada no repositório                                                                                                 |
| `resources/fonts/overpass*.woff`                                                                                                                                                        | fonte Overpass (OFL/LGPL, não MIT); o jogo passou a usar fontes do sistema (`system-ui`, Segoe UI, Roboto, Arial)                                            |
| `resources/icons/` (`discord.svg`, `icon512_*.png`) e `resources/manifest.json`                                                                                                         | marca Discord/OpenFront (PWA)                                                                                                                                |
| `resources/maps/**` (15 mapas: World, Europe etc.)                                                                                                                                      | o pedido era deixar só os 2 mapas; os mapas de terceiros também dependem de dados com licença própria (Natural Earth, OSM/ODbL etc.)                         |
| `resources/lang/{bg,fr,ja,nl}.json`                                                                                                                                                     | traduções que não usamos; `en.json` foi mantido (texto MIT do projeto) e editado                                                                             |
| `resources/ads.txt`, `src/client/GoogleAdElement.ts`, os anúncios no `WinModal`                                                                                                         | anúncios (Google AdSense)                                                                                                                                    |
| scripts de Google Tag Manager/gtag e Cloudflare Insights no `index.html`                                                                                                                | analytics                                                                                                                                                    |
| link para o Discord (menu, tela de vitória, mensagem de erro), links para YouTube/wiki, `src/server/DiscordBot.ts`, `discordRedirectURI`                                                | serviços externos/login                                                                                                                                      |
| twemoji via CDN jsDelivr (`src/core/Util.ts`)                                                                                                                                           | requisição externa                                                                                                                                           |
| `navigator.sendBeacon(/api/archive_singleplayer_game)` no `LocalServer` e o endpoint no servidor                                                                                        | telemetria da partida solo                                                                                                                                   |
| `src/server/Archive.ts` (upload para Cloudflare R2/S3) e as chaves R2 em `Config`                                                                                                       | nuvem/analytics; trocado por arquivamento **local** em disco (`GAME_ARCHIVE_DIR`, padrão `./game-archive`)                                                   |
| `src/server/db/` (Postgres, sem uso) e o submódulo privado `src/server/gatekeeper`                                                                                                      | código morto ou privado (o servidor já usa o `NoOpGatekeeper` quando o submódulo não existe)                                                                 |
| `electron/` (inclui `steam/redistributable_bin` e cabeçalhos do Steamworks SDK)                                                                                                         | SDK proprietário da Valve                                                                                                                                    |
| `deploy.sh`, `upload.sh`, `update.sh`, `setup.sh`, `example.env`                                                                                                                        | infraestrutura do OpenFront (AWS/Hetzner/R2)                                                                                                                 |
| dependências `@aws-sdk/*`, `@google-cloud/secret-manager`, `googleapis`, `google-auth-library`, `discord.js`, `pg`, `twemoji`                                                           | sem uso após as remoções                                                                                                                                     |

## 4. Recursos próprios que entraram no lugar (MIT, deste projeto)

- `tools/make_assets.py` gera **todos** os gráficos com formas geométricas simples desenhadas para este projeto. Os nomes dos arquivos foram mantidos para não mexer nos imports. São gerados:
  - 34 ícones SVG em `resources/images/*.svg` (espada, escudo, cidade, âncora, barco, navio, silo, SAM, bomba, MIRV, aliança, traidor, alvo, embargo, doação, emoji, construir, info, X, coroa, desabilitado, moeda, interrogação);
  - `Favicon.svg`;
  - 6 sprites 16×16 de construções (`resources/images/buildings/*.png`; máscaras alfa que o jogo pinta com a cor do dono);
  - `RandomMap.png`;
  - (fase 2) 14 bandeiras geométricas; **na fase 3 foram trocadas pelas bandeiras das cidades** (ver seção 8). `xx.svg` ("sem bandeira") continua sendo deste projeto.
- Mapas `resources/maps/SantaCatarina.*` e `Criciuma.*`, gerados por `tools/maps/build_maps.py` (ver `data/MAPS.md`). Os dados de origem são públicos (IBGE, ANA, ANADEM/Copernicus) e são citados na tela Sobre e no `MAPS.md`.
- Tradução `resources/lang/pt-BR.json` (idioma padrão), escrita para este projeto.
- Fundo do menu (fase 3): `resources/images/menu/bg-sc.png` (silhueta de SC em pontos, gerada do próprio mapa) e logotipo `resources/images/menu/logo.png`, gerados por `tools/make_menu_assets.py`. As letras do logotipo foram rasterizadas a partir da fonte Anton (SIL OFL 1.1); a fonte não é distribuída nem embutida, só a imagem resultante. A identidade visual (preto, vermelho e branco, letras gastas, bomba) segue a referência enviada pelo usuário, sem copiar a arte dela.

## 5. Dependências npm de execução (licenças)

Todas são permissivas: MIT na grande maioria. As exceções são `lit` (BSD-3-Clause), `d3` (ISC), `protobufjs` (BSD-3-Clause), `dompurify` (MPL-2.0 OR Apache-2.0, usada como Apache-2.0), `prom-client` (Apache-2.0, só no servidor), `dotenv` (BSD-2-Clause) e `rate-limiter-flexible` (ISC). O webpack gera `dist/js/vendors.*.js.LICENSE.txt` com os avisos das bibliotecas incluídas no bundle; esse arquivo deve ser publicado junto com o build.

## 6. Fase 2: código portado de `9d5c108` (MIT)

Na fase 2 o motor do jogo foi trocado pelo do commit **`9d5c108`** (04/09/2025), a mesma base de regras que o FrontWars usa. Só foram copiadas pastas que são **MIT** naquele commit (conferido em `git show 9d5c108:LICENSE` e `git show 9d5c108:src/client/LICENSE-GPL.txt`, que cobre só `src/client/`):

| Origem (`9d5c108`)                                                                                                                                                                                                                                                                  | Destino     | Observação                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/**` (todo o motor: execuções, `Game*`, `PlayerImpl`, `UnitImpl`, ferrovia `RailNetwork*`/`Railroad`/`TrainStation`, `TrainExecution`, `FactoryExecution`, IA `FakeHumanExecution`/`BotBehavior`, times `TeamAssignment`, `Schemas`, `StatsSchemas`, `DefaultConfig` etc.) | `src/core/` | MIT. Depois de copiado, foi alterado para o GUERRA SC (ver abaixo).                                                                                    |
| `tests/**` do núcleo (`tests/*.test.ts` de regras, `tests/core/**`, `tests/util/**`) e os mapas de teste `tests/testdata/maps/{plains,big_plains,half_land_half_ocean,ocean_and_land}`                                                                                              | `tests/`    | MIT (fora de `src/client`). Os testes de cliente (`InputHandler`, `LangSvg`, `AutoUpgrade`…) **não** foram copiados. `TestServerConfig` foi reescrito. |

**Não foi copiado nada** de `src/client/` posterior a `9866dbb` (GPL v3), de `map-generator/` (AGPL v3), de `resources/` posterior a `9866dbb` nem de commits depois de `9d5c108`. O arquivo `resources/QuickChat.json` exigido pelo esquema do núcleo foi escrito de novo (só chaves). Toda a interface nova do jogo (barra de construção, menu de construção/alvo, painel do jogador, camadas de trilhos, veneno, trens/aviões/drones, eventos) foi escrita para este projeto em cima do cliente MIT de `9866dbb`.

Alterações do GUERRA SC sobre o núcleo portado (todas MIT, deste projeto): unidades novas (`AntiAir`, `Airport`, `Airplane`, `Drone`, `RonaldoMissile`) e execuções (`AntiAirExecution`, `AntiAirMissileExecution`, `AirportExecution`, `AirplaneExecution`, `DroneExecution`, veneno em `NukeExecution`); remoção da Bomba de Hidrogênio; rio atravessável (`GameMap.isRiver`/`isNavigable`, `TerrainType.River`); mina de carvão pagando nas paradas de trem e ganho por parada com desconto (`TrainStation`, `DefaultConfig.trainGold`); alcance do Antimíssil por nível (`samRange`); limite de bots por mapa; mensagens em português; `ServerConfig` sem R2/OpenTelemetry/JWT/Cloudflare/Stripe; `base64url` próprio no lugar da dependência `jose`; carregador de mapas empacotados (`TerrainMapFileLoader`); IA das nações usando as unidades novas.

Dependências novas de execução (licenças permissivas): `seedrandom` (MIT), `fastpriorityqueue` (Apache-2.0), `colorjs.io` (MIT); `zod` subiu para 4.x (MIT).

## 7. Pendências conhecidas

- O filtro de palavrões (`obscenity`, MIT) continua ativo para nomes de jogadores humanos. Ele é para inglês; bots e nações ficaram fora do filtro.
- Os nomes `GameMapType`/`PlayerType` e os textos internos em inglês vêm do upstream. Não são marca, mas a fase 3 (interface) deve traduzir o restante da UI do jogo (classificação, painéis), que ainda está em inglês.

## 8. Fase 3: bandeiras das cidades de SC

O seletor de bandeiras usa 29 bandeiras municipais (as cidades mais populosas de SC; Brusque e Imbituba ficaram de fora por não haver bandeira no repositório de origem). Origem: repositório [StrategicProjects/flags-brasil](https://github.com/StrategicProjects/flags-brasil) (commit `1de19db`), que copia os arquivos do Wikimedia Commons. Os originais estão em `data/flags/original/`, os PNGs 64×43 em `data/flags/<id IBGE>.png` (`tools/converter_bandeiras.py`), e a lista com autor e licença de cada uma em `data/flags/sources.json` (`tools/build_sources.py`). `tools/make_flags.py` copia os PNGs para `resources/flags/` e gera `src/client/data/flags.json`.

| Bandeira | Licença | Exigência |
| --- | --- | --- |
| Blumenau | CC BY-SA 4.0 (Josedar, conversão para SVG) | atribuição e mesma licença: a versão reduzida é distribuída sob CC BY-SA 4.0; crédito na tela **Sobre** |
| Chapecó | CC BY-SA 4.0 (Josedar; desenho de Lauro Sant'Anna e Homero M. Franco, Prefeitura de Chapecó) | idem |
| São José | CC0 (Sjofrk) | nenhuma |
| as outras 26 | domínio público segundo o repositório de origem | nenhuma (a página do Commons não foi conferida: domínio bloqueado pelo proxy) |

Florianópolis: o autor do SVG avisa que o desenho pode não ser 100% exato; a nota aparece na tela Sobre. A pasta `raw/` (downloads brutos) não vai para o git.
