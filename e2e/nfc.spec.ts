import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// P1.5: una mesa abierta con la etiqueta NFC no pide confirmación del mesero: el primer pedido va directo a cocina.
test("la mesa abierta por NFC envía el pedido directo a cocina", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(60_000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const org = must(await admin.from("organizations").insert({ name: `Org NFC ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local NFC ${suffix}`, slug: `nfc-${suffix}`, staff_code: `N${suffix.slice(0, 5).toUpperCase()}`,
    order_mode: "directo",
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({
    payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active",
  }).select("id"));
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("id, nfc_token").single());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/m/${table.nfc_token}`);
  await page.getByRole("button", { name: "Ver menú" }).click();

  await page.getByRole("button", { name: "Agregar Sopa", exact: true }).click();
  await page.getByRole("group", { name: "Cantidad de Sopa" }).getByRole("button", { name: "Agregar · Bs 15,00" }).click();
  await page.getByRole("button", { name: /Ver pedido \(1\)/ }).click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await cart.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(cart.getByRole("status").filter({ hasText: "¡Enviado a cocina!" })).toBeVisible();

  const session = must(await admin.from("table_sessions").select("id, opened_via").eq("table_id", table.id).eq("status", "open").single());
  expect(session.opened_via).toBe("nfc");
  const orders = must(await admin.from("orders").select("status").eq("session_id", session.id));
  expect(orders.map((o) => o.status)).toEqual(["sent"]);
});
