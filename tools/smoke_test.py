#!/usr/bin/env python3
"""Teste de fumaca do GUERRA SC (cliente estatico, modo solo) com Playwright.

Uso:
  npm run build-static
  python3 -m http.server 8790 --directory dist &      # ou outro host estatico
  python3 tools/smoke_test.py [http://127.0.0.1:8790/] [--map SantaCatarina|Criciuma]

Fase 3: menu novo (bandeira, configuracoes, instrucoes, sobre), menu em
1366x768 e no celular, tutorial (abre, avanca pelo botao e sozinho ao nascer),
tela de vitoria.

Para cada mapa (fase 2):
  - menu -> partida solo (com ?gsc_test a partida solo liga construcao
    instantanea, dinheiro e tropas infinitos para caber no tempo do teste;
    dificuldade Dificil);
  - nasce perto de um rio/costa e expande clicando;
  - constroi cada predio pela barra de construcao (teclas 1-6, Z, X e 7),
    usa o menu de construcao (botao direito -> construir) uma vez;
  - sobe o nivel da Cidade e da Base de misseis;
  - lanca Missil Fabio (8), Ronaldo (9), Isac (0), Drone (V) e Aviao (B);
  - espera um trem andando e um navio mercante;
  - confere tudo pelo estado do jogo, zero erros no console e nenhuma
    requisicao externa; grava capturas em screenshots/.

As acoes sao feitas pela interface (teclado e mouse). O gancho somente
leitura `window.__gscTest` (ativado por ?gsc_test) so serve para achar os
tiles e posicionar a camera.
Sai com codigo 1 se algo falhar.
"""
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
URL = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:8790/")
ONLY = ARGS[ARGS.index("--map") + 1] if "--map" in ARGS else None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots")
os.makedirs(OUT, exist_ok=True)
CHROME = next((p for p in ["/usr/bin/google-chrome", "/usr/bin/chromium"] if os.path.exists(p)), None)
W, H = 1400, 900

MAPS = [("SantaCatarina", "Santa Catarina", (1790, 420)), ("Criciuma", "Criciúma", None)]

