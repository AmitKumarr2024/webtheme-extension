import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const fixturesDirectory = fileURLToPath(
  new URL("./fixtures/", import.meta.url),
);
const fixtureFiles: Record<string, string> = {
  "/light": "light.html",
  "/dark": "dark.html",
  "/media": "media.html",
  "/dynamic": "dynamic.html",
  "/csp": "csp.html",
  "/article": "article.html",
  "/docs": "documentation.html",
  "/dashboard": "dashboard.html",
  "/form": "form.html",
};

export interface FixtureServer {
  origin: string;
  close: () => Promise<void>;
}

function createLargeDomPage(): string {
  const items = Array.from(
    { length: 5_000 },
    (_, index) => `<div class="dom-item">Fixture item ${index}</div>`,
  ).join("");
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Large DOM fixture</title>
<style>html,body{background:#fff;color:#111}.dom-item{padding:1px}</style>
</head><body><main><h1>Large DOM fixture</h1>${items}</main></body></html>`;
}

export async function startFixtureServer(): Promise<FixtureServer> {
  const server: Server = createServer((request, response) => {
    let pathname: string;
    try {
      pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    } catch {
      response.writeHead(400).end();
      return;
    }

    if (pathname === "/large-dom") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(createLargeDomPage());
      return;
    }

    if (pathname === "/fixture.css") {
      void readFile(`${fixturesDirectory}fixture.css`)
        .then((contents) => {
          response.writeHead(200, {
            "content-type": "text/css; charset=utf-8",
          });
          response.end(contents);
        })
        .catch(() => response.writeHead(404).end());
      return;
    }

    const fileName = fixtureFiles[pathname];
    if (!fileName) {
      response.writeHead(404).end("Not found");
      return;
    }

    void readFile(`${fixturesDirectory}${fileName}`)
      .then((contents) => {
        const headers: Record<string, string> = {
          "content-type": "text/html; charset=utf-8",
        };
        if (pathname === "/csp") {
          headers["content-security-policy"] =
            "default-src 'self' data:; style-src 'self'; script-src 'self'; img-src 'self' data:";
        }
        response.writeHead(200, headers);
        response.end(contents);
      })
      .catch(() => response.writeHead(404).end("Not found"));
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    throw new Error("Unable to determine local fixture server address.");
  }

  const { port } = address;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
