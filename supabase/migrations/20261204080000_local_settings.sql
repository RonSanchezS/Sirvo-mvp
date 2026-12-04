-- SCRUM-18: ajustes operativos del local. Bucket local-assets (lectura pública, escritura de managers),
-- validación de la ruta del QR y auditoría antes/después de los cambios de ajustes.

-- Placeholder (pregunta abierta para Producto/Seguridad): 2 MiB y PNG/JPEG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('local-assets', 'local-assets', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Los objetos viven en <local_id>/<archivo>; solo managers de ese local (con suscripción vigente) escriben.
create function private.can_manage_asset(p_name text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case when (storage.foldername(p_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.can_manage_writable_local(((storage.foldername(p_name))[1])::uuid)
    else false end;
$$;
revoke all on function private.can_manage_asset(text) from public, anon, authenticated;
grant execute on function private.can_manage_asset(text) to authenticated;

create policy local_assets_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'local-assets');
create policy local_assets_manager_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'local-assets' and private.can_manage_asset(name));
create policy local_assets_manager_update on storage.objects for update to authenticated
  using (bucket_id = 'local-assets' and private.can_manage_asset(name))
  with check (bucket_id = 'local-assets' and private.can_manage_asset(name));
create policy local_assets_manager_delete on storage.objects for delete to authenticated
  using (bucket_id = 'local-assets' and private.can_manage_asset(name));

create function private.audit_local_settings() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- El QR solo puede apuntar a un objeto de la carpeta de este mismo local.
  if new.qr_payment_image_path is not null
    and left(new.qr_payment_image_path, 37) <> new.id::text || '/' then
    perform private.fail('invalid_state');
  end if;
  perform private.audit(new.id, 'local_settings_update', 'local', new.id,
    jsonb_build_object('order_mode', old.order_mode, 'assignment_mode', old.assignment_mode,
      'day_close_time', old.day_close_time, 'ready_timeout_min', old.ready_timeout_min,
      'qr_payment_image_path', old.qr_payment_image_path),
    jsonb_build_object('order_mode', new.order_mode, 'assignment_mode', new.assignment_mode,
      'day_close_time', new.day_close_time, 'ready_timeout_min', new.ready_timeout_min,
      'qr_payment_image_path', new.qr_payment_image_path),
    null);
  return new;
end;
$$;
revoke all on function private.audit_local_settings() from public, anon, authenticated;

create trigger audit_local_settings before update on public.locals
  for each row when (
    (old.order_mode, old.assignment_mode, old.day_close_time, old.ready_timeout_min, old.qr_payment_image_path)
    is distinct from
    (new.order_mode, new.assignment_mode, new.day_close_time, new.ready_timeout_min, new.qr_payment_image_path)
  ) execute function private.audit_local_settings();