HELPERS = r"""
() => {
  const T = window.__gscTest, g = T.game;
  const STRUCT = ["City","Port","Factory","Defense Post","Missile Silo","SAM Launcher","Anti Air","Airport","Construction"];
  window.__h = {
    g, T,
    center(x, y, scale) {
      const tr = T.transform, gw = g.width(), gh = g.height();
      tr.scale = scale;
      tr.offsetX = x - gw / 2 - (W / 2 - gw / 2) / scale;
      tr.offsetY = y - gh / 2 - (H / 2 - gh / 2) / scale;
      tr.changed = true;
    },
    scr(t) { const s = T.transform.worldToScreenCoordinates(g.cell(t)); return [Math.round(s.x), Math.round(s.y)]; },
    onScreen(t) {
      const [x, y] = this.scr(t);
      if (!(x > 30 && x < W - 30 && y > 90 && y < H - 120)) return false;
      // nada da interface por cima do ponto
      const el = document.elementFromPoint(x, y);
      return !!el && el.tagName === "CANVAS";
    },
    me() { return g.myPlayer(); },
    structTiles() { return g.units(...STRUCT).filter(u => u.isActive()).map(u => u.tile()); },
    ownTiles() {
      const me = g.myPlayer(), id = me.smallID(), out = [];
      g.forEachTile(t => { if (g.ownerID(t) === id) out.push(t); });
      return out;
    },
    centroid() {
      const ts = this.ownTiles(); let sx = 0, sy = 0;
      for (const t of ts) { sx += g.x(t); sy += g.y(t); }
      return [Math.round(sx / ts.length), Math.round(sy / ts.length)];
    },
    // tile proprio livre para construir (longe de outras construcoes)
    freeTile(shore, minDist) {
      const st = this.structTiles();
      const [cx, cy] = this.centroid();
      let best = null, bestD = 1e18;
      for (const t of this.ownTiles()) {
        if (g.isRiver(t) || g.hasPoison(t) || !this.onScreen(t)) continue;
        if (shore ? !g.isOceanShore(t) : g.isShore(t)) continue;
        if (st.some(s => g.euclideanDistSquared(s, t) < minDist * minDist)) continue;
        // longe da fronteira (2 tiles)
        if (!shore && g.neighbors(t).some(n => g.ownerID(n) !== g.ownerID(t))) continue;
        const d = (g.x(t) - cx) ** 2 + (g.y(t) - cy) ** 2;
        if (d < bestD) { bestD = d; best = t; }
      }
      return best;
    },
    oceanNearPort() {
      const ports = g.myPlayer().units("Port");
      if (!ports.length) return null;
      const p = ports[0].tile();
      for (let r = 1; r < 40; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = g.x(p) + dx, y = g.y(p) + dy;
          if (!g.isValidCoord(x, y)) continue;
          const t = g.ref(x, y);
          // mar ou rio (o rio tambem tem o bit de oceano)
          if (g.isOcean(t) && !g.isLand(t) && !g.isShoreline(t) && this.onScreen(t)) return t;
        }
      }
      // porto na margem de um rio sem mar por perto: o rio tambem e navegavel
      for (let r = 1; r < 40; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = g.x(p) + dx, y = g.y(p) + dy;
          if (!g.isValidCoord(x, y)) continue;
          const t = g.ref(x, y);
          if (g.isRiver(t) && this.onScreen(t)) return t;
        }
      }
      return null;
    },
    enemyTile(preferNation) {
      const me = g.myPlayer();
      const others = g.players().filter(p => p !== me && p.isAlive() && p.numTilesOwned() > 200
        && (!preferNation || p.type() === "FAKEHUMAN"));
      others.sort((a, b) => b.numTilesOwned() - a.numTilesOwned());
      for (const p of others) {
        const box = p.nameLocation();
        if (!box) continue;
        const t = g.ref(Math.round(box.x), Math.round(box.y));
        if (g.owner(t) === p && this.onScreen(t)) return t;
      }
      return null;
    },
    enemyStructureTile() {
      const me = g.myPlayer();
      const us = g.units("City","Port","Factory","Missile Silo","Defense Post","Airport").filter(u => u.owner() !== me && u.isActive() && this.onScreen(u.tile()));
      us.sort((a, b) => b.level() - a.level());
      return us.length ? us[0].tile() : null;
    },
    count(type) { return g.myPlayer().units(type).length; },
    levels(type) { return g.myPlayer().units(type).reduce((a, u) => a + u.level(), 0); },
    anyUnit(type) { return g.units(type).length; },
    spawnTile(px, py) {
      // terra sem dono, fora de rio, perto de agua navegavel
      let best = null, bestD = 1e18;
      const cx = px ?? g.width() / 2, cy = py ?? g.height() / 2;
      g.forEachTile(t => {
        if (!g.isRiver(t)) return;
        const d = (g.x(t) - cx) ** 2 + (g.y(t) - cy) ** 2;
        if (d < bestD) { bestD = d; best = t; }
      });
      if (best === null) return null;
      for (let r = 4; r < 40; r++) {
        for (const [dx, dy] of [[r,0],[-r,0],[0,r],[0,-r],[r,r],[-r,-r]]) {
          const x = g.x(best) + dx, y = g.y(best) + dy;
          if (!g.isValidCoord(x, y)) continue;
          const t = g.ref(x, y);
          if (g.isLand(t) && !g.isRiver(t) && !g.hasOwner(t) && !g.isShore(t)) return t;
        }
      }
      return best;
    },
  };
  return true;
}
""".replace("W / 2", str(W) + " / 2").replace("H / 2", str(H) + " / 2").replace("W - 30", str(W - 30)).replace("H - 120", str(H - 120))


def shot(page, name):
    p = os.path.join(OUT, name + ".png")
    page.screenshot(path=p)
    print("  screenshot", os.path.relpath(p, ROOT))


class Check:
    def __init__(self, key, problems):
        self.key = key
        self.problems = problems

    def __call__(self, ok, what):
        print(f"  [{'ok' if ok else 'FALHOU'}] {what}")
        if not ok:
            self.problems.append(f"{self.key}: {what}")


