import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { TERMS_VERSION } from "../src/lib/terms.ts";

// Tablet horizontal de 1024 px (RN-04 de SCRUM-26).
test.use({ viewport: { width: 1024, height: 768 }, isMobile: false, hasTouch: true });

test("la cocina empieza un plato, lo ve en Preparando y lo deshace", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) return;
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  // Local propio con un pedido enviado (mismo patrón que catalogo.spec.ts). El dueño también puede abrir el KDS.
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const email = `kds-${suffix}@example.org`;
  const password = `Kds-${randomUUID()}aA9`;
  const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  expect(userError).toBeNull();
  const userId = created.user!.id;
  const org = must(await admin.from("organizations").insert({ name: `Org KDS ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local KDS ${suffix}`, slug: `kds-${suffix}`, staff_code: `K${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const staffId = randomUUID();
  must(await admin.from("staff").insert({
    id: staffId, local_id: local.id, name: "Dueño KDS", phone: `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`,
    auth_user_id: userId, login_kind: "email", pin_must_change: false,
  }).select("id"));
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: staffId, role: "dueno" }).select("staff_id"));
  must(await admin.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION }).select("id"));

  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 5 }).select("id").single());
  const session = must(await admin.from("table_sessions").insert({
    local_id: local.id, table_id: table.id, status: "open", opened_via: "qr",
  }).select("id").single());
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({
    local_id: local.id, category_id: category.id, name: "Silpancho", position: 1,
  }).select("id").single());
  const order = must(await admin.from("orders").insert({
    local_id: local.id, session_id: session.id, source: "qr", status: "sent", idempotency_key: randomUUID(), sent_at: new Date().toISOString(),
  }).select("id").single());
  must(await admin.from("order_items").insert({
    local_id: local.id, session_id: session.id, order_id: order.id, dish_id: dish.id, dish_name: "Silpancho",
    portion_name: "Entera", removed_ingredients: [], extras: [], unit_price_cents: 3500, allergens: ["mani"], state: "nuevo",
  }).select("id"));

  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/kds");
  const nuevos = page.getByRole("region", { name: "Nuevos" });
  const preparando = page.getByRole("region", { name: "Preparando" });
  const card = nuevos.getByRole("article", { name: /^Mesa 5 · \d{2}:\d{2}$/ });
  await expect(card.getByText("Silpancho · Entera")).toBeVisible();
  await expect(card.getByText("ALERGIA: Maní")).toBeVisible();
  await expect(card.getByRole("button", { name: "No se puede sin alérgeno" })).toBeVisible();

  await card.getByRole("button", { name: "Empezar" }).click();
  await expect(preparando.getByText("Silpancho · Entera")).toBeVisible();
  await expect(nuevos.getByText("Silpancho · Entera")).toHaveCount(0);
  const toast = page.getByRole("status").filter({ hasText: "Silpancho · Mesa 5 pasó a Preparando" });
  await expect(toast).toBeVisible();

  await toast.getByRole("button", { name: "Deshacer" }).click();
  await expect(nuevos.getByText("Silpancho · Entera")).toBeVisible();
  await expect(preparando.getByText("Silpancho · Entera")).toHaveCount(0);
  const { data: item } = await admin.from("order_items").select("state").eq("order_id", order.id).single();
  expect(item?.state).toBe("nuevo");
});
