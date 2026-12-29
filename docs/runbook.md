# Runbook de Sirvo

Guía para operar el piloto sin depender de quien escribió el código: alta asistida de un local,
secretos, rotación del pepper de PIN, backups y restauración, incidentes, controles diarios, errores en Sentry y prueba de carga.

No registres aquí valores de secretos ni capturas que los muestren. Donde veas `<...>`, reemplaza por el
valor real **solo** en la pantalla o consola donde lo ejecutas.

Convenciones:

- **Panel de Sirvo** = la app (Vercel). **Supabase** = <https://supabase.com/dashboard>, proyecto del entorno.
- "SQL Editor" = Supabase → *SQL Editor*. Las consultas corren como `postgres` y saltan RLS: úsalas solo
  para leer, salvo que el procedimiento diga lo contrario.
- Entornos: **development** (`sirvo-dev`, Vercel *Preview*) y **production** (Vercel *Production*).
  Detalle y responsables: [docs/runbooks/supabase-environments.md](runbooks/supabase-environments.md).
- Toda prueba o ensayo se hace primero en development.

## 0. Validación del runbook por una persona no autora (CA-01, RN-03)

Una persona que **no** escribió el código sigue la sección 2 en development, sin ayuda, y anota el resultado.
Si se detiene por una duda, se corrige el documento (no se le explica de palabra) y se repite el paso.

- [ ] Tiene usuario administrador de Sirvo en development (paso 2.0).
- [ ] Crea el cliente y obtiene la contraseña temporal (2.1).
- [ ] El dueño entra, acepta términos y cambia la contraseña (2.2).
- [ ] Ajustes, personal con PIN, mesas y QR impresos, catálogo (2.3 a 2.7).
- [ ] Prueba de humo completa: QR → pedido → cocina → mesero → pago (2.8).
- [ ] Ejercicios: rotación de pepper (4), restauración (5.3) y caída simulada de Supabase (6.1).

| Fecha | Entorno | Persona validadora | Sección | Resultado (OK / falló en paso N) | Dudas o correcciones al documento | Responsable de la corrección |
|---|---|---|---|---|---|---|
| | development | | 2. Alta asistida | | | |
| | development | | 4. Rotación de `STAFF_PIN_PEPPER` | | | |
| | development | | 5.3 Ensayo de restauración | | | |
| | development | | 6.1 Caída simulada de Supabase | | | |

---

## 1. Entornos y secretos

### 1.1 Variables de entorno de la app

Se cargan en **Vercel → proyecto `sirvo-mvp` → Settings → Environment Variables**, separadas por destino
(*Preview* = development, *Production* = production). En local van en `.env.local` (copia de `.env.example`).
Tras cualquier cambio: **Deployments → último despliegue del destino → Redeploy** (las variables solo se leen
en un despliegue nuevo; las `NEXT_PUBLIC_*` además quedan fijadas en el build).

Responsables: Vercel = Gary Sanchez; Supabase (development y production) = Christopher Morón.

| Variable | Quién la lee | Tipo | De dónde sale | Si falta o está mal |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Toda la app, `scripts/seed-users.ts` | Pública | Supabase → Project Settings → API (Project URL) | La app no carga datos |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Toda la app | Pública | Supabase → Project Settings → API Keys (`sb_publishable_...`) | La app no carga datos |
| `SUPABASE_SECRET_KEY` | Servidor: login de PIN, alta de clientes y personal, `/sirvo`, push | **Secreta** | Supabase → API Keys (`sb_secret_...`) | Fallan login de personal, alta y `/sirvo` |
| `STAFF_PIN_PEPPER` | `src/lib/pin.ts` (login, cambio y reseteo de PIN), `scripts/seed-users.ts` | **Secreta** | Generada: `openssl rand -base64 48` | "Falta configurar STAFF_PIN_PEPPER." Si cambia, ningún PIN sirve (sección 4) |
| `INTERNAL_WEBHOOK_SECRET` | `/api/internal/push`, `/api/internal/sentry-test` | **Secreta** | Generada: `openssl rand -hex 32`; igual al secreto de Vault `internal_webhook_secret` | Push responde 401 |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Celular del mesero y servidor de push | Pública | `npx web-push generate-vapid-keys` | Push responde 503 |
| `VAPID_PRIVATE_KEY` | Servidor de push | **Secreta** | Mismo par VAPID | Push responde 503 |
| `VAPID_SUBJECT` | Servidor de push | Pública | `mailto:` con correo real de Sirvo | Push responde 503 |
| `NEXT_PUBLIC_APP_URL` | `/admin/mesas` y `/admin/mesas/imprimir` (URL de los QR y NFC) | Pública | Dominio público de la app, p. ej. `https://<dominio>` | "Falta configurar NEXT_PUBLIC_APP_URL." Si cambia, **todos los QR y NFC impresos dejan de servir** |
| `NEXT_PUBLIC_SENTRY_DSN` | Toda la app (envío de errores a Sentry) | Pública (el DSN solo permite enviar eventos) | Sentry → proyecto → Settings → Client Keys (DSN) | Sentry apagado: la app funciona igual y no se reportan errores (sección 10) |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | Toda la app (opcional) | Pública | `development` en Preview, `production` en Production | Usa el entorno de Vercel (`preview`/`production`) |
| `SENTRY_AUTH_TOKEN` | Solo el build de Vercel (subida de source maps) | **Secreta** | Sentry → Settings → Auth Tokens (Organization token) | Las trazas de error se ven minificadas; el build no falla |
| `SENTRY_ORG` / `SENTRY_PROJECT` | Solo el build de Vercel | Pública | Slugs de la organización y del proyecto en Sentry | Igual que `SENTRY_AUTH_TOKEN` |

Solo de desarrollo y pruebas (no se cargan en Vercel): `CI` (Playwright), `NODE_ENV` (lo fija Next.js).

### 1.2 Secretos de Vault (Supabase)

Los lee la función `private.send_push` (migración `20261206100000_push.sql`) para llamar a la app con `pg_net`.
Se crean a mano en cada proyecto alojado; nunca en migraciones. En local y CI no existen y el push no sale.

| Nombre en Vault | Valor | Dónde vive |
|---|---|---|
| `app_url` | URL pública de la app del mismo entorno (sin `/` final) | Supabase → SQL Editor (`vault.secrets`) |
| `internal_webhook_secret` | El mismo valor que `INTERNAL_WEBHOOK_SECRET` en Vercel | Supabase → SQL Editor (`vault.secrets`) |
| `vercel_bypass_secret` | Solo development: secreto de Vercel → Settings → Deployment Protection → Protection Bypass for Automation. Sin él, staging responde 302 y el push no llega | Supabase → SQL Editor (`vault.secrets`) |

Ver si existen (no muestra valores):

```sql
select name, updated_at from vault.secrets where name in ('app_url', 'internal_webhook_secret', 'vercel_bypass_secret');
```

