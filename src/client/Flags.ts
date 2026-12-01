// GUERRA SC (fase 3): bandeiras das cidades de SC (codigo = id IBGE).
// Os PNGs vem de data/flags/ (ver tools/make_flags.py e data/flags/sources.json).
import FlagList from "./data/flags.json";

export interface FlagInfo {
  code: string;
  name: string;
  license: string | null;
  author: string | null;
  url: string | null;
}

export const FLAGS: FlagInfo[] = FlagList as FlagInfo[];
const BY_CODE = new Map(FLAGS.map((f) => [f.code, f]));

export function isKnownFlag(code: string | undefined | null): boolean {
  return !!code && BY_CODE.has(code);
}

export function flagName(code: string): string {
  return BY_CODE.get(code)?.name ?? "";
}

// Com servidor, caminho absoluto (a pagina pode ser /join/<codigo>); no build
// estatico (que pode ficar num subdiretorio), relativo.
const FLAG_BASE = process.env.STATIC_SOLO ? "flags/" : "/flags/";

/** URL da imagem da bandeira; "" quando o codigo nao e conhecido. */
export function flagUrl(code: string | undefined | null): string {
  return isKnownFlag(code) ? `${FLAG_BASE}${code}.png` : "";
}

export const NO_FLAG_URL = `${FLAG_BASE}xx.svg`;
