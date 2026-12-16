// Suma el JS de /_next/static transferido al abrir una URL en un navegador limpio. Uso: node scripts/medir-js.mjs <url>
import { chromium } from "@playwright/test";

const url = process.argv[2];
if (!url) {
  console.error("Uso: node scripts/medir-js.mjs <url>");
  process.exit(1);
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(url, { waitUntil: "networkidle" });
  const bytes = await page.evaluate(() => performance.getEntriesByType("resource")
    .filter((e) => {
      const path = new URL(e.name).pathname;
      return path.startsWith("/_next/static/") && path.endsWith(".js");
    })
    .reduce((sum, e) => sum + e.transferSize, 0));
  console.log(`${url}\t${(bytes / 1024).toFixed(1)} kB de JS transferidos`);
} finally {
  await browser.close();
}
