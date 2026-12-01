// GUERRA SC: gera .br e .gz de cada arquivo de texto/binario do cliente em
// static/. O servidor manda a versao comprimida pronta (StaticFiles.ts), sem
// gastar CPU comprimindo a cada pedido.
import fs from "fs";
import path from "path";
import zlib from "zlib";

const dir = process.argv[2] ?? "static";
const exts = new Set([
  ".js",
  ".css",
  ".html",
  ".svg",
  ".json",
  ".bin",
  ".txt",
  ".map",
  ".ico",
]);
let count = 0;
let before = 0;
let after = 0;

function walk(d) {
  for (const item of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, item.name);
    if (item.isDirectory()) walk(full);
    else if (item.isFile()) maybeCompress(full);
  }
}

function maybeCompress(file) {
  if (file.endsWith(".br") || file.endsWith(".gz")) return;
  if (file.includes(".hot-update.")) return;
  if (!exts.has(path.extname(file).toLowerCase())) return;
  const data = fs.readFileSync(file);
  if (data.length < 1024) return;
  const br = zlib.brotliCompressSync(data, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  });
  const gz = zlib.gzipSync(data, { level: 9 });
  if (br.length < data.length * 0.95) fs.writeFileSync(file + ".br", br);
  if (gz.length < data.length * 0.95) fs.writeFileSync(file + ".gz", gz);
  count++;
  before += data.length;
  after += Math.min(br.length, data.length);
}

if (!fs.existsSync(dir)) {
  console.error(
    `precompress: pasta ${dir} nao existe (rode npm run build-prod)`,
  );
  process.exit(1);
}
walk(dir);
console.log(
  `precompress: ${count} arquivos, ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB (brotli)`,
);