Crear o cambiar: ver la sección 7 (Avisos push), paso 3.

### 1.3 Configuración del panel de Supabase (no son variables)

Ya verificada en el checklist de [supabase-environments.md](runbooks/supabase-environments.md): Anonymous
Sign-ins habilitado (1000/h por IP), Confirm email deshabilitado, CAPTCHA deshabilitado (D6), IP Address
Forwarding habilitado, Realtime con acceso público deshabilitado. Si se crea o restaura un proyecto nuevo,
repite ese checklist completo.

**Correo para recuperar la contraseña del dueño** (una vez por entorno; sin esto `/admin/recuperar` no entrega el enlace):

1. Supabase → **Authentication → URL Configuration → Site URL**: el dominio de la app en ese entorno, sin barra final.
   El enlace del correo se arma con él.
2. **Authentication → Emails → SMTP Settings**: activa un servidor SMTP propio (requiere un dominio con correo
   verificado). El correo de prueba de Supabase envía solo 2 mensajes por hora y no está pensado para clientes.
3. **Authentication → Emails → Reset password**: asunto "Crea una contraseña nueva en Sirvo" y, como cuerpo, el contenido de
   `supabase/templates/recuperar-clave.html`.
4. Prueba: `/admin/ingresar` → **Olvidé mi contraseña** → llega el correo → el enlace abre "Crea una contraseña nueva".

**Verificación de la sección 1:** las 9 variables existen en *Preview* y en *Production*, ningún secreto está en
una variable `NEXT_PUBLIC_*`, y la consulta de Vault devuelve 2 filas en production y 3 en development.

---

## 2. Alta asistida de un local

Tiempo estimado: 45–60 min con el dueño presente. Ten a mano: nombre de la organización y del local,
nombre, correo y celular (8 dígitos) del dueño, plan y periodo acordados, lista de personal con roles,
cantidad de mesas por zona, carta con precios, imagen del QR de cobro del local (PNG/JPG/WebP, máx. 2 MB).

### 2.0 Requisito: usuario administrador de Sirvo (una vez por entorno)

1. Supabase → **Authentication → Users → Add user → Create new user**: correo y contraseña de la persona
   operadora, con **Auto Confirm User** marcado.
2. SQL Editor:

   ```sql
   insert into public.sirvo_admins (user_id)
   select id from auth.users where email = '<correo de la persona operadora>';
   ```

**Verificación:** en la app, `/admin/ingresar` con ese correo lleva a `/sirvo` (pantalla **Clientes**).

### 2.1 Crear el cliente en `/sirvo`

1. Entra a `<URL de la app>/admin/ingresar` → **Correo**, **Contraseña** → **Ingresar**. Llegas a **Clientes**.
2. Toca **+ Nuevo cliente** y completa:
   - **Organización**, **Nombre del local**.
   - **Identificador del local**: minúsculas, números y guiones (p. ej. `la-casona-centro`). Debe ser único.
   - **Nombre del dueño**, **Correo del dueño**, **Celular del dueño** (8 dígitos, sin +591).
   - **Plan** y **Periodo** (Mensual / Anual). Marca **Beneficio Fundador** solo si se acordó.
3. Toca **Crear cliente**. Aparecen **Correo** y **Contraseña temporal**: es la única vez que se muestran.
4. Toca **Copiar mensaje de WhatsApp** y envíaselo al dueño por un canal privado. Luego **Listo**.

Qué hace por dentro (RPC `sirvo_create_tenant`, en una sola transacción): crea el usuario del dueño en Auth
(con `must_change_password`), la organización, el local con un **Código del local** de 6 caracteres, el
dueño como personal con rol `dueno`, y la suscripción en estado **En prueba** por 14 días.

Si aparece un error:

| Mensaje | Qué pasó | Qué hacer |
|---|---|---|
| "Revisa los datos del formulario." | Algún campo no cumple el formato | Corrige y reintenta |
| "No se pudo crear el acceso del dueño." | Auth rechazó el usuario (p. ej. el correo ya existe) | Busca el correo en Supabase → Authentication → Users; usa otro correo o elimina el usuario si es un resto de una prueba |
| "No se pudo crear el cliente. El acceso temporal fue eliminado." | La base rechazó el alta (p. ej. identificador repetido) y se deshizo todo | Cambia el **Identificador del local** y reintenta |
| "No se pudo confirmar el alta. Contacta a soporte antes de reintentar." | No se sabe si el alta quedó guardada | **No reintentes.** Ejecuta la verificación de abajo: si el local existe, el alta está hecha pero la contraseña no se mostró (escala al equipo técnico, ver "Pendientes"); si no existe, elimina el usuario del correo en Authentication → Users y reintenta |

**Verificación (SQL Editor):**

```sql
select l.name, l.slug, l.staff_code, s.status, s.trial_ends_at, p.name as plan, s.period, s.founder_eligible
from public.locals l
join public.subscriptions s on s.payer_type = 'org' and s.payer_id = l.org_id
join public.plans p on p.id = s.plan_id
where l.slug = '<identificador>';
```

Esperado: 1 fila, `status = trial`, `trial_ends_at` ≈ ahora + 14 días. En `/sirvo` el local aparece con
**En prueba**.

### 2.2 Primer ingreso del dueño

Lo hace el dueño, con la persona operadora al lado.

1. `<URL de la app>/admin/ingresar` (o en `/ingresar`, enlace **Soy el dueño**) → correo y contraseña temporal →
   **Ingresar**.
2. Pantalla **Términos y condiciones** → leer → **Acepto**.
3. Pantalla **Crea una contraseña nueva**: **Nueva contraseña** y **Confirma la contraseña** (mínimo 12
   caracteres) → **Guardar contraseña**.
4. Llega al **Panel**, con enlaces **Ajustes del local**, **Personal**, **Mesas**, **Catálogo**,
   **Disponibilidad** y **Reporte**.

**Verificación:**

```sql
select s.must_change_password, exists (select 1 from public.terms_acceptances t where t.user_id = s.auth_user_id) as acepto
from public.staff s join public.locals l on l.id = s.local_id
where l.slug = '<identificador>' and s.login_kind = 'email';
```

Esperado: `must_change_password = false`, `acepto = true`.

### 2.3 Ajustes del local (`/admin/ajustes`)

1. **Código del local**: toca **Copiar código** y anótalo; el personal lo usa para ingresar.
2. **Modo de pedido**: **Directo** o **Con aprobación del mesero**.
3. **Asignación de mesas**: **Automática** o **Por zonas**.
4. **Hora de cierre del día operativo (0-23)**: por defecto 4 (las 04:00 cierran el día del reporte y la caja).
5. **Espera de pedido listo (minutos, 1-60)**: tras ese tiempo sin retirar, el mesero recibe aviso.
6. **Duración máxima del turno (horas, 1-24)**: vacío = sin límite. Al llegar al límite el turno se cierra solo (con hasta 5 min de
   demora) y sus mesas pasan a un encargado o a otro mesero en turno. Pon un poco más que el turno más largo.
