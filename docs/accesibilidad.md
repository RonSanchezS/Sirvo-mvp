# Accesibilidad del MVP (F7.3 · SCRUM-41)

Informe de la revisión de accesibilidad del MVP de Sirvo. Cubre la prueba automática con axe, el zoom al 200 % y el recorrido manual del flujo del comensal con lector de pantalla.

| Criterio | Cómo se verifica | Estado |
|---|---|---|
| CA-01: 0 violaciones `serious` o `critical` en las rutas principales | `e2e/accesibilidad.spec.ts` (CI) | Pendiente de la corrida de CI del PR |
| CA-02: zoom al 200 % sin bloqueo y con las acciones usables | Mismo spec: meta viewport en cada ruta y reflujo a 320 px | Pendiente de la corrida de CI del PR |
| CA-03: flujo del comensal con VoiceOver o TalkBack | Guion manual de la sección 5 | Pendiente: lo ejecuta una persona |
| CA-04: informe con entorno, rutas, herramienta, resultados y defectos | Este documento | Hecho |

## 1. Entorno

- Aplicación: `npm run build && npm run start` contra la Supabase local (`npm run supabase:start` y `npm run db:reset`), como el resto de las pruebas E2E.
- Navegador: Chromium de Playwright `@playwright/test@^1.65.2`, proyecto `mobile` (Pixel 7, 412 × 915). El KDS se mide en 1024 × 768 y en 1920 × 1080 (TV). `/sirvo` se mide en 1280 × 800.
- Motor: `@axe-core/playwright@~4.14.1` (axe-core 4.14.1).
- Datos: cada prueba crea su propio local con suscripción activa, personal de cada rol (dueño con correo, mesero y cocina con PIN, un mesero con PIN temporal y un dueño que aún no aceptó los términos), catálogo con porciones, extras, ingredientes y alérgenos, tres mesas (una con saldo, un plato listo y un llamado; otra con un pedido en cocina; otra libre) y un operador de Sirvo.
- Lector de pantalla (manual): VoiceOver en iOS 17 o superior con Safari, o TalkBack 14 o superior con Chrome en Android. Ver la sección 5.

## 2. Rutas cubiertas

Inventario tomado de `src/app` y `docs/pantallas.md`. Cada fila es un análisis de axe más la comprobación del meta viewport.

| Superficie | Ruta y estado | axe | Reflujo 320 px |
|---|---|---|---|
| Pública | `/` | Sí | — |
| Pública | `/m/[token]` con token inexistente ("QR no válido") | Sí | — |
| Comensal | `/m/[token]` bienvenida | Sí | Sí: "Ver menú" |
| Comensal | `/m/[token]` menú (pestañas de categorías, platos) | Sí | Sí: "Agregar Sopa", "Llamar al mesero", "Pedido de la mesa" |
| Comensal | Detalle del plato (porciones, quitar ingredientes, extras, alergias, notas) | Sí | Sí: "Agregar al pedido" |
| Comensal | Carrito | Sí | Sí: "Enviar pedido" |
| Comensal | Pedido de la mesa | Sí | Sí: "Pedir la cuenta" |
| Comensal | Tu cuenta (detalle, cómo pagar, datos fiscales) | Sí | Sí: "Cerrar" |
| Personal | `/ingresar` (con código del local) y con error de ingreso | Sí | Sí: "Ingresar" |
| Personal | `/ingresar/cambiar-pin` | Sí | — |
| Personal | `/admin/ingresar` | Sí | — |
| Mesero | `/mesero` pestañas Mesas, Listos e Historial | Sí | Sí (Mesas): pestaña y tarjeta de mesa |
| Mesero | Detalle de mesa | Sí | Sí: "Cobrar", "Agregar pedido" |
| Mesero | Diálogo de cobro | Sí (solo el diálogo) | Sí: "Registrar pago" |
| Mesero | `/mesero/ajustes`, `/mesero/instalar` | Sí | — |
| Cocina | `/kds` (tablet) | Sí | No aplica (ver 4.3) |
| Cocina | `/kds?modo=tv` | Sí | No aplica |
| Dueño | `/admin` (con aviso de suscripción si corresponde) | Sí | Sí: enlaces "Catálogo" y "Reporte" |
| Dueño | `/admin/ajustes`, `/admin/personal`, `/admin/mesas`, `/admin/mesas/imprimir`, `/admin/catalogo`, `/admin/disponibilidad` | Sí | — |
| Dueño | `/admin/reporte` (con ventas del día) | Sí | Sí: "Ver reporte" |
| Dueño | `/admin/terminos`, `/admin/cambiar-clave` | Sí | — |
| Sirvo | `/sirvo` y diálogo "Nuevo cliente" | Sí | — |