def ev(page, js, *args):
    return page.evaluate(js, *args) if args else page.evaluate(js)


def wait_until(page, js, timeout_s, step_ms=500):
    end = time.time() + timeout_s
    while time.time() < end:
        if page.evaluate(js):
            return True
        page.wait_for_timeout(step_ms)
    return False


def click_tile(page, tile, button="left"):
    x, y = ev(page, "t => __h.scr(t)", tile)
    page.mouse.click(x, y, button=button)
    return x, y


def hotkey_at(page, key, tile):
    page.keyboard.press(key)
    page.wait_for_timeout(150)
    click_tile(page, tile)
    page.wait_for_timeout(400)


def menu_checks(page, check):
    """Menu novo: bandeira, configuracoes, instrucoes, sobre."""
    shot(page, "01-menu")
    check(page.is_visible("#single-player") and page.is_visible("#tutorial-button") and page.is_visible("#help-button"), "botoes do menu visiveis")
    check(not page.is_visible("#host-lobby-button"), "build estatico esconde Criar sala")
    # bandeira
    page.click("#flag-button")
    page.wait_for_timeout(400)
    n = page.locator("flag-input .gs-flag-item").count()
    check(n == 30, f"seletor com 29 bandeiras + nenhuma ({n})")
    shot(page, "03-bandeiras")
    page.click("flag-input .gs-flag-item[data-flag='4204608']")
    page.wait_for_timeout(300)
    check(ev(page, "() => localStorage.getItem('flag')") == "4204608", "escolheu a bandeira de Criciuma")
    src = page.get_attribute("#flag-button img", "src")
    check(src.endswith("flags/4204608.png"), f"bandeira no botao ({src})")
    ok_img = ev(page, "() => { const i = document.querySelector('#flag-button img'); return i.complete && i.naturalWidth > 0; }")
    check(ok_img, "imagem da bandeira carregou")
    # configuracoes
    page.click("#settings-button")
    page.wait_for_timeout(300)
    check(page.is_visible("settings-modal #setting-lowfps"), "configuracoes abriram")
    shot(page, "04-configuracoes")
    page.click("#settings-tab-keys")
    page.wait_for_timeout(200)
    check(page.locator("settings-modal .gs-kbd").count() > 20, "lista de atalhos")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    # instrucoes
    page.click("#help-button")
    page.wait_for_timeout(300)
    check(page.is_visible("#instructions-body"), "instrucoes abriram")
    page.click("help-modal [data-tab='buildings']")
    page.wait_for_timeout(200)
    txt = page.inner_text("#instructions-body")
    check("Mina de carvão" in txt and "R$ 31,25 mil" in txt and "Antiaérea" in txt, "instrucoes: construcoes com precos")
    page.click("help-modal [data-tab='weapons']")
    page.wait_for_timeout(200)
    txt = page.inner_text("#instructions-body")
    check(all(w in txt for w in ["Míssil Fabio", "Míssil Isac", "Míssil Ronaldo", "Drone", "Avião", "Navio de guerra", "Barco de transporte", "R$ 35 mi"]), "instrucoes: armas com precos")
    shot(page, "05-instrucoes")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)
    # sobre
    page.click("#about-button")
    page.wait_for_timeout(300)
    txt = page.inner_text("about-modal")
    check("CC BY-SA 4.0" in txt and "Josedar" in txt and "MIT License" in txt, "sobre: licencas e atribuicoes")
    page.keyboard.press("Escape")
    page.wait_for_timeout(200)


