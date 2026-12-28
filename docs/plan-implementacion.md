# Sirvo · Plan de implementación del MVP (ejecutable por subagentes)

**Fecha:** 1 de diciembre de 2026
**Fuente:** `PlanImplementacion.md` y `Decisiones.md`. Los números entre paréntesis (§N) remiten a las secciones de `Decisiones.md`.
**Para quién:** subagentes que van a implementar tareas sueltas. Cada tarea trae qué leer, qué crear, cómo probarla y cuándo está terminada.

---

## 0. Cómo usar este plan (léelo antes de cada tarea)

1. **Una tarea por subagente.** Cada tarea tiene un ID (`F1.3`). No empieces una tarea sin terminar las que aparecen en "Depende de".
2. **Antes de escribir código:**
   - lee la sección 2 (decisiones cerradas), la 4 (convenciones) y la tarea completa;
   - lee los archivos que la tarea nombra;
   - si la tarea usa una API de una librería, consulta su documentación actual (Context7 o la web oficial). Las versiones están fijadas en la sección 1. **No uses APIs de memoria:** varias cambiaron en 2025 y 2026 (por ejemplo, `middleware.ts` ahora es `proxy.ts`).
3. **Si algo no está definido aquí:** no lo inventes. Detente y pregunta, citando el ID de la tarea y la duda. No agregues funciones, opciones, pantallas ni dependencias que la tarea no pida.
4. **Una tarea está terminada cuando:** su sección "Hecho cuando" se cumple y `npm run check` pasa (sección 4.9). Las pruebas que pide la tarea son parte de la tarea.
5. **Nunca:**
   - escribas desde el cliente en una tabla operativa (pedidos, pagos, sesiones; ver 4.2);
   - pongas la clave secreta de Supabase en código que llegue al navegador;
   - guardes dinero en decimales;
   - desactives RLS, aunque sea "para probar";
   - edites una migración que ya se aplicó en un entorno compartido: se crea una migración nueva.

---

## 1. Stack y versiones fijadas

Las verifiqué en npm el 2026-12-01. Instala con `npm install paquete@~X.Y.Z`, de modo que se permitan los parches pero no los cambios de minor. Para subir una versión hace falta una tarea propia.

| Pieza | Versión | Notas |
|---|---|---|
| Node.js | **24 LTS** (24.14+) | Vitest 5 exige `^22.12 \|\| ^24`. Node 24 ejecuta `.ts` directamente (type stripping), así que los scripts no necesitan `tsx` |
| Gestor de paquetes | **npm 11** (viene con Node) | Sin pnpm ni yarn. Se commitea `package-lock.json` |
| Next.js | `next@~16.4.6` | App Router y Turbopack (por defecto en 16). `src/proxy.ts`, no `middleware.ts`. `params` y `searchParams` son `Promise` |
| React | `react@~19.3.1`, `react-dom@~19.3.1` | |
| TypeScript | `typescript@~6.0.3` | **No TS 7.** Next solo lo admite con `experimental.useTypeScriptCli`, y hay reportes de problemas. Se revisa después del MVP |
| Supabase JS | `@supabase/supabase-js@~2.120.0` | |
| Supabase SSR | `@supabase/ssr@~0.12.7` | Cookies solo con `getAll` y `setAll`. `setAll` recibe además los encabezados de caché |
| Supabase CLI | `supabase@~3.5.0` (devDependency) | Se usa con `npx supabase …` |
| Tailwind CSS | `tailwindcss@~4.3.5`, `@tailwindcss/postcss@~4.3.5` | Configuración en CSS con `@theme`. No hay `tailwind.config.js` |
| shadcn/ui | CLI `shadcn@4.23.1` (con `npx`) | Copia componentes a `src/components/ui`. No es una dependencia |
| Zod | `zod@~4.6.7` | Valida los formularios y el cuerpo de los Route Handlers |
| TanStack Query | `@tanstack/react-query@~5.108.4` | Solo en las superficies en vivo (comensal, mesero, KDS) |
| QR | `qrcode@~1.5.4`, `@types/qrcode` | Genera SVG para imprimir |
| Web Push | `web-push@~4.0.0`, `@types/web-push` | Solo en el servidor (runtime Node) |
| Lint | `eslint@~10.16.0`, `eslint-config-next@~16.4.6` | Configuración plana en `eslint.config.mjs`. **`next lint` ya no existe**: se usa `eslint .` |
| Unitarias | `vitest@~5.1.2` | |
| E2E | `@playwright/test@~1.65.2`, `@axe-core/playwright@~4.14.1` | |
| SQL | pgTAP y `basejump-supabase_test_helpers` 0.0.6 | Se ejecutan con `npx supabase test db` |
| Errores | `@sentry/nextjs@~11.22.0` | Recién en la fase 7 |
| Carga | k6 (binario, no npm) | Fase 7 |

**Lo que no se usa, y por qué:**
- **Serwist y next-pwa:** el MVP no funciona sin conexión (§16). El service worker solo maneja el push, y basta con un `public/sw.js` escrito a mano, como en la guía oficial de PWA de Next.
- **react-hook-form:** los formularios del panel usan Server Actions con `useActionState` y Zod.
- **ORM:** la lógica vive en Postgres. Los tipos se generan con `supabase gen types`.
- **Edge Functions:** el push lo envía un Route Handler de Next en runtime Node.

---

## 2. Decisiones que este plan cierra

El plan de referencia dejaba estos puntos abiertos. Quedan así; si alguno no te sirve, cámbialo **antes** de empezar la fase indicada.

