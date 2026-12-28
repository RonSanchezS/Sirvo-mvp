import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// SCRUM-35: mismo arranque que entregar.spec.ts. Mesa 1 del mesero con dos platos entregados (Bs 35,00).
// SCRUM-34: el mesero está en turno; el Historial empieza vacío y al final muestra la mesa cerrada.
test("el mesero cobra en dos partes, la mesa se cierra sola y aparece en su historial", async ({ page }) => {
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
  const org = must(await admin.from("organizations").insert({ name: `Org Cobro ${suffix}` }).select("id").single());
  const staffCode = `C${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Cobro ${suffix}`, slug: `cobro-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const otherId = randomUUID();
  must(await admin.from("staff").insert([
    { id: meseroId, local_id: local.id, name: "Mesero Cobro", phone: meseroPhone, auth_user_id: created.user!.id, login_kind: "pin", pin_must_change: false },
    { id: otherId, local_id: local.id, name: "Otro Mesero", phone: phone(), login_kind: "pin", pin_must_change: false },
  ]).select("id"));
  must(await admin.from("staff_roles").insert([
    { local_id: local.id, staff_id: meseroId, role: "mesero" },
    { local_id: local.id, staff_id: otherId, role: "mesero" },
  ]).select("staff_id"));
  must(await admin.from("shifts").insert({ local_id: local.id, staff_id: meseroId }).select("id"));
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
    local_id: local.id, session_id: s1, device_uid: null, source: "mesero", status: "sent", idempotency_key: randomUUID(),
    sent_at: new Date().toISOString(),
  }).select("id").single());
  must(await admin.from("order_items").insert([1500, 2000].map((unit_price_cents) => ({
    local_id: local.id, session_id: s1, order_id: order.id, dish_id: dish.id, dish_name: "Sopa", portion_name: "Única",
    removed_ingredients: [], extras: [], unit_price_cents, allergens: [], state: "entregado", delivered_at: new Date().toISOString(),
  }))).select("id"));
  const payments = async () => must(await admin.from("payments").select("kind, method, amount_cents, reference").eq("session_id", s1).order("created_at"));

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

  // SCRUM-34 CA-03: turno sin cierres -> estado vacío.
  await page.getByRole("tab", { name: "Historial" }).click();
  await expect(page.getByRole("tabpanel")).toHaveText("Todavía no cerraste mesas.");
  await page.getByRole("tab", { name: "Mesas" }).click();

  await page.getByTestId("mesa-1").click();
  const account = page.getByRole("region", { name: "Cuenta" });
  await expect(account).toContainText("Bs 35,00");

  // CA-04 + CA-01: "Partes iguales (2)" propone Bs 17,50; un doble toque registra un solo pago (D19).
  await account.getByRole("button", { name: "Cobrar" }).click();
  let pay = page.getByRole("dialog", { name: /Cobrar mesa 1/ });
  await expect(pay.getByText(/propina|tarjeta/i)).toHaveCount(0);
  await pay.getByRole("button", { name: "Partes iguales (2)" }).click();
  await expect(pay.getByLabel("Monto (Bs)")).toHaveValue("17,50");
  await pay.getByRole("button", { name: "QR", exact: true }).click();
  await pay.getByLabel("Referencia (opcional)").fill(`TX-${suffix}`);
  const pendingPayment = Promise.withResolvers<void>();
  await page.route("**/rest/v1/rpc/register_payment", async (route) => {
    await pendingPayment.promise;
    await route.continue();
  }, { times: 1 });
  try {
    await pay.getByRole("button", { name: "Registrar pago" }).dblclick();
    await expect(pay.getByLabel("Monto (Bs)")).toBeDisabled();
    await expect(pay.getByLabel("Referencia (opcional)")).toBeDisabled();
    await expect(pay.getByRole("button", { name: "Efectivo", exact: true })).toBeDisabled();
    await expect(pay.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(pay).toBeVisible();
  } finally {
    pendingPayment.resolve();
  }
  await expect(page.getByText("Pago registrado: Bs 17,50.")).toBeVisible();
  await expect(account).toContainText("Bs 17,50");
  expect(await payments()).toEqual([{ kind: "payment", method: "qr", amount_cents: 1750, reference: `TX-${suffix}` }]);
  expect(must(await admin.from("table_sessions").select("status").eq("id", s1).single()).status).toBe("open");

  // Pago final en efectivo con "Por ítems": la mesa se cierra sola (D13) y queda por recoger.
  await account.getByRole("button", { name: "Cobrar" }).click();
  pay = page.getByRole("dialog", { name: /Cobrar mesa 1/ });
  // De dos partes queda una, aunque el diálogo se cerró entre los pagos.
  await expect(pay.getByRole("button", { name: "Partes iguales (1)" })).toBeVisible();
  await pay.getByRole("button", { name: "Por ítems" }).click();
  await pay.getByRole("checkbox", { name: /Bs 20,00/ }).check();
  await expect(pay.getByLabel("Monto (Bs)")).toHaveValue("20,00");
  await pay.getByRole("button", { name: "Registrar pago" }).click();
  await expect(pay.getByRole("alert")).toHaveText("El monto supera el saldo disponible.");
  await pay.getByLabel("Monto (Bs)").fill("17,50");
  await pay.getByRole("button", { name: "Registrar pago" }).click();
  // Con la sesión cerrada el detalle vuelve solo al salón: no queda un "Abrir mesa" a un toque.
  await expect(page.getByRole("status").filter({ hasText: "Mesa 1 cerrada. Falta recogerla." })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Mesa 1" })).toHaveCount(0);
  await expect(page.getByTestId("mesa-1")).toContainText("Por recoger");
  expect(must(await admin.from("table_sessions").select("status").eq("id", s1).single()).status).toBe("closed");
  expect((await payments()).map((p) => `${p.method}:${p.amount_cents}`)).toEqual(["qr:1750", "efectivo:1750"]);

  await page.getByTestId("mesa-1").click();
  await page.getByRole("button", { name: "Mesa recogida" }).click();
  await expect(page.getByRole("dialog", { name: "Mesa 1" })).toHaveCount(0);
  await expect(page.getByTestId("mesa-1")).toContainText("Libre");
  expect(must(await admin.from("tables").select("needs_clearing_since").eq("id", tables[0].id).single()).needs_clearing_since).toBeNull();

  // SCRUM-34 CA-01/CA-02: solo la mesa cerrada del mesero, con total, pagos por método y hora; sin propina.
  await page.getByRole("tab", { name: "Historial" }).click();
  const history = page.getByRole("tabpanel");
  await expect(history.getByRole("listitem")).toHaveCount(1);
  const closed = history.getByRole("listitem").first();
  await expect(closed).toContainText("Mesa 1");
  await expect(closed).toContainText("Bs 35,00");
  await expect(closed).toContainText(/Efectivo\s*Bs 17,50/);
  await expect(closed).toContainText(/QR\s*Bs 17,50/);
  await expect(closed).toContainText(/Cerrada a las \d{2}:\d{2}/);
  await expect(history.getByText(/propina/i)).toHaveCount(0);
});
