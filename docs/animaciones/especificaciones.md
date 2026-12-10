# Especificaciones de animación por ID

Parte de [plan-animaciones.md](../plan-animaciones.md). Tokens: §5 del plan. Reglas comunes (foco, interrupciones, claves estables, SSR, `fixed`): §9 del plan. Código de las piezas: [codigo-base.md](codigo-base.md).

Convenciones:

- **t = 0** es el fotograma del toque o del dato que dispara el cambio.
- «Reduce» = con `prefers-reduced-motion: reduce`.
- Las líneas son del commit `420f0b6`; si cambiaron, ubica el mismo código por el texto citado.
- Criterios «medibles» usan el script de [medicion.md §1](medicion.md#1-script-de-medición) (`animated`, `t`, `layout-shift`) y el medidor de fluidez de [medicion.md §2](medicion.md#2-medidor-de-fluidez).
- Criterio común a todos los IDs: con CPU ×4, p95 entre fotogramas ≤ 33 ms durante la transición; en reduce, `element.style.transform` del elemento animado es `""` o `"none"` en todo momento.

## Índice

Comensal: [C1](#c1) · [C2](#c2) · [C3](#c3) · [C4](#c4) · [C5](#c5) · [C6](#c6) · [C7](#c7) · [C8](#c8) · [C9](#c9) · [C10](#c10) · [C11](#c11) · [C12](#c12) · [C13](#c13) · [C14](#c14) · [C15](#c15) · [C16](#c16) · [C17](#c17)
Mesero: [M1](#m1) · [M2](#m2) · [M3](#m3) · [M4](#m4) · [M5](#m5) · [M6](#m6) · [M7](#m7) · [M8](#m8) · [M9](#m9) · [M10](#m10) · [M11](#m11) · [M12](#m12) · [M13](#m13) · [M14](#m14) · [M15](#m15)
KDS: [K1](#k1) · [K2](#k2) · [K3](#k3) · [K4](#k4) · [K5](#k5)

---

## Comensal

### C1

**Carga inicial → bienvenida.** Archivos: `src/app/m/[token]/layout.tsx:38`, `src/app/m/[token]/page.tsx:34` y `:56-91`; nuevo `src/app/m/[token]/skeletons.tsx` (`WelcomeSkeleton`).

- Hoy: blanco (layout devuelve `null`) → «Cargando…» → bienvenida en un fotograma.
- Objetivo:
  1. Desde el primer render (SSR incluido) se ve `WelcomeSkeleton`, tanto mientras el layout inicia la sesión anónima como mientras `page.tsx` espera `join_table`. Es el **mismo** componente en ambos casos: el cambio de uno a otro no se nota.
  2. Con los datos: la bienvenida reemplaza al esqueleto en el mismo fotograma y su `<main>` entra con la clase `FADE_IN` (opacidad 0 → 1, 160 ms, `EASE.standard`). Sin desplazamiento.
- Forma de `WelcomeSkeleton` (mismo contenedor que la bienvenida, `page.tsx:56`): `<main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-between gap-8 px-6 pt-10 pb-6">` con tres bloques: (a) `flex w-full flex-col items-center gap-4`: `Skeleton` `size-20 rounded-full`, `h-7 w-40 rounded-full`, `h-9 w-28 rounded-full`; (b) `flex flex-col items-center`: `size-14 rounded-full mb-4`, `h-8 w-44 rounded-full`, `mt-1 h-6 w-40 rounded-full`; (c) `flex w-full flex-col gap-4`: `h-14 w-full rounded-xl`, `h-4 w-full rounded-full`. Primer hijo de `main`: `<p role="status" className="sr-only">Cargando…</p>`.
- Salida: no aplica (el esqueleto se reemplaza).
- Error (`page.tsx:35-44`, `layout.tsx:31-37`): reemplaza al esqueleto sin animación (es un `role="alert"`).
- Reduce: esqueleto sin pulso; el fundido de la bienvenida se conserva.
- Aceptación: (1) no hay ningún fotograma en blanco entre la navegación y la bienvenida (grabación de Performance con capturas); (2) `layout-shift` ≤ 0,02 al cambiar esqueleto → bienvenida; (3) el texto «Cargando…» existe en el árbol de accesibilidad mientras carga.

### C2

**Bienvenida → menú.** Archivos: `src/app/m/[token]/page.tsx:49-54`, `src/app/m/[token]/menu.tsx:107`.

- Hoy: dos saltos (bienvenida → 72 px de texto → menú completo).
- Objetivo:
  1. t = 0 (toque en «Ver menú», `page.tsx:82`): la bienvenida se desmonta sin salida (mismo fondo `bg-bg`).
  2. 0–160 ms: el envoltorio del menú (`m.div` con `variants={FADE}`, **solo opacidad**, porque contiene la barra `fixed` «Ver pedido») pasa de 0 a 1. Dentro se ve `MenuSkeleton` (C3) si aún no hay datos.
  3. Datos listos: ver C3.
- Interrupción: los toques durante el fundido funcionan (no hay bloqueo).
- Reduce: igual (ya es solo opacidad).
- Aceptación: el registro muestra un único nodo grande que aparece tras el toque (`animated=true`), sin el nodo de 72 px; `layout-shift` ≤ 0,02 desde el toque hasta 3 s después.

### C3

**Carga del menú.** Archivo: `src/app/m/[token]/menu.tsx:107`, `:169-199`; `MenuSkeleton` en `skeletons.tsx`.

- Hoy: «Cargando menú…» de 72 px y luego el menú completo.
- Objetivo:
  1. Mientras `!data`: `MenuSkeleton` con la misma geometría del menú: `<section className="mx-auto flex min-h-dvh max-w-md flex-col" aria-label="Menú">`; cabecera `border-b border-border bg-surface` con fila `flex min-h-14 items-center gap-2 px-4 py-1` (`Skeleton size-9 rounded-full` + columna `flex flex-col gap-1` con `h-3.5 w-28 rounded-full` y `h-3 w-14 rounded-full`) y fila de chips `flex gap-2 px-4 pb-2` (tres `Skeleton` `h-11 rounded-full` de `w-16`, `w-24`, `w-20`); cuerpo `flex flex-col gap-3 px-4 pt-3` con `Skeleton h-12` (fila «Pedido de la mesa») y cuatro `Skeleton h-[122px]` (tarjetas de plato). Primer hijo: `<p role="status" className="sr-only">Cargando menú…</p>`.
  2. Datos listos: el menú real reemplaza al esqueleto en el mismo fotograma (misma altura de cabecera: sin salto). Cada plato `m.li` entra con `LIST_ITEM` y `custom={índice}`: opacidad 0 → 1 y y 8 → 0 px, 220 ms, `EASE.decelerate`, retraso `staggerDelay(i)` (0, 30, 60 … máximo 210 ms).
- Reduce: platos solo con opacidad; el escalonado de opacidad se conserva.
- Aceptación: `layout-shift` ≤ 0,02 al llegar los datos; el último plato visible termina de entrar ≤ 430 ms después de llegar los datos; si una tarjeta real mide distinto de 122 px en más de 8 px, se ajusta el valor arbitrario al alto medido en DevTools.

### C4

**Detalle del plato como hoja.** Archivos: `src/app/m/[token]/menu.tsx:222-229` (llamador), `:243-463` (`Detail`), `src/app/mesero/waiter-order.tsx:139-143` (segundo llamador).

- Hoy: `div role="dialog" fixed inset-0 z-20` sin entrada ni salida; asa decorativa inmóvil.
- Objetivo (entrada, t = 0 = toque en «Agregar {plato}»):
  1. 0–320 ms: la hoja (`Sheet`) sube de y 100 % a 0 con `EASE.decelerate`.
  2. 0–100 ms: opacidad 0 → 1 (`EASE.standard`).
  3. t = 0: el foco pasa al diálogo (se anuncia el nombre del plato).
- Arrastre: la fila superior (asa, «Volver al menú», «Cerrar», `menu.tsx:296-306`) es una `SheetDragZone`. Arrastrar hacia abajo mueve la hoja 1:1 (`dragElastic` abajo 1, arriba 0). Al soltar: si el arrastre > 120 px o la velocidad > 600 px/s → cerrar (llama a `onClose`); si no → vuelve a 0 con `SPRING.sheet`.
- Salida (Volver, Cerrar, arrastre, «Agregar al pedido» con éxito): 0–220 ms y → 100 % y opacidad → 0 con `EASE.accelerate`; desde t = 0 la hoja es `inert` y sin puntero; el foco vuelve al botón «Agregar {plato}».
- Barra inferior (cantidad + «Agregar al pedido», `menu.tsx:443-460`): pasa a la prop `footer` (sin `fixed inset-x-0 bottom-0`); el contenedor de `menu.tsx:295` cambia `pb-32` por `pb-6`.
- Interrupción: cerrar durante la entrada invierte desde la posición actual; abrir otro plato durante la salida monta otra hoja (`key={open.id}`).
- Reduce: `FADE` (opacidad 160 ms entrada y salida); el arrastre sigue disponible y el retorno es instantáneo.
- Mesero: el mismo cambio aplica dentro de «Agregar pedido» (M11) sin código extra en `Detail`.
- Aceptación: (1) `getByRole("dialog", { name: <plato> })` recibe el foco al abrir y el botón «Agregar <plato>» lo recupera al cerrar; (2) el nodo de la hoja se quita del DOM ≥ 200 ms después del toque en «Cerrar»; (3) arrastrar 150 px cierra, arrastrar 60 px despacio no cierra; (4) durante la entrada la barra inferior se mueve con la hoja (no queda fija abajo sola); (5) `e2e/mesas.spec.ts` sigue pasando.

### C5

**Aviso «agregado al carrito».** Archivo: `src/app/m/[token]/menu.tsx:148-164`, `:169`.

- Hoy: el `<p role="status">` aparece y empuja todo hacia abajo en un fotograma.
- Objetivo (t = 0 = `setNotice` en `onAdd`, `menu.tsx:227`):
  1. El `<p>` del aviso se convierte en `m.p` dentro de `<AnimatePresence initial={false}>` con `key={notice}` y `variants={LIST_ITEM}`: opacidad 0 → 1 y y 8 → 0 px, 220 ms. Un aviso nuevo con otro texto reemplaza al anterior: el viejo sale (160 ms) y el nuevo entra (`mode="popLayout"`).
  2. Los bloques siguientes se desplazan sin salto: el botón «Pedido de la mesa» (`menu.tsx:160-164`) pasa a `m.button layout="position"` y la lista (`menu.tsx:169`) a `m.ul layout="position"`, con `transition={{ layout: SPRING.layout }}`.
  3. A la vez, la barra «Ver pedido» hace `Pop` (C6) cuando llega el carrito releído.
- Reduce: aviso solo con opacidad; los bloques saltan (sin `layout`).
- Aceptación: el `layout-shift` atribuido a la lista es ≤ 0,02 al agregar un plato; el texto del aviso está en el árbol de accesibilidad en el mismo render que hoy.

### C6

**Barra «Ver pedido».** Archivo: `src/app/m/[token]/menu.tsx:203-220`.

- Hoy: aparece y desaparece de golpe; contador y total cambian en seco.
- Objetivo:
  1. El `div` `fixed` (`menu.tsx:204`) pasa a `m.div` con `variants={BAR}` dentro de `<AnimatePresence>` (clave `"cart-bar"`): entra con opacidad 0 → 1 y y 16 → 0 px en 220 ms (`EASE.decelerate`); sale con opacidad → 0 y y → 16 px en 160 ms (`EASE.accelerate`) cuando `count` vuelve a 0.
  2. El número dentro de «Ver pedido ({count})» se envuelve en `<Pop value={count}>`; el total `formatBs(cartTotalCents(cart))` en `<Pop value={cartTotalCents(cart)}>`. El texto resultante no cambia («Ver pedido (2)», «Bs 40,00»).
- Reduce: barra solo con opacidad; sin `Pop`.
- Aceptación: el nombre accesible del botón sigue siendo exactamente «Ver pedido (n)…» como hoy; la barra conserva `bottom-[max(1rem,env(safe-area-inset-bottom))]`.

### C7

**Carrito.** Archivos: `src/app/m/[token]/cart.tsx:76-172`, llamador `menu.tsx:233-238`.

- Hoy: pantalla sin transición.
- Objetivo (t = 0 = toque en la barra «Ver pedido»):
  1. `Cart` usa `Screen label="Carrito"` (fondo `bg-bg`, capa `z-20`). 0–280 ms: x 32 → 0 px (`EASE.decelerate`); 0–160 ms: opacidad 0 → 1.
  2. La barra «Enviar pedido» (`cart.tsx:163-171`) pasa a `footer`; `cart.tsx:78` cambia `pb-32` por `pb-6`.
  3. El menú de atrás no se mueve.
- Salida («Volver al menú», «Agregar más»): 0–220 ms opacidad → 0 y x → 32 px (`EASE.accelerate`); foco al botón de la barra «Ver pedido» si existe.
- Llamador: `<AnimatePresence>{showCart && <Cart key="cart" … />}</AnimatePresence>`.
- Reduce: `FADE`.
- Aceptación: foco inicial en el diálogo «Carrito» y devuelto al cerrar; el diálogo deja de estar en el árbol de accesibilidad en el primer fotograma de la salida; e2e `e2e/comensal.spec.ts` lo cubre.

### C8

**Cantidades y quitar línea del carrito.** Archivo: `src/app/m/[token]/cart.tsx:108-156`.

- Hoy: números cambian en seco tras el servidor; la papelera quita la línea sin salida y las de abajo saltan. (La cantidad mínima es 1: no hay «llegar a 0».)
- Objetivo:
  1. Cantidad (`cart.tsx:128`): `<span aria-label="Cantidad" …><Pop value={i.qty}>{i.qty}</Pop></span>`.
  2. Total de línea (`cart.tsx:136`): `<Pop value={i.unit_price_cents * i.qty}>`.
  3. Total general (`cart.tsx:154`): `<Pop value={cartTotalCents(items, soldOut)}>`.
  4. Líneas: patrón «lista animada» ([codigo-base.md §6](codigo-base.md#6-patrón-lista-animada)) con `key={i.id}`: al quitar, la línea sale con opacidad → 0 y x → 24 px en 160 ms; las demás suben con `SPRING.layout`.
  5. La tarjeta «Total» (`cart.tsx:151-156`) y el aviso «Pagas al final» (`:158-160`) pasan a `m.div`/`m.p` con `layout="position"`.
- Interrupción: mientras `busy`, los botones siguen deshabilitados como hoy.
- Reduce: salida de línea solo con opacidad; sin `Pop`; sin reacomodo animado.
- Aceptación: tras tocar la papelera, el nodo de la línea se quita ≥ 140 ms después de que desaparece de los datos; `layout-shift` ≤ 0,02.

### C9

**Enviar pedido.** Archivo: `src/app/m/[token]/cart.tsx:91-95`, `:108-160`.

- Hoy: aparece «Esperando confirmación del mesero» y luego líneas y total desaparecen de una vez.
- Objetivo (t = 0 = respuesta correcta de `submit_order`):
  1. 0–220 ms: el `<p role="status">` de `sent` (`cart.tsx:92`) pasa a `m.p variants={CONFIRM}` (opacidad 0 → 1, escala 0,96 → 1, `EASE.decelerate`). El texto se pone en el mismo render que hoy.
  2. El icono `CircleCheck` se envuelve en `<m.span className="inline-flex" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING.pop, delay: 0.12 }}>`.
  3. Al llegar el carrito releído vacío: cada línea sale con `LIST_ITEM.exit` (160 ms) y la tarjeta «Total» sale con `FADE` (envuelta en `<AnimatePresence>` con clave `"total"`); «Pagas al final» sube con `layout="position"`.
- Reduce: tarjeta y salidas solo con opacidad; icono sin escala.
- Aceptación: el texto de `sent` está en el árbol de accesibilidad en el primer render; ningún `layout-shift` > 0,02 entre t = 0 y t + 1 s.

### C10

**Carga de «Pedido de la mesa».** Archivo: `src/app/m/[token]/table-status.tsx:84`.

- Hoy: «Cargando el pedido…» de texto y luego la lista.
- Objetivo: en lugar del `<p role="status">` de la línea 84, `<SkeletonList label="Cargando el pedido…" rows={2} itemClassName="h-[164px]" />` con la misma condición (`!loaded && !error`). Al cargar, las secciones reemplazan al esqueleto sin animación propia (la pantalla ya está entrando).
- Reduce: esqueleto sin pulso.
- Aceptación: el esqueleto nunca vuelve a mostrarse en una relectura (`loaded` no vuelve a `false`); si la sección real difiere de 164 px en más de 8 px, ajustar el valor al alto medido.

### C11

**Cambios de estado en vivo.** Archivo: `src/app/m/[token]/table-status.tsx:86-121`.

- Hoy: el texto del estado cambia sin señal; «Esperando confirmación del mesero» desaparece de golpe.
- Objetivo:
  1. Cada `<li>` de ítem (`:108`) agrega `relative` a sus clases y un hijo `<Flash trigger={i.state} />`: cuando el estado cambia, una capa `bg-brand/10` destella 600 ms (opacidad 0 → 1 en 90 ms → 0).
  2. El icono del estado (`:113`) se envuelve en `<Pop value={i.state}>`.
  3. Cada `<section>` de pedido (`:87`) pasa a `m.section layout="position"` con `transition={{ layout: SPRING.layout }}`, agrega `relative` y un `<Flash trigger={order.status === "sent" ? "sent" : null} />` (destella cuando el mesero confirma).
  4. Pedidos nuevos: las secciones se envuelven en `<AnimatePresence initial={false}>` con `variants={LIST_ITEM}` (`key={order.id}`).
- Relecturas: el mismo estado releído no dispara nada (Flash y Pop comparan valores).
- Reduce: `Flash` se conserva; sin `Pop` ni desplazamientos.
- Aceptación: al pasar un ítem a «Listo» en la base, la fila destella una sola vez; dos relecturas seguidas sin cambio no destellan; el texto y el icono son los mismos que hoy.

### C12

**«Tu cuenta».** Archivos: `src/app/m/[token]/account.tsx:58-133`, llamador `src/app/m/[token]/page.tsx:93-95`.

- Hoy: pantalla `z-30` sin transición; «Cargando…».
- Objetivo:
  1. `Screen label="Tu cuenta" layer="z-30"`, misma entrada/salida que C7. Llamador: `<AnimatePresence>{showAccount && <AccountView key="account" … />}</AnimatePresence>`.
  2. `account.tsx:62` → `<SkeletonList label="Cargando…" rows={2} itemClassName="h-[220px]" />` con la misma condición (`!account && !error`).
  3. El `<p role="status">` de `msg` (`:122`) no se anima.
- Foco: al cerrar vuelve a «Pedir la cuenta» de «Pedido de la mesa».
- Reduce: `FADE`.
- Aceptación: la cuenta entra por encima de «Pedido de la mesa» y al cerrarla la pantalla de atrás sigue igual; ajustar `h-[220px]` si difiere > 8 px.

### C13

**«Llamar al mesero».** Archivo: `src/app/m/[token]/call-waiter.tsx:32-53`.

- Hoy: el texto y el icono cambian sin señal.
- Objetivo: estado nuevo `const [rings, setRings] = useState(0);` y en `call()` tras `res.ok`: `setRings((n) => n + 1)`. El `<Icon>` se envuelve en `<m.span key={rings} className="inline-flex" initial={false} animate={rings ? { rotate: [0, -15, 12, -8, 0] } : undefined} transition={{ duration: 0.5, ease: EASE.standard }}>`. Solo suena al tocar con éxito, nunca al leer un llamado abierto al cargar.
- Reduce: sin rotación (Motion la desactiva); el texto «Mesero avisado» cambia igual.
- Aceptación: al recargar con un llamado abierto no hay rotación; al tocar, una sola rotación de 500 ms.

### C14

**Pantallas apiladas (regla general).** Archivos: `cart.tsx`, `table-status.tsx`, `account.tsx`.

- Objetivo: las tres usan `Screen` (C7, C10/C11, C12): entran desde la derecha y salen hacia la derecha; la de atrás no se mueve; capas `z-20` (carrito, estado) y `z-30` (cuenta). «Pedido de la mesa» (`table-status.tsx:71`) usa `Screen label="Pedido de la mesa"`; llamador `menu.tsx:230-232` con `<AnimatePresence>` y clave `"table-status"`.
- Aceptación: con dos pantallas abiertas (estado + cuenta), cerrar la de arriba deja la de abajo con el foco en «Pedir la cuenta».

### C15

**Cambio de categoría.** Archivo: `src/app/m/[token]/menu.tsx:132-144`, `:169-199`.

- Hoy: la lista se reemplaza en un fotograma; el chip cambia de color en seco.
- Objetivo:
  1. Chips (`:138-140`): agregar `transition-colors duration-100 motion-reduce:transition-none` a sus clases.
  2. La lista `<ul role="tabpanel" …>` recibe `key={tab ?? "none"}`: al cambiar de categoría se monta de nuevo y los platos entran con el escalonado de C3.
- Reduce: chips sin transición de color; platos solo con opacidad.
- Aceptación: tocar 5 chips seguidos rápido no deja platos a medio animar más de 430 ms después del último toque.

### C16

**Selector de porción.** Archivo: `src/app/m/[token]/menu.tsx:341`.

- Objetivo: agregar `transition-colors duration-100 motion-reduce:transition-none` a las clases del `<label>`.
- Aceptación: en reposo el estilo es idéntico al actual.

### C17

**Fotos que aparecen de golpe.** Archivo: `src/app/m/[token]/menu.tsx:188` (lista) y `:311` (hoja).

- Objetivo: las `<img>` arrancan con `opacity-0` y pasan a visibles al cargar: agregar `transition-opacity duration-200 motion-reduce:transition-none` y `onLoad={(e) => { e.currentTarget.dataset.loaded = "true"; }}` + `onError` igual. Lista: la clase `opacity-50` de agotado se reemplaza por `data-[loaded=true]:opacity-50` cuando `out`, y `data-[loaded=true]:opacity-100` cuando no; base `opacity-0`. Hoja: base `opacity-0 data-[loaded=true]:opacity-100`.
- Reduce: sin transición (aparecen de golpe al cargar).
- Aceptación: una foto agotada queda al 50 % como hoy; una foto que falla no deja un hueco distinto al de hoy (el fondo `bg-bg` del contenedor sigue).

---

## Mesero

### M1

**Carga del salón.** Archivos: `src/app/mesero/page.tsx:70-76`, `src/app/mesero/push-reminder.tsx:24`, `src/app/mesero/floor.tsx:176`; nuevo `src/app/mesero/skeletons.tsx`.

- Hoy: `<Suspense>` sin `fallback` (main vacío), luego aparece `PushReminder` y empuja todo, luego «Cargando el salón…» y las listas de golpe.
- Objetivo:
  1. `<Suspense fallback={<MeseroSkeleton />}>`. `MeseroSkeleton` (Server-compatible): fila `flex flex-wrap items-center justify-between gap-3` con `Skeleton h-8 w-28 rounded-full` y `Skeleton h-12 w-36 rounded-full`; `Skeleton h-6 w-20 rounded-full` (fila «Ajustes»); `Skeleton h-[58px] rounded-lg` (pestañas); y `<FloorSkeleton />`.
  2. `FloorSkeleton`: `<div role="status" className="flex flex-col gap-2"><span className="sr-only">Cargando el salón…</span>` + `Skeleton h-7 w-28 rounded-full` + grilla `grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2` con 6 `Skeleton h-24`.
  3. En `floor.tsx:176`, el `<p role="status">Cargando el salón…</p>` se reemplaza por `<FloorSkeleton />` (misma condición `!loaded && !error`).
  4. `PushReminder` (`push-reminder.tsx:24`): agregar `FADE_IN` a las clases del `div`. Acepta un único desplazamiento al hidratar (su visibilidad depende de `localStorage`, que el servidor no conoce): no se cuenta en el criterio de `layout-shift` de M1.
  5. Las listas reemplazan al esqueleto en el mismo fotograma (sin animación de entrada).
- Reduce: esqueletos sin pulso; fundido de `PushReminder` se conserva.
- Aceptación: nunca hay un `main` vacío; con «Sin conexión» simulado tras cargar, el esqueleto no vuelve; `layout-shift` ≤ 0,02 al llegar las listas (excluido el de `PushReminder`).

### M2

**Pestañas Mesas / Listos / Historial.** Archivo: `src/app/mesero/floor.tsx:137-145`, `:154`, `:182`, `:211`.

- Hoy: panel reemplazado en un fotograma; color de pestaña en seco.
- Objetivo:
  1. Indicador: patrón de [codigo-base.md §7](codigo-base.md#7-patrón-indicador-de-pestañas). El fondo rojo viaja a la pestaña nueva con `SPRING.layout` (~250 ms sin rebote); el texto cambia de color con `transition-colors duration-200`.
  2. Paneles: agregar `FADE_IN` a las clases de los tres `div role="tabpanel"`. Sin salida: el panel anterior se desmonta en el acto (evita dos `tabpanel` a la vez para `getByRole("tabpanel")` en `e2e/mesas.spec.ts`).
- Reduce: el indicador salta; el texto cambia sin transición; el panel funde (opacidad).
- Aceptación: el nombre accesible de cada pestaña es idéntico al de hoy («Listos (2)»); `e2e/mesas.spec.ts` pasa.

### M3

**Mesa que cambia de grupo.** Archivo: `src/app/mesero/floor.tsx:174-175`, `:227-252`.

- Objetivo:
  1. Cada `<li key={r.id}>` (`:237`) pasa a `m.li layout="position" layoutId={`mesa-${r.id}`} transition={{ layout: SPRING.layout }}`. Al pasar de «Otras mesas» a «Mis mesas» la tarjeta viaja de su lugar viejo al nuevo.
  2. El contenedor de cada grupo (`:230`) pasa a `m.div layout="position"` con la misma transición, para que el segundo grupo se desplace cuando el primero crece o aparece.
- Reduce: la tarjeta salta (sin `layout`).
- Aceptación: el orden de `[data-testid^=mesa-]` sigue siendo el de `floorRows` (`e2e/mesas.spec.ts:84-85`); una relectura sin cambios no mueve nada.

### M4

**Detalle de mesa.** Archivos: `src/app/mesero/floor.tsx:216-222` (llamador), `:309-489` (`TableDetail`).

- Objetivo: `TableDetail` usa `Screen label={`Mesa ${row.number}`}` (entrada/salida como C7). Llamador: `<AnimatePresence>{selected && <TableDetail key="table-detail" … />}</AnimatePresence>`. La clave es constante: «Trasladar» (`onMoved`) cambia la mesa sin salir y entrar de nuevo. `TableDetail` devuelve un fragmento: `Screen` con el contenido y, como **hermano** (no hijo), el `<AnimatePresence>` de `WaiterOrder`; una pantalla `fixed` dentro del `m.div` con transform de otra rompería su posicionamiento (§9.3.2) y heredaría su `inert`.
- Foco: vuelve a la tarjeta `mesa-N` que lo abrió (si M3 la reubicó y ya no es el mismo nodo, no se mueve el foco).
- Salida tras «Liberar» (`release` → `onClose`): misma salida.
- Reduce: `FADE`.
- Aceptación: `getByRole("dialog", { name: "Mesa 1" })` funciona igual; tras «Volver a mesas», tocar una pestaña de inmediato funciona (la pantalla que sale no recibe toques).

### M5

**Confirmar pedido sin salto.** Archivo: `src/app/mesero/floor.tsx:333-409`.

- Hoy: la sección «Por confirmar» pierde el botón y baja de alto; todo lo de abajo salta.
- Objetivo (t = 0 = relectura con `order.status = "sent"`):
  1. `<section key={order.id}>` (`:334`) → `m.section layout="position"`; agrega `relative` y un hijo `<Flash trigger={order.status} />`. El botón «Confirmar» desaparece en el acto (como hoy) y la sección destella 600 ms.
  2. Lo que está debajo se desliza a su nueva posición con `SPRING.layout`: `<section aria-label="Cuenta">` (`:376`) → `m.section layout="position"`; botón «Agregar pedido» (`:395`) → `m.button layout="position"`; grilla «Trasladar / Liberar» (`:401`) → `m.div layout="position"`. Todos con `transition={{ layout: SPRING.layout }}`.
  3. Los avisos `failure` y `notice` (`:316-317`) se pintan como hoy; sus hermanos de abajo con `layout` también se deslizan.
- Reduce: sin deslizamiento; el destello se conserva.
- Aceptación: `layout-shift` ≤ 0,02 al confirmar; `e2e/mesas.spec.ts:96-98` pasa.

### M6

**Entregar.** Archivo: `src/app/mesero/floor.tsx:343-361` (detalle), `:184-198` (pestaña Listos).

- Objetivo:
  1. Detalle: cada `<li key={i.id}>` (`:343`) agrega `relative` y `<Flash trigger={i.state} />`; la insignia `<StateBadge>` (`:348`) se envuelve en `<Pop value={i.state}>`.
  2. Pestaña Listos: la lista (`:184`) usa el patrón «lista animada» (`key={i.id}`): el plato entregado sale con opacidad → 0 y x → 24 px en 160 ms y los de abajo suben con `SPRING.layout`.
- Reduce: salida solo con opacidad; destello se conserva.
- Aceptación: los botones «Entregar» conservan su `aria-label`; el plato entregado deja de estar en el DOM ≤ 400 ms después de la relectura.

### M7

**Contador «Listos (n)».** Archivo: `src/app/mesero/floor.tsx:142`.

- Objetivo: la etiqueta pasa a `<span className="relative">{label}{id === "listos" && myReady.length > 0 && <> <Pop value={myReady.length}>({myReady.length})</Pop></>}</span>`. El espacio va como texto fuera de `Pop` (es un `span inline-block`: un espacio inicial dentro de él se colapsaría) y el rebote envuelve «(n)». El nombre accesible es idéntico («Listos (2)»; «Listos» sin número si es 0).
- Reduce: sin rebote.
- Aceptación: `getByRole("tab", { name: /^Listos/ })` funciona; el número rebota una vez por cambio.

### M8

**Mesa con pedido nuevo o llamando.** Archivo: `src/app/mesero/floor.tsx:156-173`, `:238-245`.

- Objetivo:
  1. El `<button>` de cada tarjeta (`:238`) agrega `relative` y `<Flash trigger={r.status === "por_confirmar" || r.status === "llamando" ? r.status : null} />`: destella solo al pasar a un estado urgente.
  2. Lista «Llamados» (`:157`): patrón «lista animada» con `key={c.id}`; el `<ul>` pasa a `m.ul layout="position"` para no empujar de golpe (los grupos de M3 ya llevan `layout`).
- Reduce: destello se conserva; sin desplazamientos.
- Aceptación: una relectura que mantiene «Por confirmar» no vuelve a destellar; `e2e/mesas.spec.ts:89-90` pasa.

### M9

**Cargas con texto plano.** Archivos: `src/app/mesero/history.tsx:32`, `src/app/mesero/waiter-order.tsx:87`, `src/app/mesero/floor.tsx:200`.

- Objetivo:
  1. `history.tsx:32` → `if (!rows) return <SkeletonList label="Cargando historial…" rows={3} itemClassName="h-[126px]" />;`.
  2. `waiter-order.tsx:87` → `{!menu && !loadError && <SkeletonList label="Cargando menú…" rows={4} itemClassName="h-[74px]" />}`.
  3. `floor.tsx:200`: la condición `!loaded || error ? <p>…</p>` se divide sin cambiar resultados: `error ? <p className="text-ink-muted">No pudimos cargar tus platos listos todavía.</p> : !loaded ? <SkeletonList label="Cargando platos listos…" rows={2} itemClassName="h-[74px]" /> : <p>…mensaje vacío actual…</p>`.
- Aceptación: textos de error y vacío idénticos; ajustar alturas si difieren > 8 px.

### M10

**Diálogos de base-ui.** Archivo: `src/app/globals.css` (no `dialog.tsx`).

- Objetivo: con reduce, los `Dialog` solo funden. Regla al final de `globals.css`:

```css
/* ANIM-1 (M10): tw-animate-css no respeta «reducir movimiento»; los Dialog de base-ui solo funden. */
@media (prefers-reduced-motion: reduce) {
  [data-slot="dialog-content"] {
    --tw-enter-scale: 1 !important;
    --tw-exit-scale: 1 !important;
  }
}
```

- Duración y curva: se conservan (100 ms = `DURATION.instant`).
- Aceptación: con reduce emulado, la escala computada del diálogo al abrir es 1 en todos los fotogramas; sin reduce, igual que hoy.

### M11

**«Agregar pedido».** Archivos: `src/app/mesero/waiter-order.tsx:70-145`, llamador `src/app/mesero/floor.tsx:484-487`.

- Objetivo: `Screen label={`Agregar pedido, mesa ${tableNumber}`}`; la barra «Enviar a cocina» (`waiter-order.tsx:130-137`) pasa a `footer` y `pb-32` (`:85`) a `pb-6`. Llamador: `<AnimatePresence>{ordering && sessionId && <WaiterOrder key="waiter-order" … />}</AnimatePresence>` como hermano del `Screen` de `TableDetail` (fragmento). En `WaiterOrder`, el `<AnimatePresence>` de `Detail` también es hermano de su `Screen`. Los chips de categoría (`:75-79`) agregan `transition-colors duration-100 motion-reduce:transition-none`. La hoja `Detail` ya entra como C4 (ANIM-5).
- Aceptación: tras «Enviar a cocina», la pantalla sale y «¡Enviado a cocina!» (`role="status"`) aparece en el detalle de mesa (`e2e/mesas.spec.ts:108`).

### M12

**Plato elegido en «Agregar pedido».** Archivo: `src/app/mesero/waiter-order.tsx:89-105`.

- Objetivo: solo entrada. Cada `<li key={n}>` (`:92`) pasa a `m.li variants={LIST_ITEM} initial="initial" animate="animate"` sin `AnimatePresence` (una fila nueva se monta con un índice nuevo y entra; al quitar no hay salida porque `key={n}` no es estable — ver plan §8.8). **No cambiar la clave.**
- Aceptación: «2 × Sopa» aparece (`e2e/mesas.spec.ts:106`).

### M13

**«Por ítems» en el cobro.** Archivo: `src/app/mesero/payment.tsx:121-133`.

- Objetivo: el `<ul aria-label="Ítems a cobrar">` agrega `FADE_IN` a sus clases. Sin animar el alto del diálogo.
- Aceptación: `e2e/cobro.spec.ts` pasa.

### M14

**Turno y toasts.** Sin cambios (sonner ya anima y respeta reduce; el cambio de turno recarga datos del servidor).

### M15

**«Sin conexión».** Archivo: `src/components/offline-banner.tsx:19-28`.

- Objetivo: agregar `FADE_IN` a las clases del `div`. Es CSS: funciona igual en `/kds`, donde el banner vive dentro de un contenedor `fixed` (`board.tsx:128`) y no es ancestro de ningún `fixed`.
- Reduce: el fundido se conserva.

---

## KDS (solo modo interactivo; con `tv` no cambia nada)

Prerrequisito: `MotionProvider` envolviendo el `<main>` de `src/app/kds/page.tsx`.

### K1

**Tarjetas entre columnas.** Archivo: `src/app/kds/board.tsx:179-183`.

- Objetivo: en la rama interactiva, `cards.map` se envuelve en `<AnimatePresence initial={false}>` y cada `OrderCard` en `<m.div key={card.orderId} variants={KDS_CARD} initial="initial" animate="animate" exit="exit">`. La tarjeta que deja una columna sale hacia la derecha (x 0 → 24 px, opacidad → 0, 160 ms, `EASE.accelerate`); la que llega entra desde la izquierda (x −24 → 0, opacidad 0 → 1, 220 ms, `EASE.decelerate`). Sin `layout` ni `layoutId` (un pedido puede estar en dos columnas; el tablero re-renderiza cada segundo).
- Las tarjetas de abajo suben en un fotograma al terminar la salida (aceptado).
- Reduce: solo opacidad.
- Aceptación: `e2e/kds.spec.ts` pasa; con CPU ×4 y 15 tarjetas, p95 ≤ 33 ms al mover una.

### K2

**Pedido nuevo.** Cubierto por la entrada de K1 en «Nuevos».

### K3

**«Sin pedidos».** Archivo: `src/app/kds/board.tsx:178`.

- Objetivo: agregar `FADE_IN` a las clases del `<p>`. Sin salida.

### K4

**Aviso «Deshacer».** Archivo: `src/app/kds/board.tsx:218-226`.

- Objetivo: `<AnimatePresence>{undo && <m.div key="undo" variants={BAR} initial="initial" animate="animate" exit="exit" role="status" className="…mismas clases…">}</AnimatePresence>`. El centrado `-translate-x-1/2` usa la propiedad CSS `translate` y se compone con el `y` de Motion.
- Reduce: solo opacidad.

### K5

**Contadores de columna.** Archivo: `src/app/kds/board.tsx:168-170`.

- Objetivo: `{count}` → `<Pop value={count}>{count}</Pop>` (el `sr-only` « platos» queda igual).
