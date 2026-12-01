import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

async function puertoDisponible() {
  return new Promise((resolve, reject) => {
    const servidor = createServer();
    servidor.on("error", reject);
    servidor.listen(0, "127.0.0.1", () => {
      const puerto = servidor.address().port;
      servidor.close(() => resolve(puerto));
    });
  });
}

export default defineConfig(async ({ command }) => {
  // En GitHub Pages el sitio se sirve en /<repositorio>/, así que la base se
  // define en tiempo de build con VITE_BASE_PATH. En local queda en "/".
  const base = process.env.VITE_BASE_PATH || "/";

  if (command !== "serve") return { base, plugins: [react()] };

  const puerto = await puertoDisponible();
  const directorioPublico = fileURLToPath(new URL("./public", import.meta.url));
  const php = process.env.PHP_BINARY || (existsSync("C:/xampp/php/php.exe") ? "C:/xampp/php/php.exe" : "php");

  return {
    base,
    plugins: [
      react(),
      {
        name: "cuadernos-php",
        configureServer(server) {
          let cerrando = false;
          const proceso = spawn(php, ["-S", `127.0.0.1:${puerto}`, "-t", directorioPublico], { stdio: "ignore" });
          proceso.on("error", () => console.error("No se pudo iniciar PHP para los cuadernos."));
          proceso.on("exit", (code) => {
            if (!cerrando && code !== 0) console.error("El servicio de cuadernos se detuvo.");
          });
          server.httpServer?.once("close", () => {
            cerrando = true;
            proceso.kill();
          });
        },
      },
    ],
    server: {
      proxy: {
        "/api/cuadernos.php": {
          target: `http://127.0.0.1:${puerto}`,
          changeOrigin: false,
        },
      },
    },
  };
});