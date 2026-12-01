// GUERRA SC: loader do webpack usado so no build estatico (`--env static`).
// Converte um arquivo binario (os mapas .bin) em texto base64 puro ASCII,
// sem quebras de linha. Combinado com `type: "asset/resource"`, o webpack
// emite esse texto como arquivo separado (binary/<nome>.<hash>.bin.txt):
// o host do build estatico nao aceita a extensao .bin. O carregador
// (src/core/game/TerrainMapFileLoader.ts) decodifica quando a URL termina
// em .txt.
module.exports = function base64Loader(source) {
  return Buffer.from(source).toString("base64");
};
module.exports.raw = true;
