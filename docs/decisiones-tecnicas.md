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
- `/api/auth/pin/cambiar` suma un fallo cuando el PIN actual es incorrecto, como el ingreso (un celular desbloqueado no sirve para probar PIN). Una cuenta bloqueada no puede cambiar su PIN.
- Hasta que existan las superficies reales, `/kds`, `/mesero` y `/admin` son páginas vacías que ya exigen el rol (cocina; mesero, cajero, encargado o dueño; dueño o encargado). Sin el rol vuelven a `/ingresar` (o `/admin/ingresar`). Con `pin_must_change` toda superficie del personal (`requireRoles`) redirige a `/ingresar/cambiar-pin`: el PIN temporal solo sirve para elegir el propio (19/12/2026). shortcut: la base no lo exige (`current_staff_id` no mira `pin_must_change`, porque las pruebas pgTAP crean personal con el valor por defecto `true`); quien llame a las RPC con su sesión directamente, sin la app, podría operar con el PIN temporal.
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
- Devolución: el rol que no es encargado ni dueño recibe `forbidden` (como el resto de las RPC); las condiciones de negocio de D14 (saldo, monto, ítem anulado o rechazado de la sesión, motivo) responden `refund_not_allowed`. Solo sobre sesiones abiertas.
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
- Reactivación: `sirvo_register_subscription_payment` (desde `/sirvo`) deja `active` y limpia `grace_ends_at` desde cualquier estado si el periodo cubre hoy; un periodo ya vencido solo registra el cobro.
- `/admin` lee el estado con `admin_subscription_status(p_local)` (dueño y encargado), porque la RLS de `subscriptions` solo deja leer al dueño.

## Reconexión de vistas en vivo (SCRUM-48)

- Causa confirmada en código: antes de este cambio, comensal, salón y KDS solo volvían a leer con un aviso de Realtime o con `SUBSCRIBED`. Si una lectura fallaba y el canal no se reconectaba, el error quedaba fijo hasta recargar. Además, un fallo de `realtime.setAuth()` dejaba la vista sin leer ni suscribirse, y una excepción de red no se capturaba. Lo que provocó el primer fallo en la prueba de El Fogón QA no se pudo confirmar: no hay capturas, registros de red ni trazas del despliegue de ese momento.
- Hipótesis pendiente (comensal): que la sesión anónima del celular haya perdido el token (rotación de refresh token, `refresh_token_reuse_interval = 10`) y las lecturas fallaran por permisos hasta que recargar la URL NFC creó y vinculó una sesión nueva. Para confirmarla, el diagnóstico registra el código de error.
- «Listos» vacío en el mesero: no era un fallo de lectura. La pestaña muestra solo los platos de **mis mesas** y Mesa 5 estaba en «Otras mesas». Ahora el mensaje vacío avisa cuántos platos listos hay en otras mesas (`splitReady`).
- Recuperación (`src/lib/resync.ts`): mientras haya error se reintenta con espera creciente de 2 s a 15 s, y siempre se vuelve a leer al recuperar la red (`online`) o al volver a la pestaña (`visibilitychange`). No hace falta ninguna acción del usuario.
- Estados vacíos: «Cargando…» hasta la primera lectura correcta; un fallo nunca muestra «sin pedidos» ni «sin mesas».
- Diagnóstico: `console.warn` con prefijo de vista (`[table-status]`, `[floor]`) y solo el código de error de PostgREST; sin ids, nombres, tokens ni credenciales.

### Errores de Supabase del 6 y 7 de diciembre (complemento de SCRUM-48)

Análisis contra el código. No se revisaron los logs de Vercel ni se correlacionaron solicitudes una por una: no hubo acceso a ellos desde esta revisión.

