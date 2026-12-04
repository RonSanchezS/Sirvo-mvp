-- Datos de referencia que necesitan todos los entornos, incluidos los alojados.
-- Antes estaban en seed.sql, que solo se ejecuta en local.
insert into public.plans (key, name, monthly_price_cents, annual_price_cents, active)
values
  ('entrada', 'Entrada', 25000, 264000, true),
  ('principal', 'Principal', 40000, 422400, true),
  ('banquete', 'Banquete', 55000, 580800, true)
on conflict (key) do nothing;

insert into public.allergens (code, name)
values
  ('gluten', 'Gluten'),
  ('crustaceos', 'Crustáceos'),
  ('huevo', 'Huevo'),
  ('pescado', 'Pescado'),
  ('mani', 'Maní'),
  ('soya', 'Soya'),
  ('leche', 'Leche'),
  ('frutos_cascara', 'Frutos de cáscara'),
  ('apio', 'Apio'),
  ('mostaza', 'Mostaza'),
  ('sesamo', 'Sésamo'),
  ('sulfitos', 'Sulfitos'),
  ('altramuces', 'Altramuces'),
  ('moluscos', 'Moluscos')
on conflict (code) do nothing;
