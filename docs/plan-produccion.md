# Sirvo · Plan para llegar a producción y cerrar el MVP

**Fecha:** 20 de diciembre de 2026
**Para quién:** agentes de código (incluidos modelos chicos) y las personas del equipo que hacen los pasos manuales.
**Relación con otros documentos:** continúa [plan-implementacion.md](plan-implementacion.md) (fases F0 a F7). Los IDs de este plan empiezan con `P` para no confundirlos con los anteriores.

---

## 0. Reglas para el agente (léelas antes de cada ticket)

1. **Haz un solo ticket por sesión.** No empieces uno si alguno de su "Depende de" no está marcado ✅ en la sección 2.
2. **Mira el campo "Quién":**
   - `Agente`: lo haces tú de principio a fin;
   - `Persona`: no lo hagas. Si te lo piden, responde con los pasos del ticket para que los siga una persona;
   - `Agente + Persona`: tú haces la parte de código y te detienes donde dice **PARAR**.
3. **Antes de escribir código:**
   - lee los archivos de "Leer primero";
   - lee las secciones 0, 2 y 4 de `plan-implementacion.md` si el ticket toca la base de datos o las RPC;
   - si usas una API de una librería (Next.js, Supabase, Playwright, Sentry, k6), consulta su documentación actual con Context7. No la escribas de memoria: Next.js 16 cambió muchas cosas (ver `AGENTS.md`).
4. **Si algo no está definido aquí, no lo inventes.** Detente y pregunta, citando el ID del ticket y la duda exacta. Las decisiones abiertas están en la sección 3: si tu ticket depende de una que no tiene respuesta, no lo empieces.
5. **Nunca hagas esto:**
   - ejecutar algo contra **producción** (proyecto de Supabase `ndjznhpsbrvttznvjqfs`). Solo local o development;
   - escribir secretos, claves, tokens ni PIN reales en archivos, commits, PR o mensajes;
   - editar una migración que ya existe: se crea una nueva con `npx supabase migration new <nombre>`;
   - desactivar RLS, saltar hooks (`--no-verify`) o borrar pruebas que fallan para que pase el CI;
   - hacer `git push --force` sobre `main` ni hacer merge de un PR. Los merges los hace una persona;
   - agregar dependencias, pantallas u opciones que el ticket no pida.
6. **Ramas y commits:**
   - una rama por ticket, creada desde `main` actualizado: `git switch main && git pull && git switch -c <rama del ticket>`;
   - Conventional Commits en español con el ID: `feat(P1.1): página pública de privacidad`;
   - abre el PR contra `main` con un resumen y la salida de las pruebas. Si `gh` no está instalado, pide a la persona que lo abra desde GitHub.
7. **No se ejecuta nada en local.** El equipo no usa Docker: no corras `supabase start`, `npm run db:reset`, `npm run test:db` ni `npm run e2e`, y no intentes levantar Docker. Las pruebas pgTAP y E2E corren en el CI de GitHub cuando se abre el PR, y la prueba manual se hace en staging (Vercel Preview + Supabase development) con Claude in Chrome. Como no puedes correr los E2E, saca cada selector y cada texto del código fuente, nunca de memoria.
8. **Un ticket está terminado cuando:**
   - se cumple su "Hecho cuando";
   - pasan `npm run lint`, `npm run typecheck` y `npm run test` en tu máquina;
   - el CI del PR está en verde (pgTAP y E2E incluidos).
   Si algo falla, dilo con la salida del error. No digas "listo" sin haber corrido lo que te toca.
9. **Textos:** español con tuteo, nunca voseo. Dinero con `formatBs` (`Bs 25,50`). Los estados se muestran siempre con icono y texto, nunca solo con color.

---

## 1. Punto de partida (verificado el 2026-12-20)

