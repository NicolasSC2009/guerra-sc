# Como colocar o GUERRA SC na internet (Render, de graça)

Este guia é para jogar **online com os amigos, direto no navegador** (inclusive nos computadores da escola), num endereço do tipo `https://guerra-sc.onrender.com`.

Você vai precisar de:

- uma conta no **GitHub** (guarda o código do jogo);
- uma conta no **Render** (roda o servidor de graça e pega o código do GitHub).

Tempo total: uns 20 a 30 minutos na primeira vez. Depois disso, cada atualização sobe sozinha.

> **Dica para o dia do jogo:** o servidor gratuito "dorme" depois de 15 minutos sem ninguém. **Abra o site uns 2 minutos antes** de começar. A primeira abertura pode levar até 1 minuto (o Render mostra uma tela de carregamento). Depois que alguém está jogando, ele não dorme.

---

## Sumário

1. [Como funciona (resumo)](#1-como-funciona-resumo)
2. [Limites do plano gratuito do Render](#2-limites-do-plano-gratuito-do-render)
3. [Criar a conta no GitHub](#3-criar-a-conta-no-github)
4. [Criar o repositório](#4-criar-o-repositório)
5. [Subir o projeto para o GitHub](#5-subir-o-projeto-para-o-github)
6. [Criar a conta no Render e publicar](#6-criar-a-conta-no-render-e-publicar)
7. [Jogar: criar sala e chamar os amigos](#7-jogar-criar-sala-e-chamar-os-amigos)
8. [Se der erro](#8-se-der-erro)
9. [Como atualizar o jogo depois](#9-como-atualizar-o-jogo-depois)
10. [Rodar o servidor no seu PC (Windows)](#10-rodar-o-servidor-no-seu-pc-windows)
11. [Gerar um .zip do projeto](#11-gerar-um-zip-do-projeto)
12. [Variáveis de ambiente (ajustes)](#12-variáveis-de-ambiente-ajustes)

---

## 1. Como funciona (resumo)

- O jogo roda **no navegador de cada jogador**: cada computador calcula o mapa, os bots, as tropas.
- O servidor só faz três coisas: entrega o site, guarda as salas e repassa as ordens dos jogadores ("turnos", 10 por segundo) para todos ficarem iguais. Por isso ele é leve e cabe no plano gratuito.
- É **um único programa Node** numa porta só. Ele serve o site, a API das salas (`/api/...`) e a conexão em tempo real (WebSocket). O Render cuida do HTTPS (o cadeado) e do `wss://`.
- O arquivo `render.yaml` (na raiz do projeto) já diz ao Render tudo o que ele precisa: como instalar, como compilar (`npm run build`), como iniciar (`node build/server.mjs`), o plano gratuito e o endereço de teste de saúde (`/healthz`).

Medido no teste local (3 jogadores + 100 bots numa sala privada e 2 jogadores + 30 bots numa pública): o servidor usou **menos de 90 MB de memória** e **menos de 1 % de um núcleo de CPU**.

## 2. Limites do plano gratuito do Render

Conferido na documentação oficial em 30/11/2026:

| Limite                                                                       | O que significa para o jogo                                                                                                                                                          | Fonte                                                                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Dorme depois de **15 min sem acessos**                                       | Sem ninguém no site por 15 min, ele desliga. Quem abrir depois espera **cerca de 1 minuto** (o Render mostra uma tela de carregamento). Partida em andamento não deixa dormir.       | [render.com/docs/free](https://render.com/docs/free)                                                                     |
| **750 horas grátis por mês**                                                 | Dá para um serviço ficar ligado o mês inteiro (um mês tem no máximo 744 h). Se acabar, os serviços grátis param até o mês seguinte.                                                  | [render.com/docs/free](https://render.com/docs/free)                                                                     |
| **512 MB de RAM e 0,1 CPU**                                                  | O servidor usa ~80–90 MB. O jogo pesado roda nos navegadores, não no servidor.                                                                                                       | [render.com/docs/compute-plans](https://render.com/docs/compute-plans), [render.com/pricing](https://render.com/pricing) |
| Pode **reiniciar a qualquer momento**; disco é apagado ao reiniciar          | Se o Render reiniciar o servidor no meio do jogo, a sala some e é preciso criar outra. Por isso o servidor não grava nada em disco.                                                  | [render.com/docs/free](https://render.com/docs/free)                                                                     |
| **5 GB de tráfego por mês** (plano Hobby) e **500 minutos de build por mês** | Cada jogador baixa o jogo uma vez (pouco mais de 1 MB, comprimido) e uns 3 a 5 MB por hora de partida. Cada deploy gasta poucos minutos de build. Dá e sobra para jogar com a turma. | [render.com/pricing](https://render.com/pricing)                                                                         |

Segundo a documentação, o cartão de crédito só entra em jogo para cobrar o que passar da franquia: **sem cartão cadastrado**, se o tráfego do mês acabar, os serviços grátis ficam suspensos até o mês seguinte, e se os minutos de build acabarem, novos deploys ficam bloqueados (o site continua no ar) ([render.com/docs/free](https://render.com/docs/free)). Não cadastre cartão: assim nunca há cobrança.

**Limites que o próprio servidor do jogo impõe** (para não estourar a memória; dá para mudar, veja a [seção 12](#12-variáveis-de-ambiente-ajustes)):

- até **6 salas** ao mesmo tempo (contando a partida pública);
- até **30 jogadores humanos por sala** e **80 conectados** no servidor;
- bots: até **150 em Santa Catarina** e **60 em Criciúma** (o anfitrião escolhe);
- sala criada e nunca iniciada some depois de **45 minutos**;
- se todo mundo cair, a partida espera **2 minutos** alguém voltar;
- partida dura no máximo **3 horas**.

---

## 3. Criar a conta no GitHub

1. Abra **https://github.com/signup**.
2. Digite seu e-mail, crie uma senha e um nome de usuário (ex.: `gerson-sc`).
3. Resolva o desafio ("verify") e clique em **Create account**.
4. Abra o e-mail e digite o código que o GitHub mandou.
5. Nas perguntas de boas-vindas, pode clicar em **Skip personalization**.

## 4. Criar o repositório

1. Logado no GitHub, clique no **+** (canto de cima, à direita) → **New repository**.
2. **Repository name:** `guerra-sc`.
3. Escolha **Public** ou **Private** (os dois funcionam com o Render).
4. **Não** marque "Add a README", nem .gitignore, nem licença (o projeto já tem).
5. Clique em **Create repository**. Deixe essa página aberta.

## 5. Subir o projeto para o GitHub

Escolha **uma** das opções. A **A** é a mais segura; a **B** não precisa instalar nada além do Node.

### Opção A (recomendada): `git push` pelo PowerShell

1. Instale o **Git para Windows**: https://git-scm.com/download/win → baixe, e clique **Next** em tudo (as opções padrão servem).
2. Abra a pasta do projeto no Explorador de Arquivos, clique na barra de endereço, digite `powershell` e aperte **Enter**. Abre um PowerShell já dentro da pasta.
3. Só na primeira vez, diga ao git quem você é (troque pelos seus dados):

   ```powershell
   git config --global user.name "Seu Nome"
   git config --global user.email "seu-email@exemplo.com"
   ```

4. Veja se a pasta já é um repositório git:

   ```powershell
   git status
   ```

   - Se aparecer `On branch ...` (a pasta **já tem git**), pule para o passo 5.
   - Se aparecer `fatal: not a git repository`, crie o repositório local:

     ```powershell
     git init
     git add .
     git commit -m "GUERRA SC"
     ```

5. Ligue ao GitHub e envie (troque `SEU-USUARIO` pelo seu usuário do GitHub):

   ```powershell
   git add -A
   git commit -m "Atualizacao para o Render"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/guerra-sc.git
   git push -u origin main
   ```

   - Se o `git commit` disser `nothing to commit`, tudo bem, continue.
   - Se o `git remote add` disser `remote origin already exists`, use `git remote set-url origin https://github.com/SEU-USUARIO/guerra-sc.git`.
   - Na primeira vez, abre uma janela do GitHub pedindo login: clique em **Sign in with your browser** e autorize.

6. Atualize a página do repositório no GitHub: os arquivos devem aparecer (pastas `src`, `resources`, o `render.yaml` etc.).

O `.gitignore` do projeto já deixa de fora `node_modules`, `static`, `dist`, `build` e a pasta `raw` (dados brutos dos mapas, quase 500 MB).

### Opção B: pelo site do GitHub ("Upload files")

O site aceita **no máximo 100 arquivos por vez**, então o projeto vai em partes.

1. Instale o **Node.js 22 LTS**: https://nodejs.org → botão "LTS" → instale com as opções padrão.
2. Abra o PowerShell na pasta do projeto (barra de endereço → `powershell` → Enter) e rode:

   ```powershell
   node tools/deploy/upload-pack.mjs
   ```

   Ele cria a pasta `upload-github` com `parte-1`, `parte-2`, ... (cada uma com até 95 arquivos, já na estrutura certa) e também um `guerra-sc.zip`.

3. No repositório vazio do GitHub, clique no link **uploading an existing file** (ou **Add file → Upload files**).
4. Abra `upload-github\parte-1` no Explorador, **selecione tudo o que está dentro** (Ctrl+A) e arraste para a página do GitHub. Espere terminar de carregar.
5. Embaixo, clique em **Commit changes**.
6. Repita os passos 3–5 com `parte-2`, `parte-3` etc., até a última.
7. Confira se `render.yaml` e `package.json` aparecem na primeira página do repositório.

> Não envie o `guerra-sc.zip` para o GitHub: o Render não abre zip. Ele serve para guardar ou levar o projeto para outro computador.

---

## 6. Criar a conta no Render e publicar

1. Abra **https://dashboard.render.com/register** e clique em **GitHub** ("Sign up with GitHub"). Autorize o Render.
2. Se pedir, confirme o e-mail e responda as perguntas iniciais (pode escolher "Personal"/"Hobby").
3. No painel do Render, clique em **New** (ou **+ New**) → **Blueprint**.
4. Em **Connect a repository**, clique em **Configure account / Connect GitHub**, escolha **Only select repositories**, marque `guerra-sc` e clique **Install**. Volte ao Render; o repositório aparece na lista: clique em **Connect**.
5. Dê um nome ao Blueprint (ex.: `guerra-sc`). O Render lê o `render.yaml` e mostra **1 serviço web, plano Free**. Clique em **Deploy Blueprint** (ou **Apply**).
6. Clique no serviço `guerra-sc` e depois em **Logs** (ou **Events**). A primeira vez demora uns **5 a 10 minutos**: ele instala os pacotes (`npm ci`), compila o jogo (`npm run build`) e liga o servidor. Quando aparecer **Live** (verde) e no log a linha `GUERRA SC ouvindo na porta ...`, está pronto.
7. O endereço aparece no alto da página do serviço, algo como **`https://guerra-sc.onrender.com`** (se o nome já existir, o Render acrescenta letras, por exemplo `guerra-sc-x1y2.onrender.com`). Para escolher outro nome antes do primeiro deploy, troque `name: guerra-sc` no `render.yaml`.
8. Teste: abra o endereço. Para ver se o servidor está saudável, abra `https://SEU-ENDERECO.onrender.com/healthz` (deve mostrar `"ok":true`).

**Se o Blueprint pedir cartão de crédito** ou não oferecer o plano Free, crie o serviço à mão: **New → Web Service** → escolha o repositório → preencha:

| Campo              | Valor                                                     |
| ------------------ | --------------------------------------------------------- |
| Language / Runtime | `Node`                                                    |
| Branch             | `main`                                                    |
| Region             | `Virginia (US East)`                                      |
| Build Command      | `npm ci --no-audit --no-fund && npm run build`            |
| Start Command      | `node --max-old-space-size=384 build/server.mjs`          |
| Instance Type      | **Free**                                                  |
| Environment        | `NODE_VERSION` = `22`, `GAME_ENV` = `prod`, `HUSKY` = `0` |
| Health Check Path  | `/healthz` (em **Advanced**)                              |

Depois clique em **Deploy Web Service**.

---

## 7. Jogar: criar sala e chamar os amigos

**Sala privada (com os amigos):**

1. Abra o site, escreva seu nome e clique em **Criar sala**.
2. Aparece o **código da sala** (8 letras/números) e os botões para **copiar o código** e **copiar o link**. Mande o link (`https://.../join/CODIGO`) no grupo da turma. Quem abrir o link entra direto.
3. Quem preferir digita o código em **Entrar em sala** (maiúsculas ou minúsculas, tanto faz).
4. O anfitrião escolhe **mapa** (Santa Catarina ou Criciúma), **modo** (Todos contra todos ou Times), **número de bots** (até 150 em SC, 60 em Criciúma) e **dificuldade**. A lista de jogadores que entraram atualiza sozinha.
5. O anfitrião clica em **Iniciar partida**. Pode iniciar com qualquer número de pessoas, até sozinho com bots.
6. Cada um clica no mapa para escolher onde nascer (durante a contagem inicial).

**Partida pública:** o cartão **Próxima partida pública** mostra o mapa e a contagem regressiva (60 s). Quem clicar entra; quando o tempo acaba, a partida começa com quem entrou e mais bots (80 em SC, 30 em Criciúma). Os mapas se alternam: uma vez SC, outra Criciúma. Se ninguém entrar, ela é descartada e a próxima começa a contar.

**Se a internet cair** no meio da partida: o jogo mostra "Conexão perdida. Reconectando…" e volta sozinho, recebendo tudo o que aconteceu enquanto esteve fora. A partida espera até 2 minutos mesmo que todos caiam.

**Dicas:**

- Bots demais deixam os **computadores** lentos (a simulação roda em cada um). Em computadores fracos da escola, comece com uns 40–60 bots em SC e 20–30 em Criciúma.
- Não recarregue a página (F5) durante a partida.
- Se a rede da escola bloquear o site (alguns filtros bloqueiam `onrender.com`), use o celular como roteador ou rode o servidor num PC da sala (seção 10).

---

## 8. Se der erro

| O que aparece                                                     | O que fazer                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tela do Render "loading"/"waking up" ao abrir o site              | Normal: o servidor estava dormindo. Espere até 1 minuto.                                                                                                                                                                                                       |
| "Acordando o servidor… (pode levar até 1 minuto)" no topo do jogo | Normal pelo mesmo motivo; o jogo tenta de novo sozinho.                                                                                                                                                                                                        |
| "Sala não encontrada"                                             | Código errado, a sala ficou 45 min sem começar, ou o servidor reiniciou. Crie outra sala.                                                                                                                                                                      |
| "O servidor está cheio"                                           | Já há 6 salas ou 80 jogadores. Espere alguma partida acabar ou aumente `MAX_GAMES` (seção 12).                                                                                                                                                                 |
| "Essa partida já começou"                                         | Não dá para entrar numa partida em andamento. Espere a próxima.                                                                                                                                                                                                |
| Deploy falhou (**Failed**) no Render                              | Abra **Logs**, desça até o primeiro erro em vermelho. Causas comuns: faltou arquivo no upload (confira se `package.json`, `package-lock.json`, `render.yaml`, `src/`, `resources/` estão no GitHub); clique em **Manual Deploy → Clear build cache & deploy**. |
| Página em branco / erro 503 "o cliente ainda não foi compilado"   | O build não rodou `npm run build`. Confira o Build Command (seção 6).                                                                                                                                                                                          |
| Serviço **Suspended**                                             | Acabaram as horas ou o tráfego grátis do mês (seção 2). Volta no mês seguinte.                                                                                                                                                                                 |
| Jogo travando ou lento                                            | É o computador, não o servidor: diminua os bots ao criar a sala.                                                                                                                                                                                               |

Para ver o estado do servidor a qualquer hora: `https://SEU-ENDERECO.onrender.com/healthz` mostra salas, jogadores e memória (`rssMB`).

---

## 9. Como atualizar o jogo depois

- **Com git (opção A):** depois de mudar algo, no PowerShell na pasta do projeto:

  ```powershell
  git add -A
  git commit -m "o que mudou"
  git push
  ```

  O Render vê o push e faz o deploy sozinho (uns 5 minutos). Acompanhe em **Logs**.

- **Pelo site (opção B):** rode de novo `node tools/deploy/upload-pack.mjs` e envie só as partes com os arquivos que mudaram (o GitHub substitui os arquivos com o mesmo nome). Cada envio dispara um deploy.

- **Forçar um deploy:** no Render, **Manual Deploy → Deploy latest commit**.

Atenção: um deploy reinicia o servidor e **encerra as partidas em andamento**. Não atualize durante o jogo.

---

## 10. Rodar o servidor no seu PC (Windows)

Útil para testar, ou para jogar na rede da escola se o Render estiver bloqueado.

1. Instale o **Node.js 22 LTS** (https://nodejs.org).
2. Abra o PowerShell na pasta do projeto e rode, uma vez:

   ```powershell
   npm ci
   npm run build
   ```

   (`npm run build` demora 1–2 minutos: compila o jogo para `static/` e o servidor para `build/server.mjs`.)

3. Ligue o servidor:

   ```powershell
   npm start
   ```

   Abra **http://localhost:3000**. Para desligar: **Ctrl+C**.

4. **Amigos na mesma rede** (mesmo Wi-Fi): descubra o IP do seu PC com `ipconfig` (linha "Endereço IPv4", por exemplo `192.168.0.15`) e eles abrem `http://192.168.0.15:3000`. Na primeira vez o Windows pergunta se o Node pode usar a rede: marque **Redes privadas** e clique **Permitir**.

5. Outra porta ou outros limites (exemplo):

   ```powershell
   $env:PORT = "8080"
   $env:MAX_GAMES = "10"
   npm start
   ```

**Se o PowerShell disser** `npm.ps1 cannot be loaded because running scripts is disabled`: use `npm.cmd` no lugar de `npm` (ex.: `npm.cmd start`), ou libere uma vez com `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

Para desenvolver (recarrega sozinho ao mudar o código): `npm run dev` e abra http://localhost:9000.

---

## 11. Gerar um .zip do projeto

Com o Node instalado, no PowerShell na pasta do projeto:

```powershell
node tools/deploy/upload-pack.mjs
```

Gera `guerra-sc.zip` (uns 5 MB) **sem** `node_modules`, `raw`, `static`, `dist`, `build` e `screenshots`, e a pasta `upload-github` (seção 5, opção B). Quem receber o zip extrai e roda `npm ci`, `npm run build`, `npm start`.

Sem Node, só com o PowerShell (copia para uma pasta temporária sem as pastas pesadas e compacta):

```powershell
$tmp = "$env:TEMP\guerra-sc"
robocopy . $tmp /E /XD node_modules raw static dist build screenshots .git upload-github /XF *.zip
Compress-Archive -Path "$tmp\*" -DestinationPath .\guerra-sc.zip -Force
Remove-Item $tmp -Recurse -Force
```

---

## 12. Variáveis de ambiente (ajustes)

No Render: serviço → **Environment** → **Add Environment Variable** → **Save Changes** (ele reinicia o servidor). No PC: `$env:NOME = "valor"` antes do `npm start`.

| Variável                  | Padrão    | Para que serve                                                                                       |
| ------------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| `PORT`                    | `3000`    | Porta do servidor. **No Render, não mexa** (ele define sozinho).                                     |
| `GAME_ENV`                | `prod`    | `prod` ou `dev`.                                                                                     |
| `NODE_VERSION`            | —         | Só no Render: versão do Node do build (`22`).                                                        |
| `MAX_GAMES`               | `6`       | Salas ao mesmo tempo (privadas + pública, contando as que esperam).                                  |
| `MAX_PLAYERS_PER_GAME`    | `30`      | Jogadores humanos por sala.                                                                          |
| `MAX_TOTAL_CLIENTS`       | `80`      | Jogadores conectados no servidor inteiro.                                                            |
| `BOTS_PERCENT`            | `100`     | Teto de bots em % do máximo do mapa (100 = 150 SC / 60 Criciúma; 50 = 75 / 30).                      |
| `PUBLIC_GAMES`            | `true`    | `false` desliga a partida pública.                                                                   |
| `PUBLIC_LOBBY_SECONDS`    | `60`      | Contagem regressiva da partida pública.                                                              |
| `PUBLIC_MAX_PLAYERS`      | `20`      | Humanos na partida pública (com esse número ela começa antes do fim da contagem).                    |
| `PUBLIC_BOTS_SC`          | `80`      | Bots da partida pública em Santa Catarina.                                                           |
| `PUBLIC_BOTS_CRICIUMA`    | `30`      | Bots da partida pública em Criciúma.                                                                 |
| `LOBBY_IDLE_MINUTES`      | `45`      | Sala privada que não começou some depois disso.                                                      |
| `RECONNECT_GRACE_SECONDS` | `120`     | Quanto a partida espera quando todos caem.                                                           |
| `MAX_GAME_MINUTES`        | `180`     | Duração máxima de uma partida.                                                                       |
| `MAX_CLIENTS_PER_IP`      | `0`       | Máximo de conexões do mesmo IP numa sala pública (`0` = sem limite; na escola todos têm o mesmo IP). |
| `API_REQUESTS_PER_SECOND` | `200`     | Limite de pedidos `/api` por segundo por IP.                                                         |
| `GAME_ARCHIVE_DIR`        | desligado | Pasta para gravar o registro das partidas (no Render o disco é apagado; deixe desligado).            |

Rotas úteis do servidor: `/healthz` (saúde, memória), `/api/limits` (limites atuais), `/api/public_lobbies` (próxima partida pública).