7. **Imagen del QR de cobro**: sube la imagen del QR bancario del local.
8. **Guardar ajustes** → aparece "Ajustes guardados."

**Verificación:** al recargar, los valores siguen y se ve la imagen del QR.

### 2.4 Personal con PIN (`/admin/personal`)

Por cada persona:

1. En **Agregar personal**: **Nombre**, **Celular** (8 dígitos), **Roles** (Encargado, Cajero, Mesero, Cocina).
2. **Crear personal** → aparece "Cuenta creada para ..." y el **PIN temporal** (se muestra una sola vez).
   Entrégalo en persona. Toca **Listo**.
3. La persona entra en su celular a `<URL de la app>/ingresar` → **Código del local**, **Número de celular**,
   **PIN** → **Ingresar** → pantalla **Crea tu nuevo PIN** (4 a 6 dígitos, ni repetido ni secuencial).
   Mesero, cajero y encargado llegan a `/mesero`; cocina, a `/kds`.
4. Meseros: en `/mesero` toquen **Activar avisos** (ver sección 7 para iPhone).

Notas: el dueño no usa PIN. Solo el dueño puede crear o gestionar encargados. Cinco PIN incorrectos seguidos
bloquean la cuenta; se desbloquea con **Restablecer PIN**.

**Verificación:** cada persona ingresa y cambia su PIN; en la lista aparece con estado **Activo**.

### 2.5 Zonas, mesas y QR (`/admin/mesas`)

1. Zonas (si usa **Por zonas** o quiere ordenar el salón): **Nueva zona** → **Crear zona**.
2. **Crear mesas en bloque para zona**: **Desde**, **Hasta**, **Zona** → **Crear mesas**.
3. Toca **Imprimir todos los QR** (abre `/admin/mesas/imprimir`, pantalla **Tarjetas QR**) → **Imprimir**.
   Para una sola mesa, **Imprimir QR** en la fila de esa mesa.
4. Opcional NFC: despliega **Cómo grabar la etiqueta NFC** y sigue sus pasos con **Copiar URL NFC**.
5. **Rotar QR** / **Rotar NFC** invalidan el código impreso anterior: reimprime o regraba.

**Verificación:** escanea 2 o 3 tarjetas con un celular: abre la bienvenida con el nombre del local y
**Mesa N** correcta. Si muestra "Falta configurar NEXT_PUBLIC_APP_URL.", ver sección 1.1.

### 2.6 Catálogo (`/admin/catalogo`) y disponibilidad (`/admin/disponibilidad`)

1. **Nueva categoría** → **Crear categoría** (una por sección de la carta).
2. **Nuevo plato**: **Categoría**, **Nombre del plato**, **Descripción**, **Cupo diario** (vacío = sin límite),
   hasta tres filas de **Porción** y **Precio de la porción en Bs** (con un solo precio, deja el nombre
   vacío: queda porción única), **Imagen del plato** → **Crear plato**.
3. En cada plato, si aplica: **Alérgenos que contiene (informativo)** → **Guardar alérgenos**; **Ingredientes que
   se pueden quitar**; **Extras**. Deja marcado **Visible**.
4. En **Disponibilidad**, revisa que los platos del día estén activos.

**Verificación:** desde un QR, **Ver menú** muestra las categorías, platos y precios correctos.

### 2.7 Antes de abrir

- [ ] En `/sirvo` el local está **En prueba** o **Activo**.
- [ ] Todo el personal cambió su PIN; los meseros activaron avisos.
- [ ] QR pegados en las mesas correctas.
- [ ] Hay talonario de comandas en papel para contingencias (sección 6.1).

### 2.8 Prueba de humo (con el local cerrado, 10 min)

Dispositivos: celular de comensal, celular del mesero (con **Comenzar turno**), pantalla de cocina (`/kds`).

1. **Comensal:** escanea el QR de una mesa → **Ver menú** → agrega un plato → abre el carrito (**Tu pedido**) →
   **Enviar pedido**.
2. **Mesero:** el primer pedido de una mesa abierta por QR queda **Por confirmar** → abre la mesa → **Confirmar**.
   (Si el local usa **Con aprobación del mesero**, también los siguientes.)
3. **Cocina:** el plato aparece en **Nuevos** → **Empezar** → **Listo**.
4. **Mesero:** en **Listos** → **Entregar**.
5. **Mesero:** en la mesa → **Cobrar** → método **Efectivo** o **QR**, monto → **Registrar pago**. La mesa se cierra
   sola cuando el saldo llega a 0 y el comensal ve que la mesa se cerró.
6. Si el pedido fue de prueba, anula o devuelve según corresponda (**Devolución**, con motivo).

**Verificación (SQL Editor):**

```sql
select o.status, o.created_at, ts.status as mesa, (select count(*) from public.payments p where p.session_id = ts.id) as pagos
from public.orders o
join public.table_sessions ts on ts.id = o.session_id
join public.locals l on l.id = o.local_id
where l.slug = '<identificador>'
order by o.created_at desc limit 5;
```

Esperado: el pedido `sent`, la mesa `closed` y al menos 1 pago. **El alta está completa.**

---

## 3. Suscripción

- **Registrar un cobro** (y reactivar un local **Pago vencido** o **Suspendido**): `/sirvo` → **Ver detalle** →
  **Registrar pago**: **Monto en bolivianos**, **Método** (QR / Transferencia), **Referencia**,
  **Inicio del periodo**, **Fin del periodo** → **Registrar pago** → "Cobro registrado.". El estado pasa a
  **Activo** al instante.
  - El **Fin del periodo** debe ser una fecha **futura** para reactivar el local: si ya pasó, el cobro queda
    registrado pero el estado no cambia.
  - No se puede registrar dos veces el mismo periodo (mismas fechas): si el mensaje es "No se pudo registrar el
    cobro. Comprueba su estado antes de reintentar.", revisa primero si ya quedó registrado (consulta abajo).
- **Cambiar plan**: **Ver detalle** → **Cambiar plan** → **Guardar plan**. Las subidas se aplican ya; las bajas al
  final del periodo.
