import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";

function apiRequestLog(): Plugin {
  return {
    name: "platform-api-request-log",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const nodeRequest = request as typeof request & {
          url?: string;
          method?: string;
        };
        const path = (nodeRequest.url || "/").split("?", 1)[0];
        if (!path.startsWith("/api")) {
          next();
          return;
        }
        const started = performance.now();
        let completed = false;
        const finish = (event: "request" | "error") => {
          if (completed) return;
          completed = true;
          const status = event === "error" ? 499 : response.statusCode;
          const elapsed = Math.round((performance.now() - started) * 100) / 100;
          const line = `frontend_api event=${event} method=${nodeRequest.method || "GET"} route=${path} status=${status} duration_ms=${elapsed}`;
          (status >= 500 || event === "error" ? console.error : console.info)(
            line,
          );
        };
        response.once("finish", () => finish("request"));
        response.once("close", () => finish("error"));
        next();
      });
    },
  };
}

function backendHotSync(apiPort: number): Plugin {
  const dataFile = decodeURIComponent(
    new URL("./backend/data/showcase.json", import.meta.url).pathname,
  );
  const backendDir = decodeURIComponent(
    new URL("./backend", import.meta.url).pathname,
  );
  const normalize = (p: string) => p.replace(/\\/g, "/");

  return {
    name: "platform-backend-hot-sync",
    configureServer(server) {
      server.watcher.add([dataFile, backendDir]);
      let timer: ReturnType<typeof setTimeout> | undefined;

      const waitAndNotify = async (kind: "code" | "data") => {
        if (kind === "code") {
          for (let i = 0; i < 25; i++) {
            try {
              const res = await fetch(`http://127.0.0.1:${apiPort}/api/health`);
              if (res.ok) break;
            } catch {
              /* Uvicorn 重载重启期间短暂不可达 */
            }
            await new Promise((resolve) => setTimeout(resolve, 150));
          }
        }
        server.ws.send({
          type: "custom",
          event: "platform:backend-updated",
          data: { kind },
        });
      };

      const onFileChange = (file: string) => {
        const normalized = normalize(file);
        if (
          normalized === normalize(dataFile) ||
          normalized.startsWith(normalize(backendDir) + "/data/") ||
          normalized.startsWith(normalize(backendDir) + "/artifacts/")
        ) {
          void waitAndNotify("data");
          return;
        }
        if (
          normalized.startsWith(normalize(backendDir) + "/") &&
          normalized.endsWith(".py") &&
          !normalized.includes("/tests/") &&
          !normalized.includes("/__pycache__/")
        ) {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            void waitAndNotify("code");
          }, 200);
        }
      };

      server.watcher.on("change", onFileChange);
      server.watcher.on("add", onFileChange);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "PLATFORM_");
  const apiPort = Number(env.PLATFORM_API_PORT || 8100);
  const frontendPort = Number(env.PLATFORM_FRONTEND_PORT || 5173);
  if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
    throw new Error("PLATFORM_API_PORT 必须是 1 到 65535 之间的整数");
  }
  if (
    !Number.isInteger(frontendPort) ||
    frontendPort < 1 ||
    frontendPort > 65535
  ) {
    throw new Error("PLATFORM_FRONTEND_PORT 必须是 1 到 65535 之间的整数");
  }

  const target = `http://127.0.0.1:${apiPort}`;
  const configureProxyError: NonNullable<ProxyOptions["configure"]> = (
    proxy,
  ) => {
    (
      proxy as unknown as {
        on: (
          event: string,
          handler: (
            error: Error & { code?: string },
            request: { url?: string; method?: string },
          ) => void,
        ) => void;
      }
    ).on("error", (error, request) => {
      const path = (request.url || "/").split("?", 1)[0];
      console.error(
        `frontend_api event=proxy_error method=${request.method || "GET"} route=${path} error=${error.name || "ProxyError"} code=${error.code || "unknown"}`,
      );
    });
  };

  return {
    plugins: [react(), apiRequestLog(), backendHotSync(apiPort)],
    server: {
      host: "127.0.0.1",
      port: frontendPort,
      strictPort: true,
      proxy: {
        "/api": {
          target,
          changeOrigin: false,
          configure: configureProxyError,
        },
        "/files": {
          target,
          changeOrigin: false,
          configure: configureProxyError,
        },
      },
    },
    build: {
      outDir: "dist",
      sourcemap: false,
      emptyOutDir: true,
    },
  };
});
