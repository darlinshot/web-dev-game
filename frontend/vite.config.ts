import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from "node:url";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const levelsDir = fileURLToPath(new URL("../levels", import.meta.url));

/** Dev-only bridge so the level editor can list/load/save files in `levels/`. */
function levelsApi(): Plugin {
  return {
    name: "night-shift-levels-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const path = url.pathname;
        const send = (status: number, body: unknown): void => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(body));
        };

        if (path === "/__levels/list" && req.method === "GET") {
          try {
            mkdirSync(levelsDir, { recursive: true });
            const names = readdirSync(levelsDir)
              .filter((name) => name.endsWith(".level.json"))
              .sort();
            send(200, names);
          } catch {
            send(200, []);
          }
          return;
        }

        if (path === "/__levels/load" && req.method === "GET") {
          const name = url.searchParams.get("name") ?? "";
          if (!/^[A-Za-z0-9._-]+$/.test(name) || name.includes("..")) {
            send(400, { error: "Invalid level name" });
            return;
          }
          try {
            const text = readFileSync(`${levelsDir}/${name}`, "utf8");
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(text);
          } catch {
            send(404, { error: "Level not found" });
          }
          return;
        }

        if (path === "/__levels/save" && req.method === "POST") {
          const chunks: Buffer[] = [];
          req.on("data", (chunk: Buffer) => chunks.push(chunk));
          req.on("end", () => {
            try {
              const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
              if (typeof body !== "object" || body === null) throw new Error("Invalid body");
              const record = body as Record<string, unknown>;
              const name = record.name;
              if (typeof name !== "string" || !/^[A-Za-z0-9._-]+$/.test(name) || name.includes("..")) {
                throw new Error("Invalid name");
              }
              mkdirSync(levelsDir, { recursive: true });
              writeFileSync(`${levelsDir}/${name}`, JSON.stringify(record.level ?? null, null, 2), "utf8");
              send(200, { ok: true });
            } catch (error) {
              send(400, { error: error instanceof Error ? error.message : "Save failed" });
            }
          });
          return;
        }

        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@/game": fileURLToPath(new URL("./src/game", import.meta.url)),
    }
  },
  plugins: [react(), levelsApi()],
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
