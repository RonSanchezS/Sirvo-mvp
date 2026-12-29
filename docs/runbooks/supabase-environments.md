# Supabase y Vercel: configuración de entornos

Este checklist evita diferencias entre el entorno local, el proyecto alojado de
desarrollo y el de producción. No registres valores de secretos, claves ni
capturas que los muestren. La persona responsable debe anotar solo fecha,
entorno, resultado y enlace a evidencia con acceso restringido.

## Responsabilidad humana requerida

Una persona con permisos de administrador debe crear o seleccionar los
proyectos alojados, configurar los controles del panel y cargar las variables
en Vercel. Esta acción no se automatiza porque requiere credenciales y una
decisión explícita sobre el propietario de cada entorno.

Responsables:

- Supabase (development y production): **Christopher Morón**.
- Vercel (Preview y Production): **Gary Sanchez**.

## Supabase local

1. Usa Node indicado en `.nvmrc` y ejecuta `npm ci`.
2. Inicia los servicios con `npm run supabase:start`.
3. Ejecuta `npm run db:reset` y `npm run check`.
4. Confirma en `supabase/config.toml`:
   - `auth.enable_anonymous_sign_ins = true`;
   - `auth.rate_limit.anonymous_users = 1000` por hora e IP;
   - `auth.email.enable_confirmations = false`;
   - CAPTCHA no está habilitado.
5. Detén los servicios con `npm run supabase:stop`.

El CLI local no expone en `config.toml` los controles alojados de IP Address
Forwarding ni acceso público a canales Realtime. Se verifican manualmente en
cada proyecto mediante el checklist siguiente.

## Proyectos alojados: desarrollo y producción

Completa todos los puntos por separado para `development` y `production`:

- [x] El proyecto correcto está seleccionado y su región/propietario están registrados.
- [x] Anonymous Sign-ins está habilitado.
- [x] El límite de Anonymous Sign-ins es 1000 por hora e IP.
- [x] Confirm email está deshabilitado.
- [x] CAPTCHA está deshabilitado, de acuerdo con D6.
- [x] IP Address Forwarding está habilitado.
- [x] Allow public access en Realtime Settings está deshabilitado; los canales son privados.
  Antes de guardarlo deben existir políticas RLS en `realtime.messages` (F1.6); sin ellas, Supabase avisa que nadie recibirá mensajes. Mientras siga público, no publiques funciones que envíen datos por Realtime.
- [x] La evidencia no contiene URL con credenciales, claves, tokens ni datos personales.

## Vercel

Configura únicamente mediante la interfaz o el almacén de secretos de Vercel:

| Destino de Vercel | Proyecto Supabase | Variables públicas | Variables privadas |
| --- | --- | --- | --- |
| Preview | development | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_SECRET_KEY` y demás nombres de `.env.example` que apliquen |
| Production | production | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_SECRET_KEY` y demás nombres de `.env.example` que apliquen |

- [x] Preview apunta solo a development.
- [x] Production apunta solo a production.
- [x] Las variables están limitadas al destino correcto.
- [x] No se copiaron secretos a variables `NEXT_PUBLIC_*`.
- [x] Se ejecutó un redeploy controlado después de cada cambio.

## Registro de evidencia