| # | Tema | Decisión | Afecta a |
|---|---|---|---|
| D1 | Dónde están las escrituras | Las **operaciones** (sesiones, carrito, pedidos, ítems, cobros, turnos, PIN, avisos) solo se escriben con RPC. El **catálogo, los ajustes, las zonas y las mesas** se escriben con políticas RLS de escritura limitadas a dueño y encargado, más triggers de auditoría donde corresponde (cambios de precio). Así no hay 30 RPC de CRUD | F1, F2 |
| D2 | Acceso del dueño | Correo + contraseña. Tiene una fila en `staff` con el rol `dueno` y `login_kind = 'email'`. Con esa sesión entra a todas las superficies | F1 |
| D3 | Acceso del encargado | **Código del local + celular + PIN**, el mismo flujo del mesero, tanto en el panel como en el piso. Así tiene una sola credencial. *Cambia lo que decía la referencia ("encargado: correo + contraseña").* | F1 |
| D4 | Correo sintético del personal | `staff-<staff_id>@staff.sirvo.invalid`. Si Supabase Auth rechaza el dominio `.invalid` (se prueba en F1.5), se usa `@staff.sirvo.local` y se anota en `docs/decisiones-tecnicas.md` | F1 |
| D5 | Rate limit de Auth en el servidor | El endpoint del PIN llama a Auth con la **clave secreta** y el encabezado `sb-forwarded-for` con la IP del celular. Hay que activar "IP Address Forwarding" en el proyecto. Sin esto, todos los logins comparten la IP de Vercel | F1 |
| D6 | Comensales anónimos | Sin CAPTCHA en el MVP: obligaría a poner el widget también en los logins del personal. El límite de inicios anónimos sube a **1000 por hora por IP**, porque el Wi-Fi de un local y el CGNAT del celular comparten IP. Una tarea diaria borra los usuarios anónimos de más de 30 días. **Si hay abuso:** se activa Turnstile (tarea de contingencia en la fase 7) | F1, F6 |
| D7 | Cantidad por ítem | El carrito tiene `qty`. Al enviar, **cada unidad se vuelve una fila de `order_items`** (con `qty` siempre en 1). Así el KDS marca, anula, rechaza y cobra plato por plato sin casos raros | F3 |
| D8 | Precio | El precio vive en `dish_portions.price_cents` y es absoluto. Todo plato tiene al menos una porción; si tiene una sola ("Única"), la interfaz oculta el selector. `unit_price_cents` = porción + extras, congelado al agregar al carrito. Al renovar una reserva vencida, **se mantiene el precio congelado** | F2, F3 |
| D9 | Estación | El MVP no tiene Barra (§9). **No se crea `dishes.station`**; el KDS es uno solo | F1 |
| D10 | Número de pedido | No hay numeración (la pregunta D4 de OpcionA quedó sin respuesta). El KDS muestra "Mesa N · hh:mm" | F4 |
| D11 | Asignación de mesas | No hay tabla `table_assignments`: la asignación vive en `table_sessions.assigned_staff_id`. En modo zonas se usa `zone_assignments(zone_id, staff_id, shift_id)` | F1, F5 |
| D12 | Traslado | `transfer_session` cambia `table_sessions.table_id`. Los pedidos, el saldo y los dispositivos siguen a la sesión sin copiar nada | F5 |
| D13 | Cierre de sesión | Se cierra cuando `saldo = 0`, no quedan ítems en `nuevo`, `preparando` o `listo`, y no hay pedidos en `pending_confirmation`. Lo revisa `private.try_close_session()` al final de `register_payment`, `register_refund`, `deliver_item`, `void_item` y `reject_item_allergen` | F3–F5 |
| D14 | Devolución | Se permite si `saldo < 0`, `monto ≤ -saldo`, se referencia un ítem `anulado` o `rechazado` y hay motivo. Solo encargado o dueño | F5 |
| D15 | Día operativo | Empieza a la `day_close_time` del local (por defecto `04:00`, en America/La_Paz, UTC−4 sin horario de verano). Sirve para el cupo diario, el reporte y el bloqueo de la suscripción | F1, F3, F6 |
| D16 | Bloqueo por impago | `grace_ends_at` se fija en la primera `day_close_time` del local que cae a 7 días o más del vencimiento. La tarea horaria pausa cuando `now() ≥ grace_ends_at`, así que el bloqueo siempre cae al cierre del día. Con suscripción por organización (un solo local en el MVP) se usa el primer local de la organización | F6 |
| D17 | Tiempo real | Los triggers envían con `realtime.send` un **aviso mínimo** (`{type, id}`), sin datos personales. El cliente vuelve a pedir los datos con TanStack Query. Al reconectarse, invalida todo | F1, F3–F5 |
| D18 | Push | Tabla `notifications` (bandeja de salida). Al insertar, un trigger hace `realtime.send` al canal del mesero y, si está configurada la URL, `net.http_post` a `/api/internal/push`. pg_cron reintenta cada minuto los no enviados (máximo 5 intentos). En local y en CI la URL no se configura y el push no sale; se prueba en dispositivos reales en la fase 5 | F5 |
| D19 | Idempotencia | `submit_order`, `register_payment` y `register_refund` llevan `idempotency_key uuid` único: si llega repetida, devuelven el resultado ya guardado, sin error. Las transiciones de estado son idempotentes por estado: si ya está en el estado pedido, no hacen nada | F3, F5 |
| D20 | Rojo para texto chico | `#B83220` (5,67:1 sobre #FFF8F0 y 5,97:1 sobre blanco; lo calculé). `#D93F2B` queda para rellenos y texto ≥24 px (o ≥18,7 px en negrita) | F1 |
| D21 | Formato de dinero | Siempre `Bs 28,00` con `Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' })`. Si el navegador devuelve otro símbolo, se arma a mano en `formatBs()` | F1 |
| D22 | Comprobante | `https://wa.me/?text=<texto codificado>`, sin número: WhatsApp le deja al comensal elegir el chat | F3 |
| D23 | Versión de términos | Constante `TERMS_VERSION = '2026-12-01'` en `src/lib/terms.ts`. Si cambia, el dueño los acepta de nuevo | F2 |
| D24 | Liberar una mesa | La liberan el mesero, el encargado o el dueño, con motivo obligatorio. Si queda saldo, la auditoría lo registra. Si quedaría dinero por devolver, no se libera (`refund_pending`) | F5 |
| D25 | Reaviso de "Esperando retiro" | Avisa a **los meseros activos en turno** (el asignado solo si lo está); si no hay ninguno, a los encargados activos; si tampoco, solo marca el vencimiento. Se repite cada `ready_timeout_min` mientras siga en `listo` | F4, F5 |

---

## 3. Estructura del repositorio

```
sirvo/
├─ .github/workflows/ci.yml
├─ docs/
│  ├─ decisiones-tecnicas.md        # lo que cada tarea decida y no esté aquí
│  └─ runbook.md                    # entornos, secretos y alta asistida (F7)
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                   # YYYYMMDDHHMMSS_<nombre>.sql (con `npx supabase migration new`)
│  ├─ seed.sql                      # datos sin usuarios de Auth
│  └─ tests/database/               # pgTAP: 000-setup-tests-hooks.sql, NNN-<tema>.test.sql
├─ scripts/
│  ├─ seed-users.ts                 # crea usuarios de prueba con la Admin API (solo local)
│  └─ load/                         # prueba de carga F7.2: seed, k6.js, check.sql, cleanup (solo dev)
├─ public/
│  ├─ sw.js                         # service worker: solo push y notificationclick
│  └─ icons/                        # 192 y 512 px, más maskable
├─ src/
│  ├─ proxy.ts                      # refresca la sesión de Supabase
│  ├─ app/
│  │  ├─ layout.tsx, globals.css, manifest.ts
│  │  ├─ m/[token]/…                # comensal
│  │  ├─ ingresar/…                 # login del personal (código + celular + PIN)
│  │  ├─ mesero/…                   # PWA del mesero
│  │  ├─ kds/…                      # cocina (?modo=tv para solo lectura)
│  │  ├─ admin/…                    # panel del local (+ /admin/ingresar para el dueño)
│  │  ├─ sirvo/…                    # panel interno
│  │  └─ api/
│  │     ├─ auth/pin/route.ts       # POST login con PIN
│  │     ├─ auth/pin/cambiar/route.ts
│  │     └─ internal/push/route.ts  # lo llama pg_net
│  ├─ components/ui/                # shadcn
│  ├─ components/                   # compartidos: OfflineBanner, Money, StateBadge…
│  ├─ lib/
│  │  ├─ supabase/{browser.ts,server.ts,admin.ts}
│  │  ├─ money.ts, split.ts, errors.ts, rpc.ts, realtime.ts, terms.ts, pin.ts, push.ts
│  └─ types/database.ts             # generado; no se edita a mano
├─ tests/unit/                      # Vitest
├─ e2e/                             # Playwright
├─ eslint.config.mjs, next.config.ts, postcss.config.mjs, playwright.config.ts, vitest.config.ts
└─ .env.example
```

---

## 4. Convenciones (todas las tareas las cumplen)

### 4.1 Base de datos
- **Esquemas:** las tablas, vistas y RPC públicas van en `public`. Las funciones auxiliares y los jobs, en `private`, que no se expone por la API.
- **Claves:** `id uuid primary key default gen_random_uuid()`. Toda tabla del local lleva `local_id uuid not null references locals(id)`, **aunque se pueda deducir**, para que RLS y Realtime sean simples. Cada `local_id` y cada FK llevan un índice.
- **Tiempo:** columnas `timestamptz`, `created_at timestamptz not null default now()`.
- **Dinero:** `bigint` en centavos, con `check (x >= 0)`. Los nombres terminan en `_cents`.
- **Enumeraciones:** `text` con `check (col in (...))`, no `enum` de Postgres (son más fáciles de migrar).
- **Roles:** `'dueno' | 'encargado' | 'cajero' | 'mesero' | 'cocina'`.
- **Estados de ítem:** `'nuevo' | 'preparando' | 'listo' | 'entregado' | 'anulado' | 'rechazado'`.
- **Tokens de mesa:** `qr_token` y `nfc_token` `text unique`, de 22 caracteres base64url (128 bits): `translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_')` y se quita el relleno.
- **RLS activo en todas las tablas** de `public`, sin excepción. Además, en la primera migración:
  ```sql
  revoke insert, update, delete on all tables in schema public from anon, authenticated;
  alter default privileges in schema public revoke insert, update, delete on tables from anon, authenticated;
  ```
  Las tablas con escritura por RLS (D1) vuelven a recibir `grant insert, update, delete … to authenticated` de forma explícita.

### 4.2 Plantilla de RPC
Copia esta estructura en cada RPC de negocio:

```sql
create or replace function public.void_item(p_item_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item  public.order_items;
  v_after public.order_items;
begin
  -- 1. Cargar y bloquear la fila
  select * into v_item from public.order_items where id = p_item_id for update;
  if not found then perform private.fail('not_found'); end if;

  -- 2. Permisos
  if v_item.state = 'nuevo' then
    perform private.require_role(v_item.local_id, array['dueno','encargado','mesero']);
  else
    perform private.require_role(v_item.local_id, array['dueno','encargado']);
    if coalesce(trim(p_reason), '') = '' then perform private.fail('reason_required'); end if;
  end if;

  -- 3. Estado e idempotencia
  if v_item.state = 'anulado' then return; end if;
  if v_item.state in ('rechazado') then perform private.fail('invalid_state'); end if;

  -- 4. Escribir
  update public.order_items
     set state = 'anulado', voided_at = now(), void_reason = p_reason,
         voided_by = private.current_staff_id(v_item.local_id)
   where id = p_item_id
  returning * into v_after;

  -- 5. Auditoría
  perform private.audit(v_item.local_id, 'void_item', 'order_item', p_item_id,
                        to_jsonb(v_item), to_jsonb(v_after), p_reason);

  -- 6. Efectos derivados
  perform private.try_close_session(v_item.session_id);
end;
$$;

revoke all on function public.void_item(uuid, text) from public, anon;
grant execute on function public.void_item(uuid, text) to authenticated;
```

**Reglas de la plantilla:**
- Siempre `security definer set search_path = ''` y nombres calificados (`public.x`, `private.y`, `auth.uid()`).
- Siempre se bloquea la fila con `for update` antes de validar su estado.
- Los avisos (Realtime y push) **no** se emiten dentro de la RPC: los emiten triggers sobre las tablas (F1.8).

### 4.3 Errores
- `private.fail(code)` hace `raise exception using errcode = 'P0001', message = code`.
- Los códigos permitidos (lista cerrada; para agregar uno, se agrega también en `src/lib/errors.ts`):
  `not_authenticated, forbidden, not_found, invalid_state, reason_required, insufficient_availability, cart_expired, subscription_paused, read_only, table_not_free, amount_exceeds_balance, duplicate_reference, refund_not_allowed, pin_invalid, pin_weak, locked, terms_required, invalid_range`.
- `src/lib/errors.ts` traduce cada código a un texto en español para el usuario. Un error desconocido se muestra como "Falló el servidor. Intenta de nuevo en un momento." y la falta de conexión como "Sin conexión. Revisa tu internet e intenta de nuevo."

### 4.4 Funciones auxiliares en `private` (las crea F1.3)
| Función | Qué hace |
|---|---|
| `fail(code text)` | Lanza el error (4.3) |
| `current_staff_id(p_local uuid) returns uuid` | Busca el `staff.id` activo de `auth.uid()` en ese local, o `null` |
| `has_role(p_local uuid, p_roles text[]) returns boolean` | `true` si el usuario tiene alguno de esos roles en el local |
| `require_role(p_local, p_roles)` | Si no los tiene, `fail('forbidden')`; sin sesión, `fail('not_authenticated')` |
| `is_anonymous() returns boolean` | `coalesce((auth.jwt()->>'is_anonymous')::boolean, false)` |
| `is_session_device(p_session uuid) returns boolean` | `auth.uid()` está en `session_devices` de esa sesión |
| `is_sirvo_admin() returns boolean` | `auth.uid()` está en `sirvo_admins` |
| `business_day_start(p_local uuid, p_at timestamptz default now()) returns timestamptz` | Ver D15. Fórmula: `v_close := l.day_close_time - time '00:00'`; resultado: `(date_trunc('day', (p_at at time zone l.timezone) - v_close) + v_close) at time zone l.timezone` |
| `local_subscription(p_local uuid) returns public.subscriptions` | La suscripción con `payer_type='local'` y `payer_id = local`; si no hay, la de su organización |
| `can_take_orders(p_local) returns boolean` | Estado de la suscripción en `('trial','active','grace')` |
| `require_writable(p_local)` | `fail('read_only')` si la suscripción está en `paused` o `canceled` (vencida) |
| `has_feature(p_local uuid, p_key text) returns boolean` | `plan_features` del plan de la suscripción |
| `audit(local, action, entity, entity_id, before jsonb, after jsonb, reason text)` | Inserta en `audit_log` con `actor_user_id = auth.uid()` y `actor_staff_id` |
| `try_close_session(p_session uuid)` | Ver D13 |
| `notify(p_local, p_staff_id, p_kind, p_title, p_body, p_url)` | Inserta en `notifications` |
| `session_balance(p_session) returns bigint` | Total de los ítems no anulados ni rechazados − pagos + devoluciones |

Todas son `security definer set search_path = ''`, con `stable` donde corresponda. Se hace `revoke all … from public, anon, authenticated` y se da `grant execute` solo a `authenticated` en las que usan las políticas RLS (`has_role`, `is_session_device`, `is_sirvo_admin`, `is_anonymous`, `current_staff_id`).

### 4.5 Frontend
- **Clientes de Supabase** (F1.4):
  - `lib/supabase/browser.ts`: `createBrowserClient` con la clave publicable;
  - `lib/supabase/server.ts`: `createServerClient` con `cookies()`, `getAll` y `setAll` dentro de un try/catch;
  - `lib/supabase/admin.ts`: `createClient` con `SUPABASE_SECRET_KEY`, archivo que empieza con `import 'server-only'`.
- **En el servidor, para saber quién es el usuario:** `supabase.auth.getClaims()` (valida el JWT). Nunca `getSession()`.
- **RPC desde el cliente:** solo a través de `lib/rpc.ts`, con `callRpc(name, args)`. Esta función devuelve `{ ok: true, data } | { ok: false, code, retryable }`. Es reintentable un error de red o un 5xx; nunca un `P0001`.
- **Mutaciones con idempotencia:** la clave se genera **una vez por intención del usuario** (`crypto.randomUUID()` al tocar "Enviar"). Se guarda en `sessionStorage` hasta recibir el ok y se reusa en cada reintento: 3 reintentos con espera de 1, 2 y 4 s, más un botón "Reintentar".
- **Datos en vivo:** TanStack Query. `lib/realtime.ts` expone `useLiveTopic(topic, queryKeys[])`, que se suscribe con `{ config: { private: true } }`, llama a `supabase.realtime.setAuth()` antes de `subscribe()`, invalida las `queryKeys` con cada evento e invalida todo al volver a `SUBSCRIBED`.
- **Banner "Sin conexión":** `<OfflineBanner/>` aparece si `navigator.onLine === false` o si el canal está en `CHANNEL_ERROR`, `TIMED_OUT` o `CLOSED` por más de 3 s. Desaparece solo.
- **Accesibilidad:**
  - no se toca `viewport.maximumScale` ni `userScalable`;
  - los objetivos táctiles miden al menos `min-h-12 min-w-12` (48 px);
  - todo icono sin texto lleva `aria-label`;
  - el estado nunca se comunica solo con color: siempre hay texto o icono además del color.
- **Textos:** español, "mesero" (no mozo ni camarero), "Pagar" (no "cancelar"). Los textos que dicta `Decisiones.md` se copian literales: "Esperando retiro", "Esperando confirmación del mesero", "Sin conexión", "Anulado", "¡Enviado a cocina!".

### 4.6 Tokens de diseño (`src/app/globals.css`)
```css
@import "tailwindcss";
@theme {
  --color-brand: #D93F2B;         /* rellenos y texto ≥24 px */
  --color-brand-strong: #B83220;  /* texto chico rojo y botones con texto blanco (D20) */
  --color-bg: #FFF8F0;
  --color-surface: #FFFFFF;
  --color-ink: #1F1A17;           /* 16,4:1 sobre bg */
  --color-ink-muted: #6B5F57;     /* 5,9:1 sobre bg */
  --color-border: #E6DDD3;        /* bordes de 1 px */
  --radius-card: 0.75rem;
}
```
- Sin sombras fuertes ni `backdrop-blur` (§5). Los bordes son de 1 px con `--color-border`.
- **Estados de ítem:** cada uno lleva un `StateBadge` con texto. Los colores de los estados se toman de la fase 0; si no llegan a tiempo, se usan grises con un icono distinto por estado.

### 4.7 Variables de entorno (`.env.example`)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=      # sb_publishable_...
SUPABASE_SECRET_KEY=                       # sb_secret_... solo en el servidor
STAFF_PIN_PEPPER=                          # 32+ bytes aleatorios (openssl rand -base64 48)
INTERNAL_WEBHOOK_SECRET=                   # el mismo valor que el secreto de Vault 'internal_webhook_secret'
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:<correo real de Sirvo>  # Safari rechaza https://localhost
NEXT_PUBLIC_APP_URL=                       # p. ej. https://app.sirvo.bo
```
En Vault (por entorno, a mano y fuera de las migraciones): `app_url` e `internal_webhook_secret`.

### 4.8 Migraciones
- Se crean con `npx supabase migration new <nombre>`. Cada migración hace una sola cosa y es reproducible desde cero (`npx supabase db reset`).
- Después de cada cambio de esquema: `npx supabase gen types typescript --local > src/types/database.ts`.

### 4.9 Scripts de `package.json`
```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:db": "supabase test db",
  "e2e": "playwright test",
  "db:reset": "supabase db reset && node scripts/seed-users.ts",
  "db:types": "supabase gen types typescript --local > src/types/database.ts",
  "check": "npm run lint && npm run typecheck && npm run test && npm run test:db"
}
```

---

## 5. Modelo de datos final

Es el de la referencia (§3), con los ajustes de la sección 2. Todas las columnas listadas son `not null` salvo las marcadas con `?`.

**Cuenta y suscripción**
- `organizations(id, name, created_at)`
- `locals(id, org_id, name, slug unique, staff_code text unique /*6 caracteres A-Z0-9*/, timezone default 'America/La_Paz', order_mode check in ('directo','aprobacion') default 'directo', assignment_mode check in ('automatica','zonas') default 'automatica', day_close_time time default '04:00', ready_timeout_min int default 5 check (between 1 and 60), qr_payment_image_path?, created_at)`
- `plans(id, key unique /*entrada|principal|banquete*/, name, monthly_price_cents, annual_price_cents, active)`: los precios del seed van en 0 (pendientes, §13).
- `features(key primary key, name)` · `plan_features(plan_id, feature_key, primary key(plan_id, feature_key))` · `modules(key primary key, name, price_cents)`
- `subscriptions(id, payer_type check in ('org','local'), payer_id uuid, plan_id, period check in ('mensual','anual'), status check in ('trial','active','grace','paused','canceled'), trial_ends_at?, current_period_end?, grace_ends_at?, cancel_at_period_end bool default false, pending_plan_id? /*bajada de plan al fin del periodo*/, founder_discount_pct? numeric(5,2), founder_ends_at?, created_at)`; `unique(payer_type, payer_id)`
- `subscription_payments(id, subscription_id, amount_cents, method check in ('qr','transferencia'), reference?, period_start date, period_end date, registered_by uuid, created_at)`
- `nfc_tag_orders(id, local_id, qty int, unit_price_cents, status check in ('pendiente','pagado','entregado'), created_at)`
- `terms_acceptances(id, user_id uuid, version text, accepted_at, unique(user_id, version))`
- `sirvo_admins(user_id uuid primary key)`

**Personal y salón**
- `staff(id, local_id, name, phone /*solo dígitos, 8 en Bolivia*/, auth_user_id? unique, login_kind check in ('pin','email'), pin_must_change bool default true, failed_pin_attempts int default 0, locked bool default false, active bool default true, created_at)`; `unique(local_id, phone)`
- `staff_roles(staff_id, role, primary key(staff_id, role))`
- `shifts(id, local_id, staff_id, started_at, ended_at?, handed_over_to?)`: un índice único parcial `(staff_id) where ended_at is null` impide dos turnos abiertos.
- `zones(id, local_id, name)` · `zone_assignments(zone_id, staff_id, shift_id, primary key(zone_id, shift_id))`
- `tables(id, local_id, number int, zone_id?, qr_token unique, nfc_token unique, active bool default true)`; `unique(local_id, number)`
- `table_sessions(id, local_id, table_id, status check in ('open','closed'), opened_at, opened_via check in ('qr','nfc','mesero'), first_order_confirmed bool default false, assigned_staff_id?, closed_at?)`: un índice único parcial `(table_id) where status = 'open'` garantiza una sola sesión abierta por mesa.
- `session_devices(session_id, device_uid uuid, joined_at, primary key(session_id, device_uid))`
- `waiter_calls(id, local_id, session_id, device_uid, created_at, resolved_at?, resolved_by?)`

**Catálogo** (escritura por RLS, D1)
- `categories(id, local_id, name, position int, active)`
- `dishes(id, local_id, category_id, name, description?, image_path?, available bool default true, daily_quota int? check (> 0), position int, active bool default true)`
- `dish_portions(id, local_id, dish_id, name, price_cents, position)`
- `dish_ingredients(id, local_id, dish_id, name)`: solo los que se pueden quitar.
- `dish_extras(id, local_id, dish_id, name, price_cents)`
- `dish_allergens(dish_id, allergen_code)`: lo que el plato contiene; es informativo.
- `allergens(code primary key, name)`: la migración `20261204061000_reference_data` carga los 14 alérgenos de declaración obligatoria: gluten, crustáceos, huevo, pescado, maní, soya, leche, frutos de cáscara, apio, mostaza, sésamo, sulfitos, altramuces y moluscos.

**Pedidos**
- `cart_items(id, local_id, session_id, device_uid, dish_id, portion_id, removed_ingredient_ids uuid[] default '{}', extra_ids uuid[] default '{}', qty int check (between 1 and 20), unit_price_cents, notes? check (char_length ≤ 120), allergens text[] default '{}', allergy_note? check (≤ 120), reserved_until, created_at)`
- `orders(id, local_id, session_id, device_uid?, staff_id?, source check in ('qr','nfc','mesero'), status check in ('pending_confirmation','sent'), idempotency_key uuid unique, created_at, sent_at?, confirmed_by?)`
- `order_items(id, local_id, session_id, order_id, dish_id, dish_name, portion_name, removed_ingredients text[], extras jsonb /*[{name, price_cents}]*/, unit_price_cents, qty int default 1 check (qty = 1), notes?, allergens text[], allergy_note?, state, created_at, preparing_at?, ready_at?, delivered_at?, voided_at?, rejected_at?, void_reason?, voided_by?, ready_overdue bool default false, last_reminded_at?)`
  - Los nombres se copian al crear el ítem, para que un cambio posterior en el catálogo no altere los pedidos viejos.
  - Para deshacer en el KDS: `previous_state text?` guarda el estado anterior de la última transición.

**Cobro**
- `payments(id, local_id, session_id, kind check in ('payment','refund'), method check in ('efectivo','qr'), amount_cents check (> 0), reference?, order_item_id? /*obligatorio si kind = 'refund'*/, reason?, staff_id, idempotency_key uuid unique, created_at)`; `create unique index on payments(local_id, reference) where reference is not null and kind = 'payment'`
- `fiscal_data(id, local_id, session_id unique, nit_ci, razon_social, phone?, phone_consent bool default false, consent_at?, created_at)`, con `check (phone is null or phone_consent)`
- Vista `session_balance_v(session_id, total_cents, paid_cents, refunded_cents, balance_cents)` con `security_invoker = true`.

**Transversal**
- `audit_log(id, local_id, actor_user_id?, actor_staff_id?, action, entity, entity_id?, before jsonb?, after jsonb?, reason?, created_at)`: solo se inserta, no se actualiza ni se borra.
- `push_subscriptions(id, staff_id, endpoint unique, p256dh, auth, user_agent?, created_at)`
- `notifications(id, local_id, staff_id, kind check in ('mesa_abierta','por_confirmar','listo','llamado','retiro_vencido','alergeno_rechazado'), title, body, url, created_at, sent_at?, attempts int default 0, read_at?)`

---

## 6. Fases y tareas

Los tamaños relativos son S (≤½ día), M (1–2 días) y L (3–5 días), para una persona o un agente con revisión.

### Fase 0 · Diseño en Stitch (en paralelo con la fase 1)

| ID | Tarea | Hecho cuando |
|---|---|---|
| F0.1 (M) | Aplicar los tokens de 4.6 a todas las pantallas vigentes (§5). Quitar sombras y desenfoques, cambiar #b22212 → `brand`/`brand-strong` y #fcf9f8 → `bg` | Ninguna pantalla usa colores fuera de 4.6 |
| F0.2 (S) | Correcciones de §5–§12: borrar "Activación Mesero"; conectar Tu Cuenta desde "Pedir la cuenta"; quitar la propina (Tu Cuenta e Historial); quitar las menciones a tarjeta; dejar la Mesa 5 con un solo total coherente; cambiar "emitido automáticamente por Sirvo" por "Se enviará a caja para tu factura"; el "+" del menú abre el detalle cuando hay porciones | Checklist de `Decisiones.md`, "Cambios en el diseño de Stitch", completo |
| F0.3 (M) | Estados nuevos: alergia por plato (alérgenos comunes + texto libre); "Esperando confirmación del mesero"; "Esperando retiro" (con su versión en rojo); "Sin conexión"; "Anulado" con motivo; celular opcional con casilla de consentimiento **sin marcar** | Cada estado tiene una pantalla o variante |
| F0.4 (L) | Pantallas nuevas: Personal (alta con PIN, reseteo, bloqueo); Mesas y zonas (con impresión de QR); Ajustes del local; traspaso al cerrar turno; Devoluciones; KDS en tablet de 1024 px y en TV de 1920 px; aviso "Mesa N abierta"; panel `/sirvo`; aceptación de términos; login del personal (código, celular y PIN); Cambiar PIN; onboarding "Instala la app" para iPhone y Android | Hay una sola variante vigente por pantalla, y lo marca la lista `docs/pantallas.md` (nombre de la pantalla → ID de Stitch) |

Las fases 3 a 5 **usan `docs/pantallas.md` como referencia visual**. Si la pantalla todavía no está, se construye con shadcn y los tokens, y se ajusta después.

---

### Fase 1 · Fundaciones (M)

**F1.1 · Crear el proyecto** (S). Depende de: nada.
1. `npx create-next-app@16.4.6 sirvo --ts --app --src-dir --tailwind --eslint --turbopack --import-alias "@/*" --use-npm`. Confirma que se crearon Tailwind 4 y `eslint.config.mjs`.
2. Fija las versiones de la sección 1 en `package.json` (las de create-next-app pueden variar) y ejecuta `npm install`.
3. Agrega `"engines": { "node": ">=24 <25" }` y un `.nvmrc` con `24`.
4. Agrega los scripts de 4.9 y el `.env.example` de 4.7.
5. `npx shadcn@4.23.1 init`: estilo por defecto, color base neutral, CSS variables activadas. Después, reemplaza los colores en `globals.css` según 4.6, manteniendo las variables que shadcn necesita y apuntándolas a los tokens.
6. Instala los componentes `button input label card dialog sheet badge tabs table select switch checkbox textarea sonner alert`.
7. **Hecho cuando:** `npm run dev` muestra la página y `npm run lint` y `npm run typecheck` pasan.

**F1.2 · Supabase local, configuración y CI** (S). Depende de: F1.1.
1. `npm i -D supabase@~3.5.0` y `npx supabase init`.
2. En `supabase/config.toml`:
   - `[auth] enable_anonymous_sign_ins = true`;
   - `[auth.rate_limit] anonymous_users = 1000` (D6). Usa la clave exacta que trae el `config.toml` que generó `init`; si no existe, anótalo en `docs/decisiones-tecnicas.md` y configúralo en el dashboard;
   - `[auth.email] enable_confirmations = false`, porque los usuarios los crea la Admin API.
3. Crea `.github/workflows/ci.yml` en `ubuntu-latest` con estos pasos: `actions/setup-node` (versión del `.nvmrc`), `npm ci`, `npx supabase start`, `npm run db:reset`, `npm run check`, `npm run build`, `npx playwright install --with-deps chromium` y `npm run e2e`. Los E2E se activan cuando existan.
4. Crea los proyectos de Supabase **dev** y **prod** (lo hace una persona; no es tarea de un agente) y enlaza Vercel con las variables de 4.7 en Preview (dev) y Production (prod).
5. **En los dos proyectos hosteados**, desde el dashboard:
   - activa Anonymous sign-ins;
   - activa IP Address Forwarding (D5);
   - sube el rate limit de anónimos;
   - en Realtime > Settings, desactiva el acceso público a los canales, para que solo existan canales privados.
   Anota todo en `docs/runbook.md`.
6. **Hecho cuando:** el CI está en verde sobre `main`.

**F1.3 · Esquema base, auxiliares y RLS** (L). Depende de: F1.2.
- Migraciones, en este orden:
  1. `extensions`: `pg_cron`, `pg_net` (`with schema extensions`) y `pgcrypto`. Si `create extension` falla en el proyecto hosteado, se activa desde Dashboard > Database > Extensions y la migración se deja con `if not exists`.
  2. `schema_private` y las revocaciones de 4.1.
  3. Tablas de la sección 5: cuenta, personal y salón, catálogo, pedidos, cobro y transversal (una migración por grupo).
  4. Funciones de 4.4.
  5. Políticas RLS de **lectura** (tabla siguiente).
  6. Políticas de **escritura** del catálogo, los ajustes, las zonas y las mesas (D1), para `dueno` y `encargado`, con `private.require_writable` en el `with check` mediante una función `private.local_writable(local) returns boolean`.
  7. Trigger de auditoría de precios: `after update of price_cents on dish_portions, dish_extras` → `private.audit(... 'price_change' ...)`.
  8. Trigger `before insert on tables` que genera `qr_token` y `nfc_token` (4.1).
- **Políticas de lectura:**

| Tabla | Quién lee |
|---|---|
| `locals` (columnas públicas), catálogo y `allergens` | `anon` y `authenticated`, si `active` |
| `tables` | El personal del local. El comensal no la lee: obtiene su mesa con `join_table` |
| `table_sessions`, `orders`, `order_items`, `waiter_calls` | El personal del local con cualquier rol, o `is_session_device(session_id)` |
| `cart_items` | `device_uid = auth.uid()`, o el personal del local |
| `payments` | El personal del local con `dueno`, `encargado`, `cajero` o `mesero`, o `is_session_device` |
| `fiscal_data` | `dueno`, `encargado` o `cajero` del local, o `is_session_device(session_id)` |
| `staff`, `staff_roles`, `shifts`, `zones`, `zone_assignments` | El personal del local. `failed_pin_attempts` y `locked` solo se ven a través de una vista para managers |
| `notifications`, `push_subscriptions` | `staff_id = current_staff_id(local)` |
| `audit_log` | Nadie por la API (la pantalla llega con Banquete). Solo la ven las pruebas |
| `subscriptions`, `subscription_payments` | El `dueno` de un local que la suscripción cubre, o un admin de Sirvo |
| `terms_acceptances` | `user_id = auth.uid()` |
| `organizations` | El personal de algún local de la organización |
| Todas | Un admin de Sirvo lee todo (`is_sirvo_admin()`) |

- **Pruebas** en `supabase/tests/database/`:
  - `000-setup-tests-hooks.sql`, tal como lo trae la guía de pgTAP extendida de Supabase (instala pgTAP, dbdev y `basejump-supabase_test_helpers` 0.0.6);
  - `010-helpers.test.sql`: `business_day_start` con 03:59 y 04:01 en La Paz; `session_balance`;
  - `020-rls.test.sql`, como mínimo:
    - un anónimo de la mesa 1 no ve los pedidos de la mesa 2;
    - un mesero del local A no ve nada del local B;
    - `authenticated` no puede hacer `insert` en `orders` ni en `payments` (`throws_ok` con `42501`);
    - un anónimo no lee `fiscal_data` de otra sesión;
    - un mesero no lee `fiscal_data`;
    - cocina no puede editar `dishes`;
    - un encargado sí puede editar `dishes`.
- **Hecho cuando:** `npm run test:db` pasa y `npm run db:types` genera los tipos sin errores.

**F1.4 · Clientes de Supabase y proxy** (S). Depende de: F1.3.
- `src/lib/supabase/{browser,server,admin}.ts`, según 4.5.
- `src/proxy.ts` (función exportada `proxy`): sigue el patrón de la guía SSR de Supabase para Next.js. Llama a `supabase.auth.getClaims()` para refrescar, copia las cookies **y** los encabezados `cache-control`, `expires` y `pragma` a la respuesta, y su `matcher` excluye `_next/static`, `_next/image`, `favicon.ico`, `sw.js`, `manifest.webmanifest`, `icons/` y las imágenes.
- `src/lib/rpc.ts`, `src/lib/errors.ts` y `src/lib/money.ts` (con `formatBs`, D21).
- **Hecho cuando:** hay una prueba unitaria de `formatBs(11200) === 'Bs 112,00'` y del mapeo de errores.

**F1.5 · Acceso: comensal, PIN y correo** (M). Depende de: F1.4.
- **Comensal:** `src/app/m/[token]/layout.tsx` (cliente). Si no hay sesión, llama a `supabase.auth.signInAnonymously()`, que se guarda en el celular y se reusa.
- **PIN** (`src/lib/pin.ts`):
  - `derivePassword(staffId, pin) = base64url(HMAC-SHA256(STAFF_PIN_PEPPER, staffId + ':' + pin))` (43 caracteres) con `node:crypto`;
  - `validatePin(pin)`: 4 a 6 dígitos; rechaza los que tienen todos los dígitos iguales y las secuencias ascendentes o descendentes (`pin_weak`).
- **`POST /api/auth/pin`** (runtime Node). El cuerpo se valida con Zod: `{ localCode: string(6), phone: /^\d{8}$/, pin: /^\d{4,6}$/ }`.
  1. Con el cliente admin, busca `locals.staff_code` y `staff` por `(local_id, phone, active)`. Si no lo encuentra, responde **401 genérico**, con el mismo mensaje que para un PIN incorrecto.
  2. Si `locked`, responde 423 con el código `locked`.
  3. Crea un `createServerClient` con **`SUPABASE_SECRET_KEY`**, el encabezado `sb-forwarded-for` (la primera IP de `x-forwarded-for`) y las cookies de `next/headers`. Llama a `signInWithPassword({ email: staffEmail(staff.id), password: derivePassword(...) })`.
  4. Si falla: `failed_pin_attempts + 1`, y con 5 o más pasa a `locked = true` (con el cliente admin y `audit`). Responde 401.
  5. Si funciona: `failed_pin_attempts = 0`. Responde `{ mustChangePin, roles }`.
- **`POST /api/auth/pin/cambiar`**: exige sesión (`getClaims`). Recibe `{ currentPin, newPin }`, comprueba el PIN actual derivando la contraseña y haciendo `signInWithPassword` igual que arriba, valida el nuevo y llama a `auth.admin.updateUserById(uid, { password: derive(newPin) })`. Después marca `pin_must_change = false` y audita.
- **Pantalla `/ingresar`:** pide el código del local (se guarda en `localStorage['sirvo.localCode']` y no se vuelve a pedir), el celular y el PIN con `inputMode="numeric"` y oculto por defecto (la opción para mostrarlo es un botón con `aria-label`). Si `mustChangePin`, va a `/ingresar/cambiar-pin`. Si no, redirige según el rol: cocina → `/kds`; mesero o cajero → `/mesero`; encargado → `/mesero`, con un enlace al panel.
- **Dueño:** `/admin/ingresar` con correo y contraseña (`signInWithPassword` desde el servidor con una Server Action, la clave secreta y `sb-forwarded-for`).
- **`scripts/seed-users.ts`** (solo local; se niega a correr si la URL no es `127.0.0.1` ni `localhost`): crea con la Admin API los usuarios de prueba del local demo, con `email_confirm: true`: un admin de Sirvo, un dueño, un encargado, dos meseros, un cajero y cocina. Los PIN del personal salen de un archivo `scripts/seed-users.fixture.json` que se commitea (son datos de prueba local). Al final, inserta las filas de `staff` y `staff_roles` vinculadas.
- **Pruebas:**
  - unitarias de `derivePassword` (determinista, con otro pepper cambia) y de `validatePin`;
  - E2E: un login de cada rol cae en su superficie; 5 PIN incorrectos bloquean la cuenta, y el sexto intento, aunque traiga el PIN correcto, devuelve 423;
  - el correo sintético `.invalid` funciona (D4).
- **Hecho cuando:** pasan las pruebas.

**F1.6 · Realtime Authorization** (S). Depende de: F1.3.
- `private.can_listen(p_topic text) returns boolean`:
  - `local:<uuid>:kds` → `has_role(local, {cocina, mesero, encargado, dueno})`;
  - `local:<uuid>:staff:<uuid>` → `current_staff_id(local) = <staff>`;
  - `session:<uuid>` → `is_session_device(session)` o personal del local de esa sesión;
  - cualquier otro → `false`.
  Si el uuid tiene un formato inválido, devuelve `false` (atrapa la excepción del cast).
- La política:
  ```sql
  create policy "sirvo can listen" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.can_listen((select realtime.topic())));
  ```
  No hay política de `insert`: los clientes no emiten.
- **Prueba pgTAP:** `can_listen` con los cuatro casos para cada actor.
- **Hecho cuando:** pasa la prueba.

**F1.7 · Avisos de tiempo real desde la BD** (S). Depende de: F1.6.
- Triggers `after insert or update` que llaman a `realtime.send(payload, event, topic, true)`, todos con el payload `{"type": <tabla>, "id": <id>}`:
  - `order_items` → `local:{local_id}:kds` (solo si el pedido está en `sent`) y `session:{session_id}`;
  - `orders` → `session:{session_id}`, y además `local:{local_id}:kds` cuando pasa a `sent`;
  - `table_sessions` → `session:{id}`;
  - `payments` → `session:{session_id}`;
  - `waiter_calls` → `session:{session_id}`.
- `notifications` → `local:{local_id}:staff:{staff_id}` con `{type: 'notification', id, kind, title, body, url}` (el texto va en el aviso para mostrarlo al instante).
- **Hecho cuando:** una prueba manual con dos navegadores confirma que el aviso llega en menos de 2 s. La prueba automática llega en el E2E de la fase 3.

**F1.8 · Layout base y PWA mínima** (S). Depende de: F1.1.
- `app/manifest.ts`: nombre "Sirvo Mesero", `start_url: '/mesero'`, `scope: '/'`, `display: 'standalone'` y los colores de 4.6, con iconos de 192, 512 y maskable.
- `public/sw.js`:
  - `push`: hace `showNotification(title, { body, data: { url }, tag: kind+id })`;
  - `notificationclick`: hace `clients.openWindow(url)` o enfoca la ventana ya abierta.
  Sin caché.
- `<OfflineBanner/>` y `<StateBadge/>`.
- **Hecho cuando:** Lighthouse marca la PWA como instalable en `/mesero`.

**Fase 1 terminada cuando:** el CI está en verde, cada rol inicia sesión y llega a su superficie (aunque esté vacía), y pasan las pruebas de RLS y de `can_listen`.

---

### Fase 2 · Panel de Sirvo y del local (M)

**F2.1 · `/sirvo`** (M). Depende de: F1.5.
- El layout exige `is_sirvo_admin()`; si no, responde 404.
- **Crear cliente.** Formulario con organización, local (nombre, slug, zona horaria fija), dueño (nombre, correo, celular), plan, periodo y Fundador (sí o no). La Server Action:
  1. crea el usuario de Auth con `auth.admin.createUser({ email, password: <temporal de 12 caracteres generado>, email_confirm: true, user_metadata: { must_change_password: true } })`. En `/admin/cambiar-clave`, después de `updateUser({ password })`, la flag pasa a `false` con el cliente admin;
  2. llama a la RPC `sirvo_create_tenant(...)`, que exige `is_sirvo_admin` y crea, en una sola transacción, la organización, el local (con `staff_code` aleatorio y único), el staff dueño con su rol, una suscripción `trial` con `trial_ends_at = now() + 14 days` y los datos de Fundador si corresponde;
  3. si la RPC falla, borra el usuario de Auth (compensación);
  4. muestra **una sola vez** la contraseña temporal y un botón "Copiar mensaje de WhatsApp".
- **Registrar cobro:** `sirvo_register_subscription_payment(subscription_id, amount_cents, method, reference, period_start, period_end)`. Deja `status = 'active'`, `current_period_end = period_end` y `grace_ends_at = null`, y audita.
- **Cambiar plan:** `sirvo_change_plan(subscription_id, plan_id)`. Subir es inmediato; bajar guarda `pending_plan_id` y se aplica al terminar el periodo (§14). Si baja de Banquete, se borran los datos de Fundador (§3).
- **Listado:** clientes con estado, vencimiento y días de gracia.
- **Pruebas:** pgTAP de las tres RPC (con un no admin → `forbidden`) y un E2E del alta completa.

**F2.2 · Primer ingreso del dueño** (S). Depende de: F2.1.
- El layout de `/admin` (servidor) revisa:
  1. si el dueño no tiene `terms_acceptances` con la `TERMS_VERSION` vigente, lo manda a `/admin/terminos`;
  2. si `user_metadata.must_change_password` es verdadero, lo manda a `/admin/cambiar-clave`.
- **Términos:** se muestran los tres textos (servicio, contrato y privacidad, como `.md` en `src/content/legal/`; versión en `TERMS_VERSION`) con un solo botón "Acepto". Llama a la RPC `accept_terms(version)`.
- **Hecho cuando:** E2E: un dueño nuevo acepta los términos, cambia la contraseña y llega al panel.

**F2.3 · Ajustes del local** (S). Depende de: F2.2.
- Formulario para `order_mode`, `assignment_mode`, `day_close_time`, `ready_timeout_min` y la imagen del QR de cobro (Supabase Storage, bucket `local-assets`, con política de escritura para managers y lectura pública).
- Muestra el `staff_code` con un botón para copiarlo.
- Es una escritura por RLS (D1), con auditoría por trigger de `before` y `after`.

**F2.4 · Personal** (M). Depende de: F2.2.
- **Lista** con el nombre, los roles, el estado (activo, bloqueado) y las acciones.
- **Alta:** nombre, celular, roles (varios a la vez) y PIN inicial.
  1. RPC `create_staff(local, name, phone, roles[])`: valida `encargado` o `dueno` (solo el dueño puede crear encargados) y devuelve el id;
  2. la Server Action crea el usuario de Auth con el correo sintético y `derivePassword(id, pinInicial)`;
  3. con el cliente admin vincula `auth_user_id`; si falla, borra la fila (compensación).
- **Resetear PIN:** RPC `authorize_pin_reset(staff_id)` (valida el rol y audita) → `updateUserById` con el PIN temporal → `locked = false`, `failed_pin_attempts = 0`, `pin_must_change = true`.
- **Desactivar:** `active = false` y `auth.admin.updateUserById(uid, { ban_duration: '876000h' })`.
- **Hecho cuando:** E2E: alta de un mesero → login → cambio de PIN; un reseteo desbloquea la cuenta.

**F2.5 · Zonas y mesas** (S). Depende de: F2.2.
- CRUD de zonas y mesas (número y zona). Alta masiva: "Crear mesas de la __ a la __".
- **Imprimir:** `/admin/mesas/imprimir` muestra una grilla para impresión (`@media print`) con un QR en SVG por mesa (`qrcode.toString(url, { type: 'svg', errorCorrectionLevel: 'M' })`), con `url = NEXT_PUBLIC_APP_URL + '/m/' + qr_token` y el texto "Mesa N".
- **NFC:** para cada mesa, la URL con `nfc_token` y un botón "Copiar". Una guía de una línea explica cómo grabarla en la tarjeta con cualquier app NFC.
- **Rotar tokens:** RPC `rotate_table_token(table_id, kind)`. Si hay una sesión abierta en la mesa, responde `invalid_state`.
- **Hecho cuando:** los QR impresos se escanean con un celular real y abren `/m/<token>`.

**F2.6 · Catálogo (variante c85d)** (L). Depende de: F2.2.
- Categorías (con orden), platos, porciones (al menos una; si se borra la última, se rechaza), ingredientes que se pueden quitar, extras, alérgenos que contiene el plato, disponibilidad (switch) y cupo diario.
- La imagen del plato va al bucket `dish-images` (lectura pública).
- **Móvil:** la vista `/admin/disponibilidad` es una lista de platos con un switch grande. Es lo único garantizado en el celular (§16).
- **Hecho cuando:** E2E: crear un plato con 2 porciones y un extra, y marcarlo agotado desde el celular (viewport 390 px).

**Fase 2 terminada cuando:** el E2E "alta desde `/sirvo` → el dueño configura local, personal, mesas y catálogo sin ayuda" pasa.

---

### Fase 3 · Comensal (L)

**F3.1 · `join_table` y la bienvenida** (M). Depende de: F1.7, F2.5.
- **RPC `join_table(p_token text)`** devuelve `jsonb { session_id, local_id, local_name, table_number, opened_via, can_order, needs_first_confirmation, location_check }`. Es solo para anónimos o personal.
  1. Busca la mesa por `qr_token` o `nfc_token`, con lo que sabe `via`. Si no la encuentra, `not_found`.
  2. Busca la sesión `open` de esa mesa. Si no hay, la crea: `opened_via = via`, más la asignación (paso 3) y `notify(..., 'mesa_abierta', 'Mesa N abierta', ...)` al mesero asignado. **Ojo con la carrera:** el `insert` usa el índice único parcial y, si choca, se vuelve a leer la sesión que creó el otro dispositivo.
  3. **Asignación:**
     - automática: el staff con rol `mesero`, turno abierto y menos sesiones abiertas asignadas, con `order by count, random()`;
     - zonas: el staff de `zone_assignments` del turno abierto para la zona de la mesa;
     - si no hay nadie: un `encargado` con turno abierto; si no, cualquier `encargado` o `dueno` del local.
  4. Inserta en `session_devices` con `on conflict do nothing`.
  5. `can_order = private.can_take_orders(local)`.
- **Pantalla:** la bienvenida con el nombre del local, "Mesa N", un aviso breve de privacidad con un enlace a `/privacidad` y un botón "Ver menú".
- **Errores:** "QR no válido" (`not_found`) y "El local no está recibiendo pedidos" (`can_order = false`): se ve el menú, pero no se puede agregar.
- **Pruebas:** pgTAP con dos joins simultáneos (dos transacciones con `dblink`; si es complejo, se prueba la lógica del conflicto llamando dos veces) → una sola sesión. También la asignación automática con tres meseros (2, 1 y 1 mesas abiertas → elige uno de los que tienen 1), el modo zonas y el respaldo al encargado.

**F3.2 · Menú y detalle del plato** (M). Depende de: F3.1, F2.6.
- **RPC `menu_availability(p_local uuid)`** devuelve `(dish_id, available bool, remaining int?)`. Si hay cupo, `remaining = quota − vendidos del día operativo (ítems no anulados ni rechazados) − reservas vigentes (cart_items con reserved_until > now())`.
- **Menú:** categorías como pestañas fijas arriba, cards con nombre, foto, "desde Bs X" (la porción más barata) y el estado "Agotado". **El "+" abre el detalle si el plato tiene más de una porción** (corrige el error del diseño).
- **Detalle:** porción (radio obligatorio), ingredientes para quitar ("Sin cebolla"), extras, la sección **"¿Tienes alguna alergia?"** separada de lo anterior (chips de los 14 alérgenos y texto libre de hasta 120 caracteres), notas (hasta 120), cantidad y "Agregar · Bs X".
- **Hecho cuando:** E2E: un plato con porción obligatoria no se agrega sin elegirla.

**F3.3 · Carrito con reserva** (M). Depende de: F3.2.
- **RPC `add_to_cart(session, dish, portion, removed[], extras[], qty, notes, allergens[], allergy_note)`:**
  1. exige `is_session_device` y `can_take_orders`;
  2. bloquea `dishes` con `for update` (así se serializan las reservas del mismo plato);
  3. valida `available` y `remaining ≥ qty` sin contar las reservas propias;
  4. congela `unit_price_cents` (porción + extras);
  5. inserta con `reserved_until = now() + interval '10 minutes'`;
  6. **extiende `reserved_until` de todos los ítems del carrito de ese dispositivo.**
- **`update_cart_item(id, qty)` y `remove_cart_item(id)`:** mismas validaciones y la misma extensión.
- **`refresh_cart(session)`:** vuelve a reservar los ítems vencidos que sigan disponibles (con el mismo precio, D8) y devuelve los que ya no lo están.
- **UI:** si algún ítem tiene `reserved_until < now()`, aparece "Tu reserva venció. Confirma la disponibilidad", con un botón que llama a `refresh_cart` y marca los ítems agotados.
- **Pruebas pgTAP:**
  - con un cupo de 1, dos dispositivos: el primero reserva y el segundo recibe `insufficient_availability`;
  - con la reserva vencida (se simula con un `update reserved_until = now() - interval '1 second'`), el segundo puede reservar.

**F3.4 · Enviar el pedido** (M). Depende de: F3.3.
- **RPC `submit_order(p_session uuid, p_idempotency_key uuid)`** devuelve `jsonb { order_id, status }`.
  1. Si ya existe un pedido con esa clave, lo devuelve.
  2. Exige `is_session_device` y `can_take_orders`. Lee los ítems del carrito del dispositivo (`for update`); si está vacío, `invalid_state`.
  3. Si hay ítems vencidos, revalida la disponibilidad. Si alguno ya no está disponible, `cart_expired`, y la UI llama a `refresh_cart`.
  4. Estado: `pending_confirmation` si `order_mode = 'aprobacion'`, o si `opened_via = 'qr'` y `first_order_confirmed = false`. Si el local guardó su ubicación y la mesa no se abrió por NFC, decide el dispositivo: `sent` solo si comprobó su ubicación o el personal ya le confirmó un pedido en esa sesión. Si no, `sent` (con `sent_at = now()`).
  5. Inserta el pedido con `source = opened_via` y la clave. Luego **una fila de `order_items` por unidad** (D7), copiando los nombres, el precio y los alérgenos, con `state = 'nuevo'`.
  6. Borra el carrito del dispositivo.
  7. Avisos: si queda `pending_confirmation`, `notify(..., 'por_confirmar', ...)` al mesero asignado. Si queda `sent`, el trigger de F1.7 avisa al KDS.
  8. La concurrencia sobre la clave se resuelve con `insert … on conflict (idempotency_key) do nothing returning id`; si no devuelve nada, se lee la fila existente.
- **UI:** "Enviar pedido" usa la clave persistente (4.5). Muestra "¡Enviado a cocina!" o "Esperando confirmación del mesero".
- **Pruebas pgTAP:**
  - la misma clave dos veces → un solo pedido;
  - mesa abierta por QR → el primer pedido queda en `pending_confirmation` y el segundo (ya confirmado el primero) en `sent`;
  - mesa abierta por NFC → `sent`;
  - modo aprobación → siempre `pending_confirmation`;
  - suscripción en `paused` → `subscription_paused`.

**F3.5 · Estado de la mesa en vivo** (S). Depende de: F3.4.
- Pantalla "Pedido de la mesa": todos los ítems de la sesión, agrupados por pedido, con su estado como texto: Recibido (nuevo) → Preparando → Listo → Entregado, o Anulado y su motivo, o "No disponible por alérgeno" (rechazado).
- `useLiveTopic('session:'+id, [['session', id]])`.
- Si la sesión pasa a `closed`, muestra "Mesa cerrada. ¡Gracias!".

**F3.6 · Llamar al mesero** (S). Depende de: F3.1.
- **RPC `call_waiter(session)`:** si el dispositivo ya tiene un llamado abierto, no hace nada. Si no, lo inserta y hace `notify(..., 'llamado', 'Mesa N te llama')`.
- El botón queda deshabilitado mientras el llamado esté abierto, con el texto "Mesero avisado".

**F3.7 · Tu Cuenta** (M). Depende de: F3.5.
- Detalle de la cuenta: los ítems no anulados, el total, lo pagado y el saldo (`session_balance_v`). **Sin propina.**
- **Datos fiscales:** NIT/CI y razón social, más el celular opcional con su casilla de consentimiento **sin marcar**. La RPC `save_fiscal_data(session, nit_ci, razon_social, phone, phone_consent)` exige `is_session_device` y guarda `consent_at = now()` solo si hay consentimiento. Si llega un celular sin consentimiento, lo descarta (no da error).
- **Cómo pagar:** muestra la imagen del QR de cobro del local y el texto "Muestra el comprobante a tu mesero".
- **Comprobante:** un botón abre `wa.me/?text=` con el detalle de la cuenta y el total (D22).
- **Hecho cuando:** el E2E del comensal (sección 7) pasa con un perfil emulado de gama baja: Playwright con `devices['Moto G4']` y throttling de 4G por CDP.

---

### Fase 4 · KDS (M)

**F4.1 · RPC del KDS** (S). Depende de: F3.4.
- **`set_item_state(p_item uuid, p_to text)`:**
  - transiciones válidas: `nuevo→preparando`, `preparando→listo`, más las de deshacer `preparando→nuevo` y `listo→preparando` (permitidas solo si `previous_state = p_to`);
  - roles: `cocina`, `encargado` y `dueno`; `mesero` solo si es la transición `listo` (§16, TV);
  - fija la marca de tiempo del estado y guarda `previous_state`;
  - al pasar a `listo`: `notify(..., 'listo', 'Mesa N: <plato> listo')` al mesero asignado;
  - si ya está en `p_to`, no hace nada.
- **`reject_item_allergen(p_item)`:** solo si el ítem está en `nuevo` o `preparando`. Lo deja en `rechazado`, con `void_reason = 'No se puede sin alérgeno'`, notifica al mesero asignado con `alergeno_rechazado` y llama a `try_close_session`.
- **Pruebas pgTAP:** cada transición válida e inválida, deshacer, los permisos de cada rol y que el ítem rechazado no suma al total.

**F4.2 · Pantalla interactiva `/kds`** (M). Depende de: F4.1, F1.7.
- Diseño horizontal de 1024 px o más, con tres columnas: Nuevos, Preparando y Listos.
- Cada pedido se muestra como una tarjeta "Mesa N · hh:mm" con un botón grande por plato:
  - en Nuevos, "Empezar";
  - en Preparando, "Listo";
  - en Listos, el contador "Esperando retiro mm:ss".
- Un toast con "Deshacer" dura 8 s después de cada acción.
- **Alergia:** si el ítem tiene `allergens` o `allergy_note`, muestra una franja destacada "ALERGIA: …" con icono y texto (no solo color). **No bloquea nada** (§8), y trae un botón "No se puede sin alérgeno" con confirmación.
- **`ready_overdue = true`:** la tarjeta se pone roja y el texto cambia a "Esperando retiro · vencido".
- Lee solo los pedidos en `sent` y los ítems en `nuevo`, `preparando` o `listo` del día operativo. Se actualiza con `useLiveTopic('local:'+id+':kds')`. Un reloj local repinta los contadores cada segundo.
- `<OfflineBanner/>` va fijo arriba.

**F4.3 · Modo TV `/kds?modo=tv`** (S). Depende de: F4.2.
- La misma consulta, sin botones, con tipografía de 28 px o más y diseño para 1920×1080. Usa el mismo usuario de cocina (§2).

**F4.4 · Reaviso de "Esperando retiro"** (S). Depende de: F4.1.
- `private.job_ready_timeout()` busca los ítems en `listo` con `ready_at < now() - ready_timeout_min` y con `last_reminded_at` nulo o más viejo que ese intervalo. A cada uno le pone `ready_overdue = true` y `last_reminded_at = now()`, y le hace `notify` a los meseros activos en turno o, si no hay, a los encargados activos (D25).
- Se programa con `cron.schedule('sirvo-ready-timeout', '* * * * *', $$select private.job_ready_timeout()$$)` en una migración.
- **Prueba pgTAP:** se llama a la función directamente con `ready_at` en el pasado.

**Fase 4 terminada cuando:** una prueba manual en una tablet real y en una TV muestra el pedido en menos de 2 s desde que se envía (medido con el `sent_at` frente a un `performance.now()` registrado en la consola del KDS), y el E2E del KDS pasa.

---

### Fase 5 · App del mesero y cobro (L)

**F5.1 · Push** (M). Depende de: F1.8, F1.7.
- **Suscribirse:** en `/mesero/ajustes`, el botón "Activar avisos" (siempre detrás de un gesto del usuario) hace `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` y luego la RPC `save_push_subscription(endpoint, p256dh, auth, ua)`.
- **Trigger en `notifications`:** si existe el secreto `app_url` en Vault, hace `net.http_post(app_url || '/api/internal/push', headers {'x-internal-secret': …}, body {id})`. Si no existe (local o CI), no hace nada.
- **`POST /api/internal/push`** (runtime Node):
  1. compara `x-internal-secret` con `crypto.timingSafeEqual`;
  2. lee la notificación y las suscripciones con el cliente admin;
  3. hace `webpush.sendNotification` por cada suscripción (con `TTL: 300` y `urgency: 'high'`);
  4. borra las suscripciones que responden 404 o 410;
  5. pone `sent_at` y suma `attempts`.
- **Reintento:** `private.job_push_retry()` cada minuto reenvía las de `sent_at` nulo, menos de 5 intentos y más de 30 s de antigüedad.
- **Instalación guiada:**
  - en `/mesero/instalar`, se detecta iOS (`/iPhone|iPad/` y que no esté en `display-mode: standalone`) y se muestran los pasos "Compartir → Agregar a inicio";
  - en Android, se usa el evento `beforeinstallprompt`;
  - el onboarding no termina hasta que la app esté instalada (en iOS) y los avisos activados, aunque permite "Hacerlo después" con un aviso persistente.
- **Mientras la app está abierta**, los avisos también llegan por `local:X:staff:Y` como toast con sonido. Así funciona aunque el push falle.
- **Hecho cuando:** el push llega a un Android y a un iPhone con la PWA instalada (prueba manual registrada en `docs/runbook.md` con el modelo y la versión del sistema).

**F5.2 · Turno** (S). Depende de: F1.5.
- **`start_shift()`:** si ya hay un turno abierto, no hace nada.
- **`close_shift(p_handover_to uuid?)`:** cierra el turno y pasa sus sesiones abiertas a `p_handover_to`. Si no hay destino, las pasa al encargado en turno o, si no hay, a un encargado o dueño cualquiera. Audita.
- **UI:**
  - la cabecera muestra "En turno" o un botón "Comenzar turno" (corrige la contradicción del diseño);
  - al cerrar, pide elegir a quién pasar las mesas.

**F5.3 · Mesas y avisos** (M). Depende de: F5.2, F3.4.
- **Pestañas:** Mesas, Listos e Historial (§5).
  - **Mesas:** una grilla de las mesas con su estado como texto e icono (Libre, Por recoger, Abierta, Por confirmar, Llamando, Pide la cuenta, Con saldo). Primero van las mías y después las demás.
  - Los llamados aparecen como aviso dentro de Mesas (§5), con un botón "Atendido" que llama a `resolve_call(id)`.
- **Detalle de mesa:**
  - los pedidos en `pending_confirmation`, con el botón "Confirmar" (`confirm_order(order_id)`: roles `mesero`, `encargado` y `dueno`; pasa a `sent`, marca `first_order_confirmed` y audita);
  - los ítems con su estado y las acciones permitidas para el rol.
- **Anular:** `void_item(id, reason)`, con la plantilla de 4.2. La UI solo muestra el botón si el rol puede hacerlo en ese estado.
- **Pedido del mesero:** en el detalle, "Agregar pedido" usa el mismo menú y carrito, con `source = 'mesero'` y `device_uid = null` (la RPC `staff_submit_order(session, items jsonb, idempotency_key)` va directo a `sent`).
- **Abrir mesa a mano:** `staff_open_table(table_id)` para clientes sin celular, con `opened_via = 'mesero'` (no necesita la confirmación).

**F5.4 · Entregar, trasladar y liberar** (S). Depende de: F5.3.
- **`deliver_item(id)`:** de `listo` a `entregado`, con `try_close_session`.
- **`transfer_session(p_session, p_dest_table)`:** valida que la mesa destino esté libre (sin sesión `open`; si no, `table_not_free`), cambia el `table_id` y audita.
- **`release_table(p_session, p_reason)`:** exige el motivo, cierra la sesión y audita con el saldo pendiente.
- **Pruebas pgTAP:** el traslado a una mesa ocupada falla; después del traslado, el comensal sigue viendo su sesión (prueba de RLS).

**F5.5 · Cobro** (M). Depende de: F5.3.
- **`register_payment(p_session, p_method, p_amount_cents, p_reference, p_idempotency_key)`:**
  1. si la clave ya existe, devuelve el pago guardado;
  2. roles: `dueno`, `encargado`, `cajero` y `mesero`;
  3. bloquea la sesión con `for update`;
  4. si `amount > balance`, responde `amount_exceeds_balance`; si la referencia está repetida (atrapa `unique_violation`), `duplicate_reference`;
  5. inserta el pago y llama a `try_close_session`.
- **`register_refund(p_session, p_item_id, p_method, p_amount, p_reason, p_key)`:** según D14.
- **`src/lib/split.ts`:**
  - `splitEqual(balance, n)` devuelve un array con `floor(balance / n)` en cada parte y el resto en la última;
  - `sumItems(items, selectedIds)`;
  - las dos funciones solo proponen montos.
- **UI de cobro:**
  - muestra el saldo;
  - los atajos "Partes iguales (N)" y "Por ítems" rellenan el monto;
  - el método es Efectivo o QR, y la referencia es opcional;
  - "Registrar pago" usa la clave persistente;
  - **sin propina y sin tarjeta.**
- **Devoluciones** (solo encargado o dueño): en el detalle de mesa, si el saldo es menor a 0, aparece "Registrar devolución".
- **Pruebas unitarias:** `splitEqual(11200, 3)` da `[3733, 3733, 3734]`; `splitEqual(100, 1)` da `[100]`; con `n ≤ 0`, lanza un error; la suma de las partes siempre es igual al saldo (prueba con 1000 casos aleatorios).
- **Pruebas pgTAP:** pagar más que el saldo, una referencia repetida, la misma clave dos veces, el cierre automático, una devolución sin ítem anulado (`refund_not_allowed`) y que cocina no puede cobrar.

**F5.6 · Historial** (S). Depende de: F5.5.
- Las sesiones cerradas de mi turno, con la mesa, el total, los pagos por método y la hora. **Sin la métrica de propina.**

**Fase 5 terminada cuando:** el E2E completo y todas sus variantes (sección 7) pasan, y se cumple el "Hecho cuando" de F5.1.

---

### Fase 6 · Reporte, auditoría y ciclo de la suscripción (S)

**F6.1 · Reporte básico** (S). La RPC `report_basic(p_local, p_from date, p_to date)` (roles `dueno` y `encargado`) devuelve la cantidad de pedidos `sent`, los ítems vendidos, el total en centavos y el top 10 de platos por cantidad, agrupando por día operativo. La pantalla está en `/admin/reporte`, con un selector de fechas y una tabla (sin gráficos en el MVP).

**F6.2 · Auditoría completa** (S). Revisa que todas las acciones de §15 escriban en `audit_log`: anulaciones, devoluciones, cambios de precio, reseteos de PIN, traslados, liberaciones, cierres de turno y cambios de ajustes. Agrega una prueba pgTAP por acción. No hay pantalla.

**F6.3 · Ciclo de la suscripción** (M).
- `private.job_subscription_cycle()`, cada hora:
  - `trial` con `trial_ends_at ≤ now()` → `grace`, con `grace_ends_at` según D16 y un aviso al dueño;
  - `active` con `current_period_end ≤ now()` → `grace`, igual;
  - `grace` con `grace_ends_at ≤ now()` → `paused`;
  - `cancel_at_period_end` y periodo vencido → `canceled`;
  - plan pendiente y periodo vencido → aplica `pending_plan_id`.
- `private.job_founder_expiry()`, diaria: si `founder_ends_at ≤ now()`, borra el descuento.
- `private.job_cleanup()`, diaria:
  - borra los usuarios anónimos de más de 30 días (`delete from auth.users where is_anonymous and created_at < now() - interval '30 days'`);
  - borra los `cart_items` de sesiones cerradas.
- **Reloj simulable:** todas las funciones de job leen `private.now()`, que devuelve `coalesce(current_setting('sirvo.fake_now', true)::timestamptz, now())`. Las pruebas usan `set local sirvo.fake_now = '...'`.
- **Avisos de vencimiento:**
  - un banner en `/admin` durante `grace`: "Tu suscripción venció. Se pausará el <fecha> al cierre del día";
  - en `paused`, el panel queda en solo lectura (`require_writable`) y el comensal ve el menú sin poder pedir.
- **Hecho cuando:** una prueba pgTAP recorre trial → grace → paused → active (después de un pago) con `fake_now` y verifica que la pausa cae a la `day_close_time`.

**F6.4 · Landing** (S). Aplica la lista "En la landing" de `Decisiones.md`. Está en el repositorio de la landing, fuera de esta app.

---

### Fase 7 · Piloto (M)

| ID | Tarea | Hecho cuando |
|---|---|---|
| F7.1 | Sentry (`@sentry/nextjs`, con el asistente `npx @sentry/wizard@latest -i nextjs` y revisando la configuración que genera). Sin datos personales: `sendDefaultPii: false` | Un error forzado aparece en Sentry |
| F7.2 | Carga con k6: 30 mesas × 3 dispositivos, cada uno con `join` → `add_to_cart` ×3 → `submit_order` durante 15 min de "hora pico"; más 5 meseros cobrando y el KDS cambiando estados. Se ejecuta contra **dev**, nunca contra prod | p95 de las RPC < 500 ms, 0 errores 5xx, 0 pedidos duplicados (`select idempotency_key, count(*) … having count(*) > 1` vacío) |
| F7.3 | Revisión de accesibilidad: axe sin violaciones `serious` ni `critical` en todas las rutas, zoom al 200 %, VoiceOver o TalkBack en el flujo del comensal | Informe en `docs/accesibilidad.md` |
| F7.4 | `docs/runbook.md`: alta asistida paso a paso, secretos de Vault, cómo rotar `STAFF_PIN_PEPPER` (obliga a resetear todos los PIN), restauración de backups y qué hacer si se cae Supabase | Una persona que no escribió el código da de alta un local siguiendo solo el documento |
| F7.5 | Contingencia: activar Turnstile (D6) si hay abuso de anónimos. Solo se ejecuta si se detecta abuso | — |
| F7.6 | Piloto: dos semanas en un restaurante real | Sin pedidos perdidos ni cobros duplicados (consulta de duplicados de F7.2 y conciliación diaria de caja contra `payments`) |

---

## 7. Pruebas de punta a punta (Playwright)

**Configuración** (`playwright.config.ts`):
- `webServer: { command: 'npm run build && npm run start', port: 3000, reuseExistingServer: !process.env.CI }`;
- proyectos `mobile` (`devices['Pixel 7']`) y `tablet` (1024×768);
- `workers: 1`, porque comparten la BD local;
- antes de cada archivo, `db:reset`.

**Datos:** las pruebas usan el local demo de `seed.sql` y `scripts/seed-users.ts`.

| Archivo | Recorrido |
|---|---|
| `e2e/flujo-completo.spec.ts` | Dos contextos de comensal en la misma mesa (QR), uno de mesero y uno de KDS. A pide 2 platos y B pide 1 → el mesero confirma el primer pedido → el KDS marca Empezar y Listo → el mesero entrega → pago dividido en 2 partes → la mesa se cierra y los comensales ven "Mesa cerrada" |
| `e2e/aprobacion.spec.ts` | Local en modo aprobación: el segundo pedido también queda "Esperando confirmación del mesero" |
| `e2e/nfc.spec.ts` | Mesa abierta por NFC: el primer pedido entra directo a cocina |
| `e2e/traslado.spec.ts` | Traslado a una mesa libre: el KDS muestra el número nuevo y el comensal sigue viendo su pedido. El traslado a una mesa ocupada muestra un error |
| `e2e/alergeno.spec.ts` | El ítem con alergia se ve destacado en el KDS → rechazo → el mesero recibe el aviso → el ítem sale del total |
| `e2e/reintento.spec.ts` | Con `context.setOffline(true)` justo después de tocar "Enviar", y luego `false`: hay un solo pedido en la BD. Lo mismo con "Registrar pago" |
| `e2e/accesibilidad.spec.ts` | `AxeBuilder` en cada ruta principal: 0 violaciones `serious` o `critical`. Además, comprueba que `meta[name=viewport]` no contiene `user-scalable=no` ni `maximum-scale` |
| `e2e/auth.spec.ts` | Login de cada rol, bloqueo por PIN y cambio de PIN (F1.5) |
| `e2e/admin.spec.ts` | Alta del cliente y configuración del local (F2) |

---

## 8. Lista de revisión de cada PR

- [ ] La tarea cumple su "Hecho cuando" y `npm run check` pasa.
- [ ] Cada RPC nueva sigue 4.2: `security definer`, `search_path = ''`, bloqueo de la fila, rol, estado, auditoría, `revoke` y `grant`.
- [ ] Cada tabla nueva tiene RLS, `local_id` con su índice y una prueba de lectura cruzada entre locales.
- [ ] No hay escrituras del cliente en tablas operativas ni claves secretas en archivos que llegan al cliente (`grep -r SUPABASE_SECRET_KEY src/app` solo puede aparecer en Route Handlers y Server Actions).
- [ ] El dinero está en centavos y en `bigint`, y se formatea con `formatBs`.
- [ ] Los textos son los de 4.5, sin propina ni tarjeta.
- [ ] Los tipos se regeneraron si cambió el esquema.
- [ ] Toda decisión que no estaba en este plan quedó anotada en `docs/decisiones-tecnicas.md`.

---

## 9. Riesgos que agrega este plan

| Riesgo | Mitigación |
|---|---|
| El encargado entra al panel con PIN (D3): un PIN de 4 dígitos protege el catálogo y el personal | El bloqueo a los 5 intentos deja una probabilidad de 0,05 % por cuenta. Si se quiere más, se exige un PIN de 6 dígitos a los encargados (es un cambio en `validatePin` con el rol) |
| Cualquiera puede bloquear a un mesero con 5 intentos si conoce su celular y el código del local | El código del local no se publica; el encargado desbloquea en segundos. Riesgo aceptado |
| El `realtime.send` falla si nadie se conectó todavía ese día (la partición diaria aún no existe; la documentación lo advierte) | Los avisos son "pokes": el cliente igual consulta al montar y al reconectarse. La pérdida de un aviso solo retrasa hasta el siguiente refetch. El KDS además hace refetch cada 30 s |
| Sin CAPTCHA, alguien puede crear muchos anónimos (D6) | Límite por IP, limpieza diaria y la contingencia F7.5 |
| `day_close_time` distinto por local en una suscripción de organización (D16) | El MVP tiene un solo local. Se revisa con el módulo multisucursal |
| La actualización a TypeScript 7 | Fuera del MVP. Se intenta después en una tarea propia con `experimental.useTypeScriptCli` |

---

## 10. Fuentes consultadas (2026-12-01)

- Next.js: [guía de actualización a la versión 16](https://nextjs.org/docs/app/guides/upgrading/version-16) (`proxy.ts`, `params` asíncronos, `cacheComponents`); guía de PWA (`app/manifest.ts`, `web-push`, VAPID); [configuración de TypeScript y TS 7](https://nextjs.org/docs/app/api-reference/config/typescript).
- Supabase:
  - Realtime: `realtime.send`, `realtime.broadcast_changes`, autorización con RLS en `realtime.messages` y `realtime.topic()`, canales privados con `setAuth`;
  - Auth: inicio anónimo (claim `is_anonymous`, CAPTCHA, límite de 30 por hora), [rate limits e IP forwarding (`sb-forwarded-for`)](https://supabase.com/docs/guides/auth/rate-limits), Admin API y claves `sb_publishable` y `sb_secret`;
  - Next.js SSR: `getAll` y `setAll` con encabezados de caché, `getClaims`;
  - Base de datos: pgTAP extendido con `basejump-supabase_test_helpers`, pg_net y pg_cron con secretos de Vault.
- Serwist: [docs para Turbopack](https://serwist.pages.dev/docs/next/turbo) y el [artículo de LogRocket sobre PWA en Next 16](https://blog.logrocket.com/nextjs-16-pwa-offline-support/). Se descartó Serwist porque no hace falta modo offline.
- `web-push` 4.0.0: README en npm (misma API que la 3.x; Safari rechaza un subject `https://localhost`).
- Versiones: `npm view` del 2026-12-01.
