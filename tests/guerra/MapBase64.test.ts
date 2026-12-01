// GUERRA SC: no build estatico os mapas saem como .bin.txt em base64
// (tools/webpack/base64-loader.cjs) e o carregador decodifica com
// decodeBase64. Confere a ida e volta com um mapa real.
import fs from "fs";
import path from "path";
import {
  decodeBase64,
  parseMapBin,
} from "../../src/core/game/TerrainMapFileLoader";

describe("mapas em base64 (build estatico)", () => {
  test("decodeBase64 devolve os mesmos bytes do .bin", () => {
    const raw = fs.readFileSync(
      path.join(__dirname, "../../resources/maps/CriciumaMini.bin"),
    );
    const decoded = decodeBase64(raw.toString("base64"));
    expect(decoded.length).toBe(raw.length);
    expect(Buffer.from(decoded).equals(raw)).toBe(true);
    const { meta } = parseMapBin(decoded);
    expect(meta.width * meta.height + 4).toBe(raw.length);
  });

  test("decodeBase64 aceita quebras de linha e padding", () => {
    expect(Array.from(decodeBase64("AAEC\n/w==\n"))).toEqual([0, 1, 2, 255]);
    expect(Array.from(decodeBase64(""))).toEqual([]);
  });
});