| Fecha | Entorno | Responsable | Resultado | Evidencia restringida | Observaciones |
| --- | --- | --- | --- | --- | --- |
| 2026-12-02 | development (`sirvo-dev`, ref `utsodtssdhmejkifazbg`, organización Sirvo, us-east-2) | Gary Sanchez (en nombre de Christopher Morón) | Completo: Anonymous Sign-ins habilitado, límite 1000/h por IP, Confirm email deshabilitado, CAPTCHA deshabilitado, IP Address Forwarding habilitado, Realtime público deshabilitado. 13 migraciones aplicadas con `supabase db push` (20261202190000 a 20261202190012); `supabase migration list` coincide local/remoto. | Panel de Supabase (Authentication, Realtime Settings, Database → Migrations) | Claves de development rotadas: nuevas publishable/secret `vercel_preview_2026_12`; claves `default` anteriores eliminadas. Claves legacy anon/service_role siguen existiendo. |
| 2026-12-02 | Vercel Production (proyecto `sirvo-mvp`) | Gary Sanchez | Parcial: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Config) y `SUPABASE_SECRET_KEY` (Secret) cargadas solo en Production con valores del proyecto production. | Panel de Vercel, Environment Variables y Deployments | Redeploy de Production (commit 3636d8a) en estado Ready; `sirvo-mvp.vercel.app` responde 200. Preview sin variables hasta que exista development. `sirvo-seven.vercel.app` pertenece a otro repositorio (`RonSanchezS/Sirvo`). |
| 2026-12-02 | production | Christopher Morón | Parcial: Anonymous Sign-ins habilitado, límite 1000/h por IP, Confirm email deshabilitado, IP Address Forwarding habilitado, CAPTCHA deshabilitado. Realtime público **sigue habilitado**. | Comentarios de SCRUM-5 en Jira | Realtime privado bloqueado: requiere políticas RLS en `realtime.messages` (F1.6). Vercel Preview/Production sin verificar (panel 404 para la cuenta actual). |
| 2026-12-02 | production | Gary Sanchez (en nombre de Christopher Morón) | Completo: Allow public access en Realtime Settings deshabilitado; los canales son privados. | Panel de Supabase, Realtime Settings | Completa la fila parcial anterior. |
| 2026-12-02 | Vercel Preview (proyecto `sirvo-mvp`) | Gary Sanchez | Completo: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Config) y `SUPABASE_SECRET_KEY` (Secret) cargadas solo en Preview con valores de development. | Panel de Vercel, Environment Variables y Deployments | Redeploy de Preview en estado Ready. Production sigue apuntando solo a production. |
| 2026-12-20 | development (`sirvo-dev`) y production (`ndjznhpsbrvttznvjqfs`) | Claude (pedido por Gary Sanchez) | Completo: aplicadas las 8 migraciones del 17 y 19 de diciembre (`20261217100000` a `20261219120000`) en una sola transacción desde el SQL Editor, con su fila en `supabase_migrations.schema_migrations`; primero development y después production. Verificado: `payment_items`, `waiter_calls.kind`, `deliver_items`, `register_item_payment`, `staff_deactivate` y `call_waiter(p_session, p_kind)`. | Panel de Supabase, SQL Editor y Migrations | `main` ya se había desplegado en production sin estas migraciones. Production está en plan Free y no tiene backups (ver D-4 del plan). |
| 2026-12-22 | Vercel Preview (`staging-sirvo.vercel.app`) | Claude (pedido por Gary Sanchez) | Completo: el dominio queda asignado a Preview, rama `staging`, y usa development. Antes era un alias manual fijo a un despliegue antiguo que usaba production. | Panel de Vercel, Settings, Domains | Los cambios van primero a la rama `staging`, se prueban ahí y luego pasan a `main` con un PR. Si `main` despliega antes un commit, Vercel puede no volver a desplegarlo en `staging`. No borres la rama `staging`: el dominio depende de ella. Los QR y usuarios de production no sirven aquí. |
| 2026-12-23 | development (`sirvo-dev`) | Claude (pedido por Gary Sanchez) | Aplicada `20261223100000_location_and_table_overwrite` en una transacción desde el SQL Editor, con su fila en `supabase_migrations.schema_migrations`. **Falta en production**: aplicarla antes de llevar este código a `main`. | Panel de Supabase, SQL Editor | Sin ella fallan el Panel y Ajustes del dueño. |
| 2026-12-23 | development y production | Pendiente | **Falta aplicar** `20261223110000_everyday_use` (traslado, cierre de mesa y mesa con gente), después de `20261223100000`. | `supabase/migrations` | El código funciona sin ella, pero esas tres fallas siguen. |
| 2026-12-27 | production (`ndjznhpsbrvttznvjqfs`) | Claude (autorizado por Gary Sanchez) | Completo: aplicadas las 5 migraciones que faltaban (`20261226100000`, `20261226110000`, `20261226120000`, `20261226162230` y `20261227100000`) en una sola transacción desde el SQL Editor, con su fila en `supabase_migrations.schema_migrations`. Quedan 56 de 56; las dos del 23 de diciembre ya constaban aplicadas. | Panel de Supabase, SQL Editor | `main` ya se había desplegado sin ellas: fallaban el carrito del comensal y el salón del mesero (error 42703). Development no se revisó. |
| 2026-12-28 | development y production | Claude (pedido por Gary Sanchez) | Aplicada `20261228100000_shift_limits` en una transacción desde el SQL Editor, con su fila en `supabase_migrations.schema_migrations`: 58 de 58 en los dos. Job `sirvo-shift-limit` activo; ningún local con límite. | Panel de Supabase, SQL Editor; pgTAP en CI | Sin ella no carga Ajustes del local. |
| 2026-12-28 | development y production | Claude (pedido por Gary Sanchez) | Site URL de Auth: de `http://localhost:3000` a `https://staging-sirvo.vercel.app` (development) y `https://sirvo-mvp.vercel.app` (production). **Falta** SMTP propio y la plantilla «Reset password» (Supabase no deja editarla sin SMTP). | Authentication → URL Configuration | Sin SMTP, `/admin/recuperar` no entrega el enlace. Cambiar Site URL al fijar el dominio definitivo. |

## Reversión

Si una validación falla, restaura el valor anterior en el mismo panel, vuelve a
desplegar solo el entorno afectado y registra el resultado. No copies valores
entre development y production como mecanismo de recuperación.
