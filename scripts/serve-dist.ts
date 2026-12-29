#!/usr/bin/env bun
/**
 * CI script: serve the built site with its production headers applied.
 *
 * `astro preview` ignores public/_headers, so the e2e security spec
 * and the Lighthouse job would never see the Content-Security-Policy
 * the site ships with. This server answers static files from dist/
 * with the _headers rules applied (src/utils/headersFile.ts) and the
 * same nearest-404.html fallback Cloudflare Pages uses.
 *
 * Usage:
 *   bun run scripts/serve-dist.ts [--port 4324] [--root dist]
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { extname, dirname, join, resolve } from "node:path";

import { headersForPath, parseHeadersFile, type HeadersRule } from "../src/utils/headersFile";

function argumentValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const root = resolve(argumentValue("--root") ?? "dist");
const port = Number(argumentValue("--port") ?? 4323);

if (!existsSync(root)) {
  console.error(`Error: ${root} not found. Run "bun run build" first.`);
  process.exit(1);
}

const headersFilePath = join(root, "_headers");
const rules: HeadersRule[] = existsSync(headersFilePath) ? parseHeadersFile(readFileSync(headersFilePath, "utf8")) : [];

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json",
};

function sendFile(
  response: ServerResponse,
  filePath: string,
  status: number,
  headers: Record<string, string>,
  head: boolean,
): void {
  const body = readFileSync(filePath);
  response.writeHead(status, {
    ...headers,
    "Content-Type": CONTENT_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream",
    "Content-Length": String(body.length),
  });
  response.end(head ? undefined : body);
}

/** The nearest 404.html walking up from the requested path, as Cloudflare Pages resolves it. */
function notFoundFile(pathname: string): string | null {
  let directory = join(root, pathname);
  while (directory.startsWith(root)) {
    const candidate = join(directory, "404.html");
    if (existsSync(candidate)) return candidate;
    directory = dirname(directory);
  }
  return null;
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const pathname = decodeURIComponent(url.pathname);
  const headers = headersForPath(rules, pathname);
  const head = request.method === "HEAD";
  const candidate = join(root, pathname);

  if (existsSync(candidate) && statSync(candidate).isDirectory()) {
    if (!pathname.endsWith("/")) {
      response.writeHead(308, { ...headers, Location: `${pathname}/${url.search}` });
      response.end();
      return;
    }
    const index = join(candidate, "index.html");
    if (existsSync(index)) {
      sendFile(response, index, 200, headers, head);
      return;
    }
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    sendFile(response, candidate, 200, headers, head);
    return;
  }

  const fallback = notFoundFile(pathname);
  if (fallback) {
    sendFile(response, fallback, 404, headers, head);
    return;
  }
  response.writeHead(404, headers);
  response.end("Not Found");
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${root} with its _headers on http://127.0.0.1:${port}`);
});
