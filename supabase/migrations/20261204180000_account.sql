-- SCRUM-28/F3.7: "Tu cuenta" del comensal. RN-01 excluye ítems anulados/rechazados y el saldo viene de session_balance_v.
-- RN-02 el celular es opcional y se descarta sin consentimiento. RN-03 solo un dispositivo de la sesión lee y guarda.
-- authenticated no tiene SELECT sobre locals.qr_payment_image_path, por eso el QR sale por esta RPC.

create function public.get_account(p_session uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_bal public.session_balance_v;
  v_qr text;
  v_items jsonb;
  v_fiscal jsonb;
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select * into v_session from public.table_sessions where id = p_session;
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;

  select * into v_bal from public.session_balance_v where session_id = p_session;
  select qr_payment_image_path into v_qr from public.locals where id = v_session.local_id;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'dish_name', i.dish_name, 'portion_name', i.portion_name, 'unit_price_cents', i.unit_price_cents)
    order by i.created_at, i.id), '[]'::jsonb)
  into v_items
  from public.order_items i
  where i.session_id = p_session and i.state not in ('anulado', 'rechazado');
  select jsonb_build_object('nit_ci', f.nit_ci, 'razon_social', f.razon_social, 'phone', f.phone, 'phone_consent', f.phone_consent)
  into v_fiscal from public.fiscal_data f where f.session_id = p_session;

  return jsonb_build_object(
    'items', v_items,
    'total_cents', coalesce(v_bal.total_cents, 0),
    'paid_cents', coalesce(v_bal.paid_cents - v_bal.refunded_cents, 0),
    'balance_cents', coalesce(v_bal.balance_cents, 0),
    'qr_path', v_qr,
    'fiscal', v_fiscal);
end;
$$;

create function public.save_fiscal_data(
  p_session uuid, p_nit_ci text, p_razon_social text, p_phone text, p_phone_consent boolean
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.table_sessions;
  v_consent boolean := coalesce(p_phone_consent, false);
  v_phone text := nullif(btrim(p_phone), '');
begin
  if auth.uid() is null then perform private.fail('not_authenticated'); end if;
  select * into v_session from public.table_sessions where id = p_session;
  if not found or not private.is_session_device(p_session) then perform private.fail('forbidden'); end if;
  if coalesce(btrim(p_nit_ci), '') = '' or coalesce(btrim(p_razon_social), '') = '' then
    perform private.fail('invalid_state');
  end if;

  -- Sin consentimiento el celular se descarta sin error.
  if not v_consent then v_phone := null; end if;

  insert into public.fiscal_data (local_id, session_id, nit_ci, razon_social, phone, phone_consent, consent_at)
  values (v_session.local_id, p_session, btrim(p_nit_ci), btrim(p_razon_social), v_phone, v_consent,
    case when v_consent then now() end)
  on conflict (session_id) do update set
    nit_ci = excluded.nit_ci, razon_social = excluded.razon_social, phone = excluded.phone,
    phone_consent = excluded.phone_consent, consent_at = excluded.consent_at;
end;
$$;

revoke all on function public.get_account(uuid), public.save_fiscal_data(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.get_account(uuid), public.save_fiscal_data(uuid, text, text, text, boolean) to authenticated;
