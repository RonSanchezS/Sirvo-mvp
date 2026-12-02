insert into public.plans (key, name, monthly_price_cents, annual_price_cents, active)
values
  ('entrada', 'Entrada', 0, 0, true),
  ('principal', 'Principal', 0, 0, true),
  ('banquete', 'Banquete', 0, 0, true)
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