- Ciclo automático (job `sirvo-subscription-cycle`, cada hora): **En prueba**/**Activo** vencido → **Pago vencido**
  (aviso al dueño con la fecha de pausa, ~7 días después, a la hora de cierre del local) → **Suspendido**.
  Suspendido: el panel queda en solo lectura, los comensales ven el menú pero no pueden pedir, cocina y meseros
  no pueden cambiar estados.

```sql
select s.status, s.current_period_end, s.grace_ends_at, sp.amount_cents / 100.0 as bs, sp.period_start, sp.period_end, sp.created_at
from public.subscriptions s
join public.locals l on l.org_id = s.payer_id and s.payer_type = 'org'
left join public.subscription_payments sp on sp.subscription_id = s.id
where l.slug = '<identificador>' order by sp.created_at desc nulls last;
```

**Verificación:** `status = active` y `current_period_end` igual al fin del periodo cobrado (00:00 hora de La Paz).

---

## 4. Rotar `STAFF_PIN_PEPPER` (CA-02, RN-02)

### Qué es y qué se rompe

La contraseña de Auth de cada persona con PIN es `HMAC-SHA256(pepper, "<id>:<PIN>")` (`src/lib/pin.ts`). La base
no guarda el PIN. Al cambiar el pepper:

- **Todos los logins con PIN fallan** con "PIN incorrecto" (el login, `/ingresar/cambiar-pin` y el reseteo usan el
  pepper vigente). Cada intento cuenta como fallo y a los 5 la cuenta queda **Bloqueado**.
- El dueño (correo y contraseña) y los comensales **no** se ven afectados.
- Las sesiones ya abiertas siguen funcionando hasta que caduquen; el problema aparece en el siguiente ingreso.
- La única forma de recuperar a cada persona es **Restablecer PIN** (genera un PIN temporal con el pepper nuevo,
  desbloquea y obliga a cambiarlo). Por eso **rotar obliga a resetear todos los PIN**.

Cuándo rotar: sospecha de filtración del pepper o de la clave secreta de Supabase, salida de alguien con acceso a
Vercel, o rotación planificada. Hazlo **fuera del horario de servicio**.

### Procedimiento

1. **Avisa** al dueño (y encargados) de cada local del entorno: hora de la ventana y que todo el personal recibirá
   un PIN temporal nuevo.
2. **Guarda el valor actual** en el gestor de contraseñas del equipo como "pepper anterior <entorno> <fecha>"
   (solo para la reversión).
3. Genera el nuevo: `openssl rand -base64 48`.
4. Vercel → Settings → Environment Variables → `STAFF_PIN_PEPPER` → **Edit** solo en el destino del entorno →
   pega el nuevo valor → **Save**.
5. Deployments → último despliegue del destino → **Redeploy**. Espera a que quede **Ready** y sea el actual.
   **No resetees PIN antes**: un reseteo hecho con el despliegue viejo usaría el pepper viejo.
6. Anota la hora (`<hora de rotación>`).
7. En cada local, el **dueño** entra a `/admin/personal` y en cada persona toca **Restablecer PIN**, anota el PIN
   temporal y lo entrega en persona. (El encargado puede resetear cajeros, meseros y cocina, pero no a otro
   encargado; el dueño debe hacer al menos a los encargados.) No hay reseteo masivo.
8. Cada persona ingresa con el PIN temporal y define uno nuevo en **Crea tu nuevo PIN**.
9. Si después de 24 h no hubo problemas, elimina el "pepper anterior" del gestor de contraseñas.

**Verificación (SQL Editor):** nadie con PIN quedó sin resetear después de la rotación:

```sql
select l.slug, s.name, s.phone, s.locked, s.pin_must_change
from public.staff s join public.locals l on l.id = s.local_id
where s.login_kind = 'pin' and s.active
  and not exists (
    select 1 from public.audit_log a
    where a.action = 'reset_pin' and a.entity_id = s.id and a.created_at >= '<hora de rotación>'::timestamptz)
order by l.slug, s.name;
```

Esperado: 0 filas. Además, un PIN anterior a la rotación da "PIN incorrecto" y el temporal nuevo funciona
(prueba con una persona de prueba en development: QA-02).

En local: cambia `STAFF_PIN_PEPPER` en `.env.local` y ejecuta `npm run db:reset` (las personas de prueba se
siembran con el pepper).

### Reversión

- **Antes de cualquier reseteo** (paso 7): vuelve a poner el "pepper anterior" en Vercel y **Redeploy**. Los PIN
  anteriores vuelven a funcionar. Las personas que quedaron **Bloqueado** por intentos fallidos necesitan
  **Restablecer PIN** igualmente.
- **Después de resetear a algunas personas:** revertir rompe los PIN nuevos de esas personas. Preferible seguir
  adelante; si se revierte, hay que volver a resetear a esas personas (consulta de arriba con `reset_pin`
  posterior a la hora de reversión).

---

## 5. Backups y restauración (CA-03)

### 5.1 Qué da Supabase (según su documentación, consultada el 2026-12-05)

| Plan | Backups diarios | Point-in-Time Recovery (PITR) |
|---|---|---|
| Free | No hay backups descargables; se recomienda `supabase db dump` propio | No |
| Pro | Últimos 7 días | Complemento de pago (granularidad de segundos) |
| Team | Últimos 14 días | Complemento |
| Enterprise | Hasta 30 días | Complemento |

- Se ven y restauran en **Database → Backups**. La restauración reemplaza la base del **mismo** proyecto y lo deja
  inaccesible mientras dura (más tiempo cuanto más grande).
- Los backups **no incluyen los archivos de Storage** (imágenes de platos y QR de cobro del bucket `local-assets`),
  solo sus metadatos. Un archivo borrado no vuelve con el backup.
- Restaurar en un **proyecto nuevo** no copia: ajustes de Auth, claves de API, ajustes de Realtime, ajustes de base
  ni integraciones; hay que reconfigurarlos (sección 1.3). Los secretos de Vault quedan cifrados con la clave del
  proyecto viejo: lo más simple es borrarlos y crearlos de nuevo (sección 7, paso 3).

### 5.2 Objetivos propuestos (supuesto, a confirmar)

- **RPO ≤ 24 h** (backup diario del plan Pro). Lo ocurrido desde el último backup se reconstruye con las comandas
  en papel (6.1). Con PITR el RPO bajaría a minutos.
- **RTO ≤ 4 h** desde que se decide restaurar hasta que la prueba de humo (2.8) pasa.

### 5.3 Ensayo de restauración en development (QA-03)

Solo con development; nunca con datos de production en una máquina personal.

Opción A — backup del panel (si development es Pro):

1. Ejecuta la consulta de **Verificación** (abajo) y guarda el resultado como "antes".
2. Supabase (development) → **Database → Backups** → elige el backup más reciente → **Restore** → confirma.
3. Espera la notificación de restauración completa.
4. Ejecuta la **Verificación** y compárala con "antes" (los conteos pueden ser menores por lo creado después del
   backup; deben coincidir con la fecha del backup).

Opción B — volcado lógico restaurado en un proyecto temporal (sirve también si development es Free):

1. Crea en Supabase un proyecto nuevo `sirvo-restore-test` (misma organización, plan Free). Lo borrarás al final.
2. Connection string de development y del proyecto temporal: Supabase → **Connect** (Session pooler, puerto 5432).
   Requiere Docker en la máquina.
3. Volcado de development (archivos fuera del repositorio; bórralos al terminar):

   ```bash
   npx supabase db dump --db-url "<connection string de development>" -f roles.sql --role-only
   npx supabase db dump --db-url "<connection string de development>" -f schema.sql
   npx supabase db dump --db-url "<connection string de development>" -f data.sql --use-copy --data-only
   ```

   En versiones nuevas del CLI la opción es `--remote=<connection string>` en lugar de `--db-url`.
4. Restauración en el proyecto temporal:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1      --file roles.sql --file schema.sql      --command 'SET session_replication_role = replica' --file data.sql      --dbname "<connection string del proyecto temporal>"
   ```

5. Los secretos de Vault restaurados no se pueden descifrar (el proyecto nuevo tiene otra clave raíz). En el
   proyecto temporal **no** los recrees: así el push no sale hacia la app de development.

   ```sql
   delete from vault.secrets where name in ('app_url', 'internal_webhook_secret', 'vercel_bypass_secret');
   ```

6. Ejecuta la **Verificación** (abajo) en ambos proyectos y compara. Luego borra `sirvo-restore-test`
   (Project Settings → General → Delete project) y los archivos `.sql`.

**Verificación de una restauración** (SQL Editor o `psql`):

```sql
-- 1) Conteos de tablas clave
select 'organizations' t, count(*) from public.organizations union all
select 'locals', count(*) from public.locals union all
select 'staff', count(*) from public.staff union all
select 'tables', count(*) from public.tables union all
select 'dishes', count(*) from public.dishes union all
select 'orders', count(*) from public.orders union all
select 'order_items', count(*) from public.order_items union all
select 'payments', count(*) from public.payments union all
select 'subscriptions', count(*) from public.subscriptions union all
select 'audit_log', count(*) from public.audit_log union all
select 'auth.users', count(*) from auth.users;

-- 2) Última migración aplicada: debe ser el archivo más reciente de supabase/migrations en main
select version, name from supabase_migrations.schema_migrations order by version desc limit 3;

-- 3) Jobs programados: deben ser 6 y activos
select jobname, schedule, active from cron.job order by jobname;
```

Jobs esperados: `sirvo-apply-plan-changes` (`* * * * *`), `sirvo-cleanup` (`30 8 * * *`), `sirvo-push-retry`
(`* * * * *`), `sirvo-ready-timeout` (`* * * * *`), `sirvo-shift-limit` (`*/5 * * * *`), `sirvo-subscription-cycle` (`0 * * * *`). Si falta alguno:

```sql
select cron.schedule('sirvo-apply-plan-changes', '* * * * *', 'select private.apply_due_sirvo_plan_changes()');
select cron.schedule('sirvo-ready-timeout', '* * * * *', 'select private.job_ready_timeout()');
select cron.schedule('sirvo-shift-limit', '*/5 * * * *', 'select private.job_shift_limit()');
select cron.schedule('sirvo-push-retry', '* * * * *', 'select private.job_push_retry()');
select cron.schedule('sirvo-subscription-cycle', '0 * * * *', 'select private.job_subscription_cycle()');
select cron.schedule('sirvo-cleanup', '30 8 * * *', 'select private.job_cleanup()');
```

4) En un proyecto alojado restaurado: secretos de Vault presentes (1.2), checklist de panel (1.3), y la prueba de
humo (2.8) pasa con un local de prueba. Una restauración se da por buena cuando 1–4 pasan.

### 5.4 Restaurar production (incidente real)

1. Declara el incidente y avisa a los locales (plantilla en 6.1). Pasan a papel.
2. Decide el punto: el último backup antes del problema (o un instante con PITR, si está activo).
3. Si la causa es un error humano reciente (borrado, migración mala), anota la hora exacta.
4. Supabase (production) → **Database → Backups** → **Restore**. El proyecto queda caído durante la restauración.
5. Ejecuta la **Verificación** de 5.3 y la prueba de humo con un local de prueba.
6. Reabre el servicio, avisa a los locales y concilia (6.1, "Después").
7. Registra fecha, punto restaurado, duración real (RTO) y datos perdidos (RPO) en la tabla de 0.

---

## 6. Incidentes

### 6.1 Supabase caído o degradado (CA-04)

**Diagnóstico**

1. <https://status.supabase.com>: ¿incidente en la región del proyecto (development: us-east-2)?
2. Supabase → **Project → Home / Reports**: ¿el proyecto está *Paused*, en *Restoring* o sin recursos?
3. Síntomas en la app: el comensal ve "No pudimos cargar el menú. Recarga la página." o "No pudimos enviar el
   pedido. Toca Reintentar."; el mesero ve "No pudimos actualizar el salón. Reintentando…"; la cocina ve
   "No pudimos actualizar los pedidos. Reintentando al reconectar."; el login de personal falla.
4. Si solo falla un local y el resto funciona, no es Supabase: revisa su suscripción (6.5) y la red del local.

**Qué hace la app:** no hay modo sin conexión. Los reintentos de **Enviar pedido**, **Enviar a cocina** y
**Registrar pago** reutilizan la misma clave de idempotencia, así que reintentar **no duplica** pedidos ni pagos.

**Contención (en el local)**

1. Llama al dueño o encargado: "Sirvo tiene una falla del proveedor. Desde ahora tomen pedidos y cobros en papel.
   Avisaremos cuando vuelva." Repite el aviso cada 30 min.
2. Comandas en papel: mesa, hora, platos y quién la tomó; la cocina trabaja con el papel.
3. Cobros en papel: mesa, monto, método (efectivo / QR) y referencia del QR. **No** se registran luego en Sirvo
   las mesas que se atendieron completas en papel.
4. Mesas que ya estaban abiertas en Sirvo: cobra en papel y anota que la mesa estaba en Sirvo.

**Recuperación**

1. Cuando la app responde, haz una prueba rápida (abrir un QR y ver el menú; login de un mesero).
2. Avisa al local que vuelven a Sirvo para mesas **nuevas**.
3. Mesas que quedaron abiertas en Sirvo y se cobraron en papel: el mesero las cobra en Sirvo con el monto y método
   del papel (**Cobrar** → **Registrar pago**); se cierran solas al llegar a saldo 0. Si la mesa quedó abierta sin
   consumo real, usa **Liberar** con el motivo "caída de Sirvo <fecha>" (queda en la auditoría).
4. Revisa duplicados y pagos (sección 8) para la franja del incidente.

**Después (conciliación):** caja del día = Σ `payments` del día (8.2) + Σ cobros en papel de mesas atendidas solo
en papel. Cualquier diferencia se anota con mesa y hora. Ningún pedido en papel se carga después en Sirvo.

### 6.2 Vercel caído o un despliegue roto

1. <https://www.vercel-status.com>. Si es Vercel: mismo procedimiento en papel que 6.1.
2. Si es un despliegue nuestro (falló justo tras desplegar): Vercel → **Deployments** → el despliegue anterior en
   estado *Ready* → menú **⋯** → **Promote to Production** (o **Instant Rollback**). Verifica con la prueba de
   humo (2.8).
3. Si el problema son variables, revísalas con 1.1 y vuelve a desplegar.

### 6.3 Push al mesero no llega

Ver la sección 7 (**Diagnóstico**). Orden: ¿Vault tiene los 2 secretos (1.2)? → ¿`net._http_response` muestra
401 (secreto distinto) o 503 (faltan claves VAPID)? → ¿el job `sirvo-push-retry` corre (6.4)? → ¿la persona tiene
suscripción en `push_subscriptions` (volver a tocar **Activar avisos**)? Mientras tanto, con la app abierta el
aviso sigue llegando en vivo.

### 6.4 Jobs programados que no corren

```sql
select j.jobname, d.status, d.return_message, d.start_time
from cron.job_run_details d join cron.job j on j.jobid = d.jobid
where d.status <> 'succeeded' and d.start_time > now() - interval '1 day'
order by d.start_time desc limit 50;

