// GUERRA SC: base64url proprio (sem a dependencia "jose", que era usada so
// para isto e nao carrega no Jest).
const ALPHA =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export const base64url = {
  encode(bytes: Uint8Array): string {
    let out = "";
    let i = 0;
    for (; i + 2 < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out +=
        ALPHA[(n >> 18) & 63] +
        ALPHA[(n >> 12) & 63] +
        ALPHA[(n >> 6) & 63] +
        ALPHA[n & 63];
    }
    const rest = bytes.length - i;
    if (rest === 1) {
      const n = bytes[i] << 16;
      out += ALPHA[(n >> 18) & 63] + ALPHA[(n >> 12) & 63];
    } else if (rest === 2) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out +=
        ALPHA[(n >> 18) & 63] + ALPHA[(n >> 12) & 63] + ALPHA[(n >> 6) & 63];
    }
    return out;
  },
  decode(input: string | Uint8Array): Uint8Array {
    const str =
      typeof input === "string" ? input : new TextDecoder().decode(input);
    const clean = str
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    const out: number[] = [];
    let buf = 0;
    let bits = 0;
    for (const ch of clean) {
      const v = ALPHA.indexOf(ch);
      if (v < 0) throw new Error("invalid base64url");
      buf = (buf << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((buf >> bits) & 0xff);
      }
    }
    return new Uint8Array(out);
  },
};

/**
 * Converts a UUID string to a base64url-encoded binary representation.
 * @param uuid - The UUID string (e.g., '123e4567-e89b-12d3-a456-426614174000')
 * @returns base64url string (e.g., 'Ej5FZ+i7EtOkVkJmFBdAAA')
 */
export function uuidToBase64url(uuid: string): string {
  const hex = uuid.replace(/-/g, "");
  const bytes = new Uint8Array(16);

  for (let i = 0; i < 16; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  return base64url.encode(bytes);
}

/**
 * Converts a base64url-encoded binary UUID back to its canonical UUID string.
 * @param encoded - base64url string (e.g., 'Ej5FZ+i7EtOkVkJmFBdAAA')
 * @returns UUID string (e.g., '123e4567-e89b-12d3-a456-426614174000')
 */
export function base64urlToUuid(encoded: string): string {
  const bytes = base64url.decode(encoded);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
