# Pantallas (Stitch → código)

Lista de F0.4: una sola variante vigente por pantalla. Proyecto de Stitch: [Sirvo Restaurant Design System](https://stitch.withgoogle.com/projects/12154211310383777816) (`12154211310383777816`). Los colores de Stitch no se copian: se usan los tokens de §4.6 en `src/app/globals.css` (F0.1).

Estados:

- **Implementada:** la ruta sigue la pantalla de Stitch.
- **Ruta sin pase visual:** la ruta existe, pero aún no se ajustó a Stitch.
- **Pendiente:** todavía no hay código.
- **Sin diseño:** no hay pantalla en Stitch; se construye con los mismos tokens y componentes.

## Comensal (`/m/[token]`)

| Pantalla | ID de Stitch | Implementa | Estado |
| --- | --- | --- | --- |
| Bienvenida Mesa 5 | `2cc03334464f4ea48f46b03458434d91` | `src/app/m/[token]/page.tsx` (vista de bienvenida) | Implementada |
| Menú Digital – Mesa 5 (vigente) | `e1aebb58952944b29fd96b706b8468d3` | `src/app/m/[token]/menu.tsx` (`Menu`) | Implementada |
| Menú Digital – Mesa 5 (descartada: sin botón "Mesero") | `6948889508027542525` | — | No vigente |
| Detalle de Plato – Silpancho | `30d4cdcf25b645f08f1632263523322f` | `src/app/m/[token]/menu.tsx` (`Detail`) | Implementada |
| Revisar Pedido – Mesa 5 | `6d39dd14b155480eb8563fb4a8ccfdf0` | `src/app/m/[token]/cart.tsx` | Implementada |
| Estado del Pedido – Mesa 5 | `c3db0ed829fd492ca3b442c386790ecd` | `src/app/m/[token]/table-status.tsx` | Implementada |
| Tu Cuenta | — | `src/app/m/[token]/account.tsx` | Sin diseño |
| Llamar al mesero (botón) | — (aparece dentro del Menú y del Estado) | `src/app/m/[token]/call-waiter.tsx` | Sin diseño propio |
| QR no válido / sesión no iniciada | — | `src/app/m/[token]/page.tsx`, `layout.tsx` | Sin diseño |
| F0.3: alergia por plato | — | `Detail` en `menu.tsx` | Sin diseño |
| F0.3: "Esperando confirmación del mesero" | — | `cart.tsx` y `table-status.tsx` | Sin diseño |
| F0.3: "Anulado" con motivo | — | `table-status.tsx` | Sin diseño |
| F0.3: celular opcional con consentimiento sin marcar | — | `account.tsx` | Sin diseño |
| F0.3: "Sin conexión" | — | `src/components/offline-banner.tsx` (aún no se usa en el comensal) | Sin diseño |

## Mesero (`/mesero`, `/ingresar`)

| Pantalla | ID de Stitch | Implementa | Estado |
| --- | --- | --- | --- |
| Iniciar Sesión Mesero – La Casona Gourmet | `bf3b1075d0cd42408ffd9365913a87f3` | `src/app/ingresar/page.tsx` | Implementada |
| Cambiar PIN – Primer Ingreso Mesero | `0991f56b8c8c49068536c89163ff1727` | `src/app/ingresar/cambiar-pin/page.tsx` | Implementada |
| App Mesero – Gestión de Mesas y Pedidos | `ed4fb80fccaf45ac97a6ec8950fad836` | `src/app/mesero/page.tsx`, `src/app/mesero/floor.tsx` | Implementada |
| Mesas – App Camarero (vigente) | `2dc210a0d10e42a6b4b1bad4bb0f05f9` | `src/app/mesero/floor.tsx` (`Floor`), `src/lib/floor.ts` | Implementada; conserva los 5 estados y los grupos "Mis mesas / Otras mesas" del plan |
| Mesas – App Camarero (descartadas: misma grilla con un modal encima) | `18377857989215443727`, `10258936688891664562` | — | No vigente |
| Detalle Mesa 5 – App Mesero | `a9efe0d4423e4a03a695422bc9d04689` | `src/app/mesero/floor.tsx` (`TableDetail`) | Implementada; el cobro por ítem vive en "Cobrar" (`payment.tsx`) |
| Pedidos Listos – App Mesero | `aefcdb867f1648c891fa4eb28c9c9dd8` | `src/app/mesero/floor.tsx` | Implementada; sin número de comanda, filtros ni "Entregados recientemente" |
| Historial de Pedidos – App Mesero | `213ba1c0df8648858d7ed1c04b4534e3` | `src/app/mesero/history.tsx` | Implementada; sin propina (F0.2), ticket, buscador ni filtros de fecha |
| Aviso "Mesa N abierta", Devoluciones, "Esperando retiro" | — | — | Sin diseño (F0.3/F0.4) |
| Cabecera "En turno" / "Comenzar turno" y traspaso al cerrar turno | — | `src/app/mesero/shift-control.tsx` | Sin diseño (F0.4); implementada en F5.2 |
| Onboarding "Instala la app" (iPhone y Android) | — | `src/app/mesero/instalar/page.tsx`, `onboarding.tsx` | Sin diseño (F0.4); implementada en F5.1 con "Hacerlo después" y aviso persistente en `/mesero` (`push-reminder.tsx`) |
| Ajustes del mesero ("Activar avisos") | — | `src/app/mesero/ajustes/page.tsx` | Sin diseño; implementada en F5.1 |
| Toast con sonido de avisos en primer plano | — | `src/app/mesero/staff-notifications.tsx` | Sin diseño; implementado en F5.1 |

## KDS (`/kds`)

| Pantalla | ID de Stitch | Implementa | Estado |
| --- | --- | --- | --- |
| KDS Cocina – Pantalla de Pedidos (vigente) | `bb05521738834256909b0299ebe5717e` | `src/app/kds/page.tsx`, `src/app/kds/board.tsx` (`KdsBoard`), `src/lib/kds.ts` | Implementada (F4.2); sin estaciones, impresión, sonido ni historial (no hay datos en el MVP) |
| KDS Cocina (descartada: render incompleto) | `cf1fc65aacc044b891dd8acc40fe2faf` | — | No vigente |
| KDS en tablet de 1024 px y TV de 1920 px | — | `src/app/kds/board.tsx` (tablet en `/kds`; TV en `/kds?modo=tv` con la prop `tv`: sin botones en el DOM, letra ≥28 px con la variante `tv:`, columnas paginadas cada 8 s) | Sin diseño (F0.4); la tablet sigue la pantalla de Stitch a 1024 px y la TV la escala para 1920×1080 |

## Panel del local (`/admin`)

| Pantalla | ID de Stitch | Implementa | Estado |
| --- | --- | --- | --- |
| Menú – Admin Sirvo (vigente) | `547aaab057a24940b0ae9a2e8c3afd53` | `src/app/admin/shell.tsx`, `src/app/admin/catalogo/page.tsx`, `src/app/admin/disponibilidad/page.tsx` | Implementada |
| Menú y Catálogo – Admin Sirvo (descartada: panel "Editar plato" encima de la página) | `c85d6a1ea3484d9796e88a6a35652d73` | — | No vigente |
| Promociones y Descuentos – Admin Sirvo (vigente) | `68e1894f8b14466a9e7239a481a5d925` | — | Pendiente (fuera del MVP) |
| Promociones – Admin Sirvo (descartada: métricas inventadas) | `320f0ab2256c4aedb588d186ace7c19f` | — | No vigente |
| Personal (alta con PIN, reseteo, bloqueo) | — | `src/app/admin/personal/page.tsx` | Sin diseño |
| Mesas y zonas (con impresión de QR) | — | `src/app/admin/mesas/page.tsx`, `src/app/admin/mesas/imprimir/page.tsx` | Sin diseño |
| Ajustes del local | — | `src/app/admin/ajustes/page.tsx` | Sin diseño |
| Aceptación de términos | — | `src/app/admin/terminos/page.tsx` | Sin diseño |
| Ingreso y cambio de clave del dueño | — | `src/app/admin/ingresar/page.tsx`, `src/app/admin/cambiar-clave/page.tsx` | Sin diseño |
| Reporte básico | — | `src/app/admin/reporte/page.tsx` | Sin diseño |

Las páginas sin diseño de `/admin` usan el marco de `AdminShell` y los estilos de `src/app/admin/styles.ts`.

## Panel de Sirvo (`/sirvo`)

| Pantalla | ID de Stitch | Implementa | Estado |
| --- | --- | --- | --- |
| Clientes – Backoffice Sirvo (vigente) | `61e3880d05f34bd5be51129220b22bbd` | `src/app/sirvo/page.tsx`, `src/app/sirvo/workspace.tsx` | Implementada |
| Clientes – Backoffice Sirvo (descartada: acciones masivas y WhatsApp) | `e4cdac3ce0524aceb5489289b2f5bc83` | — | No vigente |

## Recursos

| Recurso | ID de Stitch | Uso |
| --- | --- | --- |
| Foto de ejemplo del Silpancho Cochabambino | `ba00d978060d462a8d1d177fa295a83c` | Solo referencia del diseño; la app usa las fotos que sube cada local |
