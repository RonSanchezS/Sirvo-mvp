import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// SCRUM-32: mismo arranque que mesas.spec.ts. Mesa 1 del mesero con un plato listo, mesa 2 ocupada por otro y mesa 3 libre.
test("el mesero entrega un plato, traslada la mesa a una libre y la libera con motivo", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(90_000);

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
  const org = must(await admin.from("organizations").insert({ name: `Org Entregar ${suffix}` }).select("id").single());
  const staffCode = `E${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Entregar ${suffix}`, slug: `entregar-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const otherId = randomUUID();
  must(await admin.from("staff").insert([
    { id: meseroId, local_id: local.id, name: "Mesero Entregar", phone: meseroPhone, auth_user_id: created.user!.id, login_kind: "pin", pin_must_change: false },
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
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  const order = must(await admin.from("orders").insert({
    local_id: local.id, session_id: s1, device_uid: randomUUID(), source: "qr", status: "sent", idempotency_key: randomUUID(),
    sent_at: new Date().toISOString(),
  }).select("id").single());
  const item = must(await admin.from("order_items").insert({
    local_id: local.id, session_id: s1, order_id: order.id, dish_id: dish.id, dish_name: "Sopa", portion_name: "Única",
    removed_ingredients: [], extras: [], unit_price_cents: 1500, allergens: [], state: "listo", ready_at: new Date().toISOString(),
  }).select("id").single());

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

  // CA-01: entregar desde Listos; la sesión sigue abierta porque queda saldo.
  await page.getByRole("tab", { name: /^Listos/ }).click();
  await page.getByRole("button", { name: "Entregar en mesa 1: Sopa" }).click();
  await expect(page.getByText("No tienes platos listos para retirar.")).toBeVisible();
  const delivered = must(await admin.from("order_items").select("state, delivered_at").eq("id", item.id).single());
  expect(delivered.state).toBe("entregado");
  expect(delivered.delivered_at).not.toBeNull();
  expect(must(await admin.from("table_sessions").select("status").eq("id", s1).single()).status).toBe("open");

  // CA-02: trasladar solo ofrece mesas libres; la sesión pasa a la mesa 3 sin copiarse.
  await page.getByRole("tab", { name: "Mesas" }).click();
  await page.getByTestId("mesa-1").click();
  await page.getByRole("button", { name: "Trasladar" }).click();
  const move = page.getByRole("dialog", { name: /Trasladar mesa 1/ });
  await expect(move.getByRole("button", { name: "Trasladar a mesa 2" })).toHaveCount(0);
  await move.getByRole("button", { name: "Trasladar a mesa 3" }).click();
  // Comprueba el traslado en la base antes de verificar que la pantalla siguió la sesión.
  await expect.poll(async () => must(await admin.from("table_sessions").select("table_id, status").eq("id", s1).single()))
    .toEqual({ table_id: tables[2].id, status: "open" });
  expect(must(await admin.from("orders").select("id").eq("session_id", s1))).toEqual([{ id: order.id }]);
  expect(must(await admin.from("table_sessions").select("id").eq("local_id", local.id))).toHaveLength(2);

  const destination = page.getByRole("dialog", { name: "Mesa 3", exact: true });
  await expect(destination.getByRole("heading", { name: "Mesa 3", exact: true })).toBeVisible();
  await expect(destination.getByText("Sopa")).toBeVisible();
  await expect(page.getByText("Mesa 3 cerrada.")).toHaveCount(0);

  // CA-03: liberar pide motivo y muestra el saldo pendiente; la mesa y la de origen del traslado quedan por recoger.
  await page.getByRole("button", { name: "Liberar" }).click();
  const release = page.getByRole("dialog", { name: /Liberar mesa 3/ });
  await expect(release.getByText("Saldo pendiente: Bs 15,00")).toBeVisible();
  await expect(release.getByRole("button", { name: "Liberar" })).toBeDisabled();
  await release.getByLabel("Motivo").fill("Se fueron sin pagar");
  await release.getByRole("button", { name: "Liberar" }).click();
  await expect(page.getByTestId("mesa-3")).toContainText("Por recoger");
  await expect(page.getByTestId("mesa-1")).toContainText("Por recoger");
  expect(must(await admin.from("table_sessions").select("status").eq("id", s1).single()).status).toBe("closed");
  // audit_log no se expone ni a service_role; la auditoría (motivo y saldo pendiente) la cubre 260-deliver-transfer-release.test.sql.
});
