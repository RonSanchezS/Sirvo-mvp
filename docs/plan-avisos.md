# Sirvo · Plan para activar los avisos del mesero

**Fecha:** 26 de diciembre de 2026
**Síntoma:** al tocar «Activar avisos» sale «Los avisos todavía no están configurados en Sirvo…».
**Rigen** las reglas de la sección 0 de [plan-produccion.md](plan-produccion.md). El procedimiento base es el [runbook](runbook.md), secciones 1 y 7.

## Diagnóstico

El mensaje es correcto: falta configuración, no es el celular ni un error de la pantalla. Sale cuando la app se compiló sin `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (`src/lib/push.ts`).

| Pieza | Production | Preview (staging) | Cómo se comprobó |
|---|---|---|---|
| Código (pantalla, service worker, envío, reintentos) | Está | Está | Lectura del código y 16 pruebas unitarias en verde |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | **Faltan** | **Faltan** | `vercel env ls` |
| `INTERNAL_WEBHOOK_SECRET` | **Falta** | **Falta** | `vercel env ls` |
| `STAFF_PIN_PEPPER` | Está | **Falta**: sin ella no se puede ingresar con PIN | `vercel env ls` |
| `NEXT_PUBLIC_APP_URL` | Está | **Falta** | `vercel env ls` |
| La base puede llamar a la app | Sí, llega a la app | **No**: Vercel pide iniciar sesión (302) | `POST /api/internal/push` sin secreto |
| Vault: `app_url` e `internal_webhook_secret` | Sin comprobar | Sin comprobar | Requiere el SQL Editor |
| Job `sirvo-push-retry` | Sin comprobar | Sin comprobar | Requiere el SQL Editor |

Cargar solo la clave pública quitaría el mensaje y mostraría «Avisos activados», pero no llegaría ningún aviso. Hay que completar toda la cadena.

Mientras tanto, los avisos en vivo con la app abierta no dependen de esta configuración.

## A0 · Código: que un rechazo no pase por enviado

- **Quién:** agente. En la rama `fix/avisos-staging`, junto con A1.
- **Problema:** `/api/internal/push` descartaba el código y el motivo del rechazo, marcaba `sent_at` aunque ningún dispositivo aceptara y, si fallaba uno, el job repetía el aviso a todos.
- **Cambio en `route.ts` y `push-server.ts`:**
  - cada rechazo queda en el log con servicio, código y motivo, sin la dirección del dispositivo;
  - un fallo pasajero (red, 429, 5xx) se reintenta una vez, solo en ese dispositivo;
  - `sent_at` se pone solo si al menos un dispositivo aceptó. Si todos fallaron, reintenta el job;
  - si no hay dispositivos a los que enviar, queda sin `sent_at` y con los intentos agotados: no hay nada que reintentar.
- **Límite conocido:** si un dispositivo aceptó y otro falló dos veces, el segundo pierde ese aviso. Evitarlo exige guardar la entrega por dispositivo (migración).
- **Hecho cuando:** pasan `tests/push-endpoint.test.ts`, lint y typecheck.

## A1 · Código: que staging pueda recibir la llamada

- **Quién:** agente. Solo hace falta para staging. **Hecho en la rama `fix/avisos-staging`** (`20261227110000_push_vercel_bypass.sql`).
- Migración nueva que reemplaza `private.send_push`: si existe el secreto de Vault `vercel_bypass_secret`, agrega la cabecera `x-vercel-protection-bypass`. Si no existe, se comporta igual que hoy.
- Un caso nuevo en pgTAP: con el secreto va la cabecera; sin él, no.
- Runbook: el secreto nuevo en 1.2 y la comprobación de A2 en la sección 7.
- **Hecho cuando:** el CI del PR está en verde.
- **Descartado:** quitar la protección de Vercel. Dejaría staging abierto a cualquiera.

## A2 · Configurar staging

- **Quién:** persona, con acceso a Vercel y a Supabase `sirvo-dev`. Los secretos no se pegan en chats, tickets ni en el repositorio.

1. Aplica en development las migraciones pendientes: el 27 de diciembre tenía 51 y le faltaban 5 de `main`, además de la de A1.
2. Genera las claves con `npx web-push generate-vapid-keys` y el secreto interno con `openssl rand -hex 32`.
3. En Vercel, carga en **Preview**: las tres variables VAPID, `INTERNAL_WEBHOOK_SECRET`, `STAFF_PIN_PEPPER` (propio de staging) y `NEXT_PUBLIC_APP_URL` = `https://staging-sirvo.vercel.app`. `VAPID_SUBJECT` es `mailto:` más un correo real de Sirvo.
4. En Vercel → Settings → Deployment Protection, crea el secreto de **Protection Bypass for Automation**.
5. En el SQL Editor de `sirvo-dev`, crea en Vault `app_url`, `internal_webhook_secret` (igual al de Vercel) y `vercel_bypass_secret`. Si ya existe alguno, usa `vault.update_secret`.
6. Vuelve a desplegar la rama `staging`, sin caché de build: la clave pública queda fija al compilar.
7. Con `STAFF_PIN_PEPPER` nuevo, los PIN creados con otro valor no sirven: restablécelos (runbook, sección 4).

