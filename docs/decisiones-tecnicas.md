# Decisiones técnicas de Sirvo

## F1.3 · Esquema base y RLS

- El API permite leer únicamente las columnas `id`, `name` y `slug` de los locales activos como visitante. Los ajustes y el código del local se consultan mediante una vista que comprueba el rol de dueño o encargado, o el rol de administrador de Sirvo. El contador de intentos y el indicador de bloqueo del personal se exponen con la misma restricción.
- El registro de auditoría es de solo anexado y queda fuera de la API, también para administradores de la aplicación.
- Las claves foráneas compuestas obligan a que las entidades relacionadas pertenezcan al mismo local. Las tablas puente del local incluyen `local_id`; las futuras RPC deben suministrarlo a partir del local ya autorizado.
- Una escritura por RLS falla con `read_only` si el local carece de una suscripción vigente que permita operar. La ausencia de datos de suscripción no habilita escrituras.
- Solo los actores con acceso a pagos pueden leer el saldo de una sesión. Esto evita mostrar como saldo real un cálculo en el que RLS excluyó los pagos.
- Las pruebas usan pgTAP incluido en Supabase y datos sintéticos transaccionales. Simulan el rol y el JWT en Postgres sin descargar ni ejecutar SQL de terceros durante CI.
- CI genera los tipos con la base recién migrada y conserva el archivo como artefacto del flujo de trabajo.

## F1.5 · Acceso: comensal, PIN y correo

- Los contadores de PIN y el bloqueo viven en tres RPC (`staff_pin_failed`, `staff_pin_succeeded`, `staff_pin_changed`) ejecutables solo por `service_role`. El registro de auditoría no es accesible desde la API, ni siquiera con la clave secreta, así que la auditoría del bloqueo y del cambio de PIN se escribe dentro de esas funciones.
- Un fallo de Auth que no sea `invalid_credentials` (límite de peticiones, red) responde 503 y no cuenta como PIN incorrecto.
- El quinto PIN incorrecto responde 401 y deja la cuenta bloqueada; desde el sexto intento se responde 423 aunque el PIN sea correcto. Un código de local o celular inexistente, o una cuenta de tipo correo, responden el mismo 401 que un PIN incorrecto. El 423 sí confirma que la cuenta existe, tal como lo pide el ticket.
- `/api/auth/pin/cambiar` no suma fallos al fallar el PIN actual: quien llama ya tiene sesión de esa persona. Una cuenta bloqueada no puede cambiar su PIN.
- Hasta que existan las superficies reales, `/kds`, `/mesero` y `/admin` son páginas vacías que ya exigen el rol (cocina; mesero, cajero, encargado o dueño; dueño o encargado). Sin el rol vuelven a `/ingresar` (o `/admin/ingresar`). No se bloquea aún el acceso mientras `pin_must_change` sea verdadero.
- El dueño entra a `/admin`. El encargado, que entra por PIN (D3), ve en `/mesero` el enlace "Ir al panel".
- `scripts/seed-users.ts` también crea la organización y el local demo (código `DEMO01`), porque `seed.sql` no los trae. Si el local demo ya existe, no hace nada. Obtiene la URL y la clave secreta de las variables de entorno o de `supabase status`. El pepper local de prueba está en `scripts/seed-users.fixture.json`: para ingresar con esos usuarios en `npm run dev`, usa ese mismo valor en `STAFF_PIN_PEPPER`. Playwright lo configura solo. `npm run db:reset` ahora también ejecuta el seed.
- E2E: solo el proyecto `mobile` (Pixel 7); el proyecto `tablet` del plan se agrega cuando haya superficies que lo necesiten. Las pruebas restauran con la Admin API el PIN y el bloqueo de las personas que modifican, en vez de repetir `db:reset`.
- D4 (correo sintético): ver el resultado de la prueba local al final de esta sección.
- D4 (correo sintético): se mantiene `@staff.sirvo.invalid`. No se pudo probar localmente (sin Docker); la prueba la ejerce `npm run db:reset` en CI, porque el seed crea los usuarios con ese dominio y el E2E inicia sesión con ellos. Si Auth lo rechaza, cambiar `STAFF_EMAIL_DOMAIN` en `src/lib/pin.ts` a `staff.sirvo.local` y anotarlo aquí.