| Pieza | Estado |
|---|---|
| Fases F1 a F6 (comensal, mesero, KDS, paneles, cobro, reporte, suscripción) | ✅ En código, con pgTAP, Vitest y E2E |
| Pase visual a Stitch y animaciones | ✅ En `main` (PR #57 a #61, con correcciones de uso real) |
| Accesibilidad con axe (SCRUM-41), runbook completo (SCRUM-43), Sentry (SCRUM-40) y carga con k6 (SCRUM-42) | ⚠️ Escritos en una **pila de ramas sin merge**: `SCRUM-41 → SCRUM-43 → SCRUM-40 → SCRUM-42`. Salen de un `main` de hace 31 commits y van a tener conflictos con el pase visual |
| Página `/privacidad` | ❌ No existe. La bienvenida del comensal la enlaza ([page.tsx:89](../src/app/m/[token]/page.tsx)) |
| Página raíz `/` | ✅ Redirige a `/ingresar` (actualizado el 2026-12-20, después del merge de los PR #57 a #61) |
| E2E de aprobación, NFC, alérgeno con aviso al mesero y reintento sin conexión (sección 7 del plan original) | ❌ No existen |
| Textos legales | ⚠️ Completos (versión 2026-12-23), sin revisión de un abogado y sin los datos legales de la empresa (razón social, NIT, correo) |
| Migraciones en development y production | ❓ El último registro (2026-12-02) dice 13 aplicadas; hoy hay 41 |
| Push en dispositivos reales, Sentry con error forzado, k6 contra development, lector de pantalla | ❌ No hay ninguna corrida registrada |

---

## 2. Orden y estado de los tickets

Marca ✅ en la columna "Estado" cuando el PR del ticket esté en `main` (o, en los de `Persona`, cuando la evidencia esté registrada).

| ID | Ticket | Quién | Depende de | Estado |
|---|---|---|---|---|
| **P0 · Integración** |||||
| P0.1 | Merge del pase visual a `main` | Agente + Persona | — | ✅ (PR #57–#61) |
| P0.2 | Integrar accesibilidad (SCRUM-41) | Agente | P0.1 | 🟡 en `integra/produccion`, falta CI |
| P0.3 | Integrar runbook (SCRUM-43) | Agente | P0.2 | 🟡 en `integra/produccion`, falta CI |
| P0.4 | Integrar Sentry (SCRUM-40) | Agente | P0.3 | 🟡 en `integra/produccion`, falta CI |
| P0.5 | Integrar carga con k6 (SCRUM-42) | Agente | P0.4 | 🟡 en `integra/produccion`, falta CI |
| **P1 · Huecos de código** |||||
| P1.1 | Página pública `/privacidad` | Agente | P0.2 | 🟡 en `integra/produccion`, falta CI |
| P1.2 | Página raíz `/` | Agente | P0.1, decisión D-2 | ✅ redirige a `/ingresar` (c74c53d) hasta que exista la landing |
| P1.3 | Aplicar la decisión sobre el peso de Motion | Agente | P0.1, decisión D-1 | |
| P1.4 | E2E de modo aprobación | Agente | P0.1 | 🟡 en `integra/produccion`, falta CI |
| P1.5 | E2E de mesa abierta por NFC | Agente | P0.1 | 🟡 en `integra/produccion`, falta CI |
| P1.6 | E2E de alérgeno con aviso al mesero | Agente | P0.1 | 🟡 en `integra/produccion`, falta CI |
| P1.7 | E2E de reintento sin conexión | Agente | P0.1 | 🟡 en `integra/produccion`, falta CI |
| P1.8 | Quitar el pendiente de `/privacidad` del runbook | Agente | P0.3, P1.1 | 🟡 en `integra/produccion`, falta CI |
| **P2 · Entornos** |||||
| P2.1 | Migraciones al día en development | Persona | P0.5 | |
| P2.2 | Variables, Vault y servicios en development (Preview) | Persona | P2.1, D-3 | |
| P2.3 | Migraciones y configuración en production | Persona | P3.1 a P3.5 | |
| **P3 · Verificación** |||||
| P3.1 | Prueba de carga contra development | Persona | P2.2 | |
| P3.2 | Error forzado en Sentry | Persona | P2.2 | |
| P3.3 | Push en Android y iPhone reales | Persona | P2.2 | |
| P3.4 | Accesibilidad: evidencia de CI y lector de pantalla | Agente + Persona | P0.2, P1.1, D-5 | |
| P3.5 | Validar el runbook y ensayar la restauración | Persona | P0.3, P2.2, D-4 | |
| **P4 · Legal** |||||
| P4.1 | Revisión legal de los tres textos | Persona | — | |
| P4.2 | Publicar los textos definitivos | Agente | P4.1 | |
| **P5 · Piloto** |||||
| P5.1 | Alta del restaurante piloto | Persona | P2.3, P4.2, D-6 | |
| P5.2 | Dos semanas de piloto con controles diarios | Persona | P5.1 | |
| **P6 · Después del piloto (para el 100 %)** |||||
| P6.1 a P6.5 | Ver la sección 10 | Varios | P5.2 | |

Los tickets P1.1 a P1.7 son independientes entre sí: se pueden hacer en paralelo, cada uno en su rama.

---

## 3. Decisiones abiertas (las responde el responsable del producto)

Un agente **no** las decide. Cuando haya respuesta, anótala aquí y también en [decisiones-tecnicas.md](decisiones-tecnicas.md).

| ID | Pregunta | Opciones | Bloquea | Respuesta |
|---|---|---|---|---|
| D-1 | Motion suma unos 54 kB de JS al comensal y el límite era 35 kB | a) aceptar `domMax` y subir el límite; b) pasar a `domAnimation` (sin arrastrar la hoja del plato ni reacomodos con `layout`) | P1.3 | |
| D-2 | ¿Qué muestra `/` en la app? | a) redirige a la landing (indicar URL); b) una página mínima con "Ingresar como personal" (`/ingresar`) y "Panel del dueño" (`/admin/ingresar`) | P1.2 | |
| D-3 | Dominio público de la app (`NEXT_PUBLIC_APP_URL`). Va impreso en cada QR: **cambiarlo después obliga a reimprimir todos los QR** | p. ej. `https://app.sirvo.bo` | P2.2, P5.1 | |
| D-4 | Backups de Supabase en production | a) plan Pro con backups diarios (7 días); b) Pro + PITR. Ver runbook §5 | P3.5, P2.3 | |
| D-5 | Lector de pantalla exigido para cerrar la accesibilidad | VoiceOver, TalkBack o ambos | P3.4 | |
| D-6 | Restaurante piloto, fechas y persona de contacto | — | P5.1 | |
| D-7 | ¿Quién revisa los textos legales y para cuándo? | — | P4.1 | |

