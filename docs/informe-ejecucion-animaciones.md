# Informe de ejecución del plan de animaciones

Fecha: 2026-12-09. Ejecutado por un orquestador Opus con subagentes. Nada se mergeó a `main`.

## Estado

ANIM-1 a ANIM-9 hechos y empujados como cadena de ramas (cada una parte de la anterior). ANIM-10 (KDS) y ANIM-11 (cierre) **no se hicieron**: exigen aprobar en staging lo anterior.

| Ticket | Rama | Modelo | lint / typecheck / test / build |
|---|---|---|---|
| ANIM-1 | `feature/ANIM-1-base-motion` | sonnet | ok / ok / ok / ok |
| ANIM-2 | `feature/ANIM-2-primitivas` | opus | ok / ok / ok / n.a. |
| ANIM-3 | `feature/ANIM-3-carga-comensal` | sonnet | ok / ok / ok / ok |
| ANIM-4 | `feature/ANIM-4-pantallas-comensal` | sonnet | ok / ok / ok / ok |
| ANIM-5 | `feature/ANIM-5-hoja-plato` | sonnet | ok / ok / ok / ok |
| ANIM-6 | `feature/ANIM-6-retroalimentacion-comensal` | sonnet | ok / ok / ok / ok |
| ANIM-7 | `feature/ANIM-7-carga-mesero` | haiku | ok / ok / ok / no ejecutado |
| ANIM-8 | `feature/ANIM-8-pestanas-pantallas-mesero` | sonnet | ok / ok / ok / no ejecutado |
| ANIM-9 | `feature/ANIM-9-tiempo-real-mesero` | sonnet | ok / ok / ok / ok |

Enlaces para abrir los PR: `https://github.com/RonSanchezS/Sirvo-mvp/pull/new/<rama>`. Al abrirlos, **cambia la base a la rama del ticket anterior** (ANIM-1 contra `feature/animaciones-plan`), o el diff mostrará todo acumulado.

## Decisión pendiente tuya: peso de JS

Ruta `/m/<token>`, mediana de 3 corridas:

| Rama | kB | Cambio |
|---|---|---|
| plan (sin Motion) | 239,8 | — |
| ANIM-1 | 285,6 | +45,8 |
| ANIM-3 | 294,1 | +8,5 |
| ANIM-6 | 298,5 | acumulado **+58,7** |
| ANIM-3 con `domAnimation` (prueba local) | 277,9 | +38,1 |

El límite del plan es +35 kB. Se pasa, y cambiar a `domAnimation` tampoco alcanza (+38,1) y pierde arrastre y `layout`. Opciones: aceptar `domMax`, pasar a `domAnimation`, o subir el límite. El cambio es una línea en `src/components/motion/provider.tsx`. Queda anotado en `docs/decisiones-tecnicas.md` (rama ANIM-3). El mensaje del commit de ANIM-1 dice 228,7 kB y está mal (real: 285,6). Peso del mesero: no medido.

## Sin ejecutar

- `npm run e2e` (incluida la nueva `e2e/comensal.spec.ts`) y `npm run test:db`: no hay Docker.
- Verificación visual: 390×844, CPU ×4, reducir movimiento, `layout-shift`, lector de pantalla, recorrido en staging.
- V5 (transform en `none` tras la entrada) y V6.
- ANIM-10 y ANIM-11.

## Correcciones hechas al plan

Foco devuelto dos veces (ANIM-2); `fixed` anidado en ANIM-8; test «Más» del carrito con `exact: true`; nombre accesible de la barra «Ver pedido»; espacio fuera del `Pop` en «Listos (n)»; `relative` en el aviso del carrito.

## Riesgos

- Foco y arrastre validados solo por lectura, sin e2e.
- Tarjetas de mesa con `layoutId` podrían viajar de forma inesperada al volver a la pestaña Mesas.
- El último llamado de «Llamados» no anima su salida.
- En C17, una foto rota se ve igual que hoy.

## Pendiente para ti al volver

1. Decidir el peso (arriba).
2. Abrir y revisar los PR en cadena y mergearlos en orden, si procede.
3. Verificar visualmente en un despliegue de staging antes de ANIM-10 y ANIM-11.
