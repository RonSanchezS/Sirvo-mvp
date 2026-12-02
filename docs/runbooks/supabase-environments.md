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

- [ ] El proyecto correcto está seleccionado y su región/propietario están registrados.
- [ ] Anonymous Sign-ins está habilitado.
- [ ] El límite de Anonymous Sign-ins es 1000 por hora e IP.
- [ ] Confirm email está deshabilitado.
- [ ] CAPTCHA está deshabilitado, de acuerdo con D6.
- [ ] IP Address Forwarding está habilitado.
- [ ] Allow public access en Realtime Settings está deshabilitado; los canales son privados.
  Antes de guardarlo deben existir políticas RLS en `realtime.messages` (F1.6); sin ellas, Supabase avisa que nadie recibirá mensajes. Mientras siga público, no publiques funciones que envíen datos por Realtime.
- [ ] La evidencia no contiene URL con credenciales, claves, tokens ni datos personales.

## Vercel

Configura únicamente mediante la interfaz o el almacén de secretos de Vercel:

| Destino de Vercel | Proyecto Supabase | Variables públicas | Variables privadas |
| --- | --- | --- | --- |
| Preview | development | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_SECRET_KEY` y demás nombres de `.env.example` que apliquen |
| Production | production | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_SECRET_KEY` y demás nombres de `.env.example` que apliquen |

- [ ] Preview apunta solo a development.
- [ ] Production apunta solo a production.
- [ ] Las variables están limitadas al destino correcto.
- [ ] No se copiaron secretos a variables `NEXT_PUBLIC_*`.
- [ ] Se ejecutó un redeploy controlado después de cada cambio.

## Registro de evidencia

| Fecha | Entorno | Responsable | Resultado | Evidencia restringida | Observaciones |
| --- | --- | --- | --- | --- | --- |
| Pendiente | development | Pendiente | Pendiente | Pendiente | — |
| 2026-12-02 | Vercel Production (proyecto `sirvo-mvp`) | Gary Sanchez | Parcial: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Config) y `SUPABASE_SECRET_KEY` (Secret) cargadas solo en Production con valores del proyecto production. | Panel de Vercel, Environment Variables y Deployments | Redeploy de Production (commit 3636d8a) en estado Ready; `sirvo-mvp.vercel.app` responde 200. Preview sin variables hasta que exista development. `sirvo-seven.vercel.app` pertenece a otro repositorio (`RonSanchezS/Sirvo`). |
| 2026-12-02 | production | Christopher Morón | Parcial: Anonymous Sign-ins habilitado, límite 1000/h por IP, Confirm email deshabilitado, IP Address Forwarding habilitado, CAPTCHA deshabilitado. Realtime público **sigue habilitado**. | Comentarios de SCRUM-5 en Jira | Realtime privado bloqueado: requiere políticas RLS en `realtime.messages` (F1.6). Vercel Preview/Production sin verificar (panel 404 para la cuenta actual). |

## Reversión

Si una validación falla, restaura el valor anterior en el mismo panel, vuelve a
desplegar solo el entorno afectado y registra el resultado. No copies valores
entre development y production como mecanismo de recuperación.