Fuera de alcance: `/privacidad` (el enlace existe en la bienvenida, pero la página todavía no; ver 6), las rutas `/api/*` y los estados que dependen de tiempo real o de fallos de red (banner "Sin conexión").

## 3. Método

### 3.1 axe (CA-01)

- Etiquetas: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. Las reglas `best-practice` (landmarks, `region`, `page-has-heading-one`, `heading-order`) no forman parte del criterio.
- Antes de cada análisis se espera a que terminen las animaciones finitas y las fuentes, para no medir contraste a mitad de una apertura.
- La prueba falla si hay alguna violación `serious` o `critical` y muestra regla, ayuda y selectores. Las `moderate` y `minor` se imprimen en la salida de CI con el formato `[a11y] ruta: regla (impacto) ×n`.
- Con un diálogo modal de Base UI abierto (cobro), el análisis se limita al diálogo. Base UI marca el resto de la página con `aria-hidden` y atrapa el foco mientras el diálogo está abierto; axe lo reportaría como `aria-hidden-focus` aunque ese contenido no se alcanza ni con teclado ni con lector.
- Se usa `expect.soft`: una corrida informa todas las rutas con problemas, no solo la primera.

### 3.2 Zoom al 200 % (CA-02)

- En cada ruta, `meta[name=viewport]` existe, no tiene `user-scalable=no` ni `user-scalable=0` y, si trae `maximum-scale`, vale 2 o más. La app no define `viewport` propio: Next.js emite `width=device-width, initial-scale=1`.
- Reflujo: el viewport pasa a 320 × 360 px CSS, que equivale a una ventana de 640 × 720 al 200 % y es el ancho de referencia de WCAG 1.4.10. Se exige que ni la página ni ningún `role="dialog"` tengan scroll horizontal y que cada acción principal, tras desplazarse hasta ella, quede dentro de la pantalla.

### 3.3 Revisión estática del código

Se revisaron los componentes de `src/app` y `src/components` buscando: botones de solo icono sin nombre, etiquetas de formularios, contraste de los tokens de `globals.css`, texto blanco fuera de `brand-strong`, encabezados y landmarks, nombre de los diálogos y manejo del foco, errores anunciados con `role="alert"`, tamaño de los objetivos táctiles y `lang="es"`.

Contraste de los tokens (calculado):

| Texto / fondo | Relación | Uso |
|---|---|---|
| `ink` / `bg` | 16,4:1 | Texto general |
| `ink-muted` / `bg` | 5,86:1 | Texto secundario |
| `ink-muted` / `border` | 4,60:1 | Texto secundario sobre gris |
| `brand-strong` / `surface` | 5,97:1 | Texto rojo chico, enlaces |
| `brand-strong` / `brand` al 10 % | 5,20:1 | Etiqueta "Obligatorio" |
| `surface` / `brand-strong` | 5,97:1 | Botones primarios |
| `surface` / `brand-strong` con `surface/15` | 4,59:1 | "Resumen" en la barra del carrito |
| `brand` / `surface` | 4,47:1 | Solo precios de 24 px en negrita (texto grande, mínimo 3:1) |

## 4. Hallazgos

### 4.1 Corregidos en este ticket

| # | Pantalla | Hallazgo | Impacto | Corrección |
|---|---|---|---|---|
| 1 | Menú del comensal | La lista de platos era un `<ul role="tabpanel">`: al perder el rol de lista, sus `<li>` quedaban sin lista (regla axe `listitem`) | Serious | El panel es un `<div role="tabpanel">` que contiene el `<ul>` |
| 2 | Detalle del plato y carrito | La cantidad era `<span aria-label="Cantidad">`: los lectores ignoran `aria-label` en un `span` sin rol y leían solo el número | Moderado (axe lo deja en revisión) | Texto oculto "Cantidad:" antes del número |
| 3 | Detalle del plato | El bloque "Contiene:" tenía `aria-label` en un `div` sin rol | Moderado | `role="group"` con su nombre |
| 4 | Diálogos propios (detalle del plato, carrito, pedido de la mesa, cuenta, detalle de mesa y pedido del mesero) | Al abrirse, el foco se quedaba en el botón de la pantalla de atrás | Moderado (lector y teclado) | El foco entra al botón de volver o cerrar del diálogo |
| 5 | Menú del comensal | La foto de cada plato repetía el nombre del plato que está al lado | Menor | `alt=""` en la miniatura (la foto grande del detalle conserva el nombre) |
| 6 | KDS | Sin encabezado de nivel 1 | Menor (best practice) | "Sirvo" pasa a ser el `h1` |

