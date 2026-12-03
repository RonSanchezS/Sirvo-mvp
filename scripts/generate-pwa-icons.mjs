// Genera los iconos de la PWA (192, 512 y maskable 512) sin dependencias: PNG hecho con node:zlib.
// Uso: node scripts/generate-pwa-icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

const BRAND = [0xd9, 0x3f, 0x2b]; // --color-brand (#D93F2B)
const WHITE = [0xff, 0xff, 0xff];
const SUPERSAMPLE = 2;
const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

// Una "S" hecha de dos arcos tangentes, en coordenadas de -1 a 1 antes de escalar.
const ARC_RADIUS = 0.35;
const STROKE = 0.16;
const STEPS = 48;
function arc(centerY, fromDeg, toDeg) {
  const points = [];
  for (let i = 0; i <= STEPS; i++) {
    const angle = ((fromDeg + ((toDeg - fromDeg) * i) / STEPS) * Math.PI) / 180;
    points.push([ARC_RADIUS * Math.cos(angle), centerY + ARC_RADIUS * Math.sin(angle)]);
  }
  return points;
}
const PATH = [...arc(-ARC_RADIUS, -20, -270), ...arc(ARC_RADIUS, -90, 160).slice(1)];

function distanceToPath(x, y) {
  let best = Infinity;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, ay] = PATH[i];
    const [bx, by] = PATH[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y));
  }
  return best;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // profundidad de bits
  header[9] = 6; // RGBA
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// scale: tamaño de la S respecto del lienzo. Maskable usa menos para quedar dentro de la zona segura.
function renderIcon(size, scale) {
  const pixels = Buffer.alloc(size * size * 4);
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let covered = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const nx = (((x + (sx + 0.5) / SUPERSAMPLE) / size) * 2 - 1) / scale;
          const ny = (((y + (sy + 0.5) / SUPERSAMPLE) / size) * 2 - 1) / scale;
          if (distanceToPath(nx, ny) <= STROKE / 2) covered++;
        }
      }
      const c = covered / samples;
      const offset = (y * size + x) * 4;
      for (let k = 0; k < 3; k++) pixels[offset + k] = Math.round(BRAND[k] * (1 - c) + WHITE[k] * c);
      pixels[offset + 3] = 255;
    }
  }
  return encodePng(size, pixels);
}

mkdirSync(OUT_DIR, { recursive: true });
const icons = [
  ["icon-192.png", 192, 0.75],
  ["icon-512.png", 512, 0.75],
  ["icon-maskable-512.png", 512, 0.5],
];
for (const [name, size, scale] of icons) {
  writeFileSync(join(OUT_DIR, name), renderIcon(size, scale));
  console.log(`ok ${name} ${size}x${size}`);
}
