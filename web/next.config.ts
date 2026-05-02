import type { NextConfig } from "next";

/** When running `npm run build` from `./web`, `process.cwd()` is this app (avoids picking a parent lockfile as workspace root). */
const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