| Grupo | Causa | Estado |
|---|---|---|
| `42501 permission denied for table orders/order_items/table_sessions/waiter_calls/tables` | «permission denied for table» es falta de GRANT, no RLS: la RLS devolvería filas vacías. `anon` no tiene SELECT en esas tablas (`schema_private`: `alter default privileges … revoke all … from anon`). Por lo tanto las lecturas llegaron **sin JWT de usuario**: el navegador había perdido la sesión. El grupo de 30 del 7 de dic coincide con las 5 lecturas del salón × 6 reintentos de `watchResync` (SCRUM-48). | Confirmado en código (es el rol, no la política). Falta confirmar en logs por qué se perdió la sesión. |
| Realtime `Unauthorized … session:<id>` | La política `realtime_broadcast_subscribe` es solo `to authenticated` y `can_listen` exige `auth.uid()`. Sin sesión, o con un usuario anónimo nuevo aún no vinculado a la mesa, se niega. Mismo momento (23:27) que el `42501` de `orders`. | Misma causa probable que `42501`. |
| `22P02 invalid input syntax for type uuid: ""` en `waiter_calls` | `call-waiter.tsx` enviaba `device_uid = data.user?.id ?? ""` cuando `getUser()` no devolvía usuario. | Confirmado y corregido. |
| `P0001 amount_exceeds_balance` | Validación RN-02 del cobro; la UI muestra «El monto supera el saldo disponible.» | Esperado. |
| `P0001 not_found` en `join_table` | Token de mesa inexistente, inactivo o rotado; la UI muestra «QR no válido». | Esperado. |

No se concedió nada a `anon`: la denegación es correcta. La corrección es no leer sin sesión y recuperar la sesión:

- `hasBrowserSession()` (`src/lib/supabase/browser.ts`): comensal y salón lo comprueban antes de leer. Sin sesión no envían consultas, así que los reintentos ya no generan `42501` en ráfaga (la comprobación es local).
- Comensal (`m/[token]/layout.tsx`): con `SIGNED_OUT` vuelve a ingresar como anónimo y vuelve a montar la página, cuyo `join_table` vincula el celular a la mesa. Es lo mismo que hacía la recarga manual en la prueba.
- Mesero: «Tu sesión se cerró. Vuelve a ingresar» en lugar de «No pudimos actualizar el salón». Si ingresa en otra pestaña, el siguiente reintento lo recupera.
- Diagnóstico: `[table-status] no session`, `[floor] no session`, `[mesa] session lost, signing in again`, sin ids ni tokens.
- Pendiente de confirmar en los logs de Auth: el motivo de la pérdida de sesión (`refresh_token_already_used` / `refresh_token_not_found`) y que el despliegue de Vercel apunta al proyecto `ndjznhpsbrvttznvjqfs`.

## Movimiento: peso de Motion (ANIM-1 a ANIM-3)

