import path from "node:path";
import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";

/** Remind devs: this dev server is the *extension* shell, not the Next.js marketing site. */
function extensionDevHint(): Plugin {
  return {
    name: "lexibites-extension-dev-hint",
    configureServer(server: ViteDevServer) {
      server.httpServer?.once("listening", () => {
        // eslint-disable-next-line no-console
        console.log(
          "\n\x1b[33m[LexiBites]\x1b[0m  Vite is serving the \x1b[1mextension\x1b[0m UI (Bites / Library) — not the landing page.\n" +
            "            For the marketing site + /login, run:  \x1b[32mnpm run dev\x1b[0m  →  \x1b[32mhttp://localhost:3000\x1b[0m\n" +
            "            (or \x1b[32mnpm run dev --prefix web\x1b[0m)\n",
        );
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [react(), extensionDevHint()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        background: path.resolve(__dirname, "src/background.ts"),
      },
      output: {
        entryFileNames: (chunkInfo) =>
          chunkInfo.name === "background" ? "background.js" : "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
