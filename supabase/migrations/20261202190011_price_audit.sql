create function private.audit_price_change() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.audit(
    new.local_id,
    'price_change',
    case tg_table_name when 'dish_portions' then 'dish_portion' else 'dish_extra' end,
    new.id,
    jsonb_build_object('price_cents', old.price_cents),
    jsonb_build_object('price_cents', new.price_cents),
    null
  );
  return new;
end;
$$;

create function private.prevent_audit_log_rewrite() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  raise exception using errcode = '42501', message = 'audit_log is append-only';
end;
$$;

revoke all on function private.audit_price_change(), private.prevent_audit_log_rewrite()
  from public, anon, authenticated;

create trigger audit_dish_portion_price after update of price_cents on public.dish_portions
  for each row when (old.price_cents is distinct from new.price_cents)
  execute function private.audit_price_change();

create trigger audit_dish_extra_price after update of price_cents on public.dish_extras
  for each row when (old.price_cents is distinct from new.price_cents)
  execute function private.audit_price_change();

create trigger reject_audit_log_mutation before update or delete or truncate on public.audit_log
  for each statement execute function private.prevent_audit_log_rewrite();
