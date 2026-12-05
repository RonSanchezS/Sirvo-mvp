# Runbook de Sirvo

No registres aquí valores de secretos ni capturas que los muestren.

## Avisos push del mesero (SCRUM-29 / F5.1)

### Configuración por entorno (una vez, a mano)

Sin estos datos el push no sale; el aviso en vivo con la app abierta sigue funcionando.

1. Genera un par VAPID por entorno: `npx web-push generate-vapid-keys`.
2. Variables en Vercel (Preview y Production):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: clave pública.
   - `VAPID_PRIVATE_KEY`: clave privada.
   - `VAPID_SUBJECT`: `mailto:` con un correo real de Sirvo (Safari rechaza `localhost`).
   - `INTERNAL_WEBHOOK_SECRET`: valor aleatorio largo (p. ej. `openssl rand -hex 32`).
   - `SUPABASE_SECRET_KEY` y `NEXT_PUBLIC_APP_URL`, si aún no están.
3. Secretos de Vault en el proyecto de Supabase del mismo entorno (SQL Editor):

   ```sql
   select vault.create_secret('<URL pública de la app, p. ej. https://app.dominio>', 'app_url');
   select vault.create_secret('<el mismo valor que INTERNAL_WEBHOOK_SECRET>', 'internal_webhook_secret');
   ```

   Para cambiarlos usa `vault.update_secret(id, ...)` con el `id` de `vault.secrets`.
   En local y en CI no se crean: el trigger no envía nada (RN-04).
4. Al rotar `INTERNAL_WEBHOOK_SECRET`, cambia Vercel y Vault juntos; mientras difieran, los push responden 401
   y quedan pendientes (el job reintenta durante 10 minutos).

### Diagnóstico

- Pendientes: `select id, kind, attempts, sent_at, created_at from notifications where sent_at is null order by created_at desc limit 20;`
- Respuestas de pg_net: `select status_code, content, created from net._http_response order by created desc limit 20;`
  (401 = secreto distinto; 503 = faltan claves VAPID en Vercel).
- Suscripciones por persona: `select staff_id, user_agent, created_at from push_subscriptions;`

### Prueba manual en dispositivos reales (QA-01, la ejecuta el dueño del producto)

Preparación: entorno con la configuración anterior, un mesero de prueba y su celular.

1. **Android (Chrome):** entra a la URL de la app, ingresa con PIN, en "Instala la app" toca **Instalar app**
   y luego **Activar avisos** → **Permitir**.
2. **iPhone (Safari, iOS 16.4 o superior):** entra a la URL, toca **Compartir → Agregar a inicio**, abre Sirvo
   desde el ícono, ingresa con PIN y toca **Activar avisos** → **Permitir**.
3. Cierra la app (deslízala fuera de las recientes) y bloquea el celular.
4. Desde otro dispositivo, como comensal de una mesa asignada a ese mesero, toca **Llamar al mesero**
   (o provoca cualquier aviso).
5. Resultado válido: el aviso llega en menos de 10 s y al tocarlo abre `/mesero`.
6. Con la app abierta, repite el paso 4: debe aparecer un toast con sonido.
7. Comprueba en la base que la notificación quedó con `sent_at` y `attempts = 1`.

| Fecha | Entorno | Dispositivo (modelo) | Sistema y versión | Navegador | Instaló | Push con app cerrada | Toast con app abierta | Responsable | Notas |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |
| | | | | | | | | | |
