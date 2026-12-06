-- F7.2 (SCRUM-42): verificación posterior a la carga, solo sobre los locales de carga (slug loadtest-*).
-- Una sola consulta para que sirva igual en SQL Editor y con `supabase db query -f`.
-- Compara "pedidos" con orders_submitted y "cobros" con payments_registered del resumen de k6.
with l as (
  select l.id from public.locals l join public.organizations o on o.id = l.org_id
  where l.slug like 'loadtest-%' and o.name like 'LOADTEST F7.2 %'
),
o as (select * from public.orders where local_id in (select id from l)),
p as (select * from public.payments where local_id in (select id from l)),
gaps as (
  select o.created_at - lag(o.created_at) over (partition by o.session_id, o.device_uid order by o.created_at) as gap,
         o.created_at - lag(o.created_at) over (partition by o.session_id order by o.created_at) as session_gap
  from o
)
select 'idempotency_key repetidas en orders (esperado 0; es UNIQUE)' as control,
       (select count(*) from (select idempotency_key from o group by 1 having count(*) > 1) d)::text as valor
union all
select 'idempotency_key repetidas en payments (esperado 0)',
       (select count(*) from (select idempotency_key from p group by 1 having count(*) > 1) d)::text
union all
select 'pedidos del mismo dispositivo y sesión con < 10 s (esperado 0)',
       (select count(*) from gaps where gap < interval '10 seconds')::text
union all
select 'pedidos de la misma sesión con < 10 s (informativo: 3 dispositivos por mesa)',
       (select count(*) from gaps where session_gap < interval '10 seconds')::text
union all
select 'sesiones con cobro mayor al consumo (saldo < 0, esperado 0)',
       (select count(*) from public.session_balance_v b
        join public.table_sessions s on s.id = b.session_id
        where s.local_id in (select id from l) and b.balance_cents < 0)::text
union all
select 'pedidos (comparar con orders_submitted)', (select count(*) from o)::text
union all
select 'pedidos por estado', coalesce((select string_agg(status || '=' || n, ', ') from
       (select status, count(*) n from o group by 1 order by 1) x), '-')
union all
select 'ítems por estado', coalesce((select string_agg(state || '=' || n, ', ') from
       (select state, count(*) n from public.order_items where local_id in (select id from l) group by 1 order by 1) x), '-')
union all
select 'cobros (comparar con payments_registered)', (select count(*) from p where kind = 'payment')::text
union all
select 'sesiones abiertas / cerradas', (select count(*) filter (where status = 'open') || ' / ' || count(*) filter (where status = 'closed')
       from public.table_sessions where local_id in (select id from l));
