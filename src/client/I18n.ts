// GUERRA SC: carregamento de idioma. No original isto era um <script> inline
// no index.html que buscava /lang/<idioma>.json por fetch. Aqui as traducoes
// vao no proprio bundle (sem fetch, sem script inline -> compativel com CSP).
import en from "../../resources/lang/en.json";
import ptBR from "../../resources/lang/pt-BR.json";

export const LANGUAGES: Record<string, { name: string; data: any }> = {
  "pt-BR": { name: "Português (Brasil)", data: ptBR },
  en: { name: "English", data: en },
};
export const DEFAULT_LANG = "pt-BR";

const COMPONENTS = [
  "single-player-modal",
  "host-lobby-modal",
  "join-private-lobby-modal",
  "emoji-table",
  "leader-board",
  "build-menu",
  "win-modal",
  "game-starting-modal",
  "top-bar",
  "player-panel",
  "help-modal",
  "about-modal",
  "username-input",
  "public-lobby",
];

function lookup(obj: any, key: string): string | undefined {
  let text = obj;
  for (const k of key.split(".")) {
    text = text?.[k];
    if (text === undefined) return undefined;
  }
  return typeof text === "string" ? text : undefined;
}

export function applyTranslation(lang: string) {
  const translations = (LANGUAGES[lang] ?? LANGUAGES[DEFAULT_LANG]).data;
  (window as any).translations = translations;
  (window as any).defaultTranslations = LANGUAGES[DEFAULT_LANG].data;
  document.documentElement.lang = lang;
  document.title = translations.main?.title || document.title;
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.getAttribute("data-i18n");
    const text =
      lookup(translations, key) ??
      lookup((window as any).defaultTranslations, key);
    if (text) {
      element.textContent = text;
    }
  });
  COMPONENTS.forEach((tagName) => {
    const el = document.querySelector(tagName) as any;
    if (el && typeof el.requestUpdate === "function") {
      el.requestUpdate();
    }
  });
}

export function initI18n() {
  const stored = localStorage.getItem("lang");
  const lang = stored && LANGUAGES[stored] ? stored : DEFAULT_LANG;
  // Disponivel antes de qualquer componente renderizar.
  (window as any).translations = LANGUAGES[lang].data;
  (window as any).defaultTranslations = LANGUAGES[DEFAULT_LANG].data;
  const apply = () => {
    applyTranslation(lang);
    const selector = document.getElementById(
      "lang-selector",
    ) as HTMLSelectElement | null;
    if (selector) {
      selector.innerHTML = "";
      for (const [code, { name }] of Object.entries(LANGUAGES)) {
        const opt = document.createElement("option");
        opt.value = code;
        opt.textContent = name;
        selector.appendChild(opt);
      }
      selector.value = lang;
      selector.addEventListener("change", () => {
        localStorage.setItem("lang", selector.value);
        applyTranslation(selector.value);
      });
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", apply);
  } else {
    apply();
  }
}
