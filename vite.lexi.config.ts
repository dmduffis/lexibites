import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Single-file IIFE for MV3 content script (no shared chunks vs popup bundle). */
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    emptyOutDir: false,
    outDir: "dist",
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: path.resolve(__dirname, "src/lexi/bootstrap.tsx"),
      output: {
        format: "iife",
        entryFileNames: "lexi-content.js",
        inlineDynamicImports: true,
        name: "LexiContent",
      },
    },
  },
});