---

## 4. P0 · Integración

### P0.1 · Merge del pase visual a `main` (S)
- **Quién:** Agente + Persona.
- **Rama:** `feature/ui-fidelidad-stitch` (ya existe; no crees otra).
- **Leer primero:** `git log --oneline main..feature/ui-fidelidad-stitch`.
- **Pasos:**
  1. `git switch feature/ui-fidelidad-stitch && git pull`.
  2. `git fetch origin && git merge origin/main`. Hoy `main` no avanzó, así que no debería haber conflictos. Si los hay, **PARAR** y reportar qué archivos chocan.
  3. `npm ci`, `npm run supabase:start`, `npm run db:reset`, `npm run check`, `npm run build` y `npm run e2e`.
  4. `git push` y abrir el PR a `main` con el título `feat(ui): fidelidad a Stitch y animaciones`.
  5. **PARAR.** La persona revisa el PR, espera el CI en verde y hace el merge.
- **Hecho cuando:** `git rev-list --count main..feature/ui-fidelidad-stitch` da `0`.

### P0.2 · Integrar accesibilidad (SCRUM-41) (M)
- **Quién:** Agente.
- **Rama:** `integra/P0.2-accesibilidad`, desde `main`.
- **Leer primero:** `git show 88a34b1 --stat` y `git show 88a34b1`. Es un commit chico: agrega `e2e/accesibilidad.spec.ts`, `docs/accesibilidad.md`, la dependencia `@axe-core/playwright` y cuatro arreglos de pocas líneas.
- **Pasos:**
  1. `git merge 88a34b1` (es el último commit de `feature/SCRUM-41-accesibilidad`).
  2. Resuelve los conflictos así:

     | Archivo | Qué hacer |
     |---|---|
     | `src/app/kds/board.tsx` | Quédate con la versión de `main`. Vuelve a aplicar a mano solo el arreglo de 88a34b1: el texto "Sirvo" del encabezado pasa de `<span>` a `<h1>`, con las mismas clases |
     | `src/app/m/[token]/cart.tsx` | Versión de `main` + el arreglo: la cantidad deja de usar `aria-label="Cantidad"` y pasa a `<span className="sr-only">Cantidad: </span>{i.qty}` |
     | `src/app/m/[token]/menu.tsx` | Versión de `main` + los cambios de 88a34b1 en ese archivo (`git show 88a34b1 -- "src/app/m/[token]/menu.tsx"`). Si el código de `main` ya no tiene el elemento que el arreglo tocaba, no lo inventes: anótalo en el PR |
     | `src/app/m/[token]/ui.tsx` | Versión de `main`. **No** agregues el `autoFocus` de 88a34b1: en `main`, el foco de los diálogos ya lo maneja `useDialogFocus` (ANIM-4) y la prueba `e2e/comensal.spec.ts` lo verifica |
     | `package.json` | Conserva todo lo de `main` y agrega `@axe-core/playwright` en `devDependencies` con la versión de 88a34b1 |
     | `package-lock.json` | No lo edites a mano: acepta la versión de `main` y ejecuta `npm install` |
     | `docs/decisiones-tecnicas.md` | Conserva todas las secciones de las dos versiones. La de accesibilidad va al final |
  3. Abre `e2e/accesibilidad.spec.ts` y revisa la lista de rutas. Si alguna ruta cambió de nombre en el pase visual, corrígela.
  4. Ejecuta `npm run check` y `npm run e2e`. Si axe marca violaciones `serious` o `critical` en pantallas que cambiaron con el pase visual, corrígelas en esta misma rama, una por commit, y anótalas en `docs/accesibilidad.md` §4.1.