select j.jobname, max(d.start_time) as ultima_corrida
from cron.job j left join cron.job_run_details d on d.jobid = j.jobid
group by j.jobname order by j.jobname;
```

- Si falta un job o `active = false`: vuelve a programarlo con la sentencia de 5.3.
- Si falla siempre con el mismo error: copia `return_message` y escala al equipo técnico.
- Efecto de cada uno: `sirvo-ready-timeout` (avisos de pedido listo sin retirar), `sirvo-shift-limit` (cierra turnos olvidados), `sirvo-push-retry` (reintento
  de push), `sirvo-subscription-cycle` (vencimientos y pausas), `sirvo-apply-plan-changes` (bajas de plan y fin
  del Beneficio Fundador), `sirvo-cleanup` (borra usuarios anónimos de más de 30 días y carritos de mesas cerradas).

**Verificación:** en la segunda consulta, los jobs de cada minuto corrieron hace menos de 2 min.

### 6.5 Suscripción pausada por error

Síntoma: el dueño ve "Tu suscripción está pausada..." y los comensales no pueden pedir.

1. `/sirvo` → filtro **Suspendidos** → **Ver detalle** del local.
2. **Registrar pago** con el periodo pagado (fin en el futuro; sección 3). Si el pago ya existía, registra el
   siguiente periodo o consulta al equipo técnico; no inventes fechas.
3. **Verificación:** el estado cambia a **Activo**; un comensal puede enviar un pedido.

### 6.6 Aplicar migraciones de base de datos

Procedimiento usado hasta hoy, **primero development**, luego production:

1. Abre el archivo de `supabase/migrations/` en `main` (en orden de nombre; solo los que falten).
2. Comprueba cuáles faltan:

   ```sql
   select version from supabase_migrations.schema_migrations order by version desc limit 5;
   ```

3. En SQL Editor, en **una sola ejecución**, pega:

   ```sql
   begin;
   -- contenido completo del archivo <version>_<nombre>.sql
   insert into supabase_migrations.schema_migrations (version, name) values ('<version>', '<nombre>');
   commit;
   ```

   Si hay error, la transacción se deshace entera: no sigas con la siguiente.
4. Verifica: la consulta del paso 2 muestra la versión nueva; los jobs (5.3) siguen presentes; la prueba de humo
   pasa en development.
5. Repite en production fuera del horario de servicio y vuelve a verificar.

---

## 7. Avisos push del mesero (SCRUM-29 / F5.1)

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
   -- solo development (staging está detrás de la protección de Vercel):
   select vault.create_secret('<Protection Bypass for Automation>', 'vercel_bypass_secret');
   ```

   Para cambiarlos usa `vault.update_secret(id, ...)` con el `id` de `vault.secrets`.
   En local y en CI no se crean: el trigger no envía nada (RN-04).
