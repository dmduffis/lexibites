import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svgPath = join(root, "public/icons/icon-source.svg");
const svg = readFileSync(svgPath);
const outDir = join(root, "public/icons");

const sizes = [16, 32, 48, 128];
for (const size of sizes) {
  await sharp(svg).resize(size, size).png().toFile(join(outDir, `icon-${size}.png`));
}
console.log("Wrote", sizes.map((s) => `icon-${s}.png`).join(", "));
