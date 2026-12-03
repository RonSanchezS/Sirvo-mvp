# Prueba manual: avisos de tiempo real (SCRUM-10, CA-04)

Objetivo: comprobar que el segundo navegador recibe el aviso en menos de 2 s.
Estado: **ejecutada el 2026-12-03 en sirvo-dev: OK** (ver Registro).

## Preparación

1. Entorno de desarrollo con las migraciones aplicadas (incluida `realtime_notices`).
2. Navegador A: sesión de personal (mesero o encargado) del local de prueba.
3. Navegador B: otro perfil del mismo local, con la consola abierta.
4. En la consola de B, suscríbete a un canal privado con el cliente de Supabase
   (llama antes a `supabase.realtime.setAuth()`):

   ```js
   supabase.channel('session:<SESSION_ID>', { config: { private: true } })
     .on('broadcast', { event: 'change' }, (m) => console.log(Date.now(), m.payload))
     .subscribe(console.log);
   ```

   Para el KDS usa `local:<LOCAL_ID>:kds` (evento `change`); para notificaciones,
   `staff:<STAFF_ID>` (evento `notification`).

## Pasos

1. En A, provoca el cambio (p. ej. un llamado de mesero o pasar un pedido a `sent`)
   y anota `Date.now()` justo antes de confirmarlo.
2. En B, anota la hora del log del aviso.
3. Resultado válido: diferencia menor a 2000 ms. Repite 5 veces.
4. Comprueba que B recibe solo `{type, id}` (o los campos de la notificación) y que
   un pedido sin enviar no genera aviso en `local:<id>:kds`.

## Registro

| Fecha | Entorno | Tiempos (ms) | Resultado | Responsable |
| ----- | ------- | ------------ | --------- | ----------- |
| 2026-12-03 | sirvo-dev | Llamado → `session:<id>` (A y B): 687, 646, 685, 888, 876 · Pedido → `sent` → `local:<id>:kds`: 872, 890, 850, 819, 688 · Notificación → `staff:<B>`: 689, 636, 676, 649, 670 | OK (máx. 890 ms) | Claude Code para Gary Sanchez |

Detalle de la ejecución del 2026-12-03:

- Dos clientes Realtime independientes (supabase-js, WebSocket), cada uno con sesión de un
  usuario de prueba: A encargado y B mesero del mismo local temporal.
- Cambios hechos con `supabase db query --linked` (una sentencia por llamada). Tiempo medido
  desde `clock_timestamp()` de la fila hasta la llegada al cliente. El reloj local estaba
  sincronizado por NTP (desfase medido ±0,14 s); aun sumándolo, todos quedan bajo 1,1 s.
- Payloads: operativos solo `{id, type}`; notificación `{id, type, kind, title, body, url}`.
- 5 pedidos en `pending_confirmation` no generaron avisos en `local:<id>:kds`.
- B no pudo suscribirse a `staff:<A>` (`Unauthorized`) y no recibió la notificación de A.
- Limpieza: se borraron filas y usuarios de prueba. El local «CA04 local» queda **inactivo**
  porque `audit_log` es append-only y lo referencia; se reutiliza en futuras pruebas.
- En una corrida previa, una suscripción falló una vez con `MissingPartition` y se recuperó
  sola al reintentar el cliente.
