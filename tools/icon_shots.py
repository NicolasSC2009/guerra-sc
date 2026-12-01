#!/usr/bin/env python3
"""Capturas dos icones das construcoes (StructureLayer) em varios zooms e
resolucoes, para conferir tamanho/legibilidade.

Uso (com o build estatico servido, como no teste de fumaca):
  python3 tools/icon_shots.py [http://127.0.0.1:8790/] [--map Criciuma]
Grava screenshots/icons-*.png. Reaproveita os ganchos de tools/smoke_test.py.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import smoke_test as st  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

ARGS = sys.argv[1:]
URL = next((a for a in ARGS if a.startswith("http")), "http://127.0.0.1:8790/")
MAP = ARGS[ARGS.index("--map") + 1] if "--map" in ARGS else "Criciuma"
LABEL = {"Criciuma": "Criciúma", "SantaCatarina": "Santa Catarina"}[MAP]


def center_js(w, h):
    return (
        "([x, y, s]) => { const T = __h.T, g = __h.g, tr = T.transform, gw = g.width(), gh = g.height();"
        "tr.scale = s;"
        f"tr.offsetX = x - gw / 2 - ({w} / 2 - gw / 2) / s;"
        f"tr.offsetY = y - gh / 2 - ({h} / 2 - gh / 2) / s; tr.changed = true; }}"
    )


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=st.CHROME, headless=True,
                                    args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": st.W, "height": st.H})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL + ("&" if "?" in URL else "?") + "gsc_test=1")
        page.wait_for_selector("#single-player")
        page.wait_for_timeout(600)
        page.click("#single-player")
        page.wait_for_timeout(400)
        page.click(f"single-player-modal .gs-map-choice[data-map='{LABEL}']")
        page.click("single-player-modal [data-difficulty='Hard']")
        page.fill("single-player-modal #bots-count", "20")
        page.dispatch_event("single-player-modal #bots-count", "input")
        page.click("#start-single-player")
        page.wait_for_function("() => !!window.__gscTest", timeout=60000)
        st.ev(page, st.HELPERS)
        page.wait_for_timeout(1500)
        sp = st.ev(page, "() => __h.spawnTile()")
        st.ev(page, "t => __h.center(__h.g.x(t), __h.g.y(t), 2.2)", sp)
        page.wait_for_timeout(400)
        st.click_tile(page, sp)
        st.wait_until(page, "() => !__h.g.inSpawnPhase()", 40)
        page.fill("#attack-ratio", "100")
        page.dispatch_event("#attack-ratio", "input")
        for _ in range(10):
            c = st.ev(page, "() => __h.centroid()")
            for dx, dy in [(60, 0), (-60, 0), (0, 60), (0, -60), (45, 45), (-45, -45)]:
                x, y = st.ev(page, "([x,y]) => __h.scr(__h.g.ref(x,y))", [max(1, c[0] + dx), max(1, c[1] + dy)])
                if 30 < x < st.W - 30 and 90 < y < st.H - 120:
                    page.mouse.click(x, y)
            page.wait_for_timeout(1200)
            if st.ev(page, "() => __h.me().numTilesOwned()") > 6000:
                break
        c = st.ev(page, "() => __h.centroid()")
        st.ev(page, "c => __h.center(c[0], c[1], 2.0)", c)
        page.wait_for_timeout(500)
        builds = [("Digit1", False), ("Digit2", False), ("Digit3", True), ("Digit4", False),
                  ("Digit5", False), ("Digit6", False), ("KeyZ", False), ("KeyX", False),
                  ("Digit1", False), ("Digit4", False), ("Digit3", True), ("KeyX", False)]
        for hk, shore in builds:
            for _ in range(3):
                t = st.ev(page, "([s]) => __h.freeTile(s, 7)", [shore])
                if t is None:
                    break
                n0 = st.ev(page, "() => __h.me().units().length")
                st.hotkey_at(page, hk, t)
                if st.wait_until(page, f"() => __h.me().units().length > {n0}", 3):
                    break
        page.wait_for_timeout(800)
        print("construcoes:", st.ev(page, "() => ['City','Factory','Port','Defense Post','Missile Silo','SAM Launcher','Anti Air','Airport'].map(t => t + '=' + __h.count(t)).join(' ')"))
        # niveis: cidade 3, base 4, mina 2, aeroporto 12
        for typ, hk, n in [("City", "Digit1", 2), ("Missile Silo", "Digit5", 3),
                           ("Factory", "Digit2", 1), ("Airport", "KeyX", 11)]:
            t = st.ev(page, f"() => __h.me().units('{typ}')[0]?.tile() ?? null")
            if t is not None:
                for _ in range(n):
                    st.hotkey_at(page, hk, t)
        sc = st.ev(page, "() => { const ts = __h.me().units().filter(u => u.type() !== 'Train').map(u => u.tile()); let x=0,y=0; for (const t of ts) { x+=__h.g.x(t); y+=__h.g.y(t); } return [Math.round(x/ts.length), Math.round(y/ts.length)]; }")
        # dispara a antiaerea/antimissil? so a base: lanca um missil para ver "recarregando"
        enemy = st.ev(page, "() => __h.enemyTile(false)")
        # deixa as nacoes construirem um pouco
        page.wait_for_timeout(15000)
        for vw, vh in [(1366, 768), (1920, 1080)]:
            page.set_viewport_size({"width": vw, "height": vh})
            page.wait_for_timeout(500)
            cj = center_js(vw, vh)
            for scale in [1.0, 1.8, 3.5, 7.0]:
                st.ev(page, cj, [sc[0], sc[1], scale])
                page.wait_for_timeout(500)
                p_ = os.path.join(st.OUT, f"icons-{vw}x{vh}-zoom{scale}.png")
                page.screenshot(path=p_)
                print("screenshot", p_)
        # estados: construindo (sem construcao instantanea nao da; desenha com uma
        # unidade Construction se houver) e recarregando (lanca um missil)
        page.set_viewport_size({"width": 1366, "height": 768})
        if enemy is not None:
            st.ev(page, center_js(1366, 768), [sc[0], sc[1], 1.0])
            page.wait_for_timeout(300)
            enemy = st.ev(page, "() => __h.enemyTile(false)")
            if enemy is not None:
                page.keyboard.press("Digit8")
                page.wait_for_timeout(150)
                st.click_tile(page, enemy)
                page.keyboard.press("Digit8")
                page.wait_for_timeout(150)
                st.click_tile(page, enemy)
        # com construcao instantanea nao ha estado "construindo" nem sempre
        # recarga: forca os dois estados so no desenho (UnitView do cliente)
        st.ev(page, """() => {
          const me = __h.me();
          const pick = t => me.units(t)[0];
          const reload = new Set(['SAM Launcher', 'Anti Air', 'Missile Silo'].map(pick).filter(Boolean).map(u => u.id()));
          const build = new Map(['Factory', 'Port', 'Defense Post'].map(t => me.units(t)[0] ?? null).filter(Boolean).map(u => [u.id(), u.type()]));
          const proto = Object.getPrototypeOf(pick('City'));
          const cd = proto.isInCooldown, ty = proto.type, ct = proto.constructionType;
          proto.isInCooldown = function () { return reload.has(this.id()) || cd.call(this); };
          proto.type = function () { return build.has(this.id()) ? 'Construction' : ty.call(this); };
          proto.constructionType = function () { return build.has(this.id()) ? build.get(this.id()) : ct.call(this); };
        }""")
        for scale in [1.8, 5.0]:
            st.ev(page, center_js(1366, 768), [sc[0], sc[1], scale])
            page.wait_for_timeout(600)
            page.screenshot(path=os.path.join(st.OUT, f"icons-states-zoom{scale}.png"))
        # nacoes (outras cores)
        nat = st.ev(page, "() => { const me = __h.me(); const us = __h.g.units('City','Port','Factory','Defense Post','Missile Silo','SAM Launcher','Anti Air','Airport').filter(u => u.owner() !== me); if (!us.length) return null; const t = us[0].tile(); return [__h.g.x(t), __h.g.y(t)]; }")
        if nat:
            for scale in [1.8, 5.0]:
                st.ev(page, center_js(1366, 768), [nat[0], nat[1], scale])
                page.wait_for_timeout(500)
                page.screenshot(path=os.path.join(st.OUT, f"icons-nations-zoom{scale}.png"))
        browser.close()
    print("erros no console:", len(errors))
    for e in errors[:10]:
        print("  ", e)


if __name__ == "__main__":
    main()
