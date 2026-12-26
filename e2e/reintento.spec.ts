import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  return createClient(url, secret, { auth: { persistSession: false } });
}

async function seedLocal(admin: ReturnType<typeof connect>, tag: string) {
  const suffix = randomUUID().slice(0, 8);
  const org = must(await admin.from("organizations").insert({ name: `Org ${tag} ${suffix}` }).select("id").single());
  const staffCode = `R${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local ${tag} ${suffix}`, slug: `${tag.toLowerCase()}-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  return { local, staffCode, dish };
}

test("si la mesa se traslada y cierra entre lecturas, el comensal decide si la vuelve a abrir", async ({ page }) => {
  const admin = connect();
  const { local } = await seedLocal(admin, "Traslado");
  const tables = must(await admin.from("tables").insert([1, 2].map((number) => ({ local_id: local.id, number })))
    .select("id, number, qr_token"));
  const original = tables.find(({ number }) => number === 1)!;
  const destination = tables.find(({ number }) => number === 2)!;

  await page.goto(`/m/${original.qr_token}`);
  const menu = page.getByRole("button", { name: "Ver menú" });
  await expect(menu).toBeVisible();
  must(await admin.from("table_sessions").update({ table_id: destination.id, status: "closed", closed_at: new Date().toISOString() })
    .eq("table_id", original.id).select("id").single());
  await menu.click();

  const closed = page.getByRole("dialog", { name: "Mesa cerrada" });
  await expect(closed).toBeVisible();
  const openSessions = async () => must(await admin.from("table_sessions").select("table_id").eq("local_id", local.id).eq("status", "open"));
  expect(await openSessions()).toEqual([]);
  await closed.getByRole("button", { name: "Sí, seguir pidiendo" }).click();
  await expect(closed).toHaveCount(0);
  expect(await openSessions()).toEqual([{ table_id: destination.id }]);
});

// P1.7 / D19: un envío que falla por la red se reintenta con la misma clave y nunca duplica el pedido.
test("el comensal reenvía su pedido tras perder la conexión y queda un solo pedido", async ({ page, context }) => {
  const admin = connect();
  test.setTimeout(90_000);
  const { local, dish } = await seedLocal(admin, "Reintento");
  must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  // Se abre por NFC (modo directo): el pedido va derecho a cocina.
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("nfc_token").single());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/m/${table.nfc_token}`);
  await page.getByRole("button", { name: "Ver menú" }).click();
  await page.getByRole("button", { name: "Agregar Sopa" }).click();
  await page.getByRole("group", { name: "Cantidad de Sopa" }).getByRole("button", { name: "Agregar · Bs 15,00" }).click();
  await page.getByRole("button", { name: /Ver pedido \(1\)/ }).click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart.getByText("Bs 15,00").first()).toBeVisible();

  // Sin red: tres reintentos automáticos (1, 2 y 4 s) y el botón pasa a "Reintentar".
  await context.setOffline(true);
  await cart.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(cart.getByRole("alert")).toHaveText("El pedido no se envió: falló la conexión. Toca Reintentar.", { timeout: 20_000 });
  const retry = cart.getByRole("button", { name: "Reintentar" });
  await expect(retry).toBeEnabled();

  await context.setOffline(false);
  await retry.click();
  await expect(cart.getByRole("status").filter({ hasText: "¡Enviado a cocina!" })).toBeVisible({ timeout: 20_000 });

  const session = must(await admin.from("table_sessions").select("id, opened_via").eq("local_id", local.id).single());
  expect(session.opened_via).toBe("nfc");
  const orders = must(await admin.from("orders").select("status").eq("session_id", session.id));
  expect(orders).toEqual([{ status: "sent" }]);
});

test("el mesero reintenta un cobro sin conexión y queda un solo pago", async ({ page, context }) => {
  const admin = connect();
  test.setTimeout(90_000);
  const { local, staffCode, dish } = await seedLocal(admin, "ReintentoCobro");
  const pin = "5139";
  const phone = `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const meseroId = randomUUID();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: staffEmail(meseroId), password: derivePassword(meseroId, pin), email_confirm: true,
  });
  expect(userError).toBeNull();
  must(await admin.from("staff").insert({
    id: meseroId, local_id: local.id, name: "Mesero Reintento", phone, auth_user_id: created.user!.id, login_kind: "pin", pin_must_change: false,
  }).select("id"));
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: meseroId, role: "mesero" }).select("staff_id"));
  must(await admin.from("shifts").insert({ local_id: local.id, staff_id: meseroId }).select("id"));
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("id").single());
  const session = must(await admin.from("table_sessions").insert({
    local_id: local.id, table_id: table.id, status: "open", opened_via: "qr", assigned_staff_id: meseroId,
  }).select("id").single());
  const order = must(await admin.from("orders").insert({
    local_id: local.id, session_id: session.id, device_uid: null, source: "mesero", status: "sent", idempotency_key: randomUUID(),
    sent_at: new Date().toISOString(),
  }).select("id").single());
  must(await admin.from("order_items").insert({
    local_id: local.id, session_id: session.id, order_id: order.id, dish_id: dish.id, dish_name: "Sopa", portion_name: "Única",
    removed_ingredients: [], extras: [], unit_price_cents: 3500, allergens: [], state: "entregado", delivered_at: new Date().toISOString(),
  }).select("id"));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ingresar");
  await page.evaluate((c) => {
    localStorage.setItem("sirvo.localCode", c);
    localStorage.setItem("sirvo:avisos-despues", "1");
  }, staffCode);
  await page.reload();
  await page.getByLabel("Celular").fill(phone);
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/mesero$/);

  await page.getByTestId("mesa-1").click();
  const account = page.getByRole("region", { name: "Cuenta" });
  await expect(account).toContainText("Bs 35,00");
  await account.getByRole("button", { name: "Cobrar" }).click();
  const pay = page.getByRole("dialog", { name: /Cobrar mesa 1/ });
  await pay.getByLabel("Monto (Bs)").fill("35,00");

  // Sin red: tras los reintentos automáticos (1, 2 y 4 s) pide tocar otra vez, con la misma clave.
  await context.setOffline(true);
  await pay.getByRole("button", { name: "Registrar pago" }).click();
  await expect(pay.getByRole("alert")).toHaveText(/Falló la conexión y no sabemos si se registró/, { timeout: 20_000 });
  await expect(pay.getByLabel("Monto (Bs)")).toBeDisabled();
  const payments = async () => must(await admin.from("payments").select("kind, amount_cents").eq("session_id", session.id));
  expect(await payments()).toEqual([]);

  await context.setOffline(false);
  await pay.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Mesa 1 cerrada." })).toBeVisible({ timeout: 20_000 });
  expect(await payments()).toEqual([{ kind: "payment", amount_cents: 3500 }]);
});
