# Recuperar altas de personal a medias (SCRUM-47)

Una alta fallida podía dejar una fila en `staff` con `active = true` y `auth_user_id is null` (sin acceso utilizable). Desde SCRUM-47 el código compensa solo; este procedimiento sirve para los registros que ya quedaron así (p. ej. Mesero QA 70002001 y Cocina QA 70002002 de El Fogón QA).

No imprimas ni compartas PIN, `STAFF_PIN_PEPPER` ni claves de servicio.

1. **Confirma el despliegue.** Comprueba que producción corre un commit que incluye SCRUM-47 y que `STAFF_PIN_PEPPER` existe en Vercel (solo verifica que está definida, no la leas).
2. **Identifica solo los afectados** (SQL Editor de Supabase, rol de servicio):
   ```sql
   select id, name, phone, active, auth_user_id from public.staff
   where local_id = '<id de El Fogón QA>' and phone in ('70002001','70002002');
   ```
   - `auth_user_id is null` → sin Auth: paso 3.
   - `auth_user_id` con valor → ya vinculado: no borres; usa **Restablecer PIN** en /admin/personal (muestra un PIN nuevo una sola vez).
3. **Descarta las filas sin Auth.** Entra como dueño y llama `select public.staff_discard('<id>')` (solo borra filas con `auth_user_id is null`; con vinculadas no hace nada). No borres por teléfono ni por local.
4. **Verifica** que ya no aparecen (`select` del paso 2) y que no hay usuario Auth huérfano: busca `staff-<id>@staff.sirvo.invalid` en Authentication → Users; si existe sin fila vinculada, bórralo desde ese panel.
5. **Vuelve a crear** a ambas personas desde /admin/personal y anota el PIN que se muestra (una sola vez) para su primer ingreso y cambio de PIN.