4. Al rotar `INTERNAL_WEBHOOK_SECRET`, cambia Vercel y Vault juntos; mientras difieran, los push responden 401
   y quedan pendientes (el job reintenta durante 10 minutos).

### Diagnóstico

- Cadena completa sin avisar a nadie: `select private.send_push(gen_random_uuid());` y, unos segundos después, la
  consulta de respuestas de pg_net. 404 `not_found` = todo bien (ese aviso no existe); 302 o una página HTML = la
  protección de Vercel bloquea la llamada; ninguna fila nueva = falta un secreto en Vault.
- Pendientes: `select id, kind, attempts, sent_at, created_at from notifications where sent_at is null order by created_at desc limit 20;`
- Respuestas de pg_net: `select status_code, content, created from net._http_response order by created desc limit 20;`
  (401 = secreto distinto; 503 = faltan claves VAPID en Vercel).
- Un 200 no prueba que el aviso saliera: mira su contenido. `sent` = aceptados, `failed` = rechazados, `gone` =
  dispositivos vencidos que se borraron. Todo en 0 = la persona no tiene dispositivos con avisos activados.
- Motivo del rechazo: en los logs de Vercel busca `[push] rechazado:` (servicio, código y motivo). 400, 401 o 403 suele
  ser la clave VAPID: revisa que las dos sean del mismo par y que cada celular se haya suscrito con ella.
- `sent_at` vacío con `attempts = 5`: nadie lo aceptó, o no había dispositivos a los que enviar.
- ¿A quién le toca? Las mesas nuevas van a un mesero con turno abierto; si no hay, a un encargado o dueño.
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
| 2026-12-28 | production | iPhone (modelo sin anotar) | iOS (versión sin anotar) | App instalada | Sí | Sí, también con el teléfono bloqueado | Sin anotar | Gary Sanchez | Al tocar el aviso se abrió la mesa correcta. Falta Android. |
| | | | | | | | | | |

---

## 8. Controles diarios del piloto

Hazlos cada mañana sobre el día operativo anterior (de la hora de cierre a la hora de cierre, hora de La Paz).
Anota el resultado en la tabla de 8.4.

### 8.1 Pedidos duplicados

```sql
select idempotency_key, count(*) from public.orders group by 1 having count(*) > 1;
```

Esperado: 0 filas (la columna es única, así que una fila aquí indica un problema grave: escala). Como control
adicional de doble envío por parte del comensal, pedidos de la misma mesa con menos de 10 s de diferencia:

```sql
select o.session_id, o.id, o.created_at,
       o.created_at - lag(o.created_at) over (partition by o.session_id order by o.created_at) as desde_anterior
from public.orders o join public.locals l on l.id = o.local_id
where l.slug = '<identificador>' and o.created_at > now() - interval '1 day'
order by o.session_id, o.created_at;
```

Revisa con el local las filas con `desde_anterior` menor a 10 s (pueden ser dos comensales distintos).

### 8.2 Conciliación de caja contra `payments`

Cambia la fecha (día operativo que empezó a la hora de cierre de ese día; por defecto 04:00):