def run_tutorial(browser, problems):
    check = Check("Tutorial", problems)
    errors = []
    page = browser.new_page(viewport={"width": W, "height": H})
    page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
    page.goto(URL + ("&" if "?" in URL else "?") + "gsc_test=1")
    page.wait_for_selector("#tutorial-button")
    page.wait_for_timeout(500)
    page.click("#tutorial-button")
    page.wait_for_function("() => !!window.__gscTest", timeout=60000)
    page.wait_for_selector("#tutorial-panel", timeout=30000)
    ev(page, HELPERS)
    check(page.get_attribute("#tutorial-panel", "data-step") == "welcome", "tutorial abriu (boas-vindas)")
    page.click("#tutorial-next")
    page.wait_for_timeout(300)
    check(page.get_attribute("#tutorial-panel", "data-step") == "spawn", "tutorial avancou pelo botao")
    sp = ev(page, "() => __h.spawnTile(null, null)")
    ev(page, "t => __h.center(__h.g.x(t), __h.g.y(t), 1.6)", sp)
    page.wait_for_timeout(400)
    shot(page, "06-tutorial")
    click_tile(page, sp)
    ok = wait_until(page, "() => document.querySelector('#tutorial-panel')?.dataset.step === 'expand'", 15)
    check(ok, "tutorial avancou sozinho ao nascer")
    page.wait_for_timeout(500)
    shot(page, "07-tutorial-passo2")
    check(not errors, f"zero erros no console ({len(errors)}: {errors[:5]})")
    page.close()


def run_layouts(browser, problems):
    """Menu em 1366x768 e no celular (sem rolagem horizontal)."""
    check = Check("Telas", problems)
    for name, vw, vh, mobile in [("08-menu-1366x768", 1366, 768, False), ("09-menu-celular", 390, 844, True), ("10-criar-partida-celular", 390, 844, True)]:
        ctx = browser.new_context(viewport={"width": vw, "height": vh}, is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1)
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL)
        page.wait_for_selector("#single-player")
        page.wait_for_timeout(700)
        if "criar" in name:
            page.click("#single-player")
            page.wait_for_timeout(400)
        sw = ev(page, "() => document.documentElement.scrollWidth")
        check(sw <= vw, f"{name}: sem rolagem horizontal ({sw}px)")
        if not mobile:
            b = page.locator("#single-player").bounding_box()
            check(b and b["y"] + b["height"] <= vh, f"{name}: botao Um jogador visivel sem rolar")
        shot(page, name)
        check(not errors, f"{name}: sem erros")
        ctx.close()


