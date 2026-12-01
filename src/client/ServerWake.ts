// GUERRA SC (fase 4, servidor): o plano gratuito do Render desliga o
// servidor depois de 15 minutos sem uso e leva cerca de 1 minuto para ligar
// de novo. Este modulo:
//  - envolve o fetch() das chamadas /api do proprio site: se o servidor nao
//    responder (erro de rede ou 502/503/504), mostra "Acordando o servidor…"
//    e tenta de novo ate ele voltar, em vez de dar erro;
//  - oferece setServerNotice() para avisos curtos (reconexao do WebSocket,
//    sala cheia etc.).
// Importado uma vez no inicio de Main.ts. Nao faz nada no build estatico.

const WAKE_TIMEOUT_MS = 150_000;
const RETRY_STATUS = new Set([502, 503, 504]);
const API_PATH = /^\/(w\d+\/)?api\//;

let noticeEl: HTMLDivElement | null = null;
let noticeTimer: number | null = null;

export function setServerNotice(text: string | null, timeoutMs = 0): void {
  if (typeof document === "undefined") return;
  if (noticeTimer !== null) {
    clearTimeout(noticeTimer);
    noticeTimer = null;
  }
  if (!text) {
    if (noticeEl) noticeEl.style.display = "none";
    return;
  }
  if (!noticeEl) {
    noticeEl = document.createElement("div");
    noticeEl.setAttribute("role", "status");
    noticeEl.setAttribute("aria-live", "polite");
    const st = noticeEl.style;
    st.position = "fixed";
    st.top = "12px";
    st.left = "50%";
    st.transform = "translateX(-50%)";
    st.zIndex = "100000";
    st.padding = "10px 18px";
    st.borderRadius = "10px";
    st.background = "rgba(20, 24, 33, 0.92)";
    st.color = "#fff";
    st.font = "600 15px system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
    st.boxShadow = "0 4px 16px rgba(0,0,0,0.35)";
    st.pointerEvents = "none";
    st.maxWidth = "90vw";
    st.textAlign = "center";
    document.body.appendChild(noticeEl);
  }
  noticeEl.textContent = text;
  noticeEl.style.display = "block";
  if (timeoutMs > 0) {
    noticeTimer = window.setTimeout(() => setServerNotice(null), timeoutMs);
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isOwnApi(input: RequestInfo | URL): boolean {
  try {
    const raw =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const url = new URL(raw, window.location.href);
    return (
      url.origin === window.location.origin && API_PATH.test(url.pathname)
    );
  } catch {
    return false;
  }
}

let waking: Promise<boolean> | null = null;

// Espera o servidor responder /healthz (uma espera so, dividida por todas as
// chamadas que falharam ao mesmo tempo).
function waitForServer(origFetch: typeof fetch): Promise<boolean> {
  if (waking) return waking;
  waking = (async () => {
    const start = Date.now();
    setServerNotice("Acordando o servidor… (pode levar até 1 minuto)");
    try {
      while (Date.now() - start < WAKE_TIMEOUT_MS) {
        try {
          const r = await origFetch(`/healthz?t=${Date.now()}`, {
            cache: "no-store",
          });
          if (r.ok) return true;
        } catch {
          // ainda dormindo
        }
        await sleep(2500);
      }
      return false;
    } finally {
      setServerNotice(null);
      waking = null;
    }
  })();
  return waking;
}

function install() {
  if (typeof window === "undefined" || !window.fetch) return;
  if (process.env.STATIC_SOLO) return;
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!isOwnApi(input) || input instanceof Request) {
      return origFetch(input, init);
    }
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await origFetch(input, init);
        if (!RETRY_STATUS.has(res.status) || attempt >= 3) return res;
      } catch (err) {
        if (attempt >= 3) throw err;
      }
      const ok = await waitForServer(origFetch);
      if (!ok) {
        setServerNotice(
          "O servidor não respondeu. Confira a internet e recarregue a página.",
          10000,
        );
        return origFetch(input, init);
      }
    }
  };
}

install();
