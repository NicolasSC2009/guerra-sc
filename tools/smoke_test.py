#!/usr/bin/env python3
"""Teste de fumaca do GUERRA SC (cliente estatico, modo solo) com Playwright.

Uso:
  npm run build-static
  python3 -m http.server 8790 --directory dist &      # ou outro host estatico
  python3 tools/smoke_test.py [http://127.0.0.1:8790/]

Para cada mapa: abre o menu, inicia partida solo, clica no centro para nascer,
manda expandir, espera, confere a classificacao (jogador + bots/nacoes com os
nomes do mapa), registra erros do console e grava capturas em screenshots/.
Sai com codigo 1 se houver erro de console ou se algo nao aconteceu.
"""
import os
import re
import sys
import time

from playwright.sync_api import sync_playwright

URL = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:8790/")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "screenshots")
os.makedirs(OUT, exist_ok=True)
CHROME = next((p for p in ["/usr/bin/google-chrome", "/usr/bin/chromium"] if os.path.exists(p)), None)

MAPS = [("SantaCatarina", "Santa Catarina"), ("Criciuma", "Criciúma")]


def shot(page, name):
    p = os.path.join(OUT, name + ".png")
    page.screenshot(path=p)
    print("  screenshot", os.path.relpath(p, ROOT))


def run_map(browser, key, label, problems):
    errors = []
    requests = []
    page = browser.new_page(viewport={"width": 1400, "height": 900})
    page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
    page.on("request", lambda r: requests.append(r.url))
    page.goto(URL)
    page.wait_for_selector("#single-player")
    page.wait_for_timeout(800)
    if key == "SantaCatarina":
        shot(page, "01-menu")
    page.click("#single-player")
    page.wait_for_timeout(600)
    page.click(f"map-display >> text={label}")
    page.wait_for_timeout(300)
    if key == "SantaCatarina":
        shot(page, "02-solo-modal")
    page.click("single-player-modal o-button[translationkey='single_modal.start'], single-player-modal button:has-text('Iniciar')")
    # espera o canvas do jogo
    page.wait_for_selector("canvas", timeout=60000)
    page.wait_for_timeout(2500)
    shot(page, f"{key}-10-spawn-phase")
    # nasce no centro da tela (o mapa comeca centralizado)
    page.mouse.click(700, 450)
    page.wait_for_timeout(9000)  # fim da fase de spawn
    shot(page, f"{key}-11-after-spawn")
    # expandir: clica em volta do proprio territorio (terra de ninguem)
    for dx, dy in [(40, 0), (-40, 0), (0, 40), (0, -40), (60, 60)]:
        page.mouse.click(700 + dx, 450 + dy)
        page.wait_for_timeout(400)
    page.wait_for_timeout(20000)
    shot(page, f"{key}-12-expansion")
    lb = page.evaluate("() => (() => { const el = document.querySelector('leader-board'); return ((el && el.shadowRoot) ? el.shadowRoot.textContent : (el ? el.innerText : '')) || ''; })()")
    print("  classificacao:", re.sub(r"\s+", " ", lb)[:300])
    names_ok = ("República de" in lb) or ("Tribo de" in lb)
    if not names_ok:
        problems.append(f"{key}: classificacao sem nacoes/bots com nomes do mapa")
    if "Anon" not in lb and not page.evaluate("() => !!document.querySelector('control-panel')"):
        problems.append(f"{key}: nao achei o jogador")
    # afasta o zoom para ver o mapa inteiro
    for _ in range(8):
        page.mouse.wheel(0, 600)
        page.wait_for_timeout(150)
    page.wait_for_timeout(1500)
    shot(page, f"{key}-13-overview")
    external = [u for u in requests if not u.startswith(URL.rstrip("/")) and not u.startswith("data:") and not u.startswith("blob:")]
    if external:
        problems.append(f"{key}: requisicoes externas: {external[:5]}")
    if errors:
        problems.append(f"{key}: erros de console: {errors[:8]}")
    print(f"  {key}: {len(requests)} requisicoes, {len(errors)} erros de console")
    page.close()


def main():
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        for key, label in MAPS:
            print("mapa", key)
            run_map(browser, key, label, problems)
        browser.close()
    if problems:
        print("PROBLEMAS:")
        for pr in problems:
            print(" -", pr)
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