### 4.2 Verificado sin cambios

- `<html lang="es">` en el layout raíz.
- Botones de solo icono con `aria-label` (volver, cerrar, más, menos, quitar, mostrar PIN, agregar plato) e iconos decorativos con `aria-hidden`.
- Errores con `role="alert"` y avisos con `role="status"` en ingreso, comensal, mesero, KDS y panel.
- Diálogos con nombre: `aria-label` en los propios y `DialogTitle` en los de Base UI.
- Estados con texto además de color (`StateBadge`, tarjetas de mesa, KDS).
- Pestañas con `role="tab"`, `aria-selected` y `aria-controls`. Cuando el panel no está montado, la pestaña tiene `aria-selected="false"`, caso que axe acepta.
- Texto blanco solo sobre `brand-strong`, `ink` o el gris de deshabilitado.

### 4.3 Pendientes conocidos (no bloquean CA-01)

| # | Hallazgo | Por qué no se corrigió aquí |
|---|---|---|
| P1 | Los diálogos propios no cierran con Escape, no devuelven el foco al cerrar y no vuelven inerte el fondo (solo `aria-modal="true"`). | Requiere migrarlos al `Dialog` de Base UI o agregar un manejador común; es un cambio de comportamiento fuera de los defectos encontrados por axe |
| P2 | El KDS no tiene reflujo por debajo de 1024 px (`min-w-[1024px]`). | Es una decisión de diseño (tablet horizontal o TV). Ver pregunta 2 |
| P3 | Varios objetivos táctiles miden menos de los 48 px de la convención 4.5: botones "volver" de 44 px y botones `outline` del panel de 32 px. | WCAG 2.1 AA no exige tamaño (2.5.5 es AAA); WCAG 2.2 AA pide 24 px y se cumple. Cambiarlos es un rediseño |
| P4 | El enlace "aviso de privacidad" de la bienvenida apunta a `/privacidad`, que no existe. | Falta el contenido legal. Ver pregunta 3 |
| P5 | Los estados "Cargando…" no se anuncian (`role="status"`) y quedan fuera de un landmark. | Menor; no lo detecta axe con WCAG A/AA |
| P6 | Los enlaces de `/admin` no están dentro de un `<nav>`. | Best practice |
| P7 | A 320 px, la barra flotante "Ver pedido" puede recortar "Resumen" (`whitespace-nowrap`); el botón sigue completo y alcanzable. | Ajuste visual, no bloquea |
| P8 | Las tarjetas QR de `/admin/mesas/imprimir` son SVG sin texto alternativo; el número de mesa va debajo como texto. | Material impreso; el texto visible ya identifica la mesa |

## 5. Prueba manual con lector de pantalla (CA-03)

### 5.1 Preparación

1. Levantar la app con datos demo (`npm run db:reset`) o usar el entorno dev. Tener una mesa con su QR o su URL `/m/<token>`, un plato con dos porciones, un extra, un ingrediente que se pueda quitar y un alérgeno.
2. iPhone: Ajustes → Accesibilidad → VoiceOver → activar. Gestos: deslizar a la derecha o izquierda para moverse, doble toque para activar, rotor con dos dedos para encabezados.
3. Android: Ajustes → Accesibilidad → TalkBack → activar. Gestos equivalentes: deslizar para moverse, doble toque para activar.
4. Abrir la URL de la mesa en Safari (iOS) o Chrome (Android). Anotar dispositivo, versión del sistema, navegador y lector en la tabla 5.3.

### 5.2 Guion

