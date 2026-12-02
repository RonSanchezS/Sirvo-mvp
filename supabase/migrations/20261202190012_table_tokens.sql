create function private.generate_table_tokens() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.qr_token := translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_');
  new.nfc_token := translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/=', '-_');
  return new;
end;
$$;

revoke all on function private.generate_table_tokens() from public, anon, authenticated;

create trigger generate_table_tokens before insert on public.tables
  for each row execute function private.generate_table_tokens();
