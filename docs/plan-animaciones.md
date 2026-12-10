# Plan de animaciones (comensal, mesero y KDS)

Estado: **plan definitivo para implementar**. Los IDs `ANIM-<n>` son provisionales: hay que mapearlos a tickets SCRUM antes de empezar. Cada ticket se puede implementar leyendo solo su ficha en [animaciones/tickets.md](animaciones/tickets.md) y las fichas de sus dependencias.

Documentos de este plan:

| Documento | Contenido |
|---|---|
| Este archivo | Decisiones, tokens, inventario verificado, arquitectura, rendimiento, pruebas, riesgos, reglas |
| [animaciones/codigo-base.md](animaciones/codigo-base.md) | Código de referencia completo de las piezas base (tokens, provider, `Screen`, `Sheet`, `Skeleton`, `Pop`, `Flash`, lista animada, indicador de pestañas, pruebas) |
| [animaciones/especificaciones.md](animaciones/especificaciones.md) | Especificación de animación de cada ID del inventario (C*, M*, K*) |
| [animaciones/tickets.md](animaciones/tickets.md) | Tickets `ANIM-1` a `ANIM-11`, en orden, con pasos, archivos, pruebas y aceptación |
| [animaciones/medicion.md](animaciones/medicion.md) | Script de medición (DOM, `layout-shift`, fps, peso de JS) y procedimiento de verificación final en staging |

## Índice

