import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// SCRUM-31: un mesero (PIN) con la mesa 1 llamando y con un pedido por confirmar, la mesa 2 de otra persona y la 3 libre.
test("el mesero atiende, confirma, agrega pedido, anula y abre una mesa desde Mesas", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  // Recorre todo el flujo de la pestaña Mesas en una sola prueba: más largo que el límite por defecto de 30 s.
  test.setTimeout(90_000);
  // shortcut: trazas para ubicar un cuelgue en CI (no hay reporte de Playwright); quitar cuando pase.
  console.log("[mesas] inicio", Date.now());
  page.on("pageerror", (e) => console.log("[mesas] pageerror", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log("[mesas] console", m.text().slice(0, 300)); });
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const pin = "5139";
  const phone = () => `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const meseroPhone = phone();

  const meseroId = randomUUID();
  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: staffEmail(meseroId), password: derivePassword(meseroId, pin), email_confirm: true,
  });
  expect(userError).toBeNull();
  const org = must(await admin.from("organizations").insert({ name: `Org Mesas ${suffix}` }).select("id").single());
  const staffCode = `M${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Mesas ${suffix}`, slug: `mesas-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const otherId = randomUUID();
  must(await admin.from("staff").insert([
    { id: meseroId, local_id: local.id, name: "Mesero Mesas", phone: meseroPhone, auth_user_id: created.user!.id, login_kind: "pin", pin_must_change: false },
    { id: otherId, local_id: local.id, name: "Otro Mesero", phone: phone(), login_kind: "pin", pin_must_change: false },
  ]).select("id"));
  must(await admin.from("staff_roles").insert([
    { local_id: local.id, staff_id: meseroId, role: "mesero" },
    { local_id: local.id, staff_id: otherId, role: "mesero" },
  ]).select("staff_id"));
  const tables = must(await admin.from("tables").insert([1, 2, 3].map((number) => ({ local_id: local.id, number }))).select("id, number"))
    .sort((a, b) => a.number - b.number);
  const sessions = must(await admin.from("table_sessions").insert([
    { local_id: local.id, table_id: tables[0].id, status: "open", opened_via: "qr", assigned_staff_id: meseroId },
    { local_id: local.id, table_id: tables[1].id, status: "open", opened_via: "qr", assigned_staff_id: otherId },
  ]).select("id"));
  const s1 = sessions[0].id;
  const device = randomUUID();
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  const pending = must(await admin.from("orders").insert({
    local_id: local.id, session_id: s1, device_uid: device, source: "qr", status: "pending_confirmation", idempotency_key: randomUUID(),
  }).select("id").single());
  const firstItem = must(await admin.from("order_items").insert({
    local_id: local.id, session_id: s1, order_id: pending.id, dish_id: dish.id, dish_name: "Sopa",
    portion_name: "Única", removed_ingredients: [], extras: [], unit_price_cents: 1500, allergens: [], state: "nuevo",
  }).select("id").single());
  const call = must(await admin.from("waiter_calls").insert({ local_id: local.id, session_id: s1, device_uid: device }).select("id").single());

  console.log("[mesas] seed listo", Date.now());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ingresar");
  await page.evaluate((c) => {
    localStorage.setItem("sirvo.localCode", c);
    localStorage.setItem("sirvo:avisos-despues", "1");
  }, staffCode);
  await page.reload();
  await page.getByLabel("Celular").fill(meseroPhone);
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/mesero$/);

  console.log("[mesas] QA-01: pestañas, mis mesas primero y estados con texto.", Date.now());
  // QA-01: pestañas, mis mesas primero y estados con texto.
  for (const name of ["Mesas", "Listos", "Historial"]) await expect(page.getByRole("tab", { name: new RegExp(`^${name}`) })).toBeVisible();
  await expect(page.getByTestId("mesa-1")).toContainText("Llamando");
  await expect(page.getByTestId("mesa-2")).toContainText("Abierta");
  await expect(page.getByTestId("mesa-3")).toContainText("Libre");
  const order = await page.locator("[data-testid^=mesa-]").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
  expect(order).toEqual(["mesa-1", "mesa-2", "mesa-3"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  console.log("[mesas] CA-02: \"Atendido\" resuelve el llamado y la mesa pasa a \"Por ", Date.now());
  // CA-02: "Atendido" resuelve el llamado y la mesa pasa a "Por confirmar".
  await page.getByRole("button", { name: "Atendido, mesa 1" }).click();
  await expect(page.getByTestId("mesa-1")).toContainText("Por confirmar");
  expect(must(await admin.from("waiter_calls").select("resolved_by").eq("id", call.id).single()).resolved_by).toBe(meseroId);

  console.log("[mesas] CA-02: confirmar envía a cocina.", Date.now());
  // CA-02: confirmar envía a cocina.
  await page.getByTestId("mesa-1").click({ timeout: 15_000 });
  console.log("[mesas] detalle abierto", Date.now());
  await page.getByRole("button", { name: "Confirmar" }).click({ timeout: 15_000 });
  console.log("[mesas] confirmar tocado", Date.now());
  await expect(page.getByRole("button", { name: "Confirmar" })).toHaveCount(0, { timeout: 15_000 });
  console.log("[mesas] confirmar oculto", Date.now());
  await expect.poll(async () => must(await admin.from("orders").select("status").eq("id", pending.id).single()).status,
    { timeout: 15_000 }).toBe("sent");
  console.log("[mesas] pedido en sent", Date.now());

  console.log("[mesas] CA-03: pedido del mesero con cantidad 2, directo a cocina.", Date.now());
  // CA-03: pedido del mesero con cantidad 2, directo a cocina.
  await page.getByRole("button", { name: "Agregar pedido" }).click();
  await page.getByRole("button", { name: "Agregar Sopa" }).click();
  await page.getByRole("button", { name: "Más", exact: true }).click();
  await page.getByRole("button", { name: /Agregar al pedido/ }).click();
  await expect(page.getByText("2 × Sopa")).toBeVisible();
  await page.getByRole("button", { name: /Enviar a cocina/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "¡Enviado a cocina!" })).toBeVisible();
  const staffOrders = must(await admin.from("orders").select("id, status, device_uid").eq("session_id", s1).eq("source", "mesero"));
  expect(staffOrders).toHaveLength(1);
  expect(staffOrders[0]).toMatchObject({ status: "sent", device_uid: null });
  const staffItems = must(await admin.from("order_items").select("id").eq("order_id", staffOrders[0].id));
  expect(staffItems).toHaveLength(2);

  console.log("[mesas] CA-02: anular pide motivo.", Date.now());
  // CA-02: anular pide motivo.
  await page.getByRole("button", { name: "Anular Sopa" }).first().click();
  const dialog = page.getByRole("dialog", { name: /Anular Sopa/ });
  await expect(dialog.getByRole("button", { name: "Anular" })).toBeDisabled();
  await dialog.getByLabel("Motivo").fill("Pidió otro plato");
  await dialog.getByRole("button", { name: "Anular" }).click();
  await expect(page.getByText("Única · Pidió otro plato")).toBeVisible();
  expect(must(await admin.from("order_items").select("state, void_reason").eq("id", firstItem.id).single()))
    .toEqual({ state: "anulado", void_reason: "Pidió otro plato" });

  console.log("[mesas] Listos: un plato listo de mi mesa aparece en la pestaña.", Date.now());
  // Listos: un plato listo de mi mesa aparece en la pestaña.
  must(await admin.from("order_items").update({ state: "listo", ready_at: new Date().toISOString() })
    .eq("id", staffItems[0].id).select("id"));
  await page.getByRole("button", { name: "Volver a mesas" }).click();
  await page.getByRole("tab", { name: /^Listos/ }).click();
  await expect(page.getByRole("tabpanel").getByText("Mesa 1 · Única")).toBeVisible();
  await page.getByRole("tab", { name: "Historial" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("pronto");

  console.log("[mesas] CA-03: abrir a mano la mesa libre.", Date.now());
  // CA-03: abrir a mano la mesa libre.
  await page.getByRole("tab", { name: "Mesas" }).click();
  await page.getByTestId("mesa-3").click();
  await page.getByRole("button", { name: "Abrir mesa" }).click();
  await expect(page.getByRole("button", { name: "Agregar pedido" })).toBeVisible();
  const opened = must(await admin.from("table_sessions").select("opened_via, assigned_staff_id").eq("table_id", tables[2].id).eq("status", "open").single());
  expect(opened).toEqual({ opened_via: "mesero", assigned_staff_id: meseroId });
});