```sql
with l as (select id, timezone, day_close_time from public.locals where slug = '<identificador>'),
r as (select l.id, (date '<AAAA-MM-DD>' + l.day_close_time) at time zone l.timezone as desde,
             (date '<AAAA-MM-DD>' + 1 + l.day_close_time) at time zone l.timezone as hasta from l)
select p.method,
       count(*) filter (where p.kind = 'payment') as cobros,
       sum(p.amount_cents) filter (where p.kind = 'payment') / 100.0 as cobrado_bs,
       coalesce(sum(p.amount_cents) filter (where p.kind = 'refund'), 0) / 100.0 as devuelto_bs,
       sum(case p.kind when 'payment' then p.amount_cents else -p.amount_cents end) / 100.0 as neto_bs
from public.payments p join r on p.local_id = r.id and p.created_at >= r.desde and p.created_at < r.hasta
group by p.method order by p.method;
```

- `efectivo` neto = efectivo contado en caja al cierre.
- `qr` neto = abonos QR del extracto bancario del local en esa franja.
- Mesas que quedaron abiertas (saldo sin cobrar o mesa sin cerrar):

  ```sql
  select t.number, ts.opened_at from public.table_sessions ts
  join public.tables t on t.id = ts.table_id join public.locals l on l.id = ts.local_id
  where l.slug = '<identificador>' and ts.status = 'open' order by ts.opened_at;
  ```

### 8.3 Jobs fallidos

La primera consulta de 6.4. Esperado: 0 filas en las últimas 24 h.

### 8.4 Registro diario

| Día operativo | Duplicados (8.1) | Efectivo Sirvo / caja (Bs) | QR Sirvo / banco (Bs) | Mesas abiertas | Jobs fallidos | Responsable | Notas |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

---

## 9. Pendientes conocidos de operación

- No hay reseteo masivo de PIN: tras rotar el pepper, cada local resetea a su personal a mano.

---

## 10. Errores en Sentry (SCRUM-40 / F7.1)

Sentry recibe los errores de la app (navegador y servidor) **sin datos personales**: `sendDefaultPii: false`,
sin usuario, sin IP, sin cookies, sin cabeceras, sin query strings ni cuerpos; correos, teléfonos, PIN,
nombres, referencias de pago y tokens de QR (`/m/<token>` → `/m/[token]`) se reemplazan antes de enviar
(`src/lib/sentry.ts`). No hay Session Replay ni trazas de rendimiento (`tracesSampleRate: 0`). Sin
`NEXT_PUBLIC_SENTRY_DSN` Sentry queda apagado y la app funciona igual.

### 10.1 Configuración (una vez, a mano)

1. En <https://sentry.io> crea (o usa) la organización de Sirvo y un proyecto **Next.js** por entorno, o uno
   solo y separa por `environment` (supuesto: uno solo, `sirvo`).
2. En el proyecto: *Settings → Security & Privacy* → activa **Data Scrubber** y **Use Default Scrubbers**,
   y en *Prevent Storing of IP Addresses* márcalo. Es una segunda barrera además de la limpieza de la app.
3. Copia el DSN (*Settings → Client Keys*) y crea un token de organización con permiso de subir source maps
   (*Settings → Auth Tokens*).
4. En Vercel → *Settings → Environment Variables* (Preview y Production): `NEXT_PUBLIC_SENTRY_DSN`,
   `NEXT_PUBLIC_SENTRY_ENVIRONMENT` (`development` / `production`), `SENTRY_AUTH_TOKEN` (marcada *Sensitive*),
   `SENTRY_ORG`, `SENTRY_PROJECT`. Ver tabla de la sección 1.
5. Redespliega (*Deployments → … → Redeploy*): las variables `NEXT_PUBLIC_*` se fijan en el build.

### 10.2 Prueba con error forzado (QA-01, QA-02)

Primero en development. Reemplaza `<URL>` y `<INTERNAL_WEBHOOK_SECRET>` solo en tu consola:

```bash
curl -s -X POST "<URL>/api/internal/sentry-test" -H "x-internal-secret: <INTERNAL_WEBHOOK_SECRET>"
```

- Respuesta esperada: `{"eventId":"<id>","delivered":true}`. `401` = secreto distinto; `503` = falta el DSN
  en ese despliegue; `delivered:false` = Sentry no respondió (la app no falla por eso, CA-03).
- En Sentry → *Issues*, busca `sirvo_test:scrum-40` o pega el `eventId` en la búsqueda. Debe aparecer
  "Error de prueba SCRUM-40" con el entorno correcto.
- Inspección de privacidad: el mensaje lleva datos personales **sintéticos** a propósito; en el evento deben
  verse como `[email]`, `[number]` y `/m/[token]`. En *JSON* del evento no debe haber `user`, `ip_address`,
  `cookies`, `headers` ni `query_string`. Si aparece algo de eso, borra el evento y desactiva el DSN.
- Resuelve el issue en Sentry después de la prueba.
- QA-03 (Sentry caído): repite con un DSN inválido en Preview; la respuesta debe llegar con `delivered:false`
  y el resto de la app debe seguir funcionando.

### 10.3 Acceso

- Solo el equipo de Sirvo con rol *Member* o superior en la organización de Sentry (supuesto: Gary Sanchez y
  Christopher Morón). Nadie del restaurante tiene acceso.
- Al dar de baja a alguien, quítalo de la organización y rota `SENTRY_AUTH_TOKEN` si lo creó esa persona.
- Los errores no traen datos personales, pero sí rutas y mensajes internos: no compartas capturas fuera del equipo.

---

## 11. Prueba de carga (F7.2)

Hora pico simulada con [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) (binario aparte, no va en
`package.json`) contra **development**. Nunca contra production: los tres scripts se niegan si la URL contiene
el ref de production (`ndjznhpsbrvttznvjqfs`) y `seed`/`cleanup` exigen además `--yes-dev` y que la URL de la
API y la de la base sean del mismo proyecto. Archivos en `scripts/load/`.

**Perfil** (`k6.js`, 15 min, 96 usuarios virtuales a la vez):

- 90 comensales = 30 mesas × 3 dispositivos. Cada uno entra escalonado (0-30 s), inicia sesión anónima
  (`POST /auth/v1/signup`) y repite: `join_table` → mira la carta 10-30 s → `add_to_cart` ×3 (3-10 s entre
  cada uno) → `submit_order` con clave de idempotencia → come 60-180 s. El 10 % de los envíos se reintenta con
  la **misma clave** (doble toque) y debe devolver el mismo pedido.
- 5 meseros (login con correo derivado + contraseña derivada del PIN, como `/api/auth/pin`; `start_shift`).
  Cada uno atiende las mesas `número % 5`: lee el salón por PostgREST como la app, `confirm_order` de los
  pedidos por confirmar, `deliver_item` de lo listo y, si la mesa lleva más de 6 min abierta sin nada en
  cocina, `register_payment` por el saldo (efectivo o QR; 10 % reintentado con la misma clave).
