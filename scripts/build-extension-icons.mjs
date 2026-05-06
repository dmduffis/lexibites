import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public/icons");
const pngPath = join(outDir, "icon-source.png");
const svgPath = join(outDir, "icon-source.svg");

const sizes = [16, 32, 48, 128];

let pipeline;
if (existsSync(pngPath)) {
  const buf = readFileSync(pngPath);
  pipeline = () => sharp(buf);
} else {
  const svg = readFileSync(svgPath);
  pipeline = () => sharp(svg);
}

for (const size of sizes) {
  await pipeline()
    .resize(size, size, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .flatten({ background: "#ffffff" })
    .png()
    .toFile(join(outDir, `icon-${size}.png`));
}
console.log("Wrote", sizes.map((s) => `icon-${s}.png`).join(", "));
