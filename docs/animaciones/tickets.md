# Tickets de implementación (ANIM-1 a ANIM-11)

Parte de [plan-animaciones.md](../plan-animaciones.md). Cada ticket es un PR chico. Para implementar uno basta con leer **su ficha**, las fichas de sus dependencias (ya mergeadas) y las secciones que la ficha cita.

## Reglas para todos los tickets

- Lee antes: §4 (principios), §9.3 (reglas técnicas) y §16 (prohibido) de [plan-animaciones.md](../plan-animaciones.md).
- Rama desde `main`: `feat/ANIM-<n>-<tema>`. Commits Conventional Commits con la referencia: `feat(ANIM-<n>): …`.
- No cambies textos visibles, `aria-label`, `data-testid`, colores, tipografía, tamaños táctiles ni lógica (RPC, estados, validaciones).
- Valores de duración, curva, resorte y distancia: **solo** desde `src/lib/motion.ts`.
- Imports de Motion: `import { AnimatePresence } from "motion/react";` y `import * as m from "motion/react-m";`. Nunca `motion.*`.
- Comandos de cada PR (todos deben pasar):

```bash
npm run lint
npm run typecheck
npm test
# Si el ticket toca UI (todos salvo ANIM-2 y ANIM-11): requiere Docker
npm run supabase:start
npm run e2e
```

- Peso (tickets ANIM-3 a ANIM-10): con `npm run build && npm run start` en otra terminal, `node scripts/medir-js.mjs http://localhost:3000/m/abcdefghijklmnopqrstuv` tres veces; anota la mediana en el PR. Aumento máximo **3 kB** respecto al ticket anterior.
- Verificación manual: Chrome DevTools, dispositivo 390×844, CPU ×4, red «3G»; repite con Rendering → `prefers-reduced-motion: reduce`. Usa el script de [medicion.md](medicion.md).
- Descripción del PR: IDs cerrados, mediana de peso antes/después, resultado del script de medición por ID y capturas o video de 390×844.

## Índice

