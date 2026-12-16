# Medición y verificación final

Parte de [plan-animaciones.md](../plan-animaciones.md). Este documento **no contiene credenciales, PIN ni enlaces de mesa**: quien mide usa los suyos en perfiles de navegador separados.

## Índice

1. [Script de medición (DOM y `layout-shift`)](#1-script-de-medición)
2. [Medidor de fluidez](#2-medidor-de-fluidez)
3. [Peso de JS en el navegador](#3-peso-de-js-en-el-navegador)
4. [Procedimiento de verificación final en staging](#4-procedimiento-de-verificación-final-en-staging)

---

## 1. Script de medición

Se pega en la consola de DevTools (o se guarda como Snippet en Sources → Snippets) **después** de que la página cargó. Registra:

- `aparece` / `desaparece`: nodos de ≥ 40 px de alto; `animated` = el nodo (o un descendiente) tiene animación CSS, transición, animación Web o estilos en línea de opacidad/transform (Motion); `transformEnMovimiento` = dos fotogramas después de aparecer su transform aún no es la identidad (en reduce debe ser `false`).
- `toque`: cada `pointerdown`, con el botón o pestaña tocados.
- `layout-shift`: cada desplazamiento > 0,02, con los nodos que se movieron y si fue dentro de 500 ms de un toque (`trasToque`).
- `marca`: lo que escribas con `__sirvo.marcar("C7")`.

```js
(() => {
  const t0 = performance.now();
  const log = [];
  const now = () => Math.round(performance.now() - t0);
  const IDENTITY = new Set(["none", "matrix(1, 0, 0, 1, 0, 0)"]);
  const name = (el) => {
    if (!(el instanceof Element)) return "?";
    const role = el.getAttribute("role");
    const label = el.getAttribute("aria-label");
    const test = el.getAttribute("data-testid");
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.tagName.toLowerCase()}${role ? `[role=${role}]` : ""}${label ? `[aria-label="${label}"]` : ""}${test ? `[data-testid=${test}]` : ""} «${text}»`;
  };
  const animated = (el) => {
    const s = getComputedStyle(el);
    return el.getAnimations({ subtree: true }).length > 0
      || s.animationName !== "none"
      || s.transitionDuration.split(",").some((d) => parseFloat(d) > 0)
      || el.style.opacity !== ""
      || (el.style.transform !== "" && el.style.transform !== "none")
      || el.querySelector('[style*="opacity"], [style*="transform"]') !== null;
  };
  const heights = new WeakMap();

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const n of mutation.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        const alto = Math.round(n.getBoundingClientRect().height);
        if (alto < 40) continue;
        heights.set(n, alto);
        const entry = { t: now(), tipo: "aparece", nodo: name(n), alto, animated: animated(n) };
        log.push(entry);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          entry.transformEnMovimiento = n.isConnected && !IDENTITY.has(getComputedStyle(n).transform);
        }));
      }
      for (const n of mutation.removedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        const alto = heights.get(n);
        if (alto === undefined && n.querySelectorAll("*").length < 3) continue;
        log.push({ t: now(), tipo: "desaparece", nodo: name(n), alto: alto ?? "?" });
      }
    }
  }).observe(document.body, { childList: true, subtree: true });

  document.addEventListener("pointerdown", (e) => {
    const target = e.target instanceof Element ? e.target.closest("button, a, [role=tab], label") : null;
    log.push({ t: now(), tipo: "toque", nodo: name(target ?? e.target) });
  }, true);

  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.value <= 0.02) continue;
      log.push({
        t: Math.round(e.startTime - t0), tipo: "layout-shift", valor: Number(e.value.toFixed(3)), trasToque: e.hadRecentInput,
        nodos: e.sources.map((s) => name(s.node)).join(" | "),
      });
    }
  }).observe({ type: "layout-shift", buffered: false });

  window.__sirvo = {
    log,
    marcar: (id) => log.push({ t: now(), tipo: "marca", id }),
    tabla: () => console.table(log),
    copiar: () => copy(JSON.stringify(log, null, 2)),
  };
  console.info("Medición activa. __sirvo.marcar('C7') antes de cada paso; __sirvo.tabla() o __sirvo.copiar() al final.");
})();
```

Cómo leerlo para un ID:

- **Entrada animada:** la fila `aparece` del nodo tiene `animated: true` (y, sin reduce, `transformEnMovimiento: true` si el ID desplaza).
- **Salida animada:** `t(desaparece) − t(toque)` ≥ duración de salida − 20 ms (pantallas 200 ms, hoja 200 ms, líneas de lista 140 ms). Si la salida depende del servidor (p. ej. quitar una línea), se mide desde la respuesta: usa la pestaña Network.
- **Sin salto:** ninguna fila `layout-shift` con `valor` > 0,02 entre la marca del ID y 2 s después (cuenta también `trasToque: true`).
- **Reduce:** repetir con reduce emulado: ninguna fila `aparece` con `transformEnMovimiento: true`.
- **Cargas (C1, M1):** el script no alcanza el primer fotograma. Usa Performance → «Record and reload» con *Screenshots* activado: sin fotogramas en blanco y la pista *Layout shifts* sin desplazamientos > 0,02 (salvo el de `PushReminder` aceptado en M1).

## 2. Medidor de fluidez

```js
window.__sirvoFps = (ms = 1500) => new Promise((resolve) => {
  const deltas = [];
  let last = performance.now();
  const end = last + ms;
  const tick = (t) => {
    deltas.push(t - last);
    last = t;
    if (t < end) return requestAnimationFrame(tick);
    deltas.sort((a, b) => a - b);
    const avg = deltas.reduce((s, d) => s + d, 0) / deltas.length;
    resolve({ fotogramas: deltas.length, fpsMedio: Number((1000 / avg).toFixed(1)), p95ms: Number(deltas[Math.floor(deltas.length * 0.95)].toFixed(1)) });
  };
  requestAnimationFrame(tick);
});
// Uso: con CPU ×4 en DevTools, ejecuta `__sirvoFps(1500).then(console.log)` y en menos de 200 ms toca la acción del ID.
```

Criterio: `p95ms` ≤ 33 y `fpsMedio` ≥ 50.

## 3. Peso de JS en el navegador

### 3.1 Script local (puerta de los PR) — `scripts/medir-js.mjs`

Lo crea ANIM-1. Abre la URL en un Chromium limpio (sin caché) y suma el JS de `/_next/static/` transferido.

```js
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
```

Uso (servidor de producción local ya levantado con `npm run build && npm run start`):

```bash
node scripts/medir-js.mjs http://localhost:3000/m/abcdefghijklmnopqrstuv
```

Se ejecuta 3 veces y se anota la mediana.

### 3.2 Fragmento para DevTools (mesero en staging o preview)

1. DevTools → Network → marcar «Disable cache».
2. Ingresar como mesero; ya en `/mesero`, recargar la página (Ctrl+Shift+R).
3. En la consola:

```js
(() => {
  const kb = performance.getEntriesByType("resource")
    .filter((e) => { const p = new URL(e.name).pathname; return p.startsWith("/_next/static/") && p.endsWith(".js"); })
    .reduce((s, e) => s + e.transferSize, 0) / 1024;
  console.log(`JS transferido: ${kb.toFixed(1)} kB`);
})();
```

## 4. Procedimiento de verificación final en staging

URL: `https://staging-sirvo.vercel.app`. Se hace dos veces: **antes** (staging sin ANIM-1, o los datos del inventario si ya no es posible) y **después** (con ANIM-1 a ANIM-10 desplegados).

