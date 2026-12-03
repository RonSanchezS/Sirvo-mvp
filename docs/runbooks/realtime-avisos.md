# Prueba manual: avisos de tiempo real (SCRUM-10, CA-04)

Objetivo: comprobar que el segundo navegador recibe el aviso en menos de 2 s.
Estado: **pendiente de ejecutar**; anota abajo fecha, entorno y resultado.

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
|       |         |              |           |             |