## F2.1 · Clientes y suscripciones (SCRUM-13)

- Precios confirmados: Entrada Bs 250,00, Principal Bs 400,00 y Banquete Bs 550,00 mensuales. El precio anual tiene 12 % de descuento sobre doce mensualidades: Bs 2.640,00, Bs 4.224,00 y Bs 5.808,00. El beneficio Fundador reduce un 15 % adicional el precio del periodo elegido durante 12 meses desde el primer cobro registrado.
- El alta Fundador conserva la elegibilidad durante la prueba; la fecha de fin y el descuento se fijan al registrar el primer cobro. Una baja desde Banquete conserva el beneficio hasta la fecha en que se hace efectivo el cambio.
- `pending_plan_effective_at` fija el momento de aplicación para que un cobro anticipado no lo posponga al actualizar el vencimiento. Una tarea programada aplica las bajas y caduca el beneficio Fundador; F6.3 deberá integrar este comportamiento sin duplicar la tarea.
- El cambio inicial de contraseña usa una bandera en `staff` de escritura privilegiada, además de la metadata de Auth, porque el dueño puede modificar su propia metadata. Si el resultado de la RPC de alta es incierto por un fallo de red, la cuenta no se elimina automáticamente: requiere conciliación para evitar borrar un usuario cuyo alta pudiera estar confirmándose.
## F5.5 · Cobro (SCRUM-35)

- `register_payment` y `register_refund` devuelven la fila de `payments`. Una clave ya usada por otra sesión o por el otro tipo (pago/devolución) responde `invalid_state`; método fuera de `efectivo`/`qr`, monto ≤ 0, clave vacía o sesión cerrada también responden `invalid_state` (la lista cerrada de 4.3 no tiene un código de entrada inválida).
- Devolución: el rol que no es encargado ni dueño recibe `forbidden` (como el resto de las RPC); las condiciones de negocio de D14 (saldo, monto, ítem anulado de la sesión, motivo) responden `refund_not_allowed`. Solo sobre sesiones abiertas.
- Sin `require_writable`: cobrar y devolver cierran servicio ya consumido, como F5.4.
- La UI guarda la clave en `sessionStorage` por sesión de mesa hasta el ok o un error de negocio. Si el usuario cambia el monto después de un fallo de red y vuelve a tocar "Registrar pago", se reusa la clave: si el primer intento llegó, se devuelve ese pago y no se crea otro.
- "Partes iguales (N)" rellena la primera parte (`floor(saldo/N)`); la última persona paga el saldo restante. "Por ítems" suma los ítems marcados sin descontar lo ya pagado: solo propone, el servidor valida el saldo.

## F6.1 · Reporte básico (SCRUM-37)

- `report_basic(p_local, p_from, p_to)` devuelve un `jsonb` `{days: [{day, orders, items, total_cents}], top: [{dish_id, dish_name, qty}]}`. Solo aparecen los días con pedidos `sent`; no se rellenan días vacíos.
- Un pedido cuenta si su estado es `sent` (el único estado posterior a `pending_confirmation`) y cae en el día operativo de su `sent_at` (D15). Ítems y total excluyen `anulado` y `rechazado` (mismo criterio que el saldo); un pedido `sent` con todos sus ítems anulados cuenta como pedido con 0 ítems. El total es lo pedido, no lo cobrado.
- Top: hasta 10 platos por cantidad; empate por nombre y luego por id. El nombre mostrado es el más reciente copiado en los ítems.
- Nuevo código `invalid_range`: fechas nulas, `p_from > p_to` o más de 92 días (para acotar el escaneo). La pantalla valida lo mismo antes de llamar.

## F6.3 · Ciclo de la suscripción (SCRUM-39)