**Comprobación, sin enviar nada a nadie:**

```sql
select jobname, active from cron.job where jobname = 'sirvo-push-retry';
select private.send_push(gen_random_uuid());
-- unos segundos después:
select status_code, content, created from net._http_response order by created desc limit 1;
```

| Respuesta | Significa |
|---|---|
| 404 `not_found` | **Todo bien**: secreto y claves correctos; ese aviso no existe, como se esperaba |
| 401 `forbidden` | `INTERNAL_WEBHOOK_SECRET` distinto entre Vercel y Vault |
| 503 `not_configured` | Falta alguna variable VAPID o no se volvió a desplegar |
| 302 o 401 con HTML | La protección de Vercel sigue bloqueando la llamada |
| Ninguna fila nueva | Falta un secreto en Vault |

## A3 · Probar en celulares reales

- **Quién:** persona, con un Android y un iPhone (iOS 16.4 o superior). Runbook, sección 7, «Prueba manual».
- En staging el celular también tiene que pasar el inicio de sesión de Vercel. En iPhone puede pedirlo otra vez al abrir la app instalada.
- **Hecho cuando:** con la app cerrada, «Llamar al mesero» llega en menos de 10 s en los dos celulares, al tocarlo abre la mesa, y el resultado está anotado en la tabla del runbook. Cierra P3.3.

## A4 · Activar en production

- **Quién:** persona. Un agente no toca production.

1. Genera claves y secreto **distintos** a los de staging.
2. En Vercel, carga en **Production** las tres variables VAPID e `INTERNAL_WEBHOOK_SECRET`. No cambies `STAFF_PIN_PEPPER`: anularía todos los PIN.
3. En el SQL Editor de production, crea en Vault `app_url` (la URL pública actual) e `internal_webhook_secret`. `vercel_bypass_secret` no hace falta.
4. Vuelve a desplegar Production sin caché de build.
5. Repite la comprobación de A2 y prueba con un celular del equipo.
6. Cada mesero abre **Ajustes → Activar avisos → Permitir**, una vez por celular.

**Vuelta atrás:** borra `app_url` de Vault. Dejan de salir avisos y el resto de la app sigue igual.

## Para tener en cuenta

- **Dominio:** la activación pertenece a la dirección web. Si production pasa a otro dominio, hay que cambiar `app_url` y cada mesero debe activar de nuevo. Conviene definir el dominio (D-3) antes de A4.
- **No cambies las claves VAPID** después de activar: obliga a cada celular a suscribirse otra vez.
- **Orden:** A0 → A1 → A2 → A3 → A4. A1 no bloquea production; se prueba antes en staging por la regla del proyecto.

## Falta decidir

1. El correo para `VAPID_SUBJECT`.
2. Quién carga los secretos: el runbook asigna Vercel a Gary Sanchez y Supabase a Christopher Morón.
3. Si se espera al dominio definitivo para A4.