| Paso | Acción | Resultado esperado |
|---|---|---|
| 1 | Abrir la URL de la mesa | Se anuncia el nombre del local (encabezado), "Mesa N", "¡Bienvenido!" y el botón "Ver menú" |
| 2 | Activar "Ver menú" | Se anuncia el menú: nombre del local, "Llamar al mesero", la lista de pestañas "Categorías" con la seleccionada |
| 3 | Cambiar de categoría con las pestañas | La pestaña nueva se anuncia como seleccionada y la lista de platos cambia |
| 4 | Recorrer un plato | Se anuncian el nombre (encabezado), "desde Bs …" y el botón "Agregar <plato>" |
| 5 | Activar "Agregar <plato>" | Se abre el detalle; el foco cae en "Volver al menú"; se anuncian nombre, precio, descripción y "Contiene: …" |
| 6 | Elegir una porción | El grupo "Tamaño de porción, Obligatorio" anuncia cada opción como botón de opción con su precio y su estado |
| 7 | Quitar un ingrediente y marcar un extra | Las casillas "Sin <ingrediente>" y "<extra>" anuncian su estado al cambiar |
| 8 | Marcar un alérgeno y escribir en "Cuéntanos más sobre tu alergia" | La casilla anuncia el estado; el campo tiene nombre; el contador se anuncia |
| 9 | Subir la cantidad con "Más" | Se anuncia "Cantidad: 2" |
| 10 | Activar "Agregar al pedido · Bs …" sin porción (si hay más de una) | Se anuncia el error |
| 11 | Elegir porción y activar "Agregar al pedido · Bs …" | Vuelve al menú y se anuncia "2 × <plato> agregado al carrito." |
| 12 | Activar "Ver pedido (2) …" | Se abre "Tu pedido"; el foco cae en "Volver al menú"; se anuncian ítems, "Cantidad: 2", "Quitar <plato>", el total y "Enviar pedido" |
| 13 | Activar "Enviar pedido" | Se anuncia "¡Enviado a cocina!" o "Esperando confirmación del mesero" |
| 14 | Volver y activar "Pedido de la mesa" | Se anuncian los pedidos con el estado de cada plato en texto |
| 15 | Activar "Llamar al mesero" | El botón pasa a "Mesero avisado" |
| 16 | Activar "Pedir la cuenta" | Se abre "Tu cuenta"; se anuncian detalle, total, pagado, saldo, el QR de cobro con su texto alternativo y el formulario de datos fiscales con sus etiquetas |
| 17 | Activar "Cerrar" | Vuelve a la pantalla anterior |
| 18 | Repetir con el texto del sistema al 200 % (iOS: Tamaño del texto; Android: Tamaño de fuente y Zoom de pantalla) | El contenido no se corta y todas las acciones siguen visibles |

### 5.3 Resultados (completar)

| Campo | Valor |
|---|---|
| Fecha | |
| Persona que prueba | |
| Dispositivo y sistema | |
| Navegador | |
| Lector de pantalla y versión | |
| Entorno y URL de la mesa | |

| Paso | ¿Se completó? (Sí/No) | Lo que anunció el lector | Defecto (gravedad: bloqueante, serio, menor) |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | | | |
| 10 | | | |
| 11 | | | |
| 12 | | | |
| 13 | | | |
| 14 | | | |
| 15 | | | |
| 16 | | | |
| 17 | | | |
| 18 | | | |

Resultado global del flujo (completado / completado con defectos / bloqueado):

## 6. Preguntas abiertas para producto

1. ¿La lista de rutas de la sección 2 es la lista cerrada de "todas las rutas"? ¿Se exige VoiceOver, TalkBack o ambos para cerrar CA-03?
2. ¿El KDS debe funcionar también en pantallas angostas o con zoom, o se acepta que es solo para tablet horizontal y TV?
3. ¿Quién provee el texto de `/privacidad`? Mientras no exista, el enlace de la bienvenida lleva a una página 404.
4. ¿Se migran los diálogos propios al `Dialog` de Base UI para tener Escape, foco devuelto y fondo inerte (P1)?

## 7. Evidencia de CI

| Corrida | Commit | Resultado axe | Resultado zoom | Salida `[a11y]` (moderate/minor) |
|---|---|---|---|---|
| PR de SCRUM-41 | (completar con el SHA del PR) | Pendiente | Pendiente | Pendiente |

La corrida se ve en GitHub Actions, workflow `CI`, paso "Run end-to-end tests", archivo `e2e/accesibilidad.spec.ts`.
