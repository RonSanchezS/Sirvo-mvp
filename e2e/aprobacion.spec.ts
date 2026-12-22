import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// P1.4: con el local en modo aprobación, todo pedido espera al mesero, incluso después de confirmar el primero.
test("en modo aprobación cada pedido espera la confirmación del mesero", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(60_000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const org = must(await admin.from("organizations").insert({ name: `Org Aprobacion ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Aprobacion ${suffix}`, slug: `aprobacion-${suffix}`, staff_code: `A${suffix.slice(0, 5).toUpperCase()}`,
    order_mode: "aprobacion",
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({
    payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active",
  }).select("id"));
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  for (const [position, name] of [[1, "Sopa"], [2, "Flan"]] as const) {
    const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name, position }).select("id").single());
    must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  }
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("id, qr_token").single());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/m/${table.qr_token}`);
  await page.getByRole("button", { name: "Ver menú" }).click();

  // Agrega un plato con el contador de la tarjeta, abre el carrito y envía.
  async function addAndSend(dish: string, count: number) {
    await page.getByRole("button", { name: `Agregar ${dish}`, exact: true }).click();
    await page.getByRole("group", { name: `Cantidad de ${dish}` }).getByRole("button", { name: "Agregar · Bs 15,00" }).click();
    await page.getByRole("button", { name: new RegExp(`Ver pedido \\(${count}\\)`) }).click();
    const cart = page.getByRole("dialog", { name: "Carrito" });
    await cart.getByRole("button", { name: "Enviar pedido" }).click();
    await expect(cart.getByRole("status").filter({ hasText: "Esperando confirmación del mesero" })).toBeVisible();
    return cart;
  }

  const cart = await addAndSend("Sopa", 1);
  await cart.getByRole("button", { name: "Volver al menú" }).click();
  await expect(cart).toHaveCount(0);

  // El mesero confirma el primer pedido (lo que hace confirm_order): sale a cocina y la mesa queda confirmada.
  const session = must(await admin.from("table_sessions").select("id").eq("table_id", table.id).eq("status", "open").single());
  must(await admin.from("orders").update({ status: "sent", sent_at: new Date().toISOString() }).eq("session_id", session.id).select("id"));
  must(await admin.from("table_sessions").update({ first_order_confirmed: true }).eq("id", session.id).select("id"));

  // En modo aprobación el segundo pedido también queda por confirmar.
  const cart2 = await addAndSend("Flan", 1);
  await cart2.getByRole("button", { name: "Volver al menú" }).click();

  const orders = must(await admin.from("orders").select("status").eq("session_id", session.id));
  expect(orders.map((o) => o.status).sort()).toEqual(["pending_confirmation", "sent"]);
});