- **Hecho cuando:** `npm run e2e` pasa, incluido `accesibilidad.spec.ts`, y el PR está abierto.

### P0.3 · Integrar runbook (SCRUM-43) (S)
- **Quién:** Agente.
- **Rama:** `integra/P0.3-runbook`, desde `main` con P0.2 ya mergeado.
- **Pasos:**
  1. `git merge 4852f7f` (último commit de `feature/SCRUM-43-runbook`).
  2. Si `docs/runbook.md` choca, quédate con la versión de 4852f7f (es la completa) y copia al final cualquier fila de evidencia que `main` tenga y 4852f7f no.
  3. Revisa que la sección 2 del runbook use los nombres de botones y pantallas de hoy. Para cada nombre, búscalo en `src/app` (`grep -rn "<texto>" src/app`); si no aparece, corrige el runbook con el texto real.
- **Hecho cuando:** `npm run check` pasa y no queda ningún marcador de conflicto (`grep -rn "<<<<<<<" docs src` no devuelve nada).

### P0.4 · Integrar Sentry (SCRUM-40) (S)
- **Quién:** Agente.
- **Rama:** `integra/P0.4-sentry`, desde `main` con P0.3.
- **Leer primero:** `git show c73e6cc --stat`; `docs/runbook.md` §10 (llega con P0.3).
- **Pasos:**
  1. `git merge c73e6cc`.
  2. `next.config.ts` choca casi seguro. El resultado debe conservar **todo** lo de `main` (`cacheComponents`, `outputFileTracingIncludes`, `partialPrefetching`, `turbopack`) y envolver el objeto con `withSentryConfig(...)`, como hace c73e6cc. Consulta en Context7 la API actual de `@sentry/nextjs` para `withSentryConfig`.
  3. `package.json` y el lock: igual que en P0.2 (agrega la dependencia y ejecuta `npm install`).
  4. Agrega a `.env.example`, sin valores: `NEXT_PUBLIC_SENTRY_DSN=`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT=`, `SENTRY_AUTH_TOKEN=`, `SENTRY_ORG=` y `SENTRY_PROJECT=`.
  5. Ejecuta `npm run build` **sin** variables de Sentry: debe compilar sin errores (el SDK queda apagado).
- **Hecho cuando:** pasan `npm run check`, `npm run build` y `npm run e2e`, incluido `tests/sentry.test.ts`.

### P0.5 · Integrar carga con k6 (SCRUM-42) (S)
- **Quién:** Agente.
- **Rama:** `integra/P0.5-carga`, desde `main` con P0.4.
- **Pasos:**
  1. `git merge 0fdcf08`.
  2. Abre `scripts/load/k6.js` y compara la lista `RPCS` y los nombres de los parámetros con las migraciones actuales (`grep -n "create or replace function public.<nombre>" supabase/migrations/*.sql`). Si alguna RPC cambió de firma después de SCRUM-42, corrige el script.
  3. **No ejecutes k6.** Se corre en P3.1.
- **Hecho cuando:** `npm run check` pasa, incluido `tests/load-guard.test.ts`.
- Cuando P0.5 esté en `main`, se pueden borrar las ramas `feature/SCRUM-40…43` y sus carpetas `Desktop/sirvo-SCRUM-4x`. Lo hace la persona.

---

## 5. P1 · Huecos de código

Todos los E2E nuevos copian el patrón de `e2e/kds.spec.ts`:
- cada prueba crea su propio local con el cliente admin y un sufijo aleatorio;
- se saltan si la URL de Supabase no es local;
- usan `must(...)` para fallar con el error real.

No uses el local "Demo" del fixture para escribir: otras pruebas dependen de él.

### P1.1 · Página pública `/privacidad` (S)
- **Quién:** Agente.
- **Rama:** `feature/P1.1-privacidad`.
- **Leer primero:** `src/app/admin/terminos/page.tsx` (cómo lee los `.md`), `src/lib/terms.ts` (`LEGAL_DOCUMENTS`), `next.config.ts` (`outputFileTracingIncludes`) y `docs/design/app-design-system.md` (tokens de la app).
- **Pasos:**
  1. Crea `src/app/privacidad/page.tsx`, un Server Component sin autenticación que:
     - lee `src/content/legal/politica-de-privacidad.md` con `readFile`, igual que la página de términos;
     - muestra un `<h1>` "Política de privacidad", el aviso "Pendiente de revisión legal" (como en términos) y el texto en un `<pre>` con `whitespace-pre-wrap`;
     - usa los tokens de la app (`bg`, `ink`, `border`), un ancho máximo de 720 px y padding móvil;
     - tiene un enlace "Volver" que hace `router.back()` si hay historial; si es más simple, un `<Link href="/">`.
  2. En `next.config.ts`, agrega `"/privacidad": ["./src/content/legal/**"]` a `outputFileTracingIncludes`.
  3. Exporta `metadata` con `title: "Política de privacidad · Sirvo"`.
  4. En `e2e/comensal.spec.ts`, agrega al final de la prueba existente o en una nueva: desde la bienvenida, tocar "aviso de privacidad" → aparece el `heading` "Política de privacidad".
  5. Agrega `/privacidad` a la lista de rutas de `e2e/accesibilidad.spec.ts`.
- **No hacer:** no crees un layout nuevo para el comensal ni conviertas el Markdown a HTML con una librería.
- **Hecho cuando:** el enlace de la bienvenida abre la página, `npm run build` la incluye y los E2E pasan.

### P1.2 · Página raíz `/` (S)
- **Quién:** Agente. **Requiere D-2.**
- **Rama:** `feature/P1.2-raiz`.
- **Pasos según D-2:**
  - a) Redirigir: reemplaza `src/app/page.tsx` por un componente que llame a `redirect("<URL de la landing>")` de `next/navigation`. Consulta en Context7 si en Next 16 conviene `redirect` en la página o `redirects()` en `next.config.ts`, y usa lo que recomiende la documentación.
  - b) Página mínima: reemplaza el contenido por el logo/nombre "Sirvo" y dos enlaces grandes (mínimo 48 px de alto): "Ingresar como personal" → `/ingresar` y "Panel del dueño" → `/admin/ingresar`. Usa `Button` de `src/components/ui` con `render`/`asChild` según cómo lo usen otras páginas (búscalo con `grep -rn "<Button" src/app | head`).
  - En los dos casos, borra el formulario de ejemplo y el texto "Fundación lista".
- **Hecho cuando:** `/` ya no muestra "Fundación lista", y `/` está en `e2e/accesibilidad.spec.ts` (si es opción b).

### P1.3 · Aplicar la decisión sobre el peso de Motion (S)
- **Quién:** Agente. **Requiere D-1.**
- **Leer primero:** la sección "Movimiento: peso de Motion" de `docs/decisiones-tecnicas.md` y `src/components/motion/provider.tsx`.
- **Pasos:**
  - a) `domMax`: no se cambia código. Actualiza la sección de decisiones con "Decidido: se acepta `domMax`; el nuevo límite es X kB".
  - b) `domAnimation`: cambia la línea de features en `provider.tsx`. Después busca los usos de `drag` y `layout` (`grep -rn "drag\|layout=" src`) y comprueba que sin esas funciones la UI no se rompe: la hoja del plato se cierra con el botón "Cerrar" y los elementos aparecen aunque no se animen. La prueba de `e2e/comensal.spec.ts` que cierra la hoja arrastrándola deja de aplicar: cámbiala para que cierre con "Cerrar" y anótalo en el PR.
  - En los dos casos, vuelve a medir con `scripts/medir-js.mjs`, como describe la sección, y anota el número.
- **Hecho cuando:** la decisión y la medición están en `decisiones-tecnicas.md` y los E2E pasan.

### P1.4 · E2E de modo aprobación (S)
- **Quién:** Agente.
- **Archivo nuevo:** `e2e/aprobacion.spec.ts`.
- **Leer primero:** `e2e/comensal.spec.ts` (siembra y viewport del comensal) y `src/app/m/[token]/cart.tsx`, para ver el nombre real del botón de envío y los textos de resultado. No los adivines.
- **Recorrido:**
  1. Siembra un local con `order_mode: "aprobacion"`, una suscripción `active`, una categoría, un plato con una porción "Única" y la mesa 1.
  2. Comensal (390×844) → `/m/<qr_token>` → "Ver menú" → agrega el plato → abre el carrito → envía.
  3. Espera el texto "Esperando confirmación del mesero".
  4. Con el cliente admin, simula la confirmación: `orders.status = "sent"`, `sent_at = now` y `table_sessions.first_order_confirmed = true`.
  5. El comensal agrega otro plato y envía.
  6. Espera otra vez "Esperando confirmación del mesero" para el segundo pedido.
  7. Con el cliente admin, comprueba que hay 2 pedidos en la sesión: uno `sent` y otro `pending_confirmation`.
- **Hecho cuando:** la prueba pasa sola (`npx playwright test e2e/aprobacion.spec.ts`) y también con toda la suite.

### P1.5 · E2E de mesa abierta por NFC (S)
- **Quién:** Agente.
- **Archivo nuevo:** `e2e/nfc.spec.ts`.
- **Recorrido:**
  1. Siembra como en P1.4, pero con `order_mode: "directo"` (el valor por defecto), y lee el `nfc_token` de la mesa.
  2. Comensal → `/m/<nfc_token>` → agrega un plato → envía.
  3. Espera el texto "¡Enviado a cocina!".
  4. Con el cliente admin, comprueba que la sesión tiene `opened_via = "nfc"` y que el pedido quedó en `status = "sent"`.
- **Hecho cuando:** la prueba pasa.

### P1.6 · E2E de alérgeno con aviso al mesero (M)
- **Quién:** Agente.
- **Archivo nuevo:** `e2e/alergeno.spec.ts`.
- **Leer primero:** `e2e/kds.spec.ts` completo (ya cubre el rechazo en la cocina) y `e2e/mesas.spec.ts` (cómo ingresa un mesero).
- **Recorrido:**
  1. Siembra como en `kds.spec.ts` y además crea un mesero con PIN, siguiendo el mismo patrón que la cocina.
  2. Crea la sesión con `assigned_staff_id` = ese mesero y dos ítems: uno con `allergens: ["mani"]` y otro sin alérgenos, de Bs 35,00 cada uno.
  3. La cocina ingresa → en el ítem con alergia toca "No se puede sin alérgeno" → confirma.
  4. Con el cliente admin, comprueba que:
     - el ítem quedó en `state = "rechazado"`;
     - existe una fila en `notifications` con `kind = "alergeno_rechazado"` y `staff_id` = el mesero;
     - `session_balance_v.total_cents` de la sesión vale `3500` (el ítem rechazado no suma).
  5. En un segundo `browser.newContext()`, el mesero ingresa → abre la mesa 5 → el ítem se ve como rechazado con su texto (búscalo en `src/app/mesero/floor.tsx`, no lo adivines).
- **Hecho cuando:** la prueba pasa.

### P1.7 · E2E de reintento sin conexión (M)
- **Quién:** Agente.
- **Archivo nuevo:** `e2e/reintento.spec.ts`.
- **Leer primero:** `src/lib/cart.ts` (`getOrderKey` y `clearOrderKey`), `src/app/m/[token]/cart.tsx` (reintentos y botón "Reintentar") y `src/app/mesero/payment.tsx`.
- **Prueba 1, pedido:**
  1. Siembra como en P1.5, con la mesa abierta por NFC, para que el pedido vaya directo a cocina.
  2. Comensal → agrega un plato → abre el carrito.
  3. `await context.setOffline(true)` → toca enviar.
  4. Espera el estado de error o de reintento que muestre la UI (léelo en `cart.tsx`).
  5. `await context.setOffline(false)` → si la UI muestra "Reintentar", tócalo; si reintenta sola, espera.
  6. Espera "¡Enviado a cocina!".
  7. Con el cliente admin, comprueba que hay **un solo** pedido en la sesión.
- **Prueba 2, cobro:** el mismo esquema con "Registrar pago" en la app del mesero. Reutiliza la siembra de `e2e/cobro.spec.ts`. Al final, comprueba que hay **un solo** registro en `payments`.
- **Ojo:** el comensal necesita conexión para iniciar su sesión anónima. Ponlo offline solo después de que el carrito esté abierto.
- **Hecho cuando:** las dos pruebas pasan tres veces seguidas: `npx playwright test e2e/reintento.spec.ts --repeat-each=3`.

### P1.8 · Quitar el pendiente de `/privacidad` del runbook (S)
- **Quién:** Agente.
- **Paso:** en `docs/runbook.md` §9, borra la línea sobre el enlace a `/privacidad`, que ya existe.
- **Hecho cuando:** `grep -n "privacidad" docs/runbook.md` ya no la lista como pendiente.

---

## 6. P2 · Entornos (los hace una persona)

Toda la evidencia se anota en [runbooks/supabase-environments.md](runbooks/supabase-environments.md), "Registro de evidencia", **sin valores de secretos**.

| Entorno | Supabase (ref) | Vercel |
|---|---|---|
| development | `sirvo-dev` (`utsodtssdhmejkifazbg`) | Preview |
| production | `ndjznhpsbrvttznvjqfs` | Production |

### P2.1 · Migraciones al día en development
1. `npx supabase link --project-ref utsodtssdhmejkifazbg`.
2. `npx supabase migration list`: anota cuántas faltan en el remoto.
3. `npx supabase db push`.
4. Vuelve a ejecutar `migration list`: las columnas local y remoto deben coincidir (41 o más).
5. En el SQL Editor, `select jobname, schedule from cron.job;` debe listar al menos `sirvo-ready-timeout`, `sirvo-push-retry`, `sirvo-subscription-cycle`, `sirvo-cleanup` y `sirvo-apply-plan-changes` (compáralo con `grep -rh "cron.schedule" supabase/migrations`).
6. En Storage deben existir los buckets `local-assets` y `dish-images`.

### P2.2 · Variables, Vault y servicios en development (Preview)
Sigue el runbook §1, §7 (push) y §10 (Sentry). La lista completa de variables de Preview:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `STAFF_PIN_PEPPER`, `INTERNAL_WEBHOOK_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT=development`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` y `SENTRY_PROJECT`.
- Vault de development: `app_url` (la URL de Preview) e `internal_webhook_secret`.
- `STAFF_PIN_PEPPER` y las claves VAPID son **distintas** por entorno.
- Redespliega Preview.
- **Hecho cuando:** `curl -I <URL de Preview>/ingresar` responde 200 y el login con un PIN de prueba de development funciona.

### P2.3 · Migraciones y configuración en production
Solo cuando P3.1 a P3.5 estén ✅.
1. Repite P2.1 con `ndjznhpsbrvttznvjqfs`.
2. Repite P2.2 con los valores de production, `NEXT_PUBLIC_SENTRY_ENVIRONMENT=production` y `NEXT_PUBLIC_APP_URL` = el dominio de D-3.
3. Configura el dominio de D-3 en Vercel (Settings → Domains) y el DNS.
4. Activa los backups según D-4.
5. Crea el admin de Sirvo de production (runbook §2.0).
6. Haz la prueba de humo del runbook §2.8 con un local de prueba, y después desactiva ese local.
- **Hecho cuando:** la prueba de humo pasa en el dominio final.

---

## 7. P3 · Verificación

### P3.1 · Prueba de carga contra development
- **Quién:** Persona (un agente puede preparar los comandos, pero no ejecutarlos contra un entorno remoto).
- Sigue el runbook §11 (llega con P0.5): siembra con `scripts/load/seed.ts`, corre `k6 run` y después la consulta de duplicados.
- **Hecho cuando:** p95 de las RPC < 500 ms, 0 respuestas 5xx y 0 claves de idempotencia duplicadas, con el resultado anotado en el runbook §11.
- **Si falla:** no se optimiza a ciegas. Abre un ticket nuevo con la RPC lenta y su p95, y se decide ahí.

### P3.2 · Error forzado en Sentry
- **Quién:** Persona. Sigue el runbook §10.2 en development.
- **Hecho cuando:** el evento aparece en Sentry con el entorno `development`, sin `user`, `ip_address`, `cookies` ni `headers`.

### P3.3 · Push en Android y iPhone reales
- **Quién:** Persona. Sigue el runbook §7, "Prueba manual en dispositivos reales", en Preview.
- **Hecho cuando:** la tabla del runbook tiene una fila completa para Android y otra para iPhone, las dos con push recibido con la app cerrada.

### P3.4 · Accesibilidad: evidencia de CI y lector de pantalla
- **Agente:**
  1. Copia en `docs/accesibilidad.md` §7 el SHA y el resultado de la última corrida del CI en `main` (axe y zoom). La persona te pasa el enlace de la corrida.
  2. Marca CA-01 y CA-02 como ✅ en la tabla del inicio.
- **PARAR.** **Persona:** ejecuta el guion de §5 con el lector de D-5 y completa §5.3.
- **Hecho cuando:** CA-01, CA-02 y CA-03 están ✅ en `docs/accesibilidad.md`.

### P3.5 · Validar el runbook y ensayar la restauración
- **Quién:** Persona que **no** escribió el código.
- Da de alta un local de prueba en development siguiendo solo el runbook §2. Anota cada paso confuso en §0.
- Ejecuta el ensayo de restauración del runbook §5.3.
- **Hecho cuando:** §0 y §5.3 tienen la fila de evidencia y las correcciones al runbook están en `main` (las puede escribir un agente a partir de las notas).

---

## 8. P4 · Legal

### P4.1 · Revisión legal (Persona)
- Entrega a quien indique D-7 los tres archivos de `src/content/legal/`.
- Temas mínimos que se piden revisar:
  - datos que guarda el comensal: sesión anónima, NIT/CI, razón social y celular opcional con consentimiento;
  - borrado de anónimos a los 30 días;
  - proveedores: Supabase, Vercel y Sentry;
  - suscripción, gracia y pausa por impago;
  - ley aplicable en Bolivia.

### P4.2 · Publicar los textos definitivos (Agente)
1. Reemplaza los tres `.md` por los textos aprobados, sin cambiar ni una palabra.
2. Quita el aviso "Pendiente de revisión legal" de `src/app/admin/terminos/page.tsx` y de `src/app/privacidad/page.tsx`.
3. Cambia `TERMS_VERSION` en `src/lib/terms.ts` a la fecha de publicación (`AAAA-MM-DD`). Así cada dueño los acepta de nuevo (D23).
4. Ajusta las pruebas que buscan el texto del aviso (`grep -rn "Pendiente de revisión" e2e tests`).
- **Hecho cuando:** `grep -rn "BORRADOR\|Pendiente de revisión" src` no devuelve nada y las pruebas pasan.

---

## 9. P5 · Piloto

### P5.1 · Alta del restaurante piloto (Persona)
- Alta en production desde `/sirvo`, siguiendo el runbook §2, con el restaurante de D-6.
- Imprime los QR **solo después** de confirmar que `NEXT_PUBLIC_APP_URL` es el dominio final (D-3).
- Capacita al personal: login con PIN, instalación de la PWA, activar avisos, KDS y cobro.
- **Hecho cuando:** la prueba de humo del runbook §2.8 pasa en el local real, con el local cerrado.

### P5.2 · Dos semanas de piloto (Persona)
- Todos los días: los controles del runbook §8 (duplicados, conciliación de caja contra `payments`, jobs fallidos y registro diario).
- Todos los días: revisar los issues nuevos en Sentry.
- Cada problema se abre como ticket con pasos para reproducirlo. Si hay pérdida de pedidos o cobros duplicados, se escala ese mismo día.
- **Hecho cuando** (criterio de F7.6): 14 días sin pedidos perdidos ni cobros duplicados, con la caja conciliada todos los días.

---

## 10. P6 · Después del piloto (para cerrar el MVP al 100 %)

No se empiezan hasta terminar P5.2. Cada uno necesita su propio ticket detallado antes de pasarlo a un agente.

| ID | Tema | Nota |
|---|---|---|
| P6.1 | Pase visual de las pantallas sin diseño en Stitch: Tu Cuenta, Personal, Mesas, Ajustes, Términos, Reporte y los estados de F0.3 | Primero hay que diseñarlas en Stitch (lo hace una persona) y anotar su ID en `docs/pantallas.md` |
| P6.2 | Restablecer la contraseña del dueño desde la app | Pendiente del runbook §9 |
| P6.3 | Reseteo masivo de PIN después de rotar el pepper | Pendiente del runbook §9 |
| P6.4 | Promociones y Descuentos | Está en Stitch, pero fuera del MVP |
| P6.5 | Varios locales por persona | Hoy hay `shortcut:` en `kds/page.tsx`, `mesero/page.tsx`, `push.sql` y `shift.sql` |
| — | Turnstile (F7.5) | Solo si aparece abuso de usuarios anónimos |
| — | Landing (F6.4) | Vive en otro repositorio |
