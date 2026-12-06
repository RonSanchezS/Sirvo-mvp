import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { TERMS_VERSION } from "../src/lib/terms.ts";

test.use({ viewport: { width: 390, height: 844 } });

// SCRUM-37: el dueño ve el reporte del día operativo en curso y un estado vacío en un rango sin ventas.
test("el dueño ve pedidos, ítems, total y top del día, y un rango sin ventas queda vacío", async ({ page }) => {
  test.setTimeout(90_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) return;
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const email = `reporte-${suffix}@example.org`;
  const password = `Rep-${randomUUID()}aA9`;
  const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  expect(userError).toBeNull();
  const userId = created.user!.id;
  const org = must(await admin.from("organizations").insert({ name: `Org reporte ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local reporte ${suffix}`, slug: `rep-${suffix}`, staff_code: `R${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const staffId = randomUUID();
  must(await admin.from("staff").insert({
    id: staffId, local_id: local.id, name: "Dueño reporte", phone: `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`,
    auth_user_id: userId, login_kind: "email", pin_must_change: false,
  }).select("id"));
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: staffId, role: "dueno" }).select("staff_id"));
  must(await admin.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION }).select("id"));

  // Un pedido enviado ahora: Sopa ×2 (15,00 + 20,00), Pique ×1 (25,50) y un ítem anulado que no cuenta.
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("id").single());
  const session = must(await admin.from("table_sessions").insert({
    local_id: local.id, table_id: table.id, status: "open", opened_via: "qr",
  }).select("id").single());
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dishes = must(await admin.from("dishes").insert([
    { local_id: local.id, category_id: category.id, name: "Sopa", position: 1 },
    { local_id: local.id, category_id: category.id, name: "Pique", position: 2 },
  ]).select("id, name"));
  const dishId = (name: string) => dishes.find((d) => d.name === name)!.id;
  const order = must(await admin.from("orders").insert({
    local_id: local.id, session_id: session.id, source: "mesero", status: "sent", idempotency_key: randomUUID(),
    sent_at: new Date().toISOString(),
  }).select("id").single());
  must(await admin.from("order_items").insert(([
    ["Sopa", 1500, "entregado"], ["Sopa", 2000, "entregado"], ["Pique", 2550, "listo"], ["Pique", 9999, "anulado"],
  ] as const).map(([name, unit_price_cents, state]) => ({
    local_id: local.id, session_id: session.id, order_id: order.id, dish_id: dishId(name), dish_name: name, portion_name: "Única",
    removed_ingredients: [], extras: [], unit_price_cents, allergens: [], state,
  }))).select("id"));

  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole("link", { name: "Reporte", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/reporte$/);

  // CA-01: por defecto, el día operativo en curso.
  const days = page.getByRole("region", { name: "Ventas por día" });
  const dayRows = days.locator("tbody tr");
  await expect(dayRows).toHaveCount(1);
  await expect(dayRows.first().getByRole("cell")).toHaveText([/^\d{2}\/\d{2}\/\d{4}$/, "1", "3", "Bs 60,50"]);
  const topRows = page.getByRole("region", { name: "Platos más vendidos" }).locator("tbody tr");
  await expect(topRows).toHaveCount(2);
  await expect(topRows.nth(0).getByRole("cell")).toHaveText(["1", "Sopa", "2"]);
  await expect(topRows.nth(1).getByRole("cell")).toHaveText(["2", "Pique", "1"]);

  // CA-02: un rango sin ventas muestra el estado vacío, sin tablas.
  await page.getByLabel("Desde", { exact: true }).fill("2020-01-01");
  await page.getByLabel("Hasta", { exact: true }).fill("2020-01-05");
  await page.getByRole("button", { name: "Ver reporte", exact: true }).click();
  await expect(page).toHaveURL(/desde=2020-01-01&hasta=2020-01-05/);
  await expect(page.getByRole("status").filter({ hasText: "No hay ventas entre el 01/01/2020 y el 05/01/2020." })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ventas por día" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Platos más vendidos" })).toHaveCount(0);
});
