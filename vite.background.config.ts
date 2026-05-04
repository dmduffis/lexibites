import path from "node:path";
import { defineConfig } from "vite";

/**
 * MV3 service worker must load as a single module graph. The main Vite build
 * emits shared chunks under `assets/`; missing files causes registration to
 * fail (Chrome status 2). This pass inlines imports into `dist/background.js`.
 */
export default defineConfig({
  base: "./",
  build: {
    emptyOutDir: false,
    outDir: "dist",
    lib: {
      entry: path.resolve(__dirname, "src/background.ts"),
      name: "background",
      fileName: () => "background.js",
      formats: ["es"],
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