- `private.now()` devuelve `sirvo.fake_now` si está definido; si no, `now()`. Lo leen `job_subscription_cycle`, `job_cleanup` y `apply_due_sirvo_plan_changes`. Las RPC de usuario siguen con `now()`.
- `sirvo-subscription-cycle` (cada hora, minuto 0): `cancel_at_period_end` vencido → `canceled` sin pasar por gracia; `trial`/`active` vencida → `grace` con `grace_ends_at` (D16) y un aviso `suscripcion` a cada dueño activo; `grace` con `grace_ends_at ≤ now` → `paused`. Cada transición se audita. Si `day_close_time` no es una hora en punto, la pausa llega en la siguiente ejecución (hasta 59 min después).
- Las bajas de plan y la expiración Fundador siguen en `sirvo-apply-plan-changes` (cada minuto, de SCRUM-13); no se agregó una tarea diaria aparte.
- `sirvo-cleanup` (08:30 UTC = 04:30 en La Paz): borra los anónimos cuya última actividad (`greatest(created_at, last_sign_in_at)`) es de hace más de 30 días, salvo los vinculados a personal o con un dispositivo en una mesa abierta. `session_devices` cae en cascada; los pedidos conservan `device_uid`. También borra los `cart_items` de sesiones cerradas.
- Reactivación: `sirvo_register_subscription_payment` (desde `/sirvo`) ya deja `active` y limpia `grace_ends_at` desde cualquier estado.
- `/admin` lee el estado con `admin_subscription_status(p_local)` (dueño y encargado), porque la RLS de `subscriptions` solo deja leer al dueño.

## F7.3 · Accesibilidad (SCRUM-41)

- `e2e/accesibilidad.spec.ts` usa `@axe-core/playwright@~4.14.1` con las etiquetas `wcag2a`, `wcag2aa`, `wcag21a` y `wcag21aa`. Falla con cualquier violación `serious` o `critical`; las `moderate` y `minor` solo se imprimen (`[a11y] ruta: regla (impacto) ×n`). Las reglas `best-practice` (landmarks, `page-has-heading-one`) no entran en el criterio.
- Zoom al 200 %: se mide como reflujo a 320 px CSS (una ventana de 640 px al 200 %, el ancho de WCAG 1.4.10), sin scroll horizontal en la página ni en los diálogos y con las acciones principales alcanzables. El KDS queda fuera de esa medición: está diseñado para tablet horizontal (`min-w-[1024px]`).
- Con un diálogo modal de Base UI abierto, axe se limita al diálogo: Base UI marca el resto con `aria-hidden` y atrapa el foco, y axe lo reportaría como `aria-hidden-focus`.
- Los diálogos propios del comensal y del detalle de mesa llevan el foco al botón de volver al abrirse (`autoFocus`). No devuelven el foco al cerrar ni cierran con Escape: queda anotado en `docs/accesibilidad.md`.

## F7.1 · Errores en Sentry (SCRUM-40)

- `@sentry/nextjs@~11.22.0` con configuración manual en lugar del asistente (RN-03: se revisa línea a línea): `src/instrumentation.ts` (`register()` + `onRequestError`), `src/instrumentation-client.ts`, `src/app/global-error.tsx` y `withSentryConfig` (de `@sentry/nextjs/config` en la v11) en `next.config.ts`. Node y edge comparten las mismas opciones, así que no hay `sentry.server.config.ts` ni `sentry.edge.config.ts`.
- Todas las opciones viven en `src/lib/sentry.ts`: `sendDefaultPii: false`, solo errores (`tracesSampleRate: 0`), sin Session Replay ni feedback. Sin `NEXT_PUBLIC_SENTRY_DSN` el SDK queda apagado (`enabled: false`).
- `beforeSend` (y `beforeSendTransaction`) quita `user`, cookies, cabeceras, query string y cuerpo de la petición; luego recorre todo el evento y reemplaza correos (`[email]`), teléfonos y números de 4-6 dígitos como PIN (`[number]`), query strings y tokens de mesa (`/m/<token>` → `/m/[token]`), y filtra por nombre de clave (`pin`, `phone`, `email`, `name`, `reference`, `token`, `authorization`…). Si la limpieza falla, el evento se descarta. Las breadcrumbs de consola no se envían. Los nombres de personas en texto libre no se pueden detectar por patrón: se protegen solo por clave; por eso el proyecto de Sentry también debe tener activado su Data Scrubber.
- Source maps: se suben solo si existe `SENTRY_AUTH_TOKEN` (Vercel); en CI y local el plugin queda en silencio y el build no cambia.
- Error forzado: `POST /api/internal/sentry-test` con la cabecera `x-internal-secret` (mismo `INTERNAL_WEBHOOK_SECRET` y comparación en tiempo constante que el push). Captura un error con etiqueta `sirvo_test:scrum-40` y datos personales sintéticos, espera el envío (`flush`) y devuelve el `eventId`. Procedimiento en `docs/runbook.md` §10.

