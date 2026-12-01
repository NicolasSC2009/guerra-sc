#!/usr/bin/env python3
"""GUERRA SC - teste ponta a ponta do modo online (fase 4).

Sobe nada: espera o servidor ja rodando (como no Render), por exemplo:

    npm run build
    PORT=10000 PUBLIC_LOBBY_SECONDS=25 node build/server.mjs &
    python3 tools/deploy/e2e_online.py http://127.0.0.1:10000 --minutes 3

O que faz (Chrome headless, 3 navegadores com perfis separados):
  1. A cria uma sala; B entra pelo link de convite (/join/<codigo>); C entra
     digitando o codigo EM MAIUSCULAS, passando por um proxy TCP local que
     simula a internet da escola;
  2. A inicia; os tres nascem; a partida anda N minutos com bots;
  3. no meio, o proxy derruba a conexao de C por 20 s e depois volta: C tem
     que reconectar e alcancar os outros;
  4. partida publica: D e E clicam no cartao "Proxima partida", esperam a
     contagem e jogam 40 s;
  5. mede a memoria (RSS) e a CPU do processo do servidor, e lista os erros
     do console.
"""
import argparse
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import smoke_test as st  # noqa: E402  (reaproveita HELPERS e funcoes)

W, H = st.W, st.H
OUT = os.path.join(ROOT, "screenshots", "online")


# ------------------------------------------------------------ proxy TCP ----
class FlakyProxy:
    """Repassa 127.0.0.1:listen -> 127.0.0.1:target; drop() corta tudo."""

    def __init__(self, listen, target):
        self.listen, self.target = listen, target
        self.down = False
        self.conns = []
        self.lock = threading.Lock()
        self.srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.srv.bind(("127.0.0.1", listen))
        self.srv.listen(64)
        threading.Thread(target=self._accept, daemon=True).start()

    def _accept(self):
        while True:
            c, _ = self.srv.accept()
            if self.down:
                c.close()
                continue
            try:
                u = socket.create_connection(("127.0.0.1", self.target))
            except OSError:
                c.close()
                continue
            with self.lock:
                self.conns += [c, u]
            for a, b in ((c, u), (u, c)):
                threading.Thread(target=self._pipe, args=(a, b), daemon=True).start()

    def _pipe(self, a, b):
        try:
            while True:
                d = a.recv(65536)
                if not d or self.down:
                    break
                b.sendall(d)
        except OSError:
            pass
        for s in (a, b):
            try:
                s.close()
            except OSError:
                pass

    def drop(self):
        self.down = True
        with self.lock:
            for s in self.conns:
                try:
                    s.shutdown(socket.SHUT_RDWR)
                    s.close()
                except OSError:
                    pass
            self.conns = []

    def restore(self):
        self.down = False


# ----------------------------------------------------------- servidor ----
def get_json(url):
    with urllib.request.urlopen(url, timeout=10) as r:
        return json.loads(r.read())


def server_pid(port):
    """PID do processo que escuta na porta (via /proc, sem ss/lsof)."""
    inodes = set()
    for fn in ("/proc/net/tcp", "/proc/net/tcp6"):
        try:
            for line in open(fn).read().splitlines()[1:]:
                f = line.split()
                if f[3] == "0A" and int(f[1].rsplit(":", 1)[1], 16) == port:
                    inodes.add(f[9])
        except OSError:
            pass
    for d in os.listdir("/proc"):
        if not d.isdigit():
            continue
        try:
            for fd in os.listdir(f"/proc/{d}/fd"):
                link = os.readlink(f"/proc/{d}/fd/{fd}")
                if link.startswith("socket:[") and link[8:-1] in inodes:
                    return int(d)
        except OSError:
            continue
    return None


def proc_stats(pid):
    """(rss MB, tempo de CPU em s) do processo."""
    with open(f"/proc/{pid}/status") as f:
        rss = int(re.search(r"VmRSS:\s+(\d+)", f.read()).group(1)) / 1024
    with open(f"/proc/{pid}/stat") as f:
        parts = f.read().split(")")[-1].split()
    ticks = os.sysconf("SC_CLK_TCK")
    cpu = (int(parts[11]) + int(parts[12])) / ticks
    return rss, cpu


