// GUERRA SC: serve o cliente compilado (static/) com as versoes .br/.gz
// geradas no build (tools/deploy/precompress.mjs). Comprimir na hora gastaria
// a pouca CPU do plano gratuito (0,1 CPU) e a franquia de trafego.
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";

interface Entry {
  file: string;
  br: boolean;
  gz: boolean;
}

const HASHED = /\.[0-9a-f]{16,}\.(js|css|bin|txt|svg|png|jpg|woff2?)$/i;

function walk(dir: string, base: string, out: Map<string, Entry>) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      walk(full, base, out);
      continue;
    }
    if (!item.isFile()) continue;
    if (item.name.endsWith(".br") || item.name.endsWith(".gz")) continue;
    if (item.name.includes(".hot-update.")) continue;
    const rel = "/" + path.relative(base, full).split(path.sep).join("/");
    out.set(rel, {
      file: full,
      br: fs.existsSync(full + ".br"),
      gz: fs.existsSync(full + ".gz"),
    });
  }
}

export function findStaticDir(): string {
  const candidates = [
    process.env.STATIC_DIR,
    path.resolve(process.cwd(), "static"),
  ].filter((p): p is string => !!p);
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "index.html"))) return c;
  }
  return candidates[candidates.length - 1];
}

export function staticFiles(staticDir: string) {
  const files = new Map<string, Entry>();
  if (fs.existsSync(staticDir)) walk(staticDir, staticDir, files);

  const handler = (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    let p: string;
    try {
      p = decodeURIComponent(req.path);
    } catch {
      return next();
    }
    if (p === "/") p = "/index.html";
    let entry = files.get(p);
    // Caminhos relativos (ex.: "flags/x.png") pedidos de /join/<codigo>
    // chegam como /join/flags/x.png: tenta sem o /join.
    if (!entry && p.startsWith("/join/")) {
      p = p.slice("/join".length);
      entry = files.get(p);
    }
    if (!entry) return next();
    sendEntry(req, res, next, p, entry);
  };

  const sendIndex = (req: Request, res: Response, next: NextFunction) => {
    const entry = files.get("/index.html");
    if (!entry) {
      res
        .status(503)
        .type("text/plain")
        .send(
          "GUERRA SC: o cliente ainda nao foi compilado (rode npm run build).",
        );
      return;
    }
    sendEntry(req, res, next, "/index.html", entry);
  };

  return { handler, sendIndex, count: files.size };
}

function sendEntry(
  req: Request,
  res: Response,
  next: NextFunction,
  p: string,
  entry: Entry,
) {
  const accept = String(req.headers["accept-encoding"] ?? "");
  let file = entry.file;
  if (entry.br && /\bbr\b/.test(accept)) {
    file += ".br";
    res.setHeader("Content-Encoding", "br");
  } else if (entry.gz && /\bgzip\b/.test(accept)) {
    file += ".gz";
    res.setHeader("Content-Encoding", "gzip");
  }
  if (entry.br || entry.gz) res.setHeader("Vary", "Accept-Encoding");
  // Content-Type pelo arquivo original (o "send" nao sobrescreve).
  res.type(path.extname(entry.file) || "application/octet-stream");
  let cache = "public, max-age=86400";
  if (p.endsWith(".html")) cache = "no-cache";
  else if (HASHED.test(p)) cache = "public, max-age=31536000, immutable";
  res.sendFile(
    file,
    {
      headers: { "Cache-Control": cache },
      cacheControl: false,
      dotfiles: "deny",
    },
    (err) => {
      if (err && !res.headersSent) next(err);
    },
  );
}
