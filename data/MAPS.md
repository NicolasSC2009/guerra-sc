# Mapas do GUERRA SC

Há dois mapas, gerados por `tools/maps/build_maps.py` (Python: numpy, scipy, rasterio, shapely e Pillow):

```
python3 tools/maps/build_maps.py all        # ou: sc | criciuma
```

O script lê os dados de `GUERRA_SC_DATA` (padrão `/home/claude/guerra-sc`: `data/` e `data_front/`) e grava:

| Arquivo                          | Conteúdo                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resources/maps/<Nome>.bin`      | terreno, 4 bytes de cabeçalho (largura e altura, uint16 little-endian) + 1 byte por pixel, linha a linha                                                    |
| `resources/maps/<Nome>Mini.bin`  | metade da resolução, usado na busca de caminho dos barcos; mesma regra de `createMiniMap` do original: no bloco 2×2 vale o 1º pixel de água, senão o último |
| `resources/maps/<Nome>Thumb.png` | miniatura do menu (cores de `getThumbnailColor` do original)                                                                                                |
| `resources/maps/<Nome>.json`     | `nations`, `botNames` e `places` (ver abaixo)                                                                                                               |
| `data/preview/<Nome>.png`        | prévia em resolução cheia; a água fora da região aparece em cinza                                                                                           |
| `data/<Nome>.stats.json`         | contagens (terra, % de cada tipo de terreno, rios, nações)                                                                                                  |

## Como o OpenFront (9866dbb) representa um mapa

Esse formato está descrito em `src/scripts/TerrainMapGenerator.ts` e `src/core/game/GameMap.ts`. O gerador original converte um PNG (canal azul 140–200 = altitude; transparente ou azul 106 = água) num `.bin`, marca como oceano o maior corpo d'água e apaga lagos com menos de 200 px e ilhas com menos de 30 px. **Nós escrevemos o `.bin` diretamente**, porque precisamos decidir pixel a pixel o que é oceano (rios separados do mar, água estrangeira não navegável). O formato e as regras de litoral, magnitude da água e mini-mapa são os mesmos do original.

Cada byte tem esta estrutura:

- bit 7: terra;
- bit 6: litoral (terra com vizinho de água, ou água com vizinho de terra, vizinhança de 4);
- bit 5: **oceano**. Água com este bit aceita portos, navios de guerra e comércio. Água sem ele é "lago": barcos de transporte cruzam (busca de até 300 px), mas não há portos. **GUERRA SC (fase 2):** terra **com** o bit 5 é **rio atravessável** (ver abaixo);
- bits 0–4: magnitude:
  - terra: 0–30, em que < 10 é planície, 10–19 é planalto/colina e ≥ 20 é montanha (`GameMap.terrainType`);
  - água: `ceil(distância Manhattan até a água de litoral / 2)`, máximo 31.

O jogo não tem "terra não jogável": um pixel é terra ou água.

## Santa Catarina (`SantaCatarina`, 2000 × 1362)

- **Grade:** lon −53,90 a −48,10 e lat −29,40 a −25,90, equirretangular com pixels quadrados na latitude média (`dy = dx·cos(lat_média)`). Cada pixel tem **≈ 286 m**. São 1.133.408 px de terra, no tamanho dos mapas do OpenFront (Europe ≈ 1,0 mi, Iceland ≈ 1,1 mi).
- **Contorno:** união dos 295 municípios de `data/sc-municipios.geojson` (malha IBGE 2022).
- **Relevo:** ANADEM ~250 m (`data_front/sc-elevacao.tif`), reamostrado pela média para a grade.
- **Limiares de altitude para o tipo de terreno do jogo** (lineares dentro de cada faixa):

  | Altitude                    | Tipo no jogo    | Magnitude | % da terra |
  | --------------------------- | --------------- | --------- | ---------- |
  | < 500 m                     | planície        | 0–9       | 29,4 %     |
  | 500–1100 m                  | planalto/colina | 10–19     | 60,3 %     |
  | ≥ 1100 m (satura em 1800 m) | montanha        | 20–30     | 10,3 %     |

  Os percentis de altitude de SC são: 20 % < 342 m, mediana 765 m, 90 % < 1103 m. Os limiares põem as serras (Geral, do Mar, Planalto de Lages e São Joaquim, Palmas) como montanha, com cerca de 10 % de montanha, como no mapa Europe (11 %). O litoral, os vales do Itajaí, Tubarão e Araranguá e o extremo-oeste ficam como planície, e o planalto central como planalto.

- **Mar:** pixels fora de SC sem dado de altitude (ou com altitude 0) ligados à borda leste. Leva o bit de oceano.
- **Baías e lagoas:** na malha do IBGE, as águas internas (Baías Norte e Sul de Florianópolis, Babitonga, complexo lagunar de Laguna/Imaruí/Santo Antônio, lagoas do extremo sul) pertencem aos municípios. No ANADEM elas têm altitude **0**. Os pixels de SC com altitude ≤ 0,5 m, em manchas de pelo menos 30 px, viram água. Quando ligados ao mar, recebem o bit de oceano. A Ilha de Santa Catarina fica separada do continente pelas baías.
- **Fora de SC (PR, RS, Argentina):** **água não navegável ("lago", sem bit de oceano)**. O formato não tem terra bloqueada, e o usuário quer só SC como área jogável. Por isso o território vizinho vira água: ninguém o conquista, não há portos nem navios de guerra ali, e o comércio não passa por lá. Barcos de transporte podem usar essa água como "lago" (regra do jogo: até 300 px do destino), o que permite desembarques pela fronteira seca. Na prévia essa água aparece em cinza. No jogo ela é desenhada com a cor da água normal; a fase de interface pode diferenciá-la (o tipo `Lake` já existe em `terrainType`).
- **Rios:** trechos das **classes 1 e 2** de `data_front/sc-rios.geojson` (área de drenagem ≥ 1.000 km²), 1.082 trechos. Entre eles estão os rios Uruguai, Iguaçu, Canoas, Pelotas, Itajaí-Açu (e Itajaí do Norte, do Sul e do Oeste), Negro, Chapecó, Chapecozinho, do Peixe, Peperi-Guaçu, Tubarão, Araranguá, Itapocu, Tijucas, Canoinhas, Irani, das Antas, Marombas e Caveiras.

  - Largura do traço: **3 px (~0,86 km) na classe 1** e **2 px (~0,57 km) na classe 2**. A linha central também é rasterizada com `all_touched` e depois tornada **4-conexa**, preenchendo as ligações só diagonais. Assim o rio é contínuo também no mini-mapa, e nenhuma terra "pula" o rio pela diagonal. O jogo usa vizinhança de 4 e, no mini-mapa, um bloco 2×2 com água vira água; um caminho 4-conexo continua 4-conexo no mini-mapa, então os barcos conseguem navegar.
  - Ficam só os trechos a até 3 px de SC. Pedaços isolados com menos de 25 px que não tocam outra água são descartados.
  - **Todos os rios levam o bit de oceano**, inclusive a bacia do Uruguai e do Iguaçu, que não se liga ao Atlântico dentro do mapa. Dá para ter portos e navios nos rios. O comércio entre portos de corpos d'água diferentes simplesmente não acha caminho, e o jogo trata isso como `PathNotFound`.
  - **Consequência de jogo (fase 2): rio atravessável.** Os pixels de rio **dentro de SC** (fora de baías/lagoas) são gravados como **terra + oceano** (bits 7 e 5 ligados, magnitude 0). O motor trata essa combinação como `TerrainType.River` (`GameMap.isRiver`): é terra conquistável a pé, mas também é água navegável para barcos (`GameMap.isNavigable`, usado na busca de caminho dos barcos e dos navios mercantes) e tem o bit de oceano (navio de guerra e comércio passam). Os trechos de rio fora de SC (por exemplo a margem gaúcha do Uruguai) continuam água comum. Não se constrói em cima do rio; o porto vai na **margem** (`isOceanShore` conta o rio como água e exclui o próprio rio). Com isso SC deixa de ficar dividida em blocos: o maior componente de terra contém mais de 99 % da terra (teste `tests/guerra/Rivers.test.ts`).
  - **Multiplicadores do rio** (`DefaultConfig`, `RIVER_ATTACK_MAG = 160` e `RIVER_ATTACK_SPEED = 40`), comparados com o resto do terreno:

    | Terreno  | perda do atacante (`mag`) | custo de tempo (`tileCost`) | relativo à planície                                   |
    | -------- | ------------------------- | --------------------------- | ----------------------------------------------------- |
    | Planície | 80                        | 16,5                        | 1× / 1×                                               |
    | Colina   | 100                       | 20                          | 1,25× / 1,21×                                         |
    | Montanha | 120                       | 25                          | 1,5× / 1,52×                                          |
    | **Rio**  | **160**                   | **40**                      | **2× tropas / 2,42× tempo** (1,33× / 1,6× a montanha) |

    Na prioridade de conquista (`AttackExecution.addNeighbors`) o rio pesa 3 (planície 1, colina 1,5, montanha 2), então o ataque contorna o rio quando pode. Os mesmos valores valem para terra de ninguém.

- **Ilhas** com menos de 30 px viram água, como no original.
- **Nações (40):** municípios escolhidos em ordem de população (Censo 2022), com distância mínima de 55 px (~16 km) entre as sedes, para espalhar as nações. Nome no formato **"República de {município}"**, na sede real do município (IBGE 2022), deslocada para o pixel de terra (fora do litoral) mais próximo quando cai em rio ou baía. `strength`, que multiplica as tropas iniciais da nação, é 3 para população ≥ 250 mil (Joinville, Florianópolis e Blumenau; São José fica de fora por estar perto demais de Florianópolis), 2 para ≥ 100 mil e 1 para o resto.
- **Bots (tribos):** os outros 255 municípios, como **"Tribo de {município}"** (lista `botNames` no JSON). O `BotSpawner` usa a lista embaralhada. **Máximo de 150 bots** neste mapa (fase 2).
- **Rótulos:** `places` traz os 295 municípios (nome, posição da sede em pixels e população). **O OpenFront 9866dbb não desenha rótulos de lugares**: ele só desenha nomes de jogadores (`NameLayer`). Os dados ficaram prontos para a fase de interface criar uma camada de rótulos discretos.

## Criciúma (`Criciuma`, 1600 × 1760)

- **Grade:** lon −49,50 a −49,22 e lat −28,88 a −28,61. Cada pixel tem **≈ 17 m**. São 805.823 px de terra (= 233 km²; a área oficial é 235,45 km²).
- **Contorno:** município 4204608 da malha IBGE 2022 **original**, sem simplificação (`guerra-sc/work/sc_full.geojson`). Se esse arquivo faltar, o script usa `data/sc-municipios.geojson`.
- **Toda a área do município é terra jogável**, inclusive os ~7 % sem bairro, que viram terra sem nome.
- **Relevo:** ANADEM ~30 m (`data_front/criciuma-elevacao.tif`), interpolação bilinear. Limiares **locais**, porque o município vai de 1 a 300 m e os limiares de SC dariam só planície:

  | Altitude                  | Tipo           | %      |
  | ------------------------- | -------------- | ------ |
  | < 60 m                    | planície       | 72,7 % |
  | 60–150 m                  | colina         | 24,1 % |
  | ≥ 150 m (satura em 300 m) | morro/montanha | 3,3 %  |

  Os morros do norte (distrito de Rio Maina) e os morros isolados aparecem como colina ou montanha.

- **Rios (fase 2):** os trechos dentro do município também viram rio atravessável (terra + oceano), com as mesmas regras do mapa de SC.
- **Rios:** trechos de `criciuma-rios.geojson` com área de drenagem **≥ 100 km²** (classe 3: Rio Sangão, Rio dos Porcos e o trecho do Rio Mãe Luzia), traço de **2 px (~34 m)**, 4-conexo, com bit de oceano.
  - Os córregos menores (classe 4: Linha Anta, Maina, Ronco d'Água, sangas), com poucos metros de largura, **ficaram de fora**.
  - Na prática, os rios que passam no critério correm **na divisa** do município, que é traçada por eles: Sangão a oeste e ao sul, e Mãe Luzia. Por isso aparecem como a borda d'água do mapa, não como rios no meio da cidade. Só 1.699 px de rio ficaram. Isso é fiel aos dados: nenhum rio largo corta o interior de Criciúma.
- **Fora do município:** água não navegável ("lago"), pelo mesmo motivo do mapa de SC.
- **Nações (30):** os maiores bairros por área (IBGE, Censo 2022), com distância mínima de 90 px (~1,5 km). Nome **"República de {bairro}"**, no ponto interior do bairro (`representative_point` do shapely). Os bairros divididos entre os distritos Criciúma e Rio Maina (Coloninha Zilli, Vila Francesa, Vila Zuleima) são unidos antes. `strength` = 1.
- **Bots:** os outros 65 bairros, como "Tribo de {bairro}". **Máximo de 60 bots neste mapa** (150 no de SC), aplicado no motor (`maxBotsForMap`, `DefaultConfig.numBots`) e na tela de partida solo.
- **Rótulos:** `places` com os 95 bairros (nome e ponto interior), para a fase de interface.

## Integração no código

- `src/core/game/Game.ts`: `GameMapType` tem só `SantaCatarina = "Santa Catarina"` e `Criciuma = "Criciúma"`.
- `src/core/game/TerrainMapFileLoader.ts` (nomes dos arquivos), `src/client/utilities/Maps.ts` (miniaturas), `src/client/components/Maps.ts`, `src/server/Master.ts` (rodízio das salas públicas), `DefaultConfig.lobbyMaxPlayers`.
- `NationMap` (`TerrainMapLoader.ts`) ganhou `botNames?` e `places?`; `Game.botNames()` expõe a lista; `BotSpawner.randomBotName()` usa os nomes do mapa.
- Nomes com acento: `sanitizeUsername` e o esquema zod `SafeString` passaram a aceitar Latin-1. Nomes de bots e nações podem ter até 64 caracteres (humanos continuam com 27) e não passam pelo filtro de palavrões em inglês, que trocava municípios por "NicePeopleOnly".

## Fontes

- IBGE: Malha Municipal 2022 e Malha de Bairros do Censo 2022, via geobr/Ipea (ver `guerra-sc/data/DATA_REPORT.md` e `guerra-sc/data_front/sources.json`); sedes municipais IBGE 2022; população do Censo 2022.
- ANADEM v1 (ANA e IPH/UFRGS; Laipelt et al., 2024, _Remote Sensing_ 16(13):2321), espelho `cordmaur/anadem-brazil-south`; base Copernicus DEM © DLR/Airbus.
- ANA: Base Hidrográfica Ottocodificada 2017, espelho `rafapolo/rios-do-brasil` (geometria simplificada pelo autor; ver `sources.json`).
