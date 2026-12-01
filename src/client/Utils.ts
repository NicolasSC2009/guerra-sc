export function renderTroops(troops: number): string {
  return renderNumber(troops / 10);
}

export function renderNumber(input: number | bigint): string {
  let num = Math.max(Number(input), 0);

  if (num >= 10_000_000) {
    const value = Math.floor(num / 100000) / 10;
    return value.toFixed(1) + "M";
  } else if (num >= 1_000_000) {
    const value = Math.floor(num / 10000) / 100;
    return value.toFixed(2) + "M";
  } else if (num >= 100000) {
    return Math.floor(num / 1000) + "K";
  } else if (num >= 10000) {
    const value = Math.floor(num / 100) / 10;
    return value.toFixed(1) + "K";
  } else if (num >= 1000) {
    const value = Math.floor(num / 10) / 100;
    return value.toFixed(2) + "K";
  } else {
    return Math.floor(num).toString();
  }
}

// GUERRA SC: dinheiro em reais. Ex.: 125000 -> "R$ 125 mil",
// 1125000 -> "R$ 1,125 mi", 35000000 -> "R$ 35 mi".
export function renderGold(input: number | bigint): string {
  const n = Math.max(0, Math.floor(Number(input)));
  const fmt = (v: number, maxDec: number) =>
    v.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec,
    });
  if (n >= 1_000_000) {
    const dec = n >= 100_000_000 ? 0 : n >= 10_000_000 ? 1 : 3;
    const v = Math.floor((n / 1_000_000) * 10 ** dec) / 10 ** dec;
    return `R$ ${fmt(v, dec)} mi`;
  }
  if (n >= 1000) {
    const dec = n >= 100_000 ? 0 : 1;
    const v = Math.floor((n / 1000) * 10 ** dec) / 10 ** dec;
    return `R$ ${fmt(v, dec)} mil`;
  }
  return `R$ ${n}`;
}

// Preco exato (sem arredondar para baixo): 31.250 -> "R$ 31,25 mil",
// 281.250 -> "R$ 281,25 mil", 1.125.000 -> "R$ 1,125 mi".
export function renderPrice(input: number | bigint): string {
  const n = Math.max(0, Math.floor(Number(input)));
  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    });
  if (n >= 1_000_000) return `R$ ${fmt(n / 1_000_000)} mi`;
  if (n >= 1000) return `R$ ${fmt(n / 1000)} mil`;
  return `R$ ${n}`;
}

export function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");

  // Set canvas style to fill the screen
  canvas.style.position = "fixed";
  canvas.style.left = "0";
  canvas.style.top = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "none";

  return canvas;
}
/**
 * A polyfill for crypto.randomUUID that provides fallback implementations
 * for older browsers, particularly Safari versions < 15.4
 */
export function generateCryptoRandomUUID(): string {
  // Type guard to check if randomUUID is available
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  // Fallback using crypto.getRandomValues
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    return (([1e7] as any) + -1e3 + -4e3 + -8e3 + -1e11).replace(
      /[018]/g,
      (c: number): string =>
        (
          c ^
          (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))
        ).toString(16),
    );
  }

  // Last resort fallback using Math.random
  // Note: This is less cryptographically secure but ensures functionality
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
    /[xy]/g,
    (c: string): string => {
      const r: number = (Math.random() * 16) | 0;
      const v: number = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    },
  );
}

export function translateText(
  key: string,
  params: Record<string, string | number> = {},
): string {
  const keys = key.split(".");
  let text: any = (window as any).translations;

  for (const k of keys) {
    text = text?.[k];
    if (!text) break;
  }

  if (!text && (window as any).defaultTranslations) {
    text = (window as any).defaultTranslations;
    for (const k of keys) {
      text = text?.[k];
      if (!text) return key;
    }
  }

  if (typeof text !== "string") return key;
  for (const [param, value] of Object.entries(params)) {
    text = text.replace(`{${param}}`, String(value));
  }

  return text;
}

// GUERRA SC: volta ao menu principal. No build estatico (que pode estar num
// subdiretorio) recarrega a propria pagina; com servidor, vai para "/".
export function goToMenu(): void {
  if (process.env.STATIC_SOLO) {
    window.location.href = window.location.pathname;
  } else {
    window.location.href = "/";
  }
}