Medición con `scripts/medir-js.mjs` sobre `/m/abcdefghijklmnopqrstuv` (`npm run build && npm run start` con `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `NEXT_PUBLIC_APP_URL` ficticios en el shell; el token inexistente y la sesión fallida no cambian los fragmentos de JS que se descargan). Tres corridas por rama, todas idénticas:

| Rama | JS transferido | Diferencia con el plan |
|---|---|---|
| `feature/animaciones-plan` (sin Motion) | 239,8 kB | — |
| `feature/ANIM-1-base-motion` (`domMax`, sin `m.*`) | 285,6 kB | +45,8 kB |
| `feature/ANIM-3-carga-comensal` (`domMax`) | 294,1 kB | +54,3 kB |
| `feature/ANIM-3-carga-comensal` con `domAnimation` (prueba local, no commiteada) | 277,9 kB | +38,1 kB |

- El valor de 228,7 kB del mensaje de commit de ANIM-1 es erróneo (medición sobre un servidor desactualizado); el correcto es 285,6 kB.
- Se excede el límite de 35 kB de §11 del plan ya en ANIM-1 y también con el plan de reducción (`domAnimation`, +38,1 kB). Los fragmentos de Motion son tres: ~38 kB (proyección, layout y arrastre: `domMax`), ~14 kB y ~13 kB, comprimidos.
- **Decisión pendiente del responsable del producto**: aceptar el aumento con `domMax`, pasar a `domAnimation` (sin arrastre de la hoja ni reacomodos con `layout`; queda ~3 kB por encima del límite) o subir el límite. El cambio es una línea en `src/components/motion/provider.tsx`; el resto del código no cambia. Mientras tanto los tickets siguientes se implementan con `domMax`, como dice el plan.

## Colores de estado: verde y dorado

`globals.css` suma dos tokens a los de §4.6, tomados del sistema de diseño de Stitch: `success` (`#2E7D32`) y `gold` (`#F2B134`). Cubren los «colores de los estados» que §4.6 dejó pendientes de la fase 0.

- `success`: listo, entregado, activo y cobrado. `gold`: por confirmar, preparando, agotado y número de mesa en el KDS.
- Siempre con icono y texto. Sobre `gold` el texto es `ink`; `gold` no se usa como color de texto sobre fondo claro.
- Los botones primarios siguen en `brand-strong` por contraste AA (D20).

## Correcciones reportadas (diciembre 2026)

- **Porciones (catálogo):** con una sola fila, un precio sin nombre sigue creando la porción "Única" (D8, confirmado con producto el 18/12/2026). Con varias filas, cada una necesita nombre y precio ("Falta un dato: …"). La base rechaza dos porciones con el mismo nombre en un plato (trigger `dish_portions_unique_name`, `23505`); es un trigger y no un índice único para que la migración no falle si ya hay duplicados guardados.
- **Primer ingreso del personal:** con `pin_must_change` la persona acaba de entrar con su PIN temporal, así que `/api/auth/pin/cambiar` solo pide el PIN nuevo dos veces (`newPin`, `confirmPin`). Fuera del primer ingreso sigue pidiendo `currentPin`.
- **Menú:** el rail empieza en "Ver todos" (platos agrupados por categoría, en el orden de las categorías), también en "Agregar pedido" del mesero. "Otros" en "¿Tienes alguna alergia?" no es un alérgeno de la lista: obliga a escribir el detalle en `allergy_note`, que ya llega a cocina y al mesero.
- **Liberar una mesa:** `release_table` anula los ítems en `nuevo`, `preparando` o `listo` con motivo "Mesa liberada: <motivo>" y una fila de auditoría `void_item` por ítem. El saldo pendiente auditado se calcula antes de anular (igual que antes). La migración anula y audita los ítems que ya quedaron activos en sesiones cerradas. Confirmado con producto (18/12/2026).
- **URL de los avisos:** todos los avisos de una mesa usan `/mesero?sesion=<id>`; el salón abre esa mesa y limpia la URL. Se usa la sesión y no la mesa porque la sesión sigue al traslado (D12). `sw.js` navega la ventana abierta (`client.navigate`) o, si no la controla, le pide navegar con `postMessage({type: "sirvo:navigate"})`.
- **Pedir la cuenta:** es un llamado (`waiter_calls.kind = 'cuenta'`), con aviso `cuenta` "Mesa N pide la cuenta". Abrir "Tu cuenta" lo envía, sin un botón aparte (confirmado con producto el 18/12/2026); `call_waiter(p_session, p_kind default 'atencion')` sigue siendo idempotente por dispositivo y tipo, así que un dispositivo puede tener abiertos a la vez un llamado de atención y uno de cuenta.
- **Entrega en bloque:** `deliver_items(uuid[])` (máximo 200) llama a `deliver_item` por cada ítem que siga en `listo` y omite los demás en vez de fallar todo el bloque. Devuelve `{delivered}`.
- **Push:** si el navegador ya tiene una suscripción con otra clave VAPID (por ejemplo, creada antes de instalar la PWA), se da de baja y se crea de nuevo. Con el permiso ya dado, al abrir la app se vuelve a guardar la suscripción a nombre de quien está logueado.
- **Íconos:** se usa la marca oficial de Sirvo, el plato con vapor de la landing (`sirvo-seven.vercel.app/icon.svg`), en sus colores `#D45023` y `#480E32`. `src/app/icon.svg` es la marca sola y transparente, y de ella sale `favicon.ico`. `public/icons/sirvo.svg` es la marca sobre el crema de la app `#FFF8F0` dentro del 60 % central, y de ella salen los íconos de la PWA (any y maskable) y el de iOS, que no admiten transparencia. Se regeneran con `node scripts/generate-pwa-icons.mjs` (Chromium de Playwright; `PLAYWRIGHT_CHROMIUM` apunta a otro ejecutable si hace falta).
- **Detalle de mesa (mesero):** un grupo por estado, en el orden en que se actúa: Listo para entregar, Preparando, En cola de cocina, Entregados, Anulados y Rechazados por alérgeno. Anulados y rechazados llevan borde, insignia rellena y "Motivo" (icono y texto). `Flash` con `seenKey` destella al montar lo que se ve por primera vez en la pestaña.
- **"+" en el menú del comensal:** tocar la tarjeta del plato abre el detalle. Si el plato tiene una sola porción, el "+" muestra en la tarjeta un contador y "Agregar · Bs X", que agrega sin extras, notas ni alergias y vuelve al "+". Si tiene varias porciones, o la mesa todavía no puede pedir, el "+" abre el detalle (plan §5, menú). El "Agregar pedido" del mesero no cambia.

## Headers de seguridad (revisión de diciembre 2026)

`next.config.ts` envía en todas las rutas `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`. Ninguna superficie se muestra dentro de un iframe, y sin esto otro sitio podía enmarcar `/admin` o `/sirvo` y hacer clic por el usuario (desactivar personal, rotar el QR de una mesa, registrar un cobro).

- CSP sin nonce: `script-src 'self' 'unsafe-inline'`. El nonce exige render dinámico en todas las páginas y la guía de Next lo declara incompatible con el prerender parcial (`cacheComponents`). La CSP sí cierra scripts de otros dominios, `object-src`, `base-uri` y `form-action`, y limita `connect-src` e `img-src` a la propia app y al origen de `NEXT_PUBLIC_SUPABASE_URL` (https y wss); `connect-src` admite además el origen de `NEXT_PUBLIC_SENTRY_DSN`. Se calcula al compilar: si cambia alguna de esas variables, hay que volver a compilar.
- Sin `upgrade-insecure-requests`: rompería Supabase local por http en desarrollo y en e2e; Vercel ya sirve solo https.
- Las server actions de `/admin` (catálogo, mesas, personal, ajustes, disponibilidad) llaman a `requireRoles(["dueno", "encargado"])` como las páginas, así que también exigen la clave cambiada y los términos aceptados. `acceptTerms` y `changePassword` no lo hacen porque `requireRoles` redirige justo a esas pantallas.
- `/api/auth/pin` sigue respondiendo 423 a una persona bloqueada aunque eso revela que el celular existe en el local. Comprobar primero el PIN y responder 423 solo si es correcto ocultaría el celular, pero dejaría seguir probando PINes después del bloqueo (423 = PIN correcto), así que se mantiene.

## Revisión UX de todas las superficies (diciembre 2026)

- **Formularios del panel:** `useActionForm` (`src/lib/use-action-form.ts`) envía desde `onSubmit` en vez de `<form action>`. Con `action`, React 19 vacía los campos al terminar la acción aunque devuelva un error; ahora el formulario se limpia solo cuando sale bien y el "Guardado" se va a los 5 s. También pide las confirmaciones (eliminar, rotar, restablecer PIN).
- **Cerrar sesión:** en Ajustes del mesero, el panel del local, la cocina (no en modo TV) y el backoffice. Además de cerrar la sesión de Supabase da de baja la suscripción push del navegador, para que un celular compartido no reciba los avisos de la persona anterior.
- **"Pide la cuenta"** es un estado propio de la mesa en el salón (`pide_cuenta`), por debajo de "Llamando" y por encima de "Por confirmar".
- **Salón del mesero:** el detalle de mesa se monta por sesión; si la sesión se cierra (último pago o cierre desde otro equipo) vuelve al salón con "Mesa N cerrada.". "Listos" entrega en bloque por mesa, no todas las mesas a la vez.
- **Comensal:** los errores de pedido no mencionan suscripción ni inicio de sesión (`dinerErrorMessage`). Escape cierra la pantalla de arriba. Si una alergia marcada coincide con un alérgeno del plato se avisa en el detalle sin bloquear ni pedir que consulte: la alergia ya llega a cocina con el pedido. "Única" no se muestra en estado, cuenta ni WhatsApp, y la cuenta agrupa las unidades.
- **KDS:** los pedidos nuevos llevan "Nuevo" y borde dorado el primer minuto (con la hora del pedido; sin sonido). "Deshacer" va debajo de las columnas para no tapar botones. Lo vencido muestra cuánto tiempo lleva.
- **Pendiente, fuera de esta revisión:** reactivar personal desactivado (hoy no hay vuelta atrás), rechazar un pedido QR completo en un paso (necesita un RPC nuevo) y que el gesto "atrás" de Android cierre las pantallas apiladas del mesero.

## Revisión de uso real, fuera del camino feliz (diciembre 2026)

- **Claves de idempotencia por intención:** `getOrderKey(storage, scope, intent)` guarda la clave junto a lo que se envía (platos y cantidades, monto y método). Si cambia, es otra intención y lleva otra clave. Antes, tras un envío que llegó al servidor sin respuesta, el siguiente cobro o pedido (con otro monto u otros platos) recibía el resultado del anterior y la app decía "registrado" sin registrar nada.
- **Hora del celular:** el carrito corrige el desfase con la cabecera `Date` de la app y el envío ya no se bloquea por el reloj local: el servidor decide si la reserva venció (`cart_expired`).
- **Platos que dejan de poder pedirse:** `submit_order` rechaza con `cart_expired` si algún plato del carrito está agotado, oculto o en una categoría oculta, aunque su reserva siga vigente, y `refresh_cart` los marca en `sold_out` para quitarlos.
- **Pedido y cierre simultáneos:** `submit_order` y `staff_submit_order` toman la sesión `for share`; un cobro o una liberación (que la toman `for update`) esperan a que el pedido entre y no cierran la mesa con platos en camino.
- **Traslado:** avisa al KDS (muestra el número nuevo). Si un comensal trasladado recarga con el QR de su mesa vieja, `join_table` lo devuelve a su sesión en vez de abrir otra en la mesa vacía (solo cuando la auditoría registra ese traslado).
- **KDS:** muestra lo de una mesa abierta aunque haya cambiado el día operativo; además vuelve a leer cada 30 s (plan §riesgos) y agrupa en una lectura los avisos que llegan juntos. "Deshacer" solo aparece si este equipo cambió el estado.
- **Desactivar personal:** sus mesas abiertas pasan a quien corresponda según la asignación del local, su turno se cierra y sus suscripciones push se borran.
- **Cambiar PIN:** un PIN actual incorrecto cuenta como intento fallido, igual que en el ingreso.
- **Imágenes:** `serverActions.bodySizeLimit` de 3 MB para las fotos de 2 MB que el panel admite.
- **Mesa cerrada con el comensal en el menú:** cuando D13 cierra la mesa (saldo 0 y nada en curso), el menú lo detecta con el aviso de la sesión y muestra "Mesa N cerrada" con "¿Vas a seguir pidiendo?". "Sí, seguir pidiendo" vuelve a llamar a `join_table`, que abre una sesión nueva en la misma mesa (su primer pedido QR vuelve a esperar confirmación); "No, ya me voy" muestra un agradecimiento. Confirmado con producto (19/12/2026).
- **Saldo solo con lo confirmado:** `session_balance`, `session_balance_v` y `get_account` no cuentan los ítems de pedidos QR "por confirmar"; "Cobrar" (también "Por ítems") y "Tu cuenta" solo muestran lo que el mesero ya confirmó. Confirmado con producto (19/12/2026).
- **Cobro "Por ítems":** `register_item_payment(p_session, p_method, p_items, p_reference, p_idempotency_key)` cobra exactamente los platos elegidos: el monto sale de sus precios y cada plato queda en `payment_items` (clave primaria por plato), así no se puede cobrar dos veces (`item_already_paid`), ni con dos meseros a la vez. En el diálogo, los platos pagados se ven tachados con "Pagado" y no se pueden marcar. "Todo el saldo", "Partes iguales" y un monto escrito a mano siguen en `register_payment` y no marcan platos; escribir un monto suelta el atajo elegido. Aprobado por producto (19/12/2026).

## Mensajes claros, ubicación y mesas (23 de diciembre de 2026)

- **Errores:** cada mensaje dice qué falló. Sin conexión, falla del servidor, permiso, sesión vencida y dato inválido tienen textos distintos (`src/lib/errors.ts`). El código real solo va al log del servidor.
- **Pedidos falsos con una foto del QR:** el dueño puede guardar la ubicación del local en Ajustes. Con ubicación, la confianza es por celular y no por mesa: el pedido va directo a cocina si ese celular comprobó que está en el local (150 m más la precisión declarada, con tope de 100 m) o si el personal ya le confirmó un pedido en esa sesión. Si no, espera al mesero. Compartir la ubicación es opcional y no se guarda: solo `session_devices.location_verified`. Sin ubicación configurada, por NFC o con «Con aprobación del mesero», la regla no cambia. Límite conocido: un celular puede falsear su GPS.
- **Sobrescribir mesas:** `tables_bulk_create(..., p_overwrite)` pasa las mesas existentes del rango a la zona elegida y las activa. No cambia su QR, su NFC ni su historial, para no invalidar lo impreso. Se audita como `overwrite_tables`.
- **Panel del local:** ya no repite el menú lateral. Muestra ventas, pedidos y mesas ocupadas de hoy, y los pasos de configuración que faltan.
- **Términos:** una escritura fallida se reintenta una vez (`accept_terms` es idempotente) y una lectura fallida ya no cuenta como «no aceptó».
- **Avisos del mesero:** la pantalla dice por qué no se activaron. En Vercel faltaban las variables VAPID e `INTERNAL_WEBHOOK_SECRET` (runbook, sección 1).
- **Textos legales:** versión 2026-12-23, sin partes pendientes. Los dueños los aceptan de nuevo. Sigue pendiente la revisión de un abogado (P4.1).

## Fallas del uso diario (23 de diciembre de 2026)

- **Traslado:** `join_table` busca primero la sesión trasladada del celular. Antes, si otro grupo ya ocupaba la mesa vieja, el comensal que recargaba entraba a la cuenta de ese grupo. El menú abierto también cambia solo al número nuevo.
- **Pedido por confirmar anulado plato por plato:** ya no cuenta como pendiente en `try_close_session` ni en el salón. Antes la mesa quedaba en «Por confirmar» y no se cerraba al pagar.
- **Mesa con gente:** no se puede desactivar (trigger `tables_keep_open_active`). Antes desaparecía del salón con la cuenta abierta.
- **Llamados del salón:** se leen solo los de mesas abiertas. Los que nadie marca como atendidos se acumulan y, pasadas las 1000 filas de PostgREST, tapaban a los nuevos.
- **Respaldo sin avisos en vivo:** el salón y el menú vuelven a leer cada 30 s, y «Tu cuenta» cada 15 s. El salón agrupa los avisos que llegan juntos, como el KDS.
- **Internet colgado:** toda petición del navegador a Supabase falla a los 15 s como error de red (`fetchWithLimit`), que ya tenía mensaje y reintento.
- **Datos de factura:** el detalle de la mesa los muestra a caja, encargado y dueño (RLS de `fiscal_data`). Antes el comensal los escribía y nadie los veía.
- **Caída de la base:** `getStaffRoles` ya no manda al ingreso si falla la lectura; muestra la pantalla de error, y su botón usa `retry` (`reset` no vuelve a pedir la página).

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

## Correcciones de la revisión funcional (26 de diciembre de 2026)

Plan y casos en [plan-correcciones.md](plan-correcciones.md).

- **Códigos nuevos:** `cart_changed` (el carrito no es el que se ve en pantalla) y `refund_pending` (liberar dejaría dinero por devolver).
- **`submit_order(p_session, p_idempotency_key, p_expected)`:** `p_expected` es la lista `{id, qty, unit_price_cents}` que ve el comensal y debe coincidir exactamente con su carrito. Es opcional, para las apps abiertas con la versión anterior. La clave repetida se resuelve antes de comparar.
- **Copia en el carrito:** `cart_items.removed_ingredients` y `cart_items.extras` guardan nombres y precios al reservar. El pedido y el carrito usan esa copia, no el catálogo.
- **`join_table(p_token, p_continue)`:** `p_continue` es la última sesión cerrada en la que el comensal eligió "Sí, seguir pidiendo". Abre en la última mesa de esa sesión si el dispositivo estuvo en ella y se cerró hace menos de 12 horas; si no, manda el QR. La pestaña la recuerda en `sessionStorage`.
- **Devolver antes de liberar:** un mesero no registra devoluciones, así que ante `refund_pending` necesita a un encargado o dueño.
- **Envíos inciertos:** mientras se registra un pago, una devolución o un pedido del mesero no se puede cerrar la pantalla, y tras agotar los reintentos el texto no afirma que no llegó.
- **`staff_deactivate`** se puede repetir: devuelve el usuario de Auth sin volver a auditar, para reintentar el bloqueo de acceso.

## Mesa «Por recoger» (27 de diciembre de 2026)

- Al cerrarse (o trasladarse) una sesión con platos pedidos, la mesa queda «Por recoger» (`tables.needs_clearing_since`) hasta que un mesero, encargado o dueño toca «Mesa recogida» (`clear_table`). Detalle en [plan-mesa-por-recoger.md](plan-mesa-por-recoger.md).
- **Borrar mesas:** `tables_reject_used_delete` rechaza antes (mismo `23503`) una mesa con sesiones. La llave foránea bloqueaba mesa y luego sesión, al revés que un cierre, que ahora también actualiza la mesa: podía abortar un cobro.

## Turnos y contraseña del dueño (28 de diciembre de 2026)

- **El dueño no recibe mesas al cerrar un turno** (cambia RN-02 de SCRUM-30), ni elegido ni por reparto automático, aunque además sea mesero o encargado. Sin elección van al encargado en turno, a otro encargado o a un mesero en turno; sin nadie, siguen con quien cierra. No cambia `pick_session_staff`: una mesa nueva sin nadie en turno todavía puede asignarse al dueño.
- **Duración máxima:** `locals.shift_max_hours` (1 a 24; nulo = sin límite, el valor por defecto). `sirvo-shift-limit` cierra los turnos vencidos cada 5 minutos con la misma regla, avisa a la persona y a quien recibe, y audita con motivo `duracion_maxima`.
- **Recuperar contraseña:** el correo lleva a `/admin/recuperar/nueva?token_hash=…`. El token se gasta al guardar, no al abrir, porque los antivirus de correo visitan los enlaces. La respuesta es la misma exista o no la cuenta. Al cambiarla se cierran todas las sesiones.
