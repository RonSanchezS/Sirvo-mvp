<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Sirvo — Guía para agentes

Contexto para agentes de código (Claude Code, Codex, Cursor, etc.). `CLAUDE.md` importa este archivo; edita solo este.

## Qué es Sirvo

SaaS para restaurantes en **Bolivia**: menú digital por QR/NFC en la mesa, pedido sin cuenta ni descarga de app, enrutado a cocina y al mesero en tiempo real.

Superficies del MVP (todas diseñadas en Stitch):

| Superficie | Usuario | Dispositivo | Pantallas en Stitch |
|---|---|---|---|
| **Menú del comensal** | Cliente en la mesa (escanea QR) | Móvil 390×844 | Bienvenida Mesa 5, Menú Digital, Detalle de Plato (Silpancho), Revisar Pedido, Estado del Pedido |
| **App Mesero** | Mesero / camarero | Móvil | Iniciar Sesión (PIN), Cambiar PIN – Primer Ingreso, Mesas, Detalle Mesa (aprobación QR), Pedidos Listos, Historial de Pedidos |
| **KDS Cocina** | Cocina | Desktop/tablet 1280 | KDS Cocina – Pantalla de Pedidos |
| **Admin Sirvo** | Dueño / administrador | Desktop 1280 | Menú y Catálogo, Promociones y Descuentos |
| **Landing page** | Restaurantes prospecto | Desktop + móvil | Sirvo – Menú QR y Sistema de Cocina para Restaurantes en Bolivia |

Flujo central: comensal escanea QR → ve menú de su mesa → arma pedido → el mesero aprueba el pedido QR → cocina lo ve en el KDS → mesero recibe "pedido listo" → comensal ve el estado.

## Plan de implementación

El plan detallado del MVP está en [docs/plan-implementacion.md](docs/plan-implementacion.md). Antes de empezar un ticket `F<fase>.<n>`, lee las secciones 0, 2 y 4 del plan y la tarea con ese mismo ID. Si algo no está definido en el plan, pregunta en vez de inventarlo. Las decisiones nuevas van en [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md).

Para llegar a producción (integración de ramas pendientes, huecos, entornos, verificación y piloto) sigue [docs/plan-produccion.md](docs/plan-produccion.md): tickets `P<fase>.<n>`, con sus reglas en la sección 0.

## Diseño (Stitch)

- **App (comensal, mesero, KDS, admin):** https://stitch.withgoogle.com/projects/12154211310383777816 — "Sirvo Restaurant Design System". Guía completa: [docs/design/app-design-system.md](docs/design/app-design-system.md)
- **Landing page:** https://stitch.withgoogle.com/projects/7639297713710216531 — "Sirvo Restaurant SaaS Landing Page". Guía completa: [docs/design/landing-design-system.md](docs/design/landing-design-system.md)

Si tienes el MCP de Stitch, usa `list_screens` / `get_screen` con esos IDs para bajar el HTML y capturas de cada pantalla antes de implementarla. Implementa fiel a la pantalla; no inventes layout.

Son **dos sistemas visuales distintos**: no mezcles tokens entre la app y la landing.

### Resumen — App (Sirvo Dine-In System)

- **Colores de marca** (usa estos hex de la prosa; los tokens Material del frontmatter son derivados):
  - Primario Tomato Red `#D93F2B` (pressed `#B83220`) — solo CTAs transaccionales ("Pedir", "Agregar al pedido", "Confirmar"), llamar mesero, tab activa.
  - Secundario Warm Gold `#F2B134` — badges ("Sugerencia del chef", "Promo"), ratings.
  - Éxito Fresh Emerald `#2E7D32` — vegano/sin gluten, confirmaciones.
  - Fondo `#FFF8F0`, superficies `#FFFFFF`/`#FFFDF9`, bordes `#EADCCF`.
  - Texto `#2B2B2B`, secundario `#6B6560`, deshabilitado `#9E9892`.
- **Tipografía:** solo Inter (+ fallbacks de sistema). Precios con estilos `price-*`.
- **Forma:** base 8px, cards/sheets 16px, chips/steppers pill. Bottom sheets con esquinas superiores 20px.
- **Profundidad:** bordes 1px antes que sombras; sombras muy suaves solo en cards con imagen, headers y barras flotantes.
- **Layout:** mobile-first 390×844; táctil mínimo 48×48 (steppers 44×44); header sticky 56px con badge `Mesa 4 • El Fogón`; rail de categorías 44px; bandeja inferior "Ver pedido" sobre `env(safe-area-inset-bottom)`. Tablet: 2 columnas, max-width 720px.
- **Rendimiento:** pensado para 3G/4G: sin blurs pesados ni imágenes decorativas, SVG para iconos, imágenes lazy-load con placeholder crema.

### Resumen — Landing (Warm Culinary Hospitality)

- Fondo crema `#FDF6EB`, texto y secciones invertidas Deep Plum `#4C102F`, primario `#B5461B` (hover `#CE5626`), acento `#E2832A`, en vivo `#1E7A3C`.
- Titulares y precios en **Epilogue 600**; cuerpo en **Inter**.
- Cards radio 20px, botones y chips pill, sombras cálidas teñidas de plum.

## Reglas de contenido (obligatorias)

- **Idioma:** español latinoamericano neutro orientado a Bolivia, con **tuteo** ("Pide", "Agrega", "Elige", "Ver pedido", "Llamar al mozo"). **Prohibido el voseo** ("pedí", "agregá").
- **Moneda:** `Bs` + espacio + decimales con coma, siempre con centavos: `Bs 25,50`, `Bs 40,00`, modificadores `+Bs 5,00`. Nunca punto decimal.
- **Accesibilidad:** WCAG AA mínimo. Los estados (en vivo, en cocina, listo) nunca solo por color: siempre icono + texto.
- **Sin fricción para el comensal:** sin registro, sin login, sin descarga. La mesa se identifica por el QR/NFC.
- Datos de ejemplo de los diseños: restaurantes "La Casona Gourmet" / "El Fogón", plato "Silpancho Cochabambino", "Mesa 5".

## Estado del repositorio

- Stack: Node.js 24, npm 11, Next.js App Router, React, TypeScript, Tailwind CSS y shadcn/ui.
- Rutas en `src/app`, componentes base en `src/components/ui` y guías de diseño en `docs/design`.
- Comandos: `npm ci`, `npm run dev`, `npm run lint`, `npm run typecheck` y `npm run build`.
- Commits: Conventional Commits con la referencia del ticket cuando corresponda.
