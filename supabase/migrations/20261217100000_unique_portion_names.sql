-- Un plato no puede tener dos porciones con el mismo nombre (p. ej. dos "Única"): el selector del comensal
-- quedaría ambiguo. Trigger en vez de índice único para no romper la migración si ya hay duplicados guardados.
create function private.dish_portion_unique_name() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.dish_portions
     where dish_id = new.dish_id and id <> new.id and lower(btrim(name)) = lower(btrim(new.name))
  ) then
    raise exception 'duplicate_portion_name' using errcode = 'unique_violation';
  end if;
  return new;
end;
$$;

create trigger dish_portions_unique_name
before insert or update of name, dish_id on public.dish_portions
for each row execute function private.dish_portion_unique_name();

revoke all on function private.dish_portion_unique_name() from public, anon, authenticated;
