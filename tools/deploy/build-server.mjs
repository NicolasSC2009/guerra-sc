// GUERRA SC: junta o servidor (TypeScript) num unico arquivo JS,
// build/server.mjs, que roda com `node build/server.mjs` sem ts-node
// (menos memoria no plano gratuito do Render e partida mais rapida).
import { build } from "esbuild";

await build({
  entryPoints: ["src/server/Server.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  outfile: "build/server.mjs",
  // Opcionais do pacote ws (aceleradores nativos); ele funciona sem eles.
  external: ["bufferutil", "utf-8-validate"],
  // Pacotes CommonJS (express etc.) usam require() dentro do bundle ESM.
  banner: {
    js: "import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);",
  },
  define: { "process.env.STATIC_SOLO": '""' },
  legalComments: "eof",
  logLevel: "info",
});
