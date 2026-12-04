begin;
select plan(2);
select is((select count(*)::int from public.plans where active and (key, monthly_price_cents, annual_price_cents) in
  (('entrada', 25000, 264000), ('principal', 40000, 422400), ('banquete', 55000, 580800))), 3,
  'the three plans exist with confirmed prices');
select is((select count(*)::int from public.allergens), 14, 'the 14 mandatory allergens exist');
select * from finish();
rollback;
