# Plan: estado «Por recoger» de la mesa

Cuando los clientes se van, la mesa queda sucia. Hoy pasa directo a **Libre** y nadie sabe que falta recogerla. Este plan agrega el estado **Por recoger** entre el cierre de la cuenta y **Libre**.

```
Libre → Abierta / Por confirmar / Con saldo… → (pago completo o «Liberar mesa») → Por recoger → «Mesa recogida» → Libre
```

## Decisiones

| Tema | Decisión | Motivo |
|---|---|---|
| Cuándo se marca | Al cerrarse la sesión, por cualquier camino, y en la mesa de origen de un traslado | La app no sabe cuándo se levanta el cliente; el cierre de la cuenta es la señal más cercana |
| Mesas sin consumo | Si la sesión no tuvo ningún plato pedido, la mesa vuelve directo a Libre | Una mesa abierta por error o un QR escaneado sin pedir no deja nada que recoger |
| Quién la recoge | Mesero, encargado o dueño (los de `canOperate`), cualquier mesa del local | Son quienes ya liberan mesas |
| Escanear el QR de una mesa por recoger | Se permite, como hoy | No se frena al comensal. La marca se conserva: el detalle sigue ofreciendo «Mesa recogida» |
| Abrir a mano una mesa por recoger | Se permite, como acción secundaria | En hora punta puede hacer falta |
| Trasladar a una mesa por recoger | No se ofrece en la lista | No se sienta a nadie en una mesa sucia |
| Con sesión abierta | En la grilla manda el estado de la sesión | Llamados, pedidos y saldo son más urgentes |
| Aviso push | No | El salón ya se actualiza en vivo; se agrega si el piloto lo pide |

## Contrato (lo comparten base y pantalla)

- Columna `public.tables.needs_clearing_since timestamptz null`: `null` = no hay nada que recoger.
- RPC `public.clear_table(p_table uuid) returns jsonb` → `{"table_id": uuid, "changed": boolean}`. Errores: `not_found`, `forbidden` (los de `private.require_role`). Repetirla devuelve `changed: false`, sin otra fila de auditoría.
- Estado en la pantalla: clave `por_recoger`, texto «Por recoger», botón «Mesa recogida».

## R1 · Base de datos

Archivos: `supabase/migrations/20261227100000_table_clearing.sql`, `supabase/tests/database/400-table-clearing.test.sql`.

1. Agregar la columna. No se rellena: las mesas actuales siguen en Libre.
2. Trigger en `table_sessions`, `after update of status, table_id`:
   - `open → closed`: marca la mesa si la sesión tiene alguna fila en `order_items` (también anuladas).
   - cambio de `table_id`: marca la mesa **anterior** con la misma condición.
   - No redefinir `try_close_session`, `release_table` ni `transfer_session`: el trigger cubre todos los caminos.
3. `clear_table`: bloquea la fila, valida el rol, pone `null`, audita (`clear_table`, entidad `table`) y avisa a `local:<id>:floor`. Mismo estilo, `revoke` y `grant` que `release_table`.
4. El cliente no puede escribir la columna directamente, tampoco el dueño (revisar los permisos por columna). El personal del local sí la lee.
5. Pruebas pgTAP: pago completo, liberar con y sin platos, traslado con y sin platos, sesión nueva que conserva la marca, recoger, repetir, roles, otro local, auditoría y permiso de columna.

## R2 · Pantalla del mesero

Archivos: `src/lib/floor.ts`, `src/app/mesero/floor.tsx`, `tests/floor.test.ts`, `e2e/cobro.spec.ts`, `e2e/entregar.spec.ts` y otros e2e que esperen «Libre» tras un cierre con platos.

1. `FloorTable` incluye `needs_clearing_since`; sin sesión y con marca, el estado es `por_recoger`.
2. Grilla y leyenda: icono y texto propios, y el tiempo que lleva esperando. Visible, pero menos urgente que un llamado.
3. Detalle: «Mesa recogida» como acción principal y «Abrir mesa» como secundaria. Con sesión abierta y marca pendiente, «Mesa recogida» aparece como secundaria.
4. Traslado: ofrecer solo mesas en `libre`.
5. Al cerrarse la mesa que se está viendo, el aviso dice que falta recogerla si corresponde.
6. Pruebas de `tableStatus` y e2e: cobrar → Por recoger → Mesa recogida → Libre.

## R3 · Revisión independiente

Otro agente, sin participar en R1 ni R2, revisa bloqueos y carreras, permisos, contrato y e2e afectados.

## Aceptación

- Pagar todo o liberar una mesa con platos la deja «Por recoger» en todos los celulares del salón.
- «Mesa recogida» la deja en Libre y queda en la auditoría.
- Una mesa abierta y liberada sin pedidos pasa directo a Libre.
- `lint`, `typecheck`, `test` y `test:db` pasan.

## Publicación

La migración va **antes** que la web: la pantalla nueva lee la columna y sin ella el salón no carga. La web anterior funciona con la migración aplicada. Aplícala fuera del horario de servicio: bloquea `tables` y `table_sessions` un momento.