# ------------------------------------------------------------ paginas ----
KEEP_TEST_FLAG = """
(() => {
  const keep = (url) => {
    if (url == null) return url;
    const u = new URL(String(url), location.href);
    if (!u.searchParams.has('gsc_test')) u.searchParams.set('gsc_test', '1');
    return u.pathname + u.search + u.hash;
  };
  const push = history.pushState.bind(history);
  const repl = history.replaceState.bind(history);
  history.pushState = (s, t, url) => push(s, t, keep(url));
  history.replaceState = (s, t, url) => repl(s, t, keep(url));
})();
"""


class Player:
    def __init__(self, browser, name, base):
        self.name, self.base = name, base
        self.ctx = browser.new_context(viewport={"width": W, "height": H})
        self.ctx.add_init_script(KEEP_TEST_FLAG)
        self.page = self.ctx.new_page()
        self.errors = []
        self.frames = {"turn": 0, "start": 0, "desync": 0, "error": 0}
        self.ws_closed = 0
        self.page.on("console", self._console)
        self.page.on("pageerror", lambda e: self.errors.append((time.time(), f"[pageerror] {e}")))
        self.page.on("websocket", self._ws)

    def _console(self, m):
        if m.type == "error":
            self.errors.append((time.time(), f"[console.error] {m.text}"))

    def _ws(self, ws):
        def frame(payload):
            if isinstance(payload, (bytes, bytearray)):
                return
            mt = re.match(r'\{"type":"(\w+)"', payload)
            if mt and mt.group(1) in self.frames:
                self.frames[mt.group(1)] += 1

        def closed(_=None):
            self.ws_closed += 1

        ws.on("framereceived", frame)
        ws.on("close", closed)

    def goto(self, path):
        sep = "&" if "?" in path else "?"
        self.page.goto(self.base + path + sep + "gsc_test=1")

    def ev(self, js, *a):
        return st.ev(self.page, js, *a)

    def wait_game(self, timeout_s):
        self.page.wait_for_function("() => !!window.__gscTest", timeout=timeout_s * 1000)
        self.ev(st.HELPERS)

    def spawn(self, cx, cy):
        t = self.ev("c => __h.spawnTile(c[0], c[1])", [cx, cy])
        self.ev("t => __h.center(__h.g.x(t), __h.g.y(t), 2.0)", t)
        self.page.wait_for_timeout(400)
        st.click_tile(self.page, t)
        return st.wait_until(self.page, "() => __h.me() && __h.me().numTilesOwned() > 0", 25)

    def state(self):
        return self.ev(
            """() => { const g = __h.g, me = g.myPlayer();
              return { ticks: g.ticks(), spawn: g.inSpawnPhase(),
                       alive: g.players().filter(p => p.isAlive()).length,
                       humans: g.players().filter(p => p.type() === 'HUMAN').length,
                       mine: me ? me.numTilesOwned() : -1 }; }"""
        )

    def shot(self, name):
        os.makedirs(OUT, exist_ok=True)
        self.page.screenshot(path=os.path.join(OUT, name + ".png"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("url", nargs="?", default="http://127.0.0.1:10000")
    ap.add_argument("--minutes", type=float, default=3.0)
    ap.add_argument("--proxy-port", type=int, default=10001)
    ap.add_argument("--skip-public", action="store_true")
    args = ap.parse_args()
    base = args.url.rstrip("/")
    port = int(base.rsplit(":", 1)[1])
    proxy = FlakyProxy(args.proxy_port, port)
    proxy_base = f"http://127.0.0.1:{args.proxy_port}"
    pid = server_pid(port)
    problems, report = [], {}

    def check(ok, what):
        print(("  OK   " if ok else "  FALHA ") + what, flush=True)
        if not ok:
            problems.append(what)

    rss0, cpu0 = proc_stats(pid) if pid else (0, 0)
    print(f"servidor pid {pid}: RSS inicial {rss0:.0f} MB", flush=True)
    samples = []

    def sample(label):
        if not pid:
            return
        rss, cpu = proc_stats(pid)
        h = get_json(base + "/healthz")
        samples.append((time.time(), rss, cpu, label, h))
        print(f"  [{label}] RSS {rss:.0f} MB, salas {h['games']}, jogadores {h['clients']}", flush=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=st.CHROME,
            headless=True,
            args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio"],
        )
        A = Player(browser, "A", base)
        B = Player(browser, "B", base)
        C = Player(browser, "C", proxy_base)
        players = [A, B, C]

        # ---- 1. sala privada
        print("1) sala privada", flush=True)
        A.goto("/")
        A.page.wait_for_selector("#host-lobby-button", timeout=60000)
        A.page.click("#host-lobby-button")
        A.page.wait_for_function(
            "() => /^[A-Za-z0-9]{8}$/.test((document.querySelector('#lobby-code')?.textContent || '').trim())",
            timeout=30000,
        )
        code = A.page.text_content("#lobby-code").strip()
        check(True, f"sala criada, codigo {code}")
        A.shot("01-host")

        B.goto(f"/join/{code.lower()}")
        C.goto("/")
        C.page.wait_for_selector("#join-private-lobby-button", timeout=60000)
        C.page.click("#join-private-lobby-button")
        C.page.fill("#lobbyIdInput", code.upper())
        C.page.click("#join-lobby-submit")
        ok = False
        for _ in range(60):
            info = get_json(f"{base}/api/game/{code}")
            if len(info.get("clients", [])) >= 3:
                ok = True
                break
            time.sleep(1)
        check(ok, f"3 jogadores na sala (B pelo link, C pelo codigo em maiusculas): {len(info.get('clients', []))}")
        C.shot("02-join")
        A.shot("03-host-3-players")
        cfg = info.get("gameConfig", {})
        report["private_config"] = cfg
        print(f"  config: mapa {cfg.get('gameMap')}, bots {cfg.get('bots')}, modo {cfg.get('gameMode')}, dificuldade {cfg.get('difficulty')}")
        sample("lobby")

        A.page.click("#start-private-game")
        for pl in players:
            pl.wait_game(90)
        check(True, "partida comecou nos 3 navegadores")
        g = A.ev("() => [__h.g.width(), __h.g.height()]")
        spots = [(g[0] * 0.3, g[1] * 0.4), (g[0] * 0.6, g[1] * 0.5), (g[0] * 0.45, g[1] * 0.7)]
        for pl, (x, y) in zip(players, spots):
            check(pl.spawn(int(x), int(y)), f"{pl.name} nasceu")
        st.wait_until(A.page, "() => !__h.g.inSpawnPhase()", 60)
        s = A.state()
        check(s["humans"] == 3, f"3 humanos na partida (alive {s['alive']} incluindo bots)")
        report["private_alive_after_spawn"] = s["alive"]
        A.shot("04-after-spawn")
        sample("depois do nascimento")

        # ---- 2. partida andando + queda de C
        total = args.minutes * 60
        t0 = time.time()
        dropped = restored = False
        drop_at, drop_len = min(60, total / 3), 20
        caught_up = None
        while time.time() - t0 < total:
            el = time.time() - t0
            if not dropped and el >= drop_at:
                print(f"  derrubando a conexao de C ({drop_len} s)", flush=True)
                C.ws_closed_before = C.ws_closed
                proxy.drop()
                dropped, drop_time = True, time.time()
            if dropped and not restored and time.time() - drop_time >= drop_len:
                proxy.restore()
                restored, restore_time = True, time.time()
                print("  conexao de C restaurada", flush=True)
            if restored and caught_up is None:
                ta, tc = A.state()["ticks"], C.state()["ticks"]
                if abs(ta - tc) <= 20:
                    caught_up = time.time() - restore_time
                    print(f"  C alcancou A em {caught_up:.1f} s (ticks A {ta}, C {tc})", flush=True)
            # mexe um pouco (ataques do jogador nos vizinhos) a cada 15 s
            if int(el) % 30 < 2:
                sample(f"{int(el)} s")
            time.sleep(2)
        check(dropped and restored, "conexao de C caiu e voltou")
        check(C.ws_closed > getattr(C, "ws_closed_before", 0), f"WebSocket de C fechou na queda ({C.ws_closed} fechamentos)")
        check(caught_up is not None, f"C reconectou e alcancou os outros ({caught_up and round(caught_up, 1)} s)")
        states = [pl.state() for pl in players]
        report["private_final"] = states
        ticks = [s["ticks"] for s in states]
        check(max(ticks) - min(ticks) <= 30, f"os 3 no mesmo turno (ticks {ticks})")
        # (um jogador parado pode ser conquistado pelos bots: so informa)
        print(f"  territorio final (tiles): {[s['mine'] for s in states]}")
        check(all(pl.frames["desync"] == 0 for pl in players), "sem dessincronia")
        for pl in players:
            pl.shot(f"05-final-{pl.name}")
        sample("fim da privada")
        for pl in players:
            report[f"frames_{pl.name}"] = dict(pl.frames)

        # ---- 3. partida publica
        if not args.skip_public:
            print("3) partida publica", flush=True)
            D = Player(browser, "D", base)
            E = Player(browser, "E", base)
            for pl in (D, E):
                pl.goto("/")
                pl.page.wait_for_selector("#public-lobby-card", timeout=60000)
            # se a contagem esta no fim, espera a proxima
            for _ in range(40):
                lob = get_json(base + "/api/public_lobbies")["lobbies"]
                if lob and lob[0]["msUntilStart"] > 10000:
                    break
                time.sleep(1)
            D.page.wait_for_timeout(1500)
            card = D.page.text_content("#public-lobby-card") or ""
            check(bool(re.search(r"\d+\s*s", card)), f"cartao mostra contagem: {' '.join(card.split())[:120]}")
            lob = get_json(base + "/api/public_lobbies")["lobbies"]
            report["public_lobby"] = lob[0] if lob else None
            D.shot("06-public-card")
            for pl in (D, E):
                pl.page.click("#public-lobby-card")
            wait_s = (lob[0]["msUntilStart"] / 1000 if lob else 60) + 45
            for pl in (D, E):
                pl.wait_game(int(wait_s))
            check(True, "partida publica comecou para D e E")
            g = D.ev("() => [__h.g.width(), __h.g.height()]")
            check(D.spawn(int(g[0] * 0.35), int(g[1] * 0.45)), "D nasceu")
            check(E.spawn(int(g[0] * 0.6), int(g[1] * 0.6)), "E nasceu")
            st.wait_until(D.page, "() => !__h.g.inSpawnPhase()", 60)
            time.sleep(40)
            sd, se = D.state(), E.state()
            report["public_final"] = [sd, se]
            check(abs(sd["ticks"] - se["ticks"]) <= 30 and sd["ticks"] > 100, f"publica andando (ticks {sd['ticks']}, {se['ticks']}; vivos {sd['alive']})")
            D.shot("07-public-game")
            sample("publica")
            players += [D, E]
            nxt = []
            for _ in range(5):
                nxt = get_json(base + "/api/public_lobbies")["lobbies"]
                if nxt:
                    break
                time.sleep(1)
            check(len(nxt) == 1 and nxt[0]["gameID"] != (lob[0]["gameID"] if lob else ""), "proxima partida publica ja em contagem (rodizio)")
            # rodizio: quando a partida em contagem sai (comeca ou expira), a
            # proxima e do outro mapa
            if nxt:
                cur = nxt[0]
                new = None
                for _ in range(int(cur["msUntilStart"] / 1000) + 10):
                    time.sleep(1)
                    l2 = get_json(base + "/api/public_lobbies")["lobbies"]
                    if l2 and l2[0]["gameID"] != cur["gameID"]:
                        new = l2[0]
                        break
                check(
                    new is not None and new["gameConfig"]["gameMap"] != cur["gameConfig"]["gameMap"],
                    f"rodizio trocou o mapa ({cur['gameConfig']['gameMap']} -> {new and new['gameConfig']['gameMap']})",
                )

        # ---- erros do console
        print("erros do console:", flush=True)
        outage = (drop_time - 1, restore_time + 15) if dropped else (0, 0)
        for pl in players:
            for t, e in pl.errors:
                during = pl is C and outage[0] <= t <= outage[1]
                tag = "(durante a queda simulada)" if during else ""
                print(f"  {pl.name}: {e[:200]} {tag}")
                if not during:
                    problems.append(f"erro no console de {pl.name}: {e[:120]}")
        n = sum(len(pl.errors) for pl in players)
        print(f"  total: {n}")
        browser.close()

    time.sleep(3)
    sample("navegadores fechados")
    if samples:
        rss_max = max(s[1] for s in samples)
        dur = samples[-1][0] - samples[0][0]
        cpu = samples[-1][2] - samples[0][2]
        print(f"\nservidor: RSS max {rss_max:.0f} MB; CPU {cpu:.1f} s em {dur:.0f} s = {100 * cpu / max(dur, 1):.1f}% de 1 nucleo")
        report["server"] = {"rss_start": rss0, "rss_max": rss_max, "cpu_s": cpu, "dur_s": dur}
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "report.json"), "w") as f:
        json.dump({"problems": problems, **report}, f, indent=1, default=str)
    print("\nPROBLEMAS:" if problems else "\nTUDO OK", *problems, sep="\n  ")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