1. [Objetivo y alcance](#1-objetivo-y-alcance)
2. [Cómo se midió](#2-cómo-se-midió)
3. [Decisión de librería](#3-decisión-de-librería)
4. [Principios de movimiento](#4-principios-de-movimiento)
5. [Tokens de movimiento](#5-tokens-de-movimiento)
6. [Reducir movimiento (`prefers-reduced-motion`)](#6-reducir-movimiento-prefers-reduced-motion)
7. [Inventario verificado de cambios bruscos](#7-inventario-verificado-de-cambios-bruscos)
8. [Otros hallazgos (no son animación)](#8-otros-hallazgos-no-son-animación)
9. [Arquitectura de código y reglas técnicas](#9-arquitectura-de-código-y-reglas-técnicas)
10. [Tickets: orden y dependencias](#10-tickets-orden-y-dependencias)
11. [Presupuesto de rendimiento](#11-presupuesto-de-rendimiento)
12. [Matriz de pruebas](#12-matriz-de-pruebas)
13. [Checklist de accesibilidad](#13-checklist-de-accesibilidad)
14. [Riesgos y mitigación](#14-riesgos-y-mitigación)
15. [Decisiones ya tomadas (no reabrir)](#15-decisiones-ya-tomadas-no-reabrir)
16. [Prohibido](#16-prohibido)
17. [Puntos «VERIFICAR AL INSTALAR»](#17-puntos-verificar-al-instalar)
18. [Fuera de alcance](#18-fuera-de-alcance)

---

## 1. Objetivo y alcance

Hoy casi todos los cambios de pantalla, de estado y de lista ocurren en un solo fotograma. El objetivo es que cada cambio tenga continuidad y que el usuario entienda **qué cambió y dónde**, sin gastar datos ni batería y sin depender del movimiento para entender el estado.

| Superficie | Ruta | Prioridad | Tickets |
|---|---|---|---|
| Comensal | `src/app/m/[token]/` | 1 | ANIM-3 a ANIM-6 |
| Mesero | `src/app/mesero/` (solo `page.tsx` y sus componentes; `ajustes/` e `instalar/` no se tocan) | 2 | ANIM-7 a ANIM-9 |
| KDS | `src/app/kds/` (solo modo interactivo; el modo TV no se anima) | 3 | ANIM-10 |
| Admin y landing | — | Fuera de alcance | — |

## 2. Cómo se midió

Recorrido completo en `https://staging-sirvo.vercel.app` (dueño, comensal, mesero, cocina) con un observador inyectado en la página que registra nodos grandes (≥ 40 px de alto) que aparecen o desaparecen, si tienen `animation`/`transition` (`animated=true/false`) y los `layout-shift` > 0,02. El script mejorado está en [animaciones/medicion.md](animaciones/medicion.md#1-script-de-medición).

Datos medidos que este plan toma como ciertos:

- Bienvenida del comensal aparece a ~0,7 s. Bienvenida → «Cargando menú…» (72 px) durante ~1,4 s → menú de ~939 px.
- Detalle del plato, carrito, estado y cuenta son `div role="dialog" fixed inset-0` montados condicionalmente, sin entrada ni salida.
- Salón del mesero carga en dos golpes: ~2,8 s un aviso de 74 px y ~4,3 s las listas.
- Al confirmar un pedido en el detalle de mesa, el bloque «Por confirmar» (218 px) pasa a otro más bajo y la página salta.
- KDS: las tarjetas se borran de una columna y aparecen en otra en el mismo fotograma.
- No hay manejo de `prefers-reduced-motion` en `src/` (verificado con búsqueda: 0 resultados de `prefers-reduced`, `motion-reduce` y `motion-safe`).

Correcciones al borrador anterior, verificadas en el código:

- Las únicas animaciones propias vienen de `tw-animate-css` en los `Dialog` de base-ui: clases `data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95` y `data-closed:animate-out …` con `duration-100` (`src/components/ui/dialog.tsx:34` y `:56`). **No** usan `data-starting-style`. `tw-animate-css` 1.4.0 no tiene ninguna regla para `prefers-reduced-motion` (0 coincidencias en `node_modules/tw-animate-css/dist/tw-animate.css`).
- `src/components/ui/sheet.tsx` y `src/components/ui/tabs.tsx` existen pero ninguna superficie del alcance los importa.
- Los toasts de `sonner` (solo en el mesero, `src/app/mesero/staff-notifications.tsx:35` y `:43`) ya animan con su propio CSS y ya respetan «reducir movimiento» (`node_modules/sonner/dist/styles.css:708-715` pone `transition: none` y `animation: none`). No necesitan cambios.
- Las pantallas `role="dialog"` del comensal y del mesero **no** manejan el foco hoy: ninguna mueve el foco al abrir ni lo devuelve al cerrar. El borrador decía lo contrario. Este plan lo agrega (ver §9.4).

## 3. Decisión de librería

**Decisión: Motion** (paquete npm `motion`, versión publicada al redactar: `15.0.2`, `peerDependencies` `react` y `react-dom` `^18.0.0 || ^19.0.0`, comprobado con `npm view motion version peerDependencies`). Se usa con `LazyMotion` + componente `m` y el paquete de funciones `domMax`. **CSS** (`tw-animate-css` y transiciones de Tailwind) para presionar/hover/foco, colores de chips y pestañas, entradas simples sin salida y los `Dialog` de base-ui que ya animan.

Datos de la documentación de Motion (consultada con Context7, `/websites/motion_dev`):

| Tema | Dato |
|---|---|
| Imports | `import { LazyMotion, domMax, MotionConfig, AnimatePresence, useIsPresent, useReducedMotion, useDragControls } from "motion/react"`; componentes con `import * as m from "motion/react-m"`. `motion/react-client` es para usar `motion.*` directo desde un Server Component: aquí **no** se usa, todos los componentes con movimiento son `"use client"`. |
| `LazyMotion` | Arranque desde ~5 kB. `strict` lanza un error si se renderiza un `motion.*` dentro (obliga a usar `m.*`). `features` acepta el paquete o una función que lo importa de forma asíncrona. |
| `domAnimation` | Animaciones, variantes, **salidas** y gestos tap/hover/focus. La documentación da +18 kB en una página y +24 kB en otra. |
| `domMax` | Todo lo anterior **más arrastre (`drag`, pan) y animaciones de layout (`layout`, `layoutId`)**. La documentación da +28 kB en una página y +38 kB en otra. Por esa discrepancia el peso se mide en este repo (§11). |
| `AnimatePresence` | Anima la salida de hijos directos al desmontarse; cambiar la `key` de un hijo lo trata como nuevo y anima la salida del anterior. `mode`: `"sync"` (por defecto), `"wait"`, `"popLayout"`. `initial={false}` desactiva la entrada de los hijos presentes en el primer render. |
| `MotionConfig reducedMotion="user"` | Con «reducir movimiento» del sistema desactiva las animaciones de transform y layout; conserva opacidad y `backgroundColor`. |
| `useIsPresent()` | `false` mientras el componente está saliendo dentro de `AnimatePresence`. |
| `useReducedMotion()` | `true` si el dispositivo pide reducir movimiento; se actualiza en vivo. |
| Arrastre desde un asa | `useDragControls()` + `dragControls` + `dragListener={false}`; `controls.start(event)` en `onPointerDown`; el elemento que inicia necesita `touch-action: none`. Umbral por defecto: 3 px. |
| `layout="position"` | Anima solo la posición, no el tamaño. |

Justificación (necesidades concretas de este producto):

| Necesidad | Dónde | Solo CSS | Motion |
|---|---|---|---|
| Animar la **salida** de algo que React desmonta | Todas las pantallas apiladas (C4, C7, C12, M4…), líneas del carrito (C8), tarjetas del KDS (K1) | No sin código propio de retención del nodo | `AnimatePresence` |
| Que los hermanos se reacomoden sin salto cuando algo cambia de alto | M5, M3, C5, C8 | Exigiría animar `height` (prohibido) | `layout="position"` (transform) |
| Indicador de pestaña que se desliza | M2 | Medir posiciones a mano | `layoutId` |
| Cerrar la hoja del plato arrastrando | C4 | Gestos a mano | `drag` + `useDragControls` |
| Reducir movimiento global | Todo | Media query por regla | `MotionConfig reducedMotion="user"` + `useReducedMotion()` |

Alternativas descartadas: **View Transitions API** (soporte desigual en móviles, no encaja con pantallas montadas por estado de React); **auto-animate** (no cubre pantallas ni gestos); **react-spring** (sin equivalente directo a `AnimatePresence` + `layoutId`).

## 4. Principios de movimiento

1. **Causa y efecto.** El movimiento sale de donde está el origen: la hoja del plato sube desde abajo (donde está el botón «+»), las pantallas apiladas entran desde la derecha (avanzar) y salen hacia la derecha (volver), las tarjetas del KDS entran desde la izquierda y salen hacia la derecha (el flujo de columnas va de izquierda a derecha).
2. **Solo `transform` y `opacity`.** Prohibido animar `height`, `width`, `top/left`, `margin`, `padding`, `filter`/`blur`, `box-shadow` y `background-color`. Única excepción: transiciones CSS de color (`transition-colors`) de 100–200 ms en chips, pestañas y botones, que no se encadenan con movimiento.
3. **El estado nunca depende del movimiento.** Cada estado sigue con icono + texto. Los textos y los `role="status"`/`role="alert"` se actualizan en el mismo render que hoy; la animación es solo refuerzo.
4. **Los mensajes `role="alert"` no se animan.** Aparecen en el mismo fotograma que hoy.
5. **Nunca bloquear al usuario.** Ninguna animación deshabilita botones ni retrasa una acción. Un elemento que sale deja de recibir toques e `inert` desde el primer fotograma de su salida.
6. **60 fps en gama baja.** Como máximo una pantalla completa animándose a la vez, más elementos pequeños. Nada de `will-change` manual, nada de animar listas de más de 8 elementos con escalonado.
7. **Un solo lenguaje.** Comensal, mesero y KDS usan los mismos tokens de §5. Ningún componente define duraciones, curvas o resortes propios.

## 5. Tokens de movimiento

Viven en `src/lib/motion.ts` (código completo en [codigo-base.md §1](animaciones/codigo-base.md#1-srclibmotionts)). Motion usa **segundos**; las tablas muestran ms para leerlas.

### 5.1 Duraciones

| Token | ms | Uso exclusivo |
|---|---|---|
| `DURATION.instant` | 100 | Opacidad de entrada de la hoja; equivalente de los `Dialog` de base-ui (`duration-100`, no se cambia); color de chips (`duration-100`). |
| `DURATION.fast` | 160 | Fundidos (`FADE`), salidas de elementos de lista, entrada CSS `FADE_IN`. |
| `DURATION.base` | 220 | Entradas de elementos de lista, barra «Ver pedido», tarjeta de confirmación, salida de pantallas y de la hoja. |
| `DURATION.screen` | 280 | Desplazamiento de entrada de una pantalla apilada. |
| `DURATION.sheet` | 320 | Desplazamiento de entrada de la hoja del plato. Es el máximo de la interfaz. |
| `DURATION.emphasis` | 600 | Duración total del resalte `Flash` (no mueve nada). |

### 5.2 Curvas (cubic-bezier)

| Token | Valores | Uso |
|---|---|---|
| `EASE.standard` | `[0.2, 0, 0, 1]` | Fundidos y cambios dentro de la pantalla. En CSS: `ease-[cubic-bezier(0.2,0,0,1)]`. |
| `EASE.decelerate` | `[0.05, 0.7, 0.1, 1]` | Todo lo que **entra** con desplazamiento. |
| `EASE.accelerate` | `[0.3, 0, 0.8, 0.15]` | Todo lo que **sale** con desplazamiento. |

### 5.3 Resortes

| Token | stiffness | damping | mass | Razón de amortiguamiento | Uso |
|---|---|---|---|---|---|
| `SPRING.layout` | 500 | 40 | 1 | 0,89 (sin rebote visible) | `layout`, `layoutId` (reacomodos, indicador de pestaña) |
| `SPRING.pop` | 600 | 25 | 1 | 0,51 (un rebote corto) | `Pop` (contadores, totales, iconos) |
| `SPRING.sheet` | 400 | 40 | 1 | 1,00 (crítico) | Retorno de la hoja cuando el arrastre no la cierra (`dragTransition`) |

### 5.4 Distancias, escalas, opacidades y escalonado

| Token | Valor | Uso |
|---|---|---|
| `DISTANCE.list` | 8 px (eje Y) | Entrada de elementos de lista |
| `DISTANCE.bar` | 16 px (eje Y) | Barra flotante «Ver pedido» y aviso «Deshacer» del KDS |
| `DISTANCE.exit` | 24 px (eje X) | Salida de elementos de lista y entrada/salida de tarjetas del KDS |
| `DISTANCE.screen` | 32 px (eje X) | Pantallas apiladas |
| Hoja | `"100%"` (eje Y) | Hoja del plato |
| `SCALE.pop` | 1,15 → 1 | `Pop` |
| `SCALE.enter` | 0,96 → 1 | Tarjeta «pedido enviado» (C9) |
| Opacidad | siempre 0 → 1 y 1 → 0 | Sin opacidades intermedias en reposo |
| `FLASH` | opacidad `[0, 1, 0]` en `times [0, 0.15, 1]` sobre una capa `bg-brand/10` | Resalte de cambio |
| `STAGGER.step` | 30 ms | Escalonado de lista |
| `STAGGER.max` | 8 elementos | Del noveno en adelante el retraso queda fijo en 210 ms |
| `SHEET_DISMISS` | 120 px de arrastre **o** 600 px/s de velocidad hacia abajo | Umbral para cerrar la hoja |

### 5.5 Variantes predefinidas

| Variante | initial | animate | exit |
|---|---|---|---|
| `FADE` | opacity 0 | opacity 1 · 160 ms · standard | opacity 0 · 160 ms · standard |
| `SCREEN` | opacity 0, x 32 | x 0 · 280 ms · decelerate; opacity 1 · 160 ms · standard | opacity 0, x 32 · 220 ms · accelerate |
| `SHEET` | opacity 0, y 100% | y 0 · 320 ms · decelerate; opacity 1 · 100 ms · standard | opacity 0, y 100% · 220 ms · accelerate |
| `LIST_ITEM` (con `custom={índice}`) | opacity 0, y 8 | opacity 1, y 0 · 220 ms · decelerate · retraso `staggerDelay(i)` | opacity 0, x 24 · 160 ms · accelerate |
| `BAR` | opacity 0, y 16 | opacity 1, y 0 · 220 ms · decelerate | opacity 0, y 16 · 160 ms · accelerate |
| `CONFIRM` | opacity 0, scale 0,96 | opacity 1, scale 1 · 220 ms · decelerate | — |
| `KDS_CARD` | opacity 0, x −24 | opacity 1, x 0 · 220 ms · decelerate | opacity 0, x 24 · 160 ms · accelerate |
| `FADE_IN` (clase CSS, no Motion) | `animate-in fade-in-0 duration-160 ease-[cubic-bezier(0.2,0,0,1)]` | — | — |

## 6. Reducir movimiento (`prefers-reduced-motion`)

| Qué | Sin preferencia | Con «reducir movimiento» |
|---|---|---|
| Pantallas (`Screen`) y hoja (`Sheet`) | `SCREEN` / `SHEET` | `FADE` (elegido con `useReducedMotion()`, no depende de que Motion salte el transform) |
| Arrastre de la hoja | Activo | Activo (lo inicia el usuario); el retorno es instantáneo |
| Listas (`LIST_ITEM`, `KDS_CARD`, `BAR`, `CONFIRM`) | Desplazamiento + opacidad | Solo opacidad (Motion desactiva el transform por `reducedMotion="user"`); el escalonado de opacidad se conserva |
| `layout` / `layoutId` | `SPRING.layout` | Salto instantáneo (Motion lo desactiva) |
| `Pop` | Rebote de escala | Nada (el valor cambia de texto igual) |
| `Flash` | Capa de opacidad 600 ms | **Se conserva** (no hay movimiento) |
| Timbre de «Llamar al mesero» (rotación) | Rotación | Nada |
| `FADE_IN` CSS y `transition-colors` | Activos | `FADE_IN` se conserva (opacidad); `transition-colors` de pestañas lleva `motion-reduce:transition-none` |
| `Skeleton` (`animate-pulse`) | Pulso | `motion-reduce:animate-none` (bloque fijo) |
| `Dialog` de base-ui | Fundido + zoom 95 % | Solo fundido: regla CSS de ANIM-1 que fija `--tw-enter-scale` y `--tw-exit-scale` en 1 |
| Toasts sonner | Animación propia | Sin animación (ya lo hace sonner) |

Playwright corre **todas** las e2e con `reducedMotion: "reduce"` (ANIM-1) para que no dependan de tiempos de animación.

## 7. Inventario verificado de cambios bruscos

Gravedad: **A** = el usuario pierde el contexto o ve un parpadeo; **M** = se nota pero se entiende; **B** = detalle. Columna «Verificación»: ✔ confirmado tal cual; ✎ corregido respecto al borrador; ➕ nuevo. Las líneas son las del commit `420f0b6`.

### 7.1 Comensal (`src/app/m/[token]/`)

| ID | Dónde | Qué pasa hoy (verificado) | Grav. | Verif. | Ticket |
|---|---|---|---|---|---|
| C1 | `layout.tsx:38`, `page.tsx:34` | Primero pantalla **en blanco** (`layout.tsx` devuelve `null` mientras inicia la sesión anónima), luego el texto «Cargando…» sin forma, luego la bienvenida de golpe a ~0,7 s. | M | ✎ (faltaba la fase en blanco) | ANIM-3 |
| C2 | `page.tsx:49-92` | «Ver menú» (`page.tsx:82`) desmonta la bienvenida y monta `Menu`, que muestra «Cargando menú…» (72 px) ~1,4 s y luego el menú completo. Dos saltos seguidos. | A | ✔ | ANIM-3 |
| C3 | `menu.tsx:107` | `if (!data) return <p>Cargando menú…</p>`: la página crece de 72 px a pantalla completa en un fotograma. | A | ✔ | ANIM-3 |
| C4 | `menu.tsx:294` (`Detail`) | `div role="dialog" fixed inset-0 z-20` montado con `{open && …}` (`menu.tsx:222-229`), sin entrada ni salida. Tiene un asa decorativa (`menu.tsx:301`) que no se puede arrastrar. **`Detail` también lo usa el mesero** (`waiter-order.tsx:139-143`). | A | ✎ (uso compartido) | ANIM-5 |
| C5 | `menu.tsx:154-159`, `:227` | «Agregar al pedido» cierra el detalle de golpe y aparece «1 × … agregado al carrito.» (`role="status"`), que empuja hacia abajo «Pedido de la mesa» y la lista. El aviso no se va solo. | A | ✔ | ANIM-6 |
| C6 | `menu.tsx:203-220` | Barra «Ver pedido (n) · Bs» aparece de golpe con el primer plato; contador y total cambian sin señal. | M | ✔ | ANIM-6 |
| C7 | `cart.tsx:76` | Carrito: pantalla completa sin transición; al volver, el menú reaparece igual. | A | ✔ | ANIM-4 |
| C8 | `cart.tsx:122-141` | Cantidad y total por línea cambian en seco tras la respuesta del servidor. **La cantidad no puede llegar a 0** (`disabled={… i.qty <= 1}`, `cart.tsx:123`): una línea solo se quita con la papelera (`cart.tsx:137-141`) y desaparece sin salida; las de abajo saltan. | M | ✎ (no llega a 0) | ANIM-6 |
| C9 | `cart.tsx:91-95`, `:151-156` | Al enviar aparece «Esperando confirmación…» arriba y, tras releer, las líneas y el total desaparecen de una vez. Sin continuidad en el momento clave. | A | ✔ | ANIM-6 |
| C10 | `table-status.tsx:84` | «Cargando el pedido…» y luego la lista aparece de golpe. | M | ✔ | ANIM-4 |
| C11 | `table-status.tsx:112-115` | El estado de cada ítem (Recibido → Preparando → Listo → Entregado) cambia el texto en vivo sin señal. También desaparece de golpe «Esperando confirmación del mesero» (`:95-102`). | A | ✔ | ANIM-6 |
| C12 | `account.tsx:58`, `:62` | Cuenta: pantalla completa `z-30` sin transición; «Cargando…» sin forma. | M | ✔ | ANIM-4 |
| C13 | `call-waiter.tsx:45-51` | «Llamar al mesero» → «Mesero avisado» y `Bell` → `BellRing` sin señal. | B | ✔ | ANIM-6 |
| C14 | `cart.tsx:76`, `table-status.tsx:71`, `account.tsx:58` | Pantallas montadas encima del menú (`z-20`, `z-30`) sin noción de «ir hacia» y «volver». | M | ✔ | ANIM-4 |
| C15 | `menu.tsx:111`, `:169-199` | Cambiar de categoría (chips, `:132-144`) reemplaza la lista en un fotograma; el color del chip cambia en seco. | M | ➕ | ANIM-3 |
| C16 | `menu.tsx:338-347` | Selector de porción: el fondo `has-checked:bg-brand-strong` cambia en seco. | B | ➕ | ANIM-5 |
| C17 | `menu.tsx:188`, `:311` | Las fotos (`loading="lazy"`) aparecen de golpe sobre el fondo crema. | B | ➕ | ANIM-6 |

### 7.2 Mesero (`src/app/mesero/`)

| ID | Dónde | Qué pasa hoy (verificado) | Grav. | Verif. | Ticket |
|---|---|---|---|---|---|
| M1 | `page.tsx:72-74`, `push-reminder.tsx:22-31`, `floor.tsx:176` | `<Suspense>` **sin `fallback`**: `main` queda vacío mientras el servidor lee turno y personal. El aviso de 74 px es `PushReminder` («Avisos desactivados…»), que aparece al hidratar y empuja todo. Luego «Cargando el salón…» (texto debajo de grupos vacíos) y las listas de golpe. | A | ✎ (el «banner» es `PushReminder`; faltaba el Suspense sin fallback) | ANIM-7 |
| M2 | `floor.tsx:137-145`, `:154-214` | Pestañas Mesas / Listos / Historial: el panel se reemplaza en un fotograma; la pestaña activa cambia de color sin indicador que se deslice. | A | ✔ | ANIM-8 |
| M3 | `floor.tsx:174-175`, `:227-252` | Una mesa que cambia de grupo («Mis mesas» ↔ «Otras mesas») salta de lista; el título del grupo aparece o desaparece (`TableGroup` devuelve `null` si está vacío). | M | ✔ | ANIM-9 |
| M4 | `floor.tsx:216-222`, `:309` | Detalle de mesa: pantalla completa sin entrada ni salida; «Volver a mesas» devuelve la grilla de golpe. | A | ✔ | ANIM-8 |
| M5 | `floor.tsx:333-370` | Tras «Confirmar» (`:364-369`) el borde, el título «Por confirmar» y el botón desaparecen; la sección baja de alto y todo lo de abajo («Cuenta» `:375-392`, «Agregar pedido» `:394-399`, «Trasladar / Liberar» `:400-409`) salta hacia arriba. | A | ✔ | ANIM-9 |
| M6 | `floor.tsx:343-361`, `:184-198` | Tras «Entregar», en el detalle desaparece el botón (es `PRIMARY` = `bg-brand-strong`, rojo, no verde) y la insignia cambia de «Listo» a «Entregado»; la fila puede cambiar de alto (`flex-wrap`). En la pestaña «Listos» la fila desaparece y las de abajo saltan. | M | ✎ (no es un botón verde) | ANIM-9 |
| M7 | `floor.tsx:142` | El contador «Listos (n)» cambia en seco. | A | ✔ | ANIM-9 |
| M8 | `floor.tsx:156-173`, `:237-247` | La tarjeta de la mesa cambia de «Libre/Abierta» a «Por confirmar» o «Llamando» sin resaltar; la lista «Llamados» aparece arriba y empuja la grilla. | A | ✔ | ANIM-9 |
| M9 | `history.tsx:32`, `waiter-order.tsx:87`, `floor.tsx:200` | «Cargando historial…», «Cargando menú…» y «Cargando platos listos…» como texto plano; el contenido aparece de golpe. | M | ✔ | ANIM-7 |
| M10 | `src/components/ui/dialog.tsx:34`, `:56` | Diálogos (anular, trasladar, liberar, cobrar, devolución, cerrar turno, rechazar en KDS) ya animan con `tw-animate-css`, 100 ms, fundido + zoom 95 %. **No respetan «reducir movimiento».** | B | ✎ (mecanismo y falta de reduce) | ANIM-1 |
| M11 | `waiter-order.tsx:70` | «Agregar pedido»: pantalla completa sin transición (y su `Detail`, ver C4). | A | ➕ | ANIM-8 |
| M12 | `waiter-order.tsx:89-105` | El plato elegido aparece de golpe en «Pedido». Las filas usan `key={n}` (índice): **no se puede animar la salida** sin cambiar datos. | B | ➕ | ANIM-8 |
| M13 | `payment.tsx:120-133` | «Por ítems» despliega la lista en seco dentro del diálogo de cobro. | B | ➕ | ANIM-9 |
| M14 | `shift-control.tsx:35-58`, `staff-notifications.tsx:35-43` | «Comenzar/Cerrar turno» (vía `router.refresh()`) y toasts. Toasts ya animan y respetan reduce. | B | ➕ (sin cambios) | — |
| M15 | `src/components/offline-banner.tsx:17-28` (montado en `page.tsx:71`) | «Sin conexión» aparece de golpe arriba del todo. | B | ➕ | ANIM-7 |

### 7.3 Cocina (`src/app/kds/board.tsx`), fase tardía

| ID | Dónde | Qué pasa hoy (verificado) | Grav. | Verif. | Ticket |
|---|---|---|---|---|---|
| K1 | `board.tsx:176-184` | Tarjeta (clave `card.orderId`) se borra de una columna y aparece en otra en el mismo fotograma. **Un mismo pedido puede tener tarjeta en dos columnas a la vez** (`groupKdsColumns`, `src/lib/kds.ts:23-37`, agrupa por estado y pedido): por eso no se puede usar `layoutId={orderId}`. | A | ✎ (dato de agrupación) | ANIM-10 |
| K2 | `board.tsx:179-183` | Pedido nuevo en «Nuevos» aparece sin entrada. | M | ✔ | ANIM-10 |
| K3 | `board.tsx:178` | «Sin pedidos» entra y sale de golpe. | B | ✔ | ANIM-10 |
| K4 | `board.tsx:218-226` | Aviso «… pasó a … · Deshacer» aparece y desaparece sin transición. | B | ✔ | ANIM-10 |
| K5 | `board.tsx:168-170` | Contador de cada columna cambia en seco. | B | ➕ | ANIM-10 |

Las especificaciones de cada ID están en [animaciones/especificaciones.md](animaciones/especificaciones.md).

## 8. Otros hallazgos (no son animación)

Quedan documentados para no perderlos. **Ningún ticket de este plan los resuelve**; cada uno necesita su propio ticket.

1. C9 deja al comensal en «Tu pedido» con «Esperando confirmación del mesero», que no se actualiza cuando el mesero confirma (el estado real solo está en «Pedido de la mesa»).
2. El detalle de mesa muestra «Saldo» y «Cobrar» con el pedido todavía «Por confirmar».
3. «Listos» muestra solo los platos de **mis** mesas; desde SCRUM-48 el mensaje vacío ya avisa cuántos hay en otras mesas (`floor.tsx:202-205`).
4. El comensal no tiene `OfflineBanner` (solo `/mesero` y `/kds` lo montan).
5. Si la sesión anónima se pierde (`layout.tsx:22-27`), el layout vuelve a `loading`, la página se desmonta y al volver `showMenu` es `false`: el comensal regresa a la bienvenida en mitad del pedido.
6. Las pantallas `role="dialog" aria-modal="true"` no atrapan el foco (Tab puede salir al contenido de atrás). Este plan agrega foco inicial y devuelto, no la trampa de foco.
7. Si «Llamar al mesero» falla, el `<p role="alert">` (`call-waiter.tsx:52`) se pinta dentro de la cabecera del menú (`menu.tsx:128-130`) y la agranda.
8. `waiter-order.tsx:92` usa el índice como `key` de los platos elegidos.
9. Cambiar de categoría no vuelve el scroll al inicio de la lista.

## 9. Arquitectura de código y reglas técnicas

### 9.1 Archivos nuevos

| Archivo | Tipo | Exporta | Ticket |
|---|---|---|---|
| `src/lib/motion.ts` | TS puro (sin React en tiempo de ejecución; solo `import type` de `motion/react`) | `DURATION`, `EASE`, `SPRING`, `DISTANCE`, `SCALE`, `STAGGER`, `SHEET_DISMISS`, `FLASH`, `FADE_IN`, `staggerDelay`, `shouldDismissSheet`, `FADE`, `SCREEN`, `SHEET`, `LIST_ITEM`, `BAR`, `CONFIRM`, `KDS_CARD` | ANIM-1 (+ `KDS_CARD` en ANIM-1 también) |
| `src/components/motion/provider.tsx` | Client | `MotionProvider({ children }: { children: ReactNode })` | ANIM-1 |
| `src/components/motion/screen.tsx` | Client | `useDialogFocus(ref, present)`, `Screen(props: ScreenProps)`, `Sheet(props: SheetProps)` | ANIM-2 |
| `src/components/motion/pop.tsx` | Client | `Pop({ value, children, className })`, `Flash({ trigger, className })` | ANIM-2 |
| `src/components/ui/skeleton.tsx` | Server-compatible (sin `"use client"`, sin Motion) | `Skeleton(props: ComponentProps<"div">)`, `SkeletonList({ label, rows, itemClassName })` | ANIM-2 |
| `src/app/m/[token]/skeletons.tsx` | Server-compatible | `WelcomeSkeleton()`, `MenuSkeleton()` | ANIM-3 |
| `src/app/mesero/skeletons.tsx` | Server-compatible | `MeseroSkeleton()`, `FloorSkeleton()` | ANIM-7 |
| `scripts/medir-js.mjs` | Node | Script de peso de JS | ANIM-1 |
| `tests/motion.test.ts`, `tests/motion-components.test.tsx` | vitest | — | ANIM-1, ANIM-2 |
| `e2e/comensal.spec.ts` | Playwright | — | ANIM-4 (se amplía en ANIM-5 y ANIM-6) |

Firmas exactas y código: [codigo-base.md](animaciones/codigo-base.md).

### 9.2 Dónde se monta `MotionProvider`

| Ruta | Archivo | Cómo |
|---|---|---|
| Comensal | `src/app/m/[token]/layout.tsx` (ya es `"use client"`) | Envuelve el `return` final (no el de error) |
| Mesero | `src/app/mesero/page.tsx` (Server Component) | Envuelve el `<main>` de `MeseroPage`. Un Server Component puede renderizar un Client Component que recibe `children` (ver `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`, sección «Context providers»). **No** se crea `src/app/mesero/layout.tsx`. |
| KDS | `src/app/kds/page.tsx` | Envuelve el `<main>` de `KdsPage` (ANIM-10) |
| Admin, landing, `/ingresar`, `/mesero/ajustes`, `/mesero/instalar` | — | No se monta |

### 9.3 Reglas técnicas obligatorias

1. **Solo `m.*`**, nunca `motion.*`: `LazyMotion strict` lanza un error si aparece un `motion.*`.
2. **Nunca animar `transform` en un ancestro de un elemento `position: fixed`.** Un transform convierte al ancestro en el bloque contenedor del `fixed`. Por eso: (a) las pantallas apiladas y la hoja ponen su barra inferior en la prop `footer` (hija flex, no `fixed`); (b) el envoltorio del menú (C2) anima **solo opacidad**; (c) la clase CSS `FADE_IN` (tw-animate-css también anima un transform identidad) **no** se usa en ancestros de elementos `fixed`.
3. **SSR:** ningún `m.*` con `initial` visible-oculto se renderiza en el servidor. Las entradas de contenido que puede venir del servidor (pestañas del mesero, «Sin pedidos» del KDS, `PushReminder`, `OfflineBanner`) usan la clase CSS `FADE_IN`. Las listas animadas solo existen después de la primera lectura en el cliente.
4. **Claves estables.** Toda lista animada usa como `key` el `id` de la fila (`order.id`, `item.id`, `r.id`, `c.id`, `card.orderId`). Prohibido usar el índice, `version` o un timestamp. Pantallas con clave constante: `"cart"`, `"table-status"`, `"account"`, `"table-detail"`, `"waiter-order"`; la hoja del plato usa `key={open.id}`.
5. **Relecturas en vivo (`watchResync`, `src/lib/resync.ts`; canales Realtime).** Una relectura crea objetos nuevos con los mismos `id`: con claves estables no hay remontaje ni animación. `Pop` y `Flash` solo se disparan cuando **cambia el valor** que reciben, no en cada render. Los esqueletos solo se muestran antes de la **primera** lectura correcta (`loaded`, `detailLoaded`, `rows === null`, `!data`, `!account`); nunca vuelven a mostrarse en una relectura.
6. **Capas (z-index) existentes, sin cambios.** `z-10`: cabeceras `sticky` (`ui.tsx:19`, `menu.tsx:117`) y barra «Ver pedido» (`menu.tsx:204`). `z-20`: pantallas y hoja (`Screen` por defecto, `Sheet`). `z-30`: «Tu cuenta» (`Screen layer="z-30"`) y avisos fijos del KDS (`board.tsx:128`, `:219`). `z-50`: `Dialog` de base-ui. No se usan portales: las pantallas siguen en el mismo lugar del árbol.
7. **Safe-area.** Las barras inferiores conservan `pb-[max(1rem,env(safe-area-inset-bottom))]`; la barra «Ver pedido» conserva `bottom-[max(1rem,env(safe-area-inset-bottom))]`. Los desplazamientos de `BAR` (16 px) y `SHEET` (100 %) parten de esa posición.
8. **Scroll lock.** No se bloquea `body`. Cada pantalla/hoja tiene su contenedor de scroll con `overscroll-contain` para que el gesto no se encadene al menú de atrás. El scroll del menú se conserva porque el menú no se desmonta.
9. **Puntero durante la salida.** `Screen` y `Sheet` ponen `inert`, `aria-hidden="true"` y `pointer-events-none` desde el primer fotograma de la salida (`useIsPresent() === false`). Los toques pasan al contenido de atrás.
10. **Tailwind v4 usa la propiedad CSS `translate`** para `-translate-x-1/2` (comprobado en `node_modules/tailwindcss/dist/lib.js`), que se compone con el `transform` de Motion. Por eso el aviso «Deshacer» del KDS (`board.tsx:219`) puede animarse sin perder el centrado.

### 9.4 Foco, `role="dialog"` y `aria-modal`

- `Screen` y `Sheet` renderizan el `role="dialog"`, `aria-modal="true"` y `aria-label` que hoy tiene cada `div`: **el texto del `aria-label` no cambia**.
- Al montar: guardan `document.activeElement` (el botón que abrió) y mueven el foco al propio diálogo (`tabIndex={-1}`, `outline-none`, `preventScroll`).
- Al empezar la salida (o al desmontar sin `AnimatePresence`): devuelven el foco al elemento guardado si sigue en el documento (`isConnected`). Si no existe (p. ej. la tarjeta de mesa se reubicó), no hacen nada.
- Mientras salen: `inert` + `aria-hidden="true"`, así `getByRole("dialog")` deja de encontrarlos y el lector de pantalla no los anuncia.

### 9.5 Interrupciones (regla general)

| Caso | Comportamiento |
|---|---|
| Tocar «volver» durante la entrada | La salida empieza desde el valor actual (Motion interpola desde donde está); el foco vuelve al origen en ese mismo fotograma. |
| Volver a abrir la misma pantalla durante su salida | `AnimatePresence` reutiliza el elemento con la misma `key` y anima de nuevo hacia `animate`. |
| Abrir otro plato durante la salida de la hoja | Entra una hoja nueva (`key` distinta) mientras la anterior termina de salir; la que sale no recibe toques. |
| Doble toque en botones | Sin cambios: la protección actual (`busy`, `disabled`) sigue igual; la animación no la reemplaza. |
| Relectura durante una animación | El contenido se actualiza dentro del elemento que anima; nada se remonta (claves estables). |
| Botón «atrás» del sistema | Hoy no hay historial por pantalla (el atrás del navegador sale de la ruta). No se cambia. |

## 10. Tickets: orden y dependencias

| Orden | Ticket | Título | Cierra | Depende de |
|---|---|---|---|---|
| 1 | ANIM-1 | Base: Motion, tokens, provider, peso y e2e con reduce | M10 | — |
| 2 | ANIM-2 | Primitivas: `Screen`, `Sheet`, `Skeleton`, `Pop`, `Flash` | — | ANIM-1 |
| 3 | ANIM-3 | Comensal: carga sin saltos y lista del menú | C1, C2, C3, C15 | ANIM-2 |
| 4 | ANIM-4 | Comensal: pantallas apiladas (carrito, estado, cuenta) + e2e | C7, C10, C12, C14 | ANIM-2 |
| 5 | ANIM-5 | Comensal y mesero: detalle del plato como hoja | C4, C16 | ANIM-4 |
| 6 | ANIM-6 | Comensal: retroalimentación | C5, C6, C8, C9, C11, C13, C17 | ANIM-4, ANIM-5 |
| 7 | ANIM-7 | Mesero: carga sin saltos | M1, M9, M15 | ANIM-2 |
| 8 | ANIM-8 | Mesero: pestañas y pantallas | M2, M4, M11, M12 | ANIM-5, ANIM-7 |
| 9 | ANIM-9 | Mesero: tiempo real | M3, M5, M6, M7, M8, M13 | ANIM-8 |
| 10 | ANIM-10 | KDS | K1–K5 | ANIM-2 y validación en staging de ANIM-3 a ANIM-9 |
| 11 | ANIM-11 | Cierre: documentación y medición final | — | ANIM-1 a ANIM-10 |

Fichas completas: [animaciones/tickets.md](animaciones/tickets.md).

## 11. Presupuesto de rendimiento

**Next.js 16 ya no muestra «First Load JS» en `next build`** (`node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md:1003`). Se mide así:

| Medida | Comando | Cuándo |
|---|---|---|
| **Principal (puerta del PR):** JS transferido al abrir el comensal en producción local | `npm run build && npm run start` (en otra terminal) y luego `node scripts/medir-js.mjs http://localhost:3000/m/abcdefghijklmnopqrstuv` | ANIM-1 antes y después de instalar; cada ticket del comensal |
| Diagnóstico de qué pesa | `npx next analyze --output --snapshot antes` antes del cambio y `npx next analyze --output --snapshot despues` después; abrir con `npx next analyze` y filtrar por ruta y entorno *client* | Solo si se excede el límite |
| Mesero en staging (manual) | Fragmento de [medicion.md §3](animaciones/medicion.md#3-peso-de-js-en-el-navegador) en DevTools tras ingresar | ANIM-7 y ANIM-11 |

La ruta `/m/abcdefghijklmnopqrstuv` es un token inexistente que ya usa `e2e/auth.spec.ts:44`: muestra «QR no válido», pero el navegador descarga igual todo el JS de la ruta porque `page.tsx` importa estáticamente `Menu`, `Cart`, etc. El mesero carga el mismo fragmento de Motion (mismo `domMax`), así que su aumento es igual al del comensal.

**Límite:** el aumento de JS transferido en `/m/[token]` por todo el plan (medido tras ANIM-1 y otra vez tras ANIM-6) es **≤ 35 kB**. Cada ticket posterior a ANIM-1 suma **≤ 3 kB** sobre la medición del ticket anterior.

Si se excede:

1. Buscar `from "motion/react"` con `motion.` en `src/` (`strict` debería impedirlo) y cualquier import de `framer-motion`: deben ser 0.
2. Si sigue excedido, cambiar en `src/components/motion/provider.tsx` `domMax` por `domAnimation`. Consecuencia aceptada: sin arrastre de la hoja (los botones «Volver» y «Cerrar» siguen) y sin `layout`/`layoutId` (los reacomodos vuelven a ser instantáneos; las entradas y salidas siguen). No hay que tocar ningún otro archivo: Motion ignora `drag` y `layout` sin `domMax` (VERIFICAR AL INSTALAR, §17).
3. Registrar la medición y la decisión en `docs/decisiones-tecnicas.md`.

**Fluidez:** con CPU ×4 (DevTools) cada transición debe tener percentil 95 del intervalo entre fotogramas ≤ 33 ms y media ≥ 50 fps (medidor en [medicion.md §2](animaciones/medicion.md#2-medidor-de-fluidez)). Si no se cumple: primero quitar el escalonado de esa lista; después reducir la distancia a la mitad; nunca quitar la funcionalidad.

## 12. Matriz de pruebas

| Caso | Entorno | Qué se verifica | Quién |
|---|---|---|---|
| Unitarias | `npm test` (vitest, Node) | Tokens, umbral de la hoja, escalonado, variantes reducidas, render de `Skeleton`/`Pop`/`Flash` | Cada PR |
| e2e funcional | `npm run e2e` (Playwright, Pixel 7, `reducedMotion: "reduce"`) | Todas las e2e existentes siguen pasando; `e2e/comensal.spec.ts` (foco, diálogos, apertura/cierre) | Cada PR que toque UI |
| Móvil emulado | Chrome DevTools, dispositivo 390×844, CPU ×4, red «3G» | Cada ID del ticket: duración, curva, sin `layout-shift` > 0,02, fluidez de §11 | Autor del PR |
| Reducir movimiento | DevTools → Rendering → `prefers-reduced-motion: reduce` | Ningún transform durante las transiciones (solo opacidad); `Flash` sí; esqueletos sin pulso | Autor del PR |
| Sin red a mitad | DevTools → Offline 5 s y volver | Sin esqueletos repetidos, sin parpadeo de listas al reconectar (`watchResync`) | Autor del PR (ANIM-7, ANIM-9) |
| Lector de pantalla | TalkBack (Android) o VoiceOver (iOS) si hay dispositivo; si no, árbol de accesibilidad de DevTools | Al abrir una pantalla se anuncia su `aria-label`; al cerrarla el foco vuelve al botón | Autor del PR (ANIM-4, ANIM-5, ANIM-8) |
| Recorrido final | Staging, procedimiento de [medicion.md §4](animaciones/medicion.md#4-procedimiento-de-verificación-final-en-staging) | Antes/después por ID | ANIM-11 |

## 13. Checklist de accesibilidad

- [ ] Cada pantalla y hoja conserva `role="dialog"`, `aria-modal="true"` y el mismo `aria-label` que hoy.
- [ ] Al abrir, el foco pasa al diálogo; al cerrar, vuelve al botón que lo abrió (si existe).
- [ ] Mientras sale, el diálogo tiene `inert` y `aria-hidden="true"` y no recibe toques.
- [ ] Ningún estado se comunica solo con movimiento ni solo con color: los textos e iconos no cambian.
- [ ] Los `role="status"` y `role="alert"` se actualizan en el mismo render que antes; los `role="alert"` no se animan.
- [ ] Los esqueletos son `aria-hidden="true"` y van dentro de un `role="status"` con el texto de carga que existía antes como `sr-only`.
- [ ] Con «reducir movimiento»: sin desplazamientos, sin escalas, sin rotaciones, sin pulso de esqueleto; los `Dialog` solo funden.
- [ ] El asa de la hoja sigue `aria-hidden="true"`; cerrar la hoja nunca depende del arrastre (existen «Volver al menú» y «Cerrar»).
- [ ] Áreas táctiles sin cambios (≥ 48×48, steppers 44×44).
- [ ] `Flash` dura 600 ms, un solo destello, opacidad de una capa al 10 %: no supera 3 destellos por segundo (WCAG 2.3.1).

## 14. Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Peso extra en 3G/4G | `LazyMotion strict`, solo en rutas del alcance, medición en ANIM-1 con límite de 35 kB y plan de reducción (§11) |
| Barras `fixed` que se desplazan durante una animación | Regla §9.3.2 y prop `footer` de `Screen`/`Sheet` |
| Contenido invisible hasta hidratar | Regla §9.3.3 (CSS `FADE_IN` para todo lo que viene del servidor) |
| Parpadeos con relecturas en vivo | Regla §9.3.5 (claves estables, `Pop`/`Flash` por valor, esqueleto solo en la primera carga) |
| Elemento que sale sigue recibiendo toques o foco | `inert` + `pointer-events-none` + foco devuelto al empezar la salida (§9.4) |
| e2e en modo estricto encuentra dos diálogos o dos paneles | Diálogos que salen quedan `aria-hidden`; los paneles de pestañas no tienen salida (se desmontan en el acto) |
| `layout` mide en cada render (el salón se relee con cada aviso) | `layout="position"` solo en ≤ 6 bloques del detalle y en las tarjetas de mesa; nada de `layout` en el KDS (re-renderiza cada segundo por `useNow`) |
| `Detail` compartido entre comensal y mesero | ANIM-5 cambia ambos llamadores en el mismo PR y la e2e `e2e/mesas.spec.ts` lo cubre («Agregar Sopa», «Agregar al pedido») |
| KDS en TV/tablet de gama baja | El modo TV no se anima; el interactivo sin `layout`; medir con CPU ×4 antes de activar (ANIM-10) |
| Navegador compartido pisa sesiones de comensal y personal al medir | Perfiles de navegador distintos por rol (medicion.md §4) |

## 15. Decisiones ya tomadas (no reabrir)

1. Librería: Motion con `LazyMotion strict` + `m` + `domMax` cargado de forma síncrona en el provider. No se usa la carga asíncrona de funciones: hasta que llega, los elementos se quedan en su estado `initial` (invisibles).
2. Los `Dialog` de base-ui no se envuelven ni se reescriben; conservan 100 ms. Solo se les quita el zoom con «reducir movimiento» (regla CSS global de ANIM-1).
3. El detalle del plato conserva su diseño de pantalla completa (Stitch «Detalle de Plato – Silpancho»: «hoja a pantalla completa con barra inferior fija», comentario en `menu.tsx:292`); solo se anima como hoja que sube y se puede cerrar arrastrando el asa.
4. Pantallas apiladas: entran desde la derecha 32 px con fundido; el contenido de atrás no se mueve (sin parallax).
5. El KDS no usa `layout` ni `layoutId`; las tarjetas salen hacia la derecha y entran desde la izquierda. El modo TV no se anima.
6. No se usan portales para las pantallas.
7. Los mensajes `role="alert"` no se animan.
8. El escalonado se limita a la lista del menú del comensal.
9. Todas las e2e corren con `reducedMotion: "reduce"`.
10. No hay texto visible nuevo. Los textos `sr-only` de los esqueletos reutilizan exactamente los textos de carga actuales.

## 16. Prohibido

- Animar `height`, `width`, `top`, `left`, `margin`, `padding`, `filter`/`blur`, `box-shadow` o `background-color` (salvo `transition-colors`, §4 principio 2).
- Usar `motion.*` o importar `framer-motion`. Agregar cualquier dependencia distinta de `motion`.
- Envolver, reemplazar o portar los `Dialog` de base-ui; editar `src/components/ui/dialog.tsx`, `sheet.tsx`, `tabs.tsx`, `select.tsx` o `sonner.tsx`.
- Tocar `src/app/admin/`, `src/app/page.tsx` (landing), `src/app/sirvo/`, `src/app/ingresar/`, `src/app/mesero/ajustes/`, `src/app/mesero/instalar/`.
- Cambiar textos visibles, `aria-label`, `data-testid`, colores, tipografía, radios, tamaños táctiles o la lógica de negocio (RPC, estados, validaciones, reintentos, claves de idempotencia).
- Cambiar `key` de listas a algo distinto del `id`; usar índice o `version` como clave.
- Agregar `will-change`, `backdrop-blur` o sombras nuevas.
- Duraciones, curvas o resortes fuera de `src/lib/motion.ts`.
- Deshabilitar botones o retrasar acciones para esperar una animación.

## 17. Puntos «VERIFICAR AL INSTALAR»

| # | Qué | Cómo verificar (comando exacto o paso) | Si falla |
|---|---|---|---|
| V1 | Versión instalada y peer de React 19 | `npm ls motion` y `npm view motion@$(node -p "require('motion/package.json').version") peerDependencies` | Fijar `motion@~15.0.2` |
| V2 | Exports `./react`, `./react-m` presentes | `node -e "require.resolve('motion/react'); require.resolve('motion/react-m'); console.log('ok')"` | Revisar la versión |
| V3 | Tipos: `Variants`, `Transition`, `inert` | `npm run typecheck` tras ANIM-1 y ANIM-2 | Ajustar tipos sin cambiar valores |
| V4 | `ease` acepta un arreglo de 4 números | `npm run typecheck` (el tipo `[number, number, number, number]` debe asignarse a `ease`) | Reportar; no cambiar las curvas |
| V5 | Al terminar la entrada, el `transform` de `Screen`/`Sheet` queda en `none` | DevTools → Elements → seleccionar el `role="dialog"` → Computed → `transform` = `none` y `will-change` ≠ `transform` | Igual es seguro: la barra inferior no es `fixed` (§9.3.2) |
| V6 | Motion ignora `drag` y `layout` con `domAnimation` (solo si se aplica el plan de reducción de §11) | Cambiar a `domAnimation`, `npm run dev`, abrir un plato y arrastrar el asa: no se mueve y no hay errores en consola | Quitar las props `drag*` de `Sheet` |
| V7 | `motion/react-m` se importa en vitest (Node) | `npm test -- tests/motion-components.test.tsx` | Mover esas pruebas a e2e |
| V8 | `npx next analyze --output --snapshot <nombre>` existe en la versión instalada | `npx next analyze --help` | Usar solo `scripts/medir-js.mjs` |
| V9 | El patrón «guardar el valor anterior en estado» de `Pop`/`Flash` pasa el lint | `npm run lint` | Reemplazar por `useEffect` + `useState` como se indica en codigo-base.md §5 |

## 18. Fuera de alcance

Admin, landing, `/ingresar`, ajustes e instalación del mesero, ilustraciones, sonido nuevo, háptica, transiciones entre rutas, trampa de foco y los hallazgos de §8.
