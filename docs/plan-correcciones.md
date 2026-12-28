# Sirvo · Plan de corrección de la revisión funcional

**Fecha:** 26 de diciembre de 2026
**Origen:** revisión funcional del 25 de diciembre sobre `main` `891cdb7` (11 fallos y 2 riesgos, confirmados leyendo el código).
**Rama:** `fix/revision-funcional`. Rigen las reglas de la sección 0 de [plan-produccion.md](plan-produccion.md).

Tres bloques sin archivos en común, para hacerlos en paralelo. Cada uno lleva su migración nueva y su prueba pgTAP.

## Reglas comunes

- No se edita ninguna migración existente. Una función se reemplaza partiendo de su **última** versión.
- Si cambia la firma de una función, se borra la anterior (sin sobrecargas), el parámetro nuevo es opcional y se repiten `revoke` y `grant`: una app abierta con la versión vieja debe seguir funcionando.
- Códigos de error nuevos: `cart_changed` y `refund_pending` (`src/lib/errors.ts`).

## C1 · Caja y mesero

Archivos: `src/app/mesero/*`, `src/lib/split.ts`, migración `20261226100000_refunds_and_release.sql`, prueba `370`.

| Caso | Corrección |
|---|---|
| 01 Pago tras cancelar | Mientras se registra un pago o una devolución, el diálogo no se cierra (Cancelar, Escape ni fondo). Si se agotan los reintentos, el mensaje dice que no sabemos si se registró y que reintentar no cobra dos veces. |
| 02 Reparto reiniciado | Las partes que faltan se guardan por sesión de mesa en `sessionStorage`. El monto se calcula siempre con el saldo actual. |
| 04 Rechazo por alérgeno | `register_refund` y el diálogo aceptan también platos `rechazado`. El tope sigue siendo el saldo a favor. Amplía D14. |
| 05 Liberar con deuda | `release_table` recalcula el saldo después de anular. Si es negativo falla con `refund_pending` y no cambia nada. |
| 11 Comanda descartada | No se puede salir mientras se envía. Tras un envío incierto, los textos no afirman que el pedido no salió. |

## C2 · Comensal

Archivos: `src/app/m/[token]/*`, `src/lib/join.ts`, `src/lib/cart.ts`, `src/lib/menu.ts`, migración `20261226110000_cart_snapshot_and_continue.sql`, prueba `380`.

| Caso | Corrección |
|---|---|
| 03 Total distinto | `submit_order` recibe lo que se ve en pantalla (`p_expected`: id, cantidad y precio). Si no coincide con el carrito falla con `cart_changed`; la app recarga el carrito y pide confirmar de nuevo. |
| 06 Instrucciones perdidas | `cart_items` guarda nombres de ingredientes retirados y extras con precio al reservar. `submit_order` y el carrito usan esa copia. |
| 07 Seguir pidiendo | `join_table` recibe opcionalmente la sesión que se cerró (`p_continue`) y abre en la última mesa de esa sesión. Solo vale para el dispositivo que estuvo en ella y durante 12 horas. Sobrevive a recargar la pestaña; escanear un QR manda de nuevo. |
| 08 Número de mesa | `join_table` devuelve `table_id` y el menú lo compara desde la primera lectura. |

## C3 · Administración

Archivos: `src/app/sirvo/*`, `src/app/admin/catalogo/*`, `src/app/admin/personal/*`, `src/lib/staff-management.ts`, migración `20261226120000_payment_coverage_and_staff_ban.sql`, prueba `390`.

| Caso | Corrección |
|---|---|
| 09 Pago histórico | El cobro se registra siempre. La suscripción pasa a `active` solo si el periodo cubre hoy; si no, conserva su estado y la app lo dice. |
| 10 Contraseña temporal | El diálogo no se cierra mientras se crea el cliente. |
| Alérgenos | Si falla una lectura del catálogo, se muestra el error y no se puede editar. |
| Baja de personal | `staff_deactivate` es repetible y el botón sigue visible mientras el bloqueo haya fallado. |

## Fuera de alcance

- Reemitir la contraseña del dueño desde la app: ya es un pendiente conocido (runbook, sección 9).

## Hecho cuando

1. Pasan `npm run lint`, `npm run typecheck`, `npm run test` y `npm run build`.
2. El CI del PR está en verde (pgTAP y E2E).
3. Los casos se repiten en staging después de aplicar las tres migraciones en development. Las migraciones van **antes** que la app: la app nueva llama a parámetros que la base vieja no conoce.
