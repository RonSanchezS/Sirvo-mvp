// Genera los iconos de la PWA, el favicon y el icono de iOS desde una sola fuente: public/icons/sirvo.svg.
// Para cambiar el logo, reemplaza ese SVG y vuelve a correr: node scripts/generate-pwa-icons.mjs
// Rasteriza con el Chromium de Playwright (ya es dependencia de desarrollo): `npx playwright install chromium` si falta.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(join(ROOT, "public", "icons", "sirvo.svg"), "utf8");

// PLAYWRIGHT_CHROMIUM: ruta a un Chromium ya instalado si el de esta versión de Playwright no está descargado.
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const page = await browser.newPage();
async function png(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  return page.screenshot({ type: "png" });
}

/** ICO con PNG embebidos (lo aceptan todos los navegadores actuales). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header[e] = size; header[e + 1] = size; // 0 significaría 256
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((x) => x.data)]);
}

const out = {
  "public/icons/icon-192.png": await png(192),
  "public/icons/icon-512.png": await png(512),
  "public/icons/icon-maskable-512.png": await png(512),
  "src/app/apple-icon.png": await png(180),
  "src/app/favicon.ico": ico([{ size: 32, data: await png(32) }, { size: 48, data: await png(48) }]),
};
await browser.close();
for (const [path, data] of Object.entries(out)) {
  writeFileSync(join(ROOT, path), data);
  console.log(`ok ${path}`);
}
