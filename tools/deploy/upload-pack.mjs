// GUERRA SC: prepara o projeto para subir no GitHub sem git.
//
//   npm run upload-pack        (ou: node tools/deploy/upload-pack.mjs)
//
// Gera, na pasta do projeto:
//   guerra-sc.zip          o projeto inteiro, sem node_modules, raw/,
//                          static/, dist/, build/ e screenshots/ (para
//                          guardar, mandar para outro PC etc.)
//   upload-github/parte-1, parte-2, ...
//                          as mesmas pastas e arquivos divididos em partes
//                          de no maximo 95 arquivos: o "Upload files" do
//                          site do GitHub aceita ate 100 arquivos por vez.
//                          Arraste o CONTEUDO de cada parte, uma de cada vez.
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const PART_SIZE = 95;
const MAX_FILE = 25 * 1024 * 1024; // limite do upload pelo site do GitHub

const EXCLUDE_DIRS = new Set([
  "node_modules",
  "raw",
  "static",
  "dist",
  "build",
  "out",
  "screenshots",
  ".git",
  "game-archive",
  "upload-github",
  "coverage",
  ".vscode",
  ".idea",
]);
const EXCLUDE_FILES = [/\.zip$/i, /^\.DS_Store$/, /^\.env$/, /^Thumbs\.db$/i];
// Nao precisam ir para o site (o Render nao usa)
const SKIP_IN_PARTS = [/^\.github\//, /^\.husky\//];

function walk(dir, rel, out) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${item.name}` : item.name;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      // pastas pesadas/geradas: so na raiz do projeto
      if (rel === "" && EXCLUDE_DIRS.has(item.name)) continue;
      if (item.name === "node_modules" || item.name === ".git") continue;
      walk(full, r, out);
    } else if (item.isFile()) {
      if (EXCLUDE_FILES.some((re) => re.test(item.name))) continue;
      out.push(r);
    }
  }
}

// ---------------------------------------------------------------- zip ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function dosTime(d) {
  const time =
    (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date =
    ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}
function writeZip(zipPath, files, prefix) {
  const fd = fs.openSync(zipPath, "w");
  const central = [];
  let offset = 0;
  const { time, date } = dosTime(new Date());
  for (const rel of files) {
    const data = fs.readFileSync(path.join(ROOT, rel));
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const name = Buffer.from(prefix + rel, "utf8");
    const crc = crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(0x0800, 6); // nomes em UTF-8
    h.writeUInt16LE(useDeflate ? 8 : 0, 8);
    h.writeUInt16LE(time, 10);
    h.writeUInt16LE(date, 12);
    h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(name.length, 26);
    h.writeUInt16LE(0, 28);
    fs.writeSync(fd, h);
    fs.writeSync(fd, name);
    fs.writeSync(fd, body);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(useDeflate ? 8 : 0, 10);
    c.writeUInt16LE(time, 12);
    c.writeUInt16LE(date, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(body.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([c, name]));
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  fs.writeSync(fd, cd);
  fs.writeSync(fd, end);
  fs.closeSync(fd);
}

// --------------------------------------------------------------- main ----
const files = [];
walk(ROOT, "", files);
files.sort();

const big = files.filter(
  (f) => fs.statSync(path.join(ROOT, f)).size > MAX_FILE,
);
if (big.length) {
  console.warn("Arquivos maiores que 25 MB (o site do GitHub recusa):", big);
}

const zipPath = path.join(ROOT, "guerra-sc.zip");
writeZip(zipPath, files, "guerra-sc/");
const zipMB = (fs.statSync(zipPath).size / 1048576).toFixed(1);

const outDir = path.join(ROOT, "upload-github");
fs.rmSync(outDir, { recursive: true, force: true });
const forParts = files.filter((f) => !SKIP_IN_PARTS.some((re) => re.test(f)));
let part = 0;
for (let i = 0; i < forParts.length; i += PART_SIZE) {
  part++;
  for (const rel of forParts.slice(i, i + PART_SIZE)) {
    const dst = path.join(outDir, `parte-${part}`, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), dst);
  }
}

console.log(`guerra-sc.zip: ${files.length} arquivos, ${zipMB} MB`);
console.log(
  `upload-github/: ${part} partes (parte-1 ... parte-${part}), ${forParts.length} arquivos`,
);
console.log(
  "No GitHub: Add file > Upload files > arraste o CONTEUDO de parte-1 > Commit changes; repita com as outras partes.",
);