def run_map(browser, key, label, coast, problems):
    check = Check(key, problems)
    errors = []
    requests = []
    page = browser.new_page(viewport={"width": W, "height": H})
    page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
    page.on("request", lambda r: requests.append(r.url))
    page.goto(URL + ("&" if "?" in URL else "?") + "gsc_test=1")
    page.wait_for_selector("#single-player")
    page.wait_for_timeout(800)
    if key == "SantaCatarina":
        menu_checks(page, check)
    page.click("#single-player")
    page.wait_for_timeout(500)
    page.click(f"single-player-modal .gs-map-choice[data-map='{label}']")
    page.wait_for_timeout(200)
    page.click("single-player-modal [data-difficulty='Hard']")
    # menos bots para caber no tempo do teste; maximo do mapa conferido
    mx = page.get_attribute("single-player-modal #bots-count", "max")
    check(mx == ("150" if key == "SantaCatarina" else "60"), f"limite de bots na tela solo = {mx}")
    page.fill("single-player-modal #bots-count", "30")
    page.dispatch_event("single-player-modal #bots-count", "input")
    page.wait_for_timeout(300)
    if key == "SantaCatarina":
        shot(page, "02-criar-partida")
    page.click("#start-single-player")
    page.wait_for_selector("canvas", timeout=60000)
    page.wait_for_function("() => !!window.__gscTest", timeout=60000)
    ev(page, HELPERS)
    page.wait_for_timeout(1500)

    # --- nascer perto de rio/costa
    sp = ev(page, "c => __h.spawnTile(c && c[0], c && c[1])", list(coast) if coast else None)
    check(sp is not None, "achou tile de nascimento")
    ev(page, "t => __h.center(__h.g.x(t), __h.g.y(t), 2.2)", sp)
    page.wait_for_timeout(500)
    shot(page, f"{key}-10-spawn-phase")
    click_tile(page, sp)
    check(wait_until(page, "() => __h.me() && __h.me().numTilesOwned() > 0", 15), "nasceu")
    wait_until(page, "() => !__h.g.inSpawnPhase()", 30)
    page.wait_for_timeout(1500)

    # --- expandir (tropas infinitas, ataque a 100%)
    page.fill("#attack-ratio", "100")
    page.dispatch_event("#attack-ratio", "input")
    for i in range(14):
        c = ev(page, "() => __h.centroid()")
        for dx, dy in [(60, 0), (-60, 0), (0, 60), (0, -60), (45, 45), (-45, -45)]:
            x, y = ev(page, "([x,y]) => __h.scr(__h.g.ref(x,y))", [max(1, c[0] + dx), max(1, c[1] + dy)])
            if 30 < x < W - 30 and 90 < y < H - 120:
                page.mouse.click(x, y)
        page.wait_for_timeout(1500)
        if ev(page, "() => __h.me().numTilesOwned()") > 9000:
            break
    owned = ev(page, "() => __h.me().numTilesOwned()")
    check(owned > 2000, f"expandiu ({owned} tiles)")
    c = ev(page, "() => __h.centroid()")
    ev(page, "c => __h.center(c[0], c[1], 1.6)", c)
    page.wait_for_timeout(800)
    shot(page, f"{key}-11-expansion")

    # --- construir cada predio pela barra (atalhos)
    builds = [
        ("Digit1", "City", False), ("Digit2", "Factory", False), ("Digit3", "Port", True),
        ("Digit4", "Defense Post", False), ("Digit5", "Missile Silo", False),
        ("Digit6", "SAM Launcher", False), ("KeyZ", "Anti Air", False), ("KeyX", "Airport", False),
        ("Digit1", "City", False),
    ]
    for hk, typ, shore in builds:
        t = ev(page, "([s]) => __h.freeTile(s, 17)", [shore])
        if t is None:
            check(False, f"sem tile livre para {typ}")
            continue
        before = ev(page, "t => __h.count(t)", typ)
        hotkey_at(page, hk, t)
        ok = wait_until(page, f"() => __h.count('{typ}') > {before}", 6)
        check(ok, f"construiu {typ} (tecla {hk})")
    sc = ev(page, "() => { const ts = __h.me().units().filter(u => u.type() !== 'Train').map(u => u.tile()); let x=0,y=0; for (const t of ts) { x+=__h.g.x(t); y+=__h.g.y(t); } return [Math.round(x/ts.length), Math.round(y/ts.length)]; }")
    ev(page, "c => __h.center(c[0], c[1] + 12, 5)", sc)
    page.wait_for_timeout(800)
    shot(page, f"{key}-12-buildings")
    ev(page, "c => __h.center(c[0], c[1], 1.6)", c)
    page.wait_for_timeout(500)

    # menu de construcao pelo botao direito
    t = ev(page, "() => __h.freeTile(false, 17)")
    if t is not None:
        click_tile(page, t, "right")
        page.wait_for_timeout(400)
        page.click("path[data-name='build']")
        page.wait_for_timeout(600)
        shot(page, f"{key}-13-build-menu")
        before = ev(page, "() => __h.count('Defense Post')")
        page.click("build-menu button[data-unit='Defense Post']")
        check(wait_until(page, f"() => __h.count('Defense Post') > {before}", 6), "construiu pelo menu (botao direito)")

    # --- subir nivel: cidade e base de misseis (3x)
    city = ev(page, "() => __h.me().units('City')[0].tile()")
    lv = ev(page, "() => __h.me().units('City')[0].level()")
    hotkey_at(page, "Digit1", city)
    check(wait_until(page, f"() => __h.me().units('City')[0].level() > {lv}", 5), "subiu o nivel da Cidade")
    silo = ev(page, "() => __h.me().units('Missile Silo')[0].tile()")
    for _ in range(3):
        hotkey_at(page, "Digit5", silo)
    check(wait_until(page, "() => __h.levels('Missile Silo') >= 4", 5), "Base de misseis no nivel 4")
    # mina de carvao no nivel 3 (mais trens)
    mine = ev(page, "() => __h.me().units('Factory')[0]?.tile() ?? null")
    if mine is not None:
        for _ in range(2):
            hotkey_at(page, "Digit2", mine)
        check(wait_until(page, "() => __h.levels('Factory') >= 3", 5), "Mina de carvao no nivel 3")
    ap = ev(page, "() => __h.me().units('Airport')[0]?.tile() ?? null")
    if ap is not None:
        hotkey_at(page, "KeyX", ap)
        check(wait_until(page, "() => __h.levels('Airport') >= 2", 5), "Aeroporto no nivel 2")
    # navio de guerra
    oc = ev(page, "() => __h.oceanNearPort()")
    if oc is not None:
        hotkey_at(page, "Digit7", oc)
        okw = wait_until(page, "() => __h.count('Warship') > 0", 10)
        if not okw:
            # segunda tentativa, clicando no proprio porto
            print("   navios no jogo:", ev(page, "() => __h.g.units('Warship').length"))
            hotkey_at(page, "Digit7", oc)
            okw = wait_until(page, "() => __h.count('Warship') > 0", 10)
        if not okw:
            print("   diag navio:", ev(page, "async t => { const a = await __h.me().actions(t); const b = a.buildableUnits.find(x => x.type === 'Warship'); return JSON.stringify({b, river: __h.g.isRiver(t), ocean: __h.g.isOcean(t), land: __h.g.isLand(t), scr: __h.scr(t), on: __h.onScreen(t), port: __h.me().units('Port').map(p => [__h.g.x(p.tile()), __h.g.y(p.tile())]), t: [__h.g.x(t), __h.g.y(t)]}, (k, v) => typeof v === 'bigint' ? String(v) : v); }", oc))
        check(okw, "construiu Navio de guerra")
    else:
        check(False, "sem agua perto do porto para o navio de guerra")
    ev(page, "c => __h.center(c[0], c[1] + 12, 5)", sc)
    page.wait_for_timeout(800)
    shot(page, f"{key}-14-levels")

    # --- armas: ver o mapa inteiro
    ev(page, "() => __h.center(__h.g.width()/2, __h.g.height()/2, Math.min(1350/__h.g.width(), 700/__h.g.height()))")
    page.wait_for_timeout(1000)
    launched = {}
    for hk, typ, js in [
        ("Digit8", "Atom Bomb", "__h.enemyTile(true)"),
        ("Digit9", "Ronaldo Missile", "__h.enemyTile(false)"),
        ("KeyV", "Drone", "__h.enemyStructureTile() ?? __h.enemyTile(false)"),
        ("Digit0", "MIRV", "__h.enemyTile(true)"),
        ("KeyB", "Airplane", "__h.enemyTile(false)"),
    ]:
        t = ev(page, f"() => {js}")
        if t is None:
            check(False, f"sem alvo para {typ}")
            continue
        if typ != "Airplane":
            # subir o nivel da base poe a vaga nova em recarga (7,5 s)
            wait_until(page, "() => __h.me().units('Missile Silo').some(s => !s.isInCooldown())", 12)
        page.keyboard.press(hk)
        page.wait_for_timeout(150)
        g1 = ev(page, "() => __h.T.uiState.ghostItem")
        click_tile(page, t)
        ok = wait_until(page, f"() => __h.count('{typ}') > 0", 4, 100)
        if not ok:
            print("   ghost depois da tecla:", g1, "alvo na tela:", ev(page, "t => [__h.scr(t), __h.onScreen(t)]", t))
        launched[typ] = ok
        if not ok:
            diag = ev(page, "async ([t, typ]) => { const a = await __h.me().actions(t); const b = a.buildableUnits.find(x => x.type === typ); return JSON.stringify({b, owner: __h.g.owner(t).name?.(), ghost: __h.T.uiState.ghostItem, silos: __h.me().units('Missile Silo').map(u => [u.level(), u.isInCooldown()])}, (k, v) => typeof v === 'bigint' ? String(v) : v); }", [t, typ])
            print("   diag:", diag)
        check(ok, f"lancou {typ} (tecla {hk})")
        page.wait_for_timeout(300)
    page.wait_for_timeout(700)
    shot(page, f"{key}-15-weapons-flying")
    # guarda o maximo de crateras visto (as crateras somem quando alguem
    # reconquista o tile) e quantos misseis o Antimissil inimigo derrubou
    wait_until(page, "() => { window.__maxCrater = Math.max(window.__maxCrater || 0, __h.g.numTilesWithFallout()); return __h.count('Atom Bomb') + __h.count('Ronaldo Missile') + __h.count('MIRV') + __h.count('MIRV Warhead') + __h.count('Drone') + __h.count('Airplane') === 0; }", 40, 100)
    poison = ev(page, "() => { let n=0; __h.g.forEachTile(t => { if (__h.g.hasPoison(t)) n++; }); return n; }")
    crater = ev(page, "() => Math.max(window.__maxCrater || 0, __h.g.numTilesWithFallout())")
    check(poison > 500 or not launched.get("Ronaldo Missile"), f"nuvem de veneno no mapa ({poison} tiles)")
    check(crater > 100, f"crateras no mapa (max {crater} tiles)")
    shot(page, f"{key}-16-after-weapons")
    # zoom na nuvem de veneno
    pt = ev(page, "() => { let r=null; __h.g.forEachTile(t => { if (r===null && __h.g.hasPoison(t)) r=t; }); return r; }")
    if pt is not None:
        ev(page, "t => __h.center(__h.g.x(t)+25, __h.g.y(t)+25, 4)", pt)
        page.wait_for_timeout(800)
        shot(page, f"{key}-17-poison-zoom")

    # --- trem e navio mercante
    c = ev(page, "() => __h.centroid()")
    ev(page, "c => __h.center(c[0], c[1], 2.5)", c)
    train = wait_until(page, "() => __h.count('Train') > 0", 150)
    if not train:
        print("   estacoes:", ev(page, "() => __h.me().units().filter(u => u.hasTrainStation()).map(u => u.type())"))
    check(train, "trem andando na ferrovia")
    if train:
        tt = ev(page, "() => __h.me().units('Train')[0].tile()")
        ev(page, "t => __h.center(__h.g.x(t), __h.g.y(t), 5)", tt)
        page.wait_for_timeout(600)
        shot(page, f"{key}-18-train")
    trade = wait_until(page, "() => __h.anyUnit('Trade Ship') > 0", 240)
    print("   portos no mapa:", ev(page, "() => __h.g.units('Port').length"))
    check(trade, "navio mercante navegando")
    if trade:
        ts = ev(page, "() => __h.g.units('Trade Ship')[0].tile()")
        ev(page, "t => __h.center(__h.g.x(t), __h.g.y(t), 4)", ts)
        page.wait_for_timeout(600)
        shot(page, f"{key}-19-trade-ship")
    ev(page, "() => __h.center(__h.g.width()/2, __h.g.height()/2, Math.min(1350/__h.g.width(), 700/__h.g.height()))")
    page.wait_for_timeout(1200)
    shot(page, f"{key}-20-overview")
    # rotulos dos lugares com zoom medio
    ev(page, "() => { const c = __h.centroid(); __h.center(c[0], c[1], 1.4); }")
    page.wait_for_timeout(800)
    shot(page, f"{key}-21-rotulos")
    if key == "Criciuma":
        ev(page, "() => document.querySelector('win-modal').showResult(true, 'Vitória!')")
        page.wait_for_timeout(500)
        check(page.is_visible("#win-modal"), "tela de vitoria")
        shot(page, "11-vitoria")

    external = [u for u in requests if not u.startswith(URL.split("?")[0].rstrip("/")) and not u.startswith("data:") and not u.startswith("blob:")]
    check(not external, f"sem requisicoes externas ({len(external)})")
    check(not errors, f"zero erros no console ({len(errors)}: {errors[:5]})")
    page.close()


def main():
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        if not ONLY:
            run_layouts(browser, problems)
            run_tutorial(browser, problems)
        for key, label, coast in MAPS:
            if ONLY and key != ONLY:
                continue
            print("mapa", key)
            run_map(browser, key, label, coast, problems)
        browser.close()
    if problems:
        print("PROBLEMAS:")
        for pr in problems:
            print(" -", pr)
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