### 4.1 Preparación

1. Tres perfiles de Chrome distintos: «Comensal», «Mesero», «Cocina/Dueño» (evita que una sesión pise a la otra).
2. Comensal y mesero: DevTools → modo dispositivo 390×844; CPU ×4. Red: «3G» para el comensal, «Fast 4G» para el mesero. Cocina: 1280×800, CPU ×4, sin límite de red.
3. Tener una mesa libre con su enlace de QR (cada quien usa el suyo; no se escribe aquí).
4. Inyectar el script de §1 al llegar a cada pantalla principal (el script se pierde al recargar).

### 4.2 Recorrido (marcar cada ID con `__sirvo.marcar("<ID>")` justo antes del paso)

| ID | Perfil | Paso |
|---|---|---|
| C1 | Comensal | Performance → «Record and reload» en el enlace de la mesa |
| C2, C3 | Comensal | Inyectar script; tocar «Ver menú» |
| C15 | Comensal | Tocar 3 categorías distintas |
| C4, C16 | Comensal | Abrir un plato; elegir porción; cerrar con «Cerrar»; abrir de nuevo y arrastrar el asa 150 px |
| C5, C6 | Comensal | Abrir un plato y tocar «Agregar al pedido»; repetir con otro plato |
| C7, C8 | Comensal | Abrir «Ver pedido»; «Más» y «Menos»; quitar una línea con la papelera; volver |
| C9 | Comensal | «Enviar pedido» |
| C14, C10 | Comensal | «Volver al menú»; «Pedido de la mesa» |
| C11 | Mesero + Cocina | Mesero confirma; cocina pasa un ítem a «Preparando» y luego a «Listo» (el comensal mira «Pedido de la mesa») |
| C12 | Comensal | «Pedir la cuenta»; «Cerrar» |
| C13 | Comensal | «Llamar al mesero» |
| C17 | Comensal | Red «3G», recargar y bajar por la lista mirando las fotos |
| M1 | Mesero | Performance → «Record and reload» en `/mesero` |
| M2 | Mesero | Inyectar script; Mesas → Listos → Historial → Mesas |
| M8 | Mesero + Comensal | El comensal envía otro pedido y toca «Llamar al mesero» |
| M4 | Mesero | Abrir la mesa; «Volver a mesas»; abrirla de nuevo |
| M5 | Mesero | «Confirmar» |
| M11, M12 | Mesero | «Agregar pedido»; agregar 2 platos; «Enviar a cocina» |
| M7, M6 | Mesero + Cocina | Cocina marca «Listo»; el mesero mira la pestaña; «Entregar» en Listos y en el detalle |
| M13, M10 | Mesero | «Cobrar» → «Por ítems»; «Cancelar»; repetir con reduce |
| M3 | Dueño + Mesero | Cambiar la asignación de una mesa (p. ej. cerrar el turno de otro mesero pasándole sus mesas) |
| M9 | Mesero | Recargar con «3G» y abrir Listos e Historial |
| M15 | Mesero | DevTools → Offline 5 s → Online |
| K1, K2, K5 | Cocina | Inyectar script en `/kds`; «Empezar» y «Listo» en dos tarjetas |
| K4 | Cocina | «Deshacer» |
| K3 | Cocina | Vaciar una columna |
| Todos | Todos | Repetir el recorrido con Rendering → `prefers-reduced-motion: reduce` |

### 4.3 Tabla de resultados (se pega en el plan en ANIM-11)

| ID | Grav. | Antes `animated` | Después `animated` | Salida (ms desde toque/dato) | `layout-shift` máx. | fps p95 (ms) | Reduce sin transform | Resultado |
|---|---|---|---|---|---|---|---|---|
| C1 | M | | | | | | | |
| … | | | | | | | | |

Criterio global: ningún ID de gravedad **A** con `animated=false`; ningún `layout-shift` > 0,02 atribuido a un ID (salvo el aceptado de `PushReminder` en M1); fps según §2; reduce sin transform en todos.