| Ticket | Título | Depende de |
|---|---|---|
| [ANIM-1](#anim-1--base-motion-tokens-provider-peso-y-e2e-con-reduce) | Base: Motion, tokens, provider, peso y e2e con reduce | — |
| [ANIM-2](#anim-2--primitivas-screen-sheet-skeleton-pop-flash) | Primitivas: `Screen`, `Sheet`, `Skeleton`, `Pop`, `Flash` | ANIM-1 |
| [ANIM-3](#anim-3--comensal-carga-sin-saltos-y-lista-del-menú) | Comensal: carga sin saltos y lista del menú | ANIM-2 |
| [ANIM-4](#anim-4--comensal-pantallas-apiladas--e2e) | Comensal: pantallas apiladas + e2e | ANIM-2 |
| [ANIM-5](#anim-5--detalle-del-plato-como-hoja-comensal-y-mesero) | Detalle del plato como hoja (comensal y mesero) | ANIM-4 |
| [ANIM-6](#anim-6--comensal-retroalimentación) | Comensal: retroalimentación | ANIM-4, ANIM-5 |
| [ANIM-7](#anim-7--mesero-carga-sin-saltos) | Mesero: carga sin saltos | ANIM-2 |
| [ANIM-8](#anim-8--mesero-pestañas-y-pantallas) | Mesero: pestañas y pantallas | ANIM-5, ANIM-7 |
| [ANIM-9](#anim-9--mesero-tiempo-real) | Mesero: tiempo real | ANIM-8 |
| [ANIM-10](#anim-10--kds) | KDS | ANIM-2 + validación en staging de ANIM-3 a ANIM-9 |
| [ANIM-11](#anim-11--cierre-documentación-y-medición-final) | Cierre: documentación y medición final | ANIM-1 a ANIM-10 |

---

## ANIM-1 — Base: Motion, tokens, provider, peso y e2e con reduce

- **Objetivo:** instalar Motion, crear tokens y provider, montarlo en comensal y mesero sin ningún cambio visible, fijar el peso base, correr las e2e con reduce y quitar el zoom de los `Dialog` con reduce.
- **Cierra:** M10.
- **Dependencias:** ninguna.
- **Crear:** `src/lib/motion.ts`, `src/components/motion/provider.tsx`, `tests/motion.test.ts`, `scripts/medir-js.mjs`.
- **Modificar:** `package.json`, `package-lock.json`, `src/app/m/[token]/layout.tsx`, `src/app/mesero/page.tsx`, `playwright.config.ts`, `src/app/globals.css`.
- **No tocar:** `src/components/ui/*`, cualquier otro archivo de `src/app/`.

Pasos:

1. Crea `scripts/medir-js.mjs` con el código de [medicion.md §3](medicion.md#3-peso-de-js-en-el-navegador).
2. Medición **antes**: `npm run build`; en otra terminal `npm run start` (con las mismas variables de `.env.local` que usa `npm run dev`); luego tres veces `node scripts/medir-js.mjs http://localhost:3000/m/abcdefghijklmnopqrstuv`. Anota la mediana. Detén el servidor.
3. `npm install motion@~15.0.2`. Verifica V1 y V2 de §17 del plan.
4. Crea `src/lib/motion.ts` copiando [codigo-base.md §1](codigo-base.md#1-srclibmotionts).
5. Crea `src/components/motion/provider.tsx` copiando [codigo-base.md §2](codigo-base.md#2-srccomponentsmotionprovidertsx).
6. `src/app/m/[token]/layout.tsx`: agrega `import { MotionProvider } from "@/components/motion/provider";` y cambia la línea 38 `return state === "ready" ? children : null;` por `return <MotionProvider>{state === "ready" ? children : null}</MotionProvider>;`. El `return` de error (líneas 31-37) no cambia.
7. `src/app/mesero/page.tsx`: agrega el mismo import y en `MeseroPage` envuelve el `<main …>…</main>` completo en `<MotionProvider>…</MotionProvider>`. No crees `src/app/mesero/layout.tsx`.
8. `playwright.config.ts`: cambia `use: { baseURL: "http://localhost:3000" },` por `use: { baseURL: "http://localhost:3000", reducedMotion: "reduce" },`.
9. `src/app/globals.css`: agrega al final la regla de [especificaciones.md M10](especificaciones.md#m10).
10. Crea `tests/motion.test.ts` copiando [codigo-base.md §9](codigo-base.md#9-pruebas-unitarias).
11. Medición **después** (igual que el paso 2). Calcula la diferencia.

Aceptación:

- La app se ve y se comporta exactamente igual que antes (nada usa `m.*` todavía).
- Diferencia de JS transferido en `/m/abcdefghijklmnopqrstuv` ≤ 35 kB. Si no, aplica §11 del plan («Si se excede») antes de mergear.
- `npm test` incluye y pasa `tests/motion.test.ts`; `npm run e2e` pasa completo.
- Con reduce emulado en DevTools, el diálogo «Cerrar turno» del mesero aparece solo con fundido (sin zoom).

Cómo verificar manualmente: abre `/m/<token de una mesa>` y `/mesero`; consola sin errores de `LazyMotion`; DevTools → Rendering → reduce → abre «Cerrar turno»: en el panel Animations la escala es 1.

---

## ANIM-2 — Primitivas: `Screen`, `Sheet`, `Skeleton`, `Pop`, `Flash`

- **Objetivo:** crear las piezas reutilizables, sin usarlas todavía.
- **Dependencias:** ANIM-1.
- **Crear:** `src/components/motion/screen.tsx`, `src/components/motion/pop.tsx`, `src/components/ui/skeleton.tsx`, `tests/motion-components.test.tsx`.
- **Modificar:** nada.
- **No tocar:** `src/app/**`.

Pasos:

1. Copia `screen.tsx` de [codigo-base.md §3](codigo-base.md#3-srccomponentsmotionscreentsx).
2. Copia `skeleton.tsx` de [codigo-base.md §4](codigo-base.md#4-srccomponentsuiskeletontsx).
3. Copia `pop.tsx` de [codigo-base.md §5](codigo-base.md#5-srccomponentsmotionpoptsx). Si `npm run lint` rechaza el `setState` durante el render, usa la alternativa del mismo apartado (V9).
4. Copia `tests/motion-components.test.tsx` de [codigo-base.md §9](codigo-base.md#9-pruebas-unitarias). Si `motion/react-m` no carga en vitest (V7), deja en el archivo solo las pruebas de `Skeleton` y anótalo en el PR.

Aceptación: `npm run lint`, `npm run typecheck` y `npm test` pasan; ningún archivo de `src/app/` cambió.

Cómo verificar manualmente: no aplica (sin consumidores).

---

## ANIM-3 — Comensal: carga sin saltos y lista del menú

- **Cierra:** C1, C2, C3, C15 ([especificaciones](especificaciones.md#c1)).
- **Dependencias:** ANIM-2.
- **Crear:** `src/app/m/[token]/skeletons.tsx`.
- **Modificar:** `src/app/m/[token]/layout.tsx`, `src/app/m/[token]/page.tsx`, `src/app/m/[token]/menu.tsx` (solo `Menu`, no `Detail`).
- **No tocar:** `cart.tsx`, `table-status.tsx`, `account.tsx`, `call-waiter.tsx`, `ui.tsx`, `Detail` en `menu.tsx`.

Pasos:

1. Crea `src/app/m/[token]/skeletons.tsx`:

```tsx
import { Skeleton } from "@/components/ui/skeleton";

/** Forma de «Bienvenida Mesa N» mientras se inicia la sesión y se une a la mesa (C1). */
export function WelcomeSkeleton() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-between gap-8 px-6 pt-10 pb-6">
      <p role="status" className="sr-only">Cargando…</p>
      <div className="flex w-full flex-col items-center gap-4">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="h-7 w-40 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
      <div className="flex flex-col items-center">
        <Skeleton className="mb-4 size-14 rounded-full" />
        <Skeleton className="h-8 w-44 rounded-full" />
        <Skeleton className="mt-1 h-6 w-40 rounded-full" />
      </div>
      <div className="flex w-full flex-col gap-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-4 w-full rounded-full" />
      </div>
    </main>
  );
}

/** Forma de «Menú Digital» mientras llegan categorías y platos (C3). */
export function MenuSkeleton() {
  return (
    <section className="mx-auto flex min-h-dvh max-w-md flex-col" aria-label="Menú">
      <p role="status" className="sr-only">Cargando menú…</p>
      <div className="border-b border-border bg-surface">
        <div className="flex min-h-14 items-center gap-2 px-4 py-1">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-3 w-14 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2 px-4 pb-2">
          <Skeleton className="h-11 w-16 rounded-full" />
          <Skeleton className="h-11 w-24 rounded-full" />
          <Skeleton className="h-11 w-20 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3 px-4 pt-3">
        <Skeleton className="h-12" />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[122px]" />)}
      </div>
    </section>
  );
}
```

2. `layout.tsx`: importa `WelcomeSkeleton` desde `./skeletons` y cambia `null` por `<WelcomeSkeleton />` en el `return` envuelto en ANIM-1.
3. `page.tsx`:
   - Línea 34: `if (state.kind === "loading") return <WelcomeSkeleton />;`.
   - Línea 56: agrega `${FADE_IN}` al final de las clases del `<main>` de la bienvenida (`className={`mx-auto … text-center ${FADE_IN}`}`).
   - Líneas 50-53: envuelve `<Menu … />` en `<m.div variants={FADE} initial="initial" animate="animate">…</m.div>` (solo opacidad: contiene la barra `fixed`).
   - Imports: `import * as m from "motion/react-m";`, `import { FADE, FADE_IN } from "@/lib/motion";`, `import { WelcomeSkeleton } from "./skeletons";`.
4. `menu.tsx` (solo `Menu`):
   - Línea 107: `if (!data) return <MenuSkeleton />;` e importa `MenuSkeleton` desde `./skeletons`.
   - Línea 169: agrega `key={tab ?? "none"}` al `<ul role="tabpanel" …>`.
   - Líneas 170-176: el callback pasa a `(d, i) =>` y `<li key={d.id} data-testid=… className=…>` a `<m.li key={d.id} custom={i} variants={LIST_ITEM} initial="initial" animate="animate" data-testid=… className=…>` (cierre `</m.li>`).
   - Línea 138-140 (chips): agrega `transition-colors duration-100 motion-reduce:transition-none` a la cadena base de clases.
   - Imports: `import * as m from "motion/react-m";`, `import { LIST_ITEM } from "@/lib/motion";`.

Pruebas: e2e existentes; sin pruebas nuevas (las formas se validan a mano).

Aceptación: C1, C2, C3 y C15 de [especificaciones.md](especificaciones.md#c1). En particular, con el script de medición desde «Ver menú» hasta 3 s después: ningún nodo de 72 px y `layout-shift` ≤ 0,02.

Cómo verificar manualmente: red «3G», recarga `/m/<token>`: esqueleto de bienvenida desde el primer fotograma; «Ver menú» → esqueleto del menú → platos en cascada; cambia de categoría 5 veces rápido.

---

## ANIM-4 — Comensal: pantallas apiladas + e2e

- **Cierra:** C7, C10, C12, C14.
- **Dependencias:** ANIM-2.
- **Crear:** `e2e/comensal.spec.ts`.
- **Modificar:** `src/app/m/[token]/cart.tsx`, `table-status.tsx`, `account.tsx`, `menu.tsx` (solo líneas 230-238), `page.tsx` (solo líneas 93-95).
- **No tocar:** `Detail`, `ui.tsx` (`ScreenHeader` se reutiliza tal cual), `call-waiter.tsx`.

Pasos:

1. `cart.tsx`: aplica el patrón de [codigo-base.md §8](codigo-base.md#8-patrón-pantalla-apilada-en-su-llamador): `<Screen label="Carrito" footer={…}>` con la barra de `cart.tsx:163-171` sin `fixed inset-x-0 bottom-0`; `pb-32` (línea 78) → `pb-6`. Import `import { Screen } from "@/components/motion/screen";`.
2. `table-status.tsx`: línea 71 → `<Screen label="Pedido de la mesa">` (sin `footer`); cierre en la línea 144. Línea 84 → `{!loaded && !error && <SkeletonList label="Cargando el pedido…" rows={2} itemClassName="h-[164px]" />}`.
3. `account.tsx`: línea 58 → `<Screen label="Tu cuenta" layer="z-30">`. Línea 62 → `{!account && !error && <SkeletonList label="Cargando…" rows={2} itemClassName="h-[220px]" />}`.
4. `menu.tsx` líneas 230-238: envuelve los dos bloques en un `<AnimatePresence>` cada uno, con `key="table-status"` en `<TableStatus>` y `key="cart"` en `<Cart>`.
5. `page.tsx` líneas 93-95: `<AnimatePresence>{showAccount && <AccountView key="account" … />}</AnimatePresence>`.
6. Crea `e2e/comensal.spec.ts`:

```ts
import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// ANIM-4: las pantallas del comensal conservan role="dialog", reciben el foco al abrir y lo devuelven al cerrar.
test("el comensal abre y cierra sus pantallas con el foco correcto", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(60_000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const org = must(await admin.from("organizations").insert({ name: `Org Comensal ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Comensal ${suffix}`, slug: `comensal-${suffix}`, staff_code: `C${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({
    payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active",
  }).select("id"));
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("qr_token").single());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/m/${table.qr_token}`);
  await page.getByRole("button", { name: "Ver menú" }).click();

  // Un plato al carrito (el detalle se prueba como hoja en ANIM-5).
  await page.getByRole("button", { name: "Agregar Sopa" }).click();
  await page.getByRole("dialog", { name: "Sopa" }).getByRole("button", { name: /Agregar al pedido/ }).click();

  // Carrito
  const bar = page.getByRole("button", { name: /Ver pedido \(1\)/ });
  await bar.click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart).toBeFocused();
  await cart.getByRole("button", { name: "Volver al menú" }).click();
  await expect(cart).toHaveCount(0);
  await expect(bar).toBeFocused();

  // Pedido de la mesa y, encima, Tu cuenta
  const statusButton = page.getByRole("button", { name: "Pedido de la mesa" });
  await statusButton.click();
  const status = page.getByRole("dialog", { name: "Pedido de la mesa" });
  await expect(status).toBeFocused();
  const ask = status.getByRole("button", { name: "Pedir la cuenta" });
  await ask.click();
  const account = page.getByRole("dialog", { name: "Tu cuenta" });
  await expect(account).toBeFocused();
  await account.getByRole("button", { name: "Cerrar" }).click();
  await expect(account).toHaveCount(0);
  await expect(ask).toBeFocused();
  await status.getByRole("button", { name: "Volver al menú" }).click();
  await expect(status).toHaveCount(0);
  await expect(statusButton).toBeFocused();
});
```

Aceptación: C7, C10, C12, C14 de [especificaciones.md](especificaciones.md#c7); `e2e/comensal.spec.ts` y el resto de e2e pasan.

Cómo verificar manualmente: abre y cierra carrito, estado y cuenta; durante la salida toca el menú de atrás (debe responder); con el carrito con scroll abajo, ciérralo: la barra «Enviar pedido» no salta.

---

## ANIM-5 — Detalle del plato como hoja (comensal y mesero)

- **Cierra:** C4, C16.
- **Dependencias:** ANIM-4.
- **Modificar:** `src/app/m/[token]/menu.tsx` (`Detail` y líneas 222-229), `src/app/mesero/waiter-order.tsx` (solo líneas 139-143), `e2e/comensal.spec.ts`.
- **No tocar:** el resto de `waiter-order.tsx` (es ANIM-8), `floor.tsx`.

Pasos:

1. `Detail` (`menu.tsx:294-462`):
   - El `div role="dialog"` de la línea 294 pasa a `<Sheet label={dish.name} onDismiss={onClose} footer={…}>`.
   - `footer`: el bloque de las líneas 443-460 sin `fixed inset-x-0 bottom-0`: `<div className="border-t border-border bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"><div className="mx-auto flex max-w-md items-center gap-3">…igual…</div></div>`.
   - Línea 295: `pb-32` → `pb-6`.
   - Línea 296: `<div className="flex items-center justify-between px-4 pt-3 pb-1">` → `<SheetDragZone className="flex items-center justify-between px-4 pt-3 pb-1">` (cierre en la línea 306).
   - Línea 341 (porción): agrega `transition-colors duration-100 motion-reduce:transition-none`.
   - Import: `import { Sheet, SheetDragZone } from "@/components/motion/screen";`.
2. `menu.tsx` líneas 222-229: `<AnimatePresence>{open && <Detail key={open.id} … />}</AnimatePresence>`.
3. `waiter-order.tsx` líneas 139-143: `<AnimatePresence>{open && menu && <Detail key={open.id} … />}</AnimatePresence>` (import `AnimatePresence`).
4. `e2e/comensal.spec.ts`: justo antes de la línea `// Un plato al carrito (el detalle se prueba como hoja en ANIM-5).`, agrega:

```ts
  // Hoja del plato: foco, cierre con botón y cierre arrastrando el asa.
  const addSopa = page.getByRole("button", { name: "Agregar Sopa" });
  await addSopa.click();
  const sheet = page.getByRole("dialog", { name: "Sopa" });
  await expect(sheet).toBeFocused();
  await sheet.getByRole("button", { name: "Cerrar" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(addSopa).toBeFocused();

  await addSopa.click();
  const box = (await sheet.getByRole("button", { name: "Cerrar" }).boundingBox())!;
  await page.mouse.move(box.x - 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 60, box.y + 250, { steps: 10 });
  await page.mouse.up();
  await expect(sheet).toHaveCount(0);
```

   (El punto de arrastre está 60 px a la izquierda de «Cerrar», dentro de la fila del asa y fuera de los botones.)

Aceptación: C4 y C16 de [especificaciones.md](especificaciones.md#c4); `e2e/mesas.spec.ts` («Agregar Sopa», «Más», «Agregar al pedido») y `e2e/comensal.spec.ts` pasan.

Cómo verificar manualmente: abre un plato con mucho contenido, baja el scroll y cierra con «Cerrar» (la barra inferior baja con la hoja); arrastra el asa 60 px despacio (vuelve) y 150 px (cierra); repite en «Agregar pedido» del mesero.

---

## ANIM-6 — Comensal: retroalimentación

- **Cierra:** C5, C6, C8, C9, C11, C13, C17.
- **Dependencias:** ANIM-4, ANIM-5.
- **Modificar:** `src/app/m/[token]/menu.tsx` (`Menu` y la `<img>` de `Detail`), `cart.tsx`, `table-status.tsx`, `call-waiter.tsx`, `e2e/comensal.spec.ts`.
- **No tocar:** `account.tsx`, `page.tsx`, `layout.tsx`.

Pasos (cada uno sigue su especificación al pie de la letra):

1. C5 — `menu.tsx:154-169`: [especificaciones C5](especificaciones.md#c5).
2. C6 — `menu.tsx:203-220`: [especificaciones C6](especificaciones.md#c6).
3. C8 y C9 — `cart.tsx:91-160`: [C8](especificaciones.md#c8) y [C9](especificaciones.md#c9).
4. C11 — `table-status.tsx:86-121`: [C11](especificaciones.md#c11).
5. C13 — `call-waiter.tsx`: [C13](especificaciones.md#c13).
6. C17 — `menu.tsx:188` y `:311`: [C17](especificaciones.md#c17).
7. `e2e/comensal.spec.ts`: después de `await expect(cart).toBeFocused();` agrega:

```ts
  await cart.getByRole("button", { name: "Más", exact: true }).click();
  await expect(cart.getByLabel("Cantidad")).toHaveText("2");
  await expect(cart.getByText("Bs 30,00").first()).toBeVisible();
```

   (`exact: true` es necesario: sin él «Más» también coincide con «Agregar más» y Playwright falla por modo estricto.) Cambia el regex de la barra a `/Ver pedido \(2\)/` en las aserciones de foco posteriores (declara una segunda variable `const bar2 = page.getByRole("button", { name: /Ver pedido \(2\)/ });` y úsala en `await expect(bar2).toBeFocused();`).

Pruebas: además de la e2e, `npm test` (Pop/Flash ya probados en ANIM-2).

Aceptación: C5, C6, C8, C9, C11, C13, C17 de [especificaciones.md](especificaciones.md#c5). Peso: ≤ 35 kB acumulado desde la medición «antes» de ANIM-1.

Cómo verificar manualmente: agrega 3 platos seguidos; sube y baja cantidades; quita una línea con la papelera; envía el pedido; desde otro perfil confirma como mesero y pasa ítems a «Listo» en el KDS mientras miras «Pedido de la mesa»; con DevTools Offline 5 s y vuelta, nada destella sin cambio real.

---

## ANIM-7 — Mesero: carga sin saltos

- **Cierra:** M1, M9, M15.
- **Dependencias:** ANIM-2.
- **Crear:** `src/app/mesero/skeletons.tsx`.
- **Modificar:** `src/app/mesero/page.tsx` (línea 72), `floor.tsx` (líneas 176 y 200), `history.tsx` (línea 32), `waiter-order.tsx` (línea 87), `push-reminder.tsx` (línea 24), `src/components/offline-banner.tsx` (línea 22).
- **No tocar:** `ajustes/`, `instalar/`, `shift-control.tsx`, `staff-notifications.tsx`.

Pasos:

1. Crea `src/app/mesero/skeletons.tsx`:

```tsx
import { Skeleton } from "@/components/ui/skeleton";

/** Grilla de mesas mientras llega la primera lectura del salón (M1). */
export function FloorSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Cargando el salón…</span>
      <Skeleton className="h-7 w-28 rounded-full" />
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}
      </div>
    </div>
  );
}

/** Cabecera, pestañas y salón mientras el servidor lee turno y personal (fallback del Suspense). */
export function MeseroSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-12 w-36 rounded-full" />
      </div>
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-[58px] rounded-lg" />
      <FloorSkeleton />
    </>
  );
}
```

2. `page.tsx` línea 72: `<Suspense fallback={<MeseroSkeleton />}>` (import desde `./skeletons`).
3. `floor.tsx` línea 176: `{!loaded && !error && <FloorSkeleton />}`.
4. `floor.tsx` línea 200 y siguientes: aplica la división de [especificaciones M9](especificaciones.md#m9) punto 3, sin cambiar textos. Import `SkeletonList` desde `@/components/ui/skeleton`.
5. `history.tsx` línea 32 y `waiter-order.tsx` línea 87: [especificaciones M9](especificaciones.md#m9) puntos 1 y 2.
6. `push-reminder.tsx` línea 24 y `offline-banner.tsx` línea 22: agrega `${FADE_IN}` al final de las clases (import `FADE_IN` desde `@/lib/motion`; convierte la cadena en plantilla).

Aceptación: M1, M9, M15 de [especificaciones.md](especificaciones.md#m1). `e2e/mesas.spec.ts`, `e2e/turno.spec.ts`, `e2e/cobro.spec.ts`, `e2e/entregar.spec.ts` y `e2e/kds.spec.ts` pasan.

Cómo verificar manualmente: ingresa como mesero con red «3G»: nunca hay `main` vacío; pestañas Listos e Historial muestran esqueleto en la primera carga y nunca después; DevTools Offline: «Sin conexión» funde.

Peso del mesero: en staging o en el preview de Vercel, ejecuta el fragmento de [medicion.md §3](medicion.md#3-peso-de-js-en-el-navegador) en `/mesero` y anótalo.

---

## ANIM-8 — Mesero: pestañas y pantallas

- **Cierra:** M2, M4, M11, M12.
- **Dependencias:** ANIM-5, ANIM-7.
- **Modificar:** `src/app/mesero/floor.tsx` (líneas 137-145, 155, 182, 211, 216-222, 309-489 solo el contenedor y el llamador de `WaiterOrder`), `src/app/mesero/waiter-order.tsx` (líneas 70-137).
- **No tocar:** contenido interno de `TableDetail` (es ANIM-9), `payment.tsx`, `history.tsx`.

Pasos:

1. Pestañas `floor.tsx:137-145`: patrón de [codigo-base.md §7](codigo-base.md#7-patrón-indicador-de-pestañas). La etiqueta del `<span className="relative">` queda **por ahora** igual que hoy: `{label}{id === "listos" && myReady.length > 0 ? ` (${myReady.length})` : ""}` (el `Pop` llega en ANIM-9).
2. Paneles `floor.tsx:155`, `:182`, `:211`: agrega `FADE_IN` a las clases (`panel-listos` y `panel-historial` hoy no tienen `className`: agrega `className={FADE_IN}`).
3. `TableDetail` `floor.tsx:309`: devuelve un fragmento `<><Screen label={`Mesa ${row.number}`}>…contenido…</Screen><AnimatePresence>{ordering && sessionId && <WaiterOrder key="waiter-order" … />}</AnimatePresence></>`: el `WaiterOrder` (`fixed`) es **hermano** de `Screen`, nunca hijo, para no quedar dentro de un ancestro con transform (§9.3.2) ni heredar su `inert`. Llamador `floor.tsx:216-222`: `<AnimatePresence>{selected && <TableDetail key="table-detail" … />}</AnimatePresence>`.
4. Llamador de `WaiterOrder` `floor.tsx:484-487`: es el `<AnimatePresence>` hermano de `Screen` del paso 3 (`useIsPresent` en `Screen` sigue funcionando porque `TableDetail` es el hijo con clave del `AnimatePresence` del llamador).
5. `waiter-order.tsx`: [especificaciones M11](especificaciones.md#m11) (Screen, `footer`, `pb-6`, chips); el `<AnimatePresence>` de `Detail` queda como hermano de `Screen` (fragmento), no dentro y [M12](especificaciones.md#m12) (entrada de filas; **no cambies `key={n}`**).

Aceptación: M2, M4, M11, M12 de [especificaciones.md](especificaciones.md#m2); `e2e/mesas.spec.ts` (pestañas, `tabpanel`, «Volver a mesas», «Agregar pedido») y `e2e/cobro.spec.ts` pasan.

Cómo verificar manualmente: cambia de pestaña rápido 6 veces; abre una mesa, vuelve y toca de inmediato otra mesa; abre «Agregar pedido», agrega dos platos, envía; con lector de pantalla, al cerrar el detalle el foco vuelve a la tarjeta.

---

## ANIM-9 — Mesero: tiempo real

- **Cierra:** M3, M5, M6, M7, M8, M13.
- **Dependencias:** ANIM-8.
- **Modificar:** `src/app/mesero/floor.tsx`, `src/app/mesero/payment.tsx` (solo líneas 121-133).
- **No tocar:** `useFloor` (líneas 40-105), lógica de `run`, `TableDetail` fuera de lo indicado, diálogos.

Pasos (cada uno según su especificación):

1. M7 — `floor.tsx:142`: [especificaciones M7](especificaciones.md#m7).
2. M3 — `floor.tsx:227-252`: [M3](especificaciones.md#m3).
3. M8 — `floor.tsx:156-173` y tarjeta `:238`: [M8](especificaciones.md#m8).
4. M6 — `floor.tsx:184-198` y `:343-361`: [M6](especificaciones.md#m6).
5. M5 — `floor.tsx:333-409`: [M5](especificaciones.md#m5).
6. M13 — `payment.tsx:121`: [M13](especificaciones.md#m13).

Aceptación: M3, M5, M6, M7, M8, M13 de [especificaciones.md](especificaciones.md#m3); todas las e2e del mesero pasan.

Cómo verificar manualmente (dos perfiles de navegador): comensal envía pedido → la tarjeta destella «Por confirmar»; mesero confirma → la sección destella y lo de abajo se desliza; cocina pasa a «Listo» → «Listos (n)» rebota; entrega → la fila sale; cierra turno de otro mesero para que una mesa cambie de grupo → la tarjeta viaja. DevTools Offline 5 s y vuelta: nada destella ni se mueve sin cambio.

---

## ANIM-10 — KDS

- **Cierra:** K1–K5.
- **Dependencias:** ANIM-2 y aprobación en staging del recorrido de ANIM-3 a ANIM-9.
- **Modificar:** `src/app/kds/page.tsx` (envolver `<main>`), `src/app/kds/board.tsx` (líneas 168-170, 176-184, 218-226).
- **No tocar:** `TvPagedList`, la rama `tv` (línea 172-173), `useKdsItems`, `useNow`, diálogo de rechazo.

Pasos:

1. `kds/page.tsx`: envuelve `<main …>…</main>` en `<MotionProvider>`.
2. K1/K2 `board.tsx:179-183`, K3 `:178`, K4 `:218-226`, K5 `:168-170`: según [especificaciones K1–K5](especificaciones.md#k1).
3. Antes de abrir el PR: con CPU ×4 y 15 tarjetas (crea pedidos en local), mide con [medicion.md §2](medicion.md#2-medidor-de-fluidez) al tocar «Empezar». Si p95 > 33 ms, quita la entrada de K1 (deja solo la salida) y anótalo en el PR.

Aceptación: K1–K5 de [especificaciones.md](especificaciones.md#k1); `e2e/kds.spec.ts` pasa; `/kds?modo=tv` sin cambios visibles ni nodos `m.*` nuevos en la rama TV.

Cómo verificar manualmente: tablero en 1280×800; mueve tarjetas entre columnas; «Deshacer» entra y sale; columna vacía muestra «Sin pedidos» con fundido.

---

## ANIM-11 — Cierre: documentación y medición final

- **Dependencias:** ANIM-1 a ANIM-10 mergeados y desplegados en staging.
- **Modificar:** `docs/design/app-design-system.md`, `docs/decisiones-tecnicas.md`, `docs/plan-animaciones.md`.
- **No tocar:** `src/`.

Pasos:

1. `docs/design/app-design-system.md`: agrega al final una sección `## Movimiento` con: las tablas de §5.1–§5.4 del plan, los 7 principios de §4, la tabla de §6 y un enlace a `docs/plan-animaciones.md`.
2. `docs/decisiones-tecnicas.md`: agrega una entrada «Movimiento: Motion con LazyMotion + domMax» con la justificación de §3, el peso medido (antes, después, diferencia) y las decisiones de §15.
3. Ejecuta el procedimiento de [medicion.md §4](medicion.md#4-procedimiento-de-verificación-final-en-staging) y pega la tabla de resultados en una sección nueva «Resultados» al final de `docs/plan-animaciones.md`; cambia «Estado» a «implementado».

Aceptación: ningún ID de gravedad A queda con `animated=false`; ningún `layout-shift` > 0,02 atribuido a un ID del inventario (salvo el aceptado en M1 por `PushReminder`); peso dentro de §11.
