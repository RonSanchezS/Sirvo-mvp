import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

// Tablet horizontal para la cocina (como kds.spec.ts); el mesero usa su propio contexto móvil.
test.use({ viewport: { width: 1024, height: 768 }, isMobile: false, hasTouch: true });

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// P1.6: la cocina rechaza un plato con alergia; el mesero asignado recibe el aviso y la cuenta no lo suma.
test("rechazar un plato por alérgeno avisa al mesero y no suma a la cuenta", async ({ page, browser, baseURL }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(90_000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const phone = () => `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const cocinaPin = "4827";
  const meseroPin = "5139";
  const cocinaPhone = phone();
  const meseroPhone = phone();

  const cocinaId = randomUUID();
  const meseroId = randomUUID();
  const mkUser = async (id: string, pin: string) => {
    const { data, error } = await admin.auth.admin.createUser({ email: staffEmail(id), password: derivePassword(id, pin), email_confirm: true });
    expect(error).toBeNull();
    return data.user!.id;
  };
  const cocinaAuth = await mkUser(cocinaId, cocinaPin);
  const meseroAuth = await mkUser(meseroId, meseroPin);
  const org = must(await admin.from("organizations").insert({ name: `Org Alergeno ${suffix}` }).select("id").single());
  const staffCode = `A${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Alergeno ${suffix}`, slug: `alergeno-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  must(await admin.from("staff").insert([
    { id: cocinaId, local_id: local.id, name: "Cocina Alergeno", phone: cocinaPhone, auth_user_id: cocinaAuth, login_kind: "pin", pin_must_change: false },
    { id: meseroId, local_id: local.id, name: "Mesero Alergeno", phone: meseroPhone, auth_user_id: meseroAuth, login_kind: "pin", pin_must_change: false },
  ]).select("id"));
  must(await admin.from("staff_roles").insert([
    { local_id: local.id, staff_id: cocinaId, role: "cocina" },
    { local_id: local.id, staff_id: meseroId, role: "mesero" },
  ]).select("staff_id"));

  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 5 }).select("id").single());
  const session = must(await admin.from("table_sessions").insert({
    local_id: local.id, table_id: table.id, status: "open", opened_via: "qr", assigned_staff_id: meseroId,
  }).select("id").single());
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dishes = must(await admin.from("dishes").insert([
    { local_id: local.id, category_id: category.id, name: "Silpancho", position: 1 },
    { local_id: local.id, category_id: category.id, name: "Sopa", position: 2 },
  ]).select("id, name"));
  const dishId = (name: string) => dishes.find((d) => d.name === name)!.id;
  // El pedido va "sent": el saldo solo cuenta pedidos confirmados (migración balance_confirmed_only).
  const order = must(await admin.from("orders").insert({
    local_id: local.id, session_id: session.id, source: "qr", status: "sent", idempotency_key: randomUUID(), sent_at: new Date().toISOString(),
  }).select("id").single());
  must(await admin.from("order_items").insert(["Silpancho", "Sopa"].map((name) => ({
    local_id: local.id, session_id: session.id, order_id: order.id, dish_id: dishId(name), dish_name: name,
    portion_name: "Entera", removed_ingredients: [], extras: [], unit_price_cents: 3500,
    allergens: name === "Silpancho" ? ["mani"] : [], state: "nuevo",
  }))).select("id"));
  // La vista exige un usuario autorizado incluso cuando se usa la clave de servicio.
  const waiterClient = createClient(url, secret, { auth: { persistSession: false } });
  const { error: signInError } = await waiterClient.auth.signInWithPassword({
    email: staffEmail(meseroId), password: derivePassword(meseroId, meseroPin),
  });
  expect(signInError).toBeNull();
  const balance = async () => must(await waiterClient.from("session_balance_v").select("total_cents").eq("session_id", session.id).single()).total_cents;
  expect(await balance()).toBe(7000);

  // Cocina: rechaza el plato con alergia.
  await page.goto("/ingresar");
  await page.getByLabel("Código del local").fill(staffCode);
  await page.getByLabel("Celular").fill(cocinaPhone);
  await page.getByLabel("PIN", { exact: true }).fill(cocinaPin);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/kds$/);
  const nuevos = page.getByRole("region", { name: "Nuevos", exact: true });
  await expect(nuevos.getByText("Silpancho · Entera")).toBeVisible();
  // Solo el plato con alergia ofrece el botón.
  await expect(nuevos.getByRole("button", { name: "No se puede sin alérgeno" })).toHaveCount(1);
  await nuevos.getByRole("button", { name: "No se puede sin alérgeno" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Rechazar Silpancho?" });
  await dialog.getByRole("button", { name: "Rechazar plato" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(nuevos.getByText("Silpancho · Entera")).toHaveCount(0);

  const items = must(await admin.from("order_items").select("dish_name, state").eq("order_id", order.id));
  expect(Object.fromEntries(items.map((i) => [i.dish_name, i.state]))).toEqual({ Silpancho: "rechazado", Sopa: "nuevo" });
  const notes = must(await admin.from("notifications").select("staff_id, kind").eq("local_id", local.id).eq("kind", "alergeno_rechazado"));
  expect(notes).toEqual([{ staff_id: meseroId, kind: "alergeno_rechazado" }]);
  expect(await balance()).toBe(3500);

  // Mesero (otro contexto): ve el plato rechazado en el detalle de la mesa 5.
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  try {
    const mesero = await context.newPage();
    await mesero.goto("/ingresar");
    await mesero.evaluate((c) => {
      localStorage.setItem("sirvo.localCode", c);
      localStorage.setItem("sirvo:avisos-despues", "1");
    }, staffCode);
    await mesero.reload();
    await mesero.getByLabel("Celular").fill(meseroPhone);
    await mesero.getByLabel("PIN", { exact: true }).fill(meseroPin);
    await mesero.getByRole("button", { name: "Ingresar" }).click();
    await expect(mesero).toHaveURL(/\/mesero$/);
    await mesero.getByTestId("mesa-5").click();
    const rejected = mesero.getByRole("region", { name: "Rechazados por alérgeno" });
    await expect(rejected.getByText("Silpancho")).toBeVisible();
    await expect(rejected.getByText("Rechazado", { exact: true })).toBeVisible();
    await expect(rejected.getByText("Motivo: No se puede sin alérgeno")).toBeVisible();
  } finally {
    await context.close();
  }
});