## F7.2 · Prueba de carga (SCRUM-42)

- k6 como binario aparte (no en `package.json`), script `scripts/load/k6.js`. Golpea los endpoints reales de Supabase (Auth `/auth/v1/signup` anónimo y `/auth/v1/token?grant_type=password`, PostgREST `/rest/v1/rpc/*` y las mismas lecturas de tabla que la app del mesero), no las rutas de Next: el criterio del ticket es el p95 de las RPC. Realtime (websockets) no se simula; los `realtime.send` de los triggers sí corren.
- Un solo escenario `constant-vus` de 96 VUs que reparte el papel por `exec.vu.idInTest` (1-90 comensales, 3 por mesa exactos; 91-95 meseros; 96 KDS). Con un escenario por papel k6 no garantiza qué id recibe cada VU y las mesas no quedarían en 3 dispositivos exactos.
- Pregunta del ticket "¿p95 agregado o por RPC?": se exige **por RPC** (`http_req_duration{rpc:<nombre>}`, una línea por RPC) y **también agregado** (`{kind:rpc}`). Si el dueño del producto decide solo agregado, basta con borrar las líneas por RPC.
- "0 errores 5xx": `http.setResponseCallback(expectedStatuses(200-499))`, así `http_req_failed` solo cuenta 5xx y errores de red, con umbral `rate==0`. Los 4xx de negocio (p. ej. un cobro que cierra la mesa mientras otro comensal arma su carrito) son esperables; un umbral `checks > 90 %` evita aprobar una corrida en la que casi todo falló con 4xx.
- Idempotencia: 10 % de los `submit_order` y `register_payment` se repiten con la misma clave; si devuelven otro id, `idempotency_mismatch` (umbral 0). Además `scripts/load/check.sql` busca claves repetidas (es `UNIQUE`, así que esperarlo vacío es una comprobación de cordura) y pedidos del mismo dispositivo con < 10 s.
- La siembra escribe la base con SQL (`supabase db query --db-url`, rol `postgres`) y no con la clave secreta por PostgREST: `service_role` solo tiene `select` en pocas tablas (migración `20261204060000_service_role_grants`) y no puede leer ni borrar `audit_log`. Los usuarios de Auth del personal sí se crean con la Admin API, con correo y contraseña derivados igual que la app (`staffEmail`, `derivePassword` con el `STAFF_PIN_PEPPER` de development), así el mismo PIN sirve para entrar a la app y mirar la carga.
- Los tokens QR los genera un trigger al insertar; la siembra los reemplaza en la misma transacción por unos generados en Node (mismo formato) para escribirlos en el fixture sin tener que leer la salida del CLI.
- Limpieza acotada a locales con slug `loadtest-` **y** organización `LOADTEST F7.2 `; apaga dentro de la transacción los triggers de `audit_log` (solo inserción) y de `dish_portions` (una porción por plato) y los vuelve a encender antes del `commit`. Borra también los anónimos que solo usaron esos locales. Por eso las tres herramientas se niegan con el ref de production y `seed`/`cleanup` exigen `--yes-dev` y que API y base sean del mismo proyecto.
