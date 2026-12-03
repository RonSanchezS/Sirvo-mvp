# Decisiones técnicas de Sirvo

## F1.3 · Esquema base y RLS

- El API permite leer únicamente las columnas `id`, `name` y `slug` de los locales activos como visitante. Los ajustes y el código del local se consultan mediante una vista que comprueba el rol de dueño o encargado, o el rol de administrador de Sirvo. El contador de intentos y el indicador de bloqueo del personal se exponen con la misma restricción.
- El registro de auditoría es de solo anexado y queda fuera de la API, también para administradores de la aplicación.
- Las claves foráneas compuestas obligan a que las entidades relacionadas pertenezcan al mismo local. Las tablas puente del local incluyen `local_id`; las futuras RPC deben suministrarlo a partir del local ya autorizado.
- Una escritura por RLS falla con `read_only` si el local carece de una suscripción vigente que permita operar. La ausencia de datos de suscripción no habilita escrituras.
- Solo los actores con acceso a pagos pueden leer el saldo de una sesión. Esto evita mostrar como saldo real un cálculo en el que RLS excluyó los pagos.
- Las pruebas usan pgTAP incluido en Supabase y datos sintéticos transaccionales. Simulan el rol y el JWT en Postgres sin descargar ni ejecutar SQL de terceros durante CI.
- CI genera los tipos con la base recién migrada y conserva el archivo como artefacto del flujo de trabajo.

## F1.5 · Acceso: comensal, PIN y correo

- Los contadores de PIN y el bloqueo viven en tres RPC (`staff_pin_failed`, `staff_pin_succeeded`, `staff_pin_changed`) ejecutables solo por `service_role`. El registro de auditoría no es accesible desde la API, ni siquiera con la clave secreta, así que la auditoría del bloqueo y del cambio de PIN se escribe dentro de esas funciones.
- Un fallo de Auth que no sea `invalid_credentials` (límite de peticiones, red) responde 503 y no cuenta como PIN incorrecto.
- El quinto PIN incorrecto responde 401 y deja la cuenta bloqueada; desde el sexto intento se responde 423 aunque el PIN sea correcto. Un código de local o celular inexistente, o una cuenta de tipo correo, responden el mismo 401 que un PIN incorrecto. El 423 sí confirma que la cuenta existe, tal como lo pide el ticket.
- `/api/auth/pin/cambiar` no suma fallos al fallar el PIN actual: quien llama ya tiene sesión de esa persona. Una cuenta bloqueada no puede cambiar su PIN.
- Hasta que existan las superficies reales, `/kds`, `/mesero` y `/admin` son páginas vacías que ya exigen el rol (cocina; mesero, cajero, encargado o dueño; dueño o encargado). Sin el rol vuelven a `/ingresar` (o `/admin/ingresar`). No se bloquea aún el acceso mientras `pin_must_change` sea verdadero.
- El dueño entra a `/admin`. El encargado, que entra por PIN (D3), ve en `/mesero` el enlace "Ir al panel".
- `scripts/seed-users.ts` también crea la organización y el local demo (código `DEMO01`), porque `seed.sql` no los trae. Si el local demo ya existe, no hace nada. Obtiene la URL y la clave secreta de las variables de entorno o de `supabase status`. El pepper local de prueba está en `scripts/seed-users.fixture.json`: para ingresar con esos usuarios en `npm run dev`, usa ese mismo valor en `STAFF_PIN_PEPPER`. Playwright lo configura solo. `npm run db:reset` ahora también ejecuta el seed.
- E2E: solo el proyecto `mobile` (Pixel 7); el proyecto `tablet` del plan se agrega cuando haya superficies que lo necesiten. Las pruebas restauran con la Admin API el PIN y el bloqueo de las personas que modifican, en vez de repetir `db:reset`.
- D4 (correo sintético): ver el resultado de la prueba local al final de esta sección.
- D4 (correo sintético): se mantiene `@staff.sirvo.invalid`. No se pudo probar localmente (sin Docker); la prueba la ejerce `npm run db:reset` en CI, porque el seed crea los usuarios con ese dominio y el E2E inicia sesión con ellos. Si Auth lo rechaza, cambiar `STAFF_EMAIL_DOMAIN` en `src/lib/pin.ts` a `staff.sirvo.local` y anotarlo aquí.
