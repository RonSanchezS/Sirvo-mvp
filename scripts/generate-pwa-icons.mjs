// Genera los iconos de la PWA y el de iOS desde public/icons/sirvo.svg (marca sobre fondo crema) y el favicon.ico
// desde src/app/icon.svg (la marca sola, transparente, igual que en la landing).
// Para cambiar el logo, reemplaza esos SVG y vuelve a correr: node scripts/generate-pwa-icons.mjs
// Rasteriza con el Chromium de Playwright (ya es dependencia de desarrollo): `npx playwright install chromium` si falta.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(join(ROOT, "public", "icons", "sirvo.svg"), "utf8");
const mark = readFileSync(join(ROOT, "src", "app", "icon.svg"), "utf8");

// PLAYWRIGHT_CHROMIUM: ruta a un Chromium ya instalado si el de esta versión de Playwright no está descargado.
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
const page = await browser.newPage();
async function png(size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  return page.screenshot({ type: "png" });
}

/** Píxeles RGBA de `source` a `size` px, leídos de un canvas. */
async function rgba(source, size) {
  await page.setContent("");
  return Buffer.from(await page.evaluate(async ([src, n]) => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
    await img.decode();
    const ctx = Object.assign(document.createElement("canvas"), { width: n, height: n }).getContext("2d");
    ctx.drawImage(img, 0, 0, n, n);
    return [...ctx.getImageData(0, 0, n, n).data];
  }, [source, size]));
}

/**
 * ICO con imágenes BMP de 32 bits (BGRA, filas de abajo arriba y máscara AND vacía). No se usan PNG embebidos:
 * Chromium los guarda en RGB cuando el ícono es opaco, y el decodificador de Turbopack solo acepta PNG RGBA en un ICO.
 */
function ico(images) {
  const dibs = images.map(({ size, pixels }) => {
    const maskRow = Math.ceil(size / 32) * 4;
    const dib = Buffer.alloc(40 + size * size * 4 + maskRow * size);
    dib.writeUInt32LE(40, 0);
    dib.writeInt32LE(size, 4);
    dib.writeInt32LE(size * 2, 8); // alto doble: imagen + máscara
    dib.writeUInt16LE(1, 12);
    dib.writeUInt16LE(32, 14);
    dib.writeUInt32LE(size * size * 4 + maskRow * size, 20);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const src = (y * size + x) * 4;
        const dst = 40 + ((size - 1 - y) * size + x) * 4;
        dib[dst] = pixels[src + 2]; dib[dst + 1] = pixels[src + 1]; dib[dst + 2] = pixels[src]; dib[dst + 3] = pixels[src + 3];
      }
    }
    return { size, data: dib };
  });
  const header = Buffer.alloc(6 + 16 * dibs.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(dibs.length, 4);
  let offset = header.length;
  dibs.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header[e] = size; header[e + 1] = size; // 0 significaría 256
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...dibs.map((x) => x.data)]);
}

const out = {
  "public/icons/icon-192.png": await png(192),
  "public/icons/icon-512.png": await png(512),
  "public/icons/icon-maskable-512.png": await png(512),
  "src/app/apple-icon.png": await png(180),
  "src/app/favicon.ico": ico([{ size: 16, pixels: await rgba(mark, 16) }, { size: 32, pixels: await rgba(mark, 32) }, { size: 48, pixels: await rgba(mark, 48) }]),
};
await browser.close();
for (const [path, data] of Object.entries(out)) {
  writeFileSync(join(ROOT, path), data);
  console.log(`ok ${path}`);
}
