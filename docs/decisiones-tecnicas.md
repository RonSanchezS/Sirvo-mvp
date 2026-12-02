# Decisiones técnicas de Sirvo

## F1.3 · Esquema base y RLS

- El API permite leer únicamente las columnas `id`, `name` y `slug` de los locales activos como visitante. Los ajustes y el código del local se consultan mediante una vista que comprueba el rol de dueño o encargado, o el rol de administrador de Sirvo. El contador de intentos y el indicador de bloqueo del personal se exponen con la misma restricción.
- El registro de auditoría es de solo anexado y queda fuera de la API, también para administradores de la aplicación.
- Las claves foráneas compuestas obligan a que las entidades relacionadas pertenezcan al mismo local. Las tablas puente del local incluyen `local_id`; las futuras RPC deben suministrarlo a partir del local ya autorizado.
- Una escritura por RLS falla con `read_only` si el local carece de una suscripción vigente que permita operar. La ausencia de datos de suscripción no habilita escrituras.
- Solo los actores con acceso a pagos pueden leer el saldo de una sesión. Esto evita mostrar como saldo real un cálculo en el que RLS excluyó los pagos.
- Las pruebas usan pgTAP incluido en Supabase y datos sintéticos transaccionales. Simulan el rol y el JWT en Postgres sin descargar ni ejecutar SQL de terceros durante CI.
- CI genera los tipos con la base recién migrada y conserva el archivo como artefacto del flujo de trabajo.