- 1 KDS: `kds_items` cada 2-4 s y `set_item_state` nuevo → preparando → listo.
- No simula Realtime (websockets) ni el servidor de Next/Vercel: mide Supabase (Auth + RPC). Los triggers
  `realtime.send` sí corren en la base, así que su costo queda dentro del p95.

**Criterios de aprobación** (umbrales de k6; si uno falla, k6 termina con código distinto de 0):

| Umbral | Regla |
|---|---|
| `http_req_duration{rpc:<nombre>}` p(95) < 500 ms, **por cada RPC** | RN-02 (decisión: por RPC; también se exige el agregado) |
| `http_req_duration{kind:rpc}` p(95) < 500 ms (agregado) | RN-02 según el supuesto del ticket |
| `http_req_failed` = 0 (solo 5xx y errores de red; los 4xx de negocio no cuentan) | RN-03 |
| `idempotency_mismatch` = 0 (reintento con la misma clave devolvió otro pedido o pago) | RN-04 |
| `checks` > 90 % | Red de seguridad: evita "aprobar" si casi todo devolvió 4xx |
| Consulta `check.sql`: 0 claves repetidas, 0 pedidos del mismo dispositivo < 10 s, 0 saldos negativos | RN-04, CA-03 |

### 11.1 Antes de empezar (una vez, en Supabase development)

1. *Authentication → Rate Limits*: **Anonymous sign-ins ≥ 1000 por hora** (el checklist de entornos ya lo
   pide). Con el valor por defecto de Supabase (30/h por IP) los 90 comensales reciben `429` y la prueba no
   es válida: **no** lo esquives con varias IPs, sube el límite. *Sign-ins and sign-ups* (30 por 5 min) alcanza
   para los 6 logins del personal. Si repites la prueba en la misma hora suma otros 90 anónimos.
2. CAPTCHA desactivado (D6); si estuviera activo, la carga no puede iniciar sesión.
3. Avisa al equipo: durante 15 min development estará cargado (no hagas otras pruebas ahí).
4. Ten a mano, solo en tu consola: Project URL, `sb_publishable_...`, `sb_secret_...`, `STAFF_PIN_PEPPER` de
   development y la cadena de conexión de *Connect → Session pooler* (puerto 5432) con la contraseña de la base.

### 11.2 Comandos (bash, desde la raíz del repo con `npm ci` hecho)

```bash
export SUPABASE_URL="https://<ref-dev>.supabase.co"
export SUPABASE_PUBLISHABLE_KEY="<sb_publishable_...>"
export SUPABASE_SECRET_KEY="<sb_secret_...>"
export STAFF_PIN_PEPPER="<pepper de development>"
export SUPABASE_DB_URL="postgresql://postgres.<ref-dev>:<password>@<host-pooler>:5432/postgres"

# 1. Sembrar: org "LOADTEST F7.2 …", local loadtest-xxxx con suscripción activa, 30 mesas, 6 platos,
#    5 meseros y 1 cocina. Escribe scripts/load/fixture.json (credenciales; ignorado por git).
node scripts/load/seed.ts --yes-dev

# 2. Ensayo corto (2 min, ritmo acelerado) para ver que todo responde 2xx antes de la corrida real.
k6 run -e SUPABASE_URL="$SUPABASE_URL" -e SUPABASE_PUBLISHABLE_KEY="$SUPABASE_PUBLISHABLE_KEY" \
  -e DURATION=2m -e THINK_SCALE=0.2 scripts/load/k6.js

# 3. Corrida oficial: 15 min. Guarda el resumen como evidencia.
mkdir -p scripts/load/results
k6 run -e SUPABASE_URL="$SUPABASE_URL" -e SUPABASE_PUBLISHABLE_KEY="$SUPABASE_PUBLISHABLE_KEY" \
  --summary-export scripts/load/results/summary.json scripts/load/k6.js | tee scripts/load/results/k6.txt

# 4. Controles en la base (también se puede pegar scripts/load/check.sql en SQL Editor).
npx supabase db query --db-url "$SUPABASE_DB_URL" -f scripts/load/check.sql

# 5. Limpiar: borra solo los locales loadtest-* de organizaciones "LOADTEST F7.2 …", su personal,
#    sus anónimos, pedidos, pagos y auditoría. Borra también el fixture.
node scripts/load/cleanup.ts --yes-dev
```

- El ensayo del paso 2 deja datos: no hace falta limpiar antes del paso 3 (`check.sql` cuenta ambos; si
  quieres números limpios, corre `cleanup` y `seed` otra vez entre 2 y 3).
- Si `seed` falla a la mitad no deja filas (una sola transacción) y borra los usuarios de Auth que alcanzó a
  crear. `cleanup` se puede repetir sin riesgo y también borra restos de corridas anteriores.
- `cleanup` apaga dentro de su transacción el trigger "solo inserción" de `audit_log` (y el de "una porción
  por plato") para poder borrar la auditoría del local de carga, y los vuelve a encender antes del `commit`.
  Por eso solo se permite en development.

### 11.3 Qué mirar en Supabase durante la corrida

- *Reports → Database*: CPU y memoria de la instancia (sostenida > 80 % = el p95 no es confiable para más
  locales), conexiones activas y *Disk IO budget* (si se agota, todo se vuelve lento al final).
- *Reports → API / Auth*: peticiones por segundo, errores 5xx y 429.
- *Logs → Postgres*: `deadlock detected`, `canceling statement due to statement timeout`, `too many connections`.
- *Database → Query Performance*: las consultas más lentas (esperable: `kds_items`, `session_balance_v`).
- Con la app abierta como mesero del local `loadtest-…` (código y PIN en el fixture) se ve el salón en vivo.

### 11.4 Lectura del resultado

- k6 imprime `✓`/`✗` en cada umbral; `http_req_duration{rpc:…}` da el p95 de cada RPC y `{kind:rpc}` el agregado.
- `orders_submitted` debe coincidir con "pedidos" de `check.sql` (el reintento no crea pedido) y
  `payments_registered` con "cobros". Una diferencia pequeña puede venir de peticiones que la base completó
  pero k6 cortó al terminar (`gracefulStop`): anótala.
- `checks` < 100 % es normal en poca medida: un cobro cierra la mesa mientras otro comensal arma su carrito
  (`400 forbidden`). Revisa qué check falla en el resumen: si es `auth … 200`, mira el punto 11.1.

### 11.5 Resultados

| Fecha | Entorno | Duración / VUs | p95 agregado RPC | p95 por RPC (peor: nombre y ms) | 5xx | Mismatch idempotencia | Duplicados `check.sql` | Pedidos k6 / base | CPU base máx. | Resultado | Responsable | Evidencia |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | development | 15 min / 96 | | | | | | | | | | |
