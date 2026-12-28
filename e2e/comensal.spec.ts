import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// ANIM-4: las pantallas del comensal conservan role="dialog", reciben el foco al abrir y lo devuelven al cerrar.
test("el comensal abre y cierra sus pantallas con el foco correcto", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");
  test.setTimeout(60_000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const org = must(await admin.from("organizations").insert({ name: `Org Comensal ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Comensal ${suffix}`, slug: `comensal-${suffix}`, staff_code: `C${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({
    payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active",
  }).select("id"));
  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  const dish = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Sopa", position: 1 }).select("id").single());
  must(await admin.from("dish_portions").insert({ local_id: local.id, dish_id: dish.id, name: "Única", price_cents: 1500, position: 1 }).select("id"));
  const picante = must(await admin.from("dishes").insert({ local_id: local.id, category_id: category.id, name: "Picante", position: 2 }).select("id").single());
  must(await admin.from("dish_portions").insert([
    { local_id: local.id, dish_id: picante.id, name: "Media", price_cents: 2500, position: 1 },
    { local_id: local.id, dish_id: picante.id, name: "Entera", price_cents: 4000, position: 2 },
  ]).select("id"));
  const table = must(await admin.from("tables").insert({ local_id: local.id, number: 1 }).select("qr_token").single());

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/m/${table.qr_token}`);

  // P1.1: el aviso de la bienvenida abre la política de privacidad pública.
  await page.getByRole("link", { name: "aviso de privacidad" }).click();
  await expect(page.getByRole("heading", { name: "Política de privacidad" })).toBeVisible();
  await page.goto(`/m/${table.qr_token}`);

  await page.getByRole("button", { name: "Ver menú" }).click();

  // Tocar el plato abre su hoja: foco, cierre con botón y cierre arrastrando el asa.
  const addSopa = page.getByRole("button", { name: "Sopa", exact: true });
  await addSopa.click();
  const sheet = page.getByRole("dialog", { name: "Sopa" });
  await expect(sheet).toBeFocused();
  await sheet.getByRole("button", { name: "Cerrar" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(addSopa).toBeFocused();

  // Tocar la foto también abre el detalle.
  const plus = page.getByRole("button", { name: "Agregar Sopa" });
  const plusBox = (await plus.boundingBox())!;
  await page.mouse.click(plusBox.x - 20, plusBox.y - 20);
  const box = (await sheet.getByRole("button", { name: "Cerrar" }).boundingBox())!;
  await page.mouse.move(box.x - 60, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 60, box.y + 250, { steps: 10 });
  await page.mouse.up();
  await expect(sheet).toHaveCount(0);

  // El "+" de un plato con una sola porción abre un contador en la tarjeta: "Cancelar" lo cierra sin agregar.
  await plus.click();
  await expect(page.getByRole("dialog", { name: "Sopa" })).toHaveCount(0);
  const quick = page.getByRole("group", { name: "Cantidad de Sopa" });
  await quick.getByRole("button", { name: "Cancelar" }).click();
  await expect(quick).toHaveCount(0);
  await expect(plus).toBeFocused();

  // Sin porción elegida, "Agregar" lleva de vuelta a las porciones y dice qué falta; elegir una quita el aviso.
  await page.getByRole("button", { name: "Agregar Picante" }).click();
  const portions = page.getByRole("dialog", { name: "Picante" });
  await portions.getByPlaceholder("Ej.: sin picante, salsa aparte…").scrollIntoViewIfNeeded();
  await portions.getByRole("button", { name: "Agregar al pedido" }).click();
  await expect(portions.getByText("Falta elegir el tamaño para agregar el plato")).toBeInViewport();
  await portions.getByText("Media", { exact: true }).click();
  await expect(portions.getByText("Falta elegir el tamaño para agregar el plato")).toHaveCount(0);
  await portions.getByRole("button", { name: "Cerrar" }).click();
  await expect(portions).toHaveCount(0);

  // Un plato al carrito con el contador.
  await plus.click();
  await expect(quick.getByRole("button", { name: "Agregar · Bs 15,00" })).toBeFocused();
  await quick.getByRole("button", { name: "Agregar · Bs 15,00" }).click();
  await expect(quick).toHaveCount(0);

  // Carrito
  const bar = page.getByRole("button", { name: /Ver pedido \(1\)/ });
  await bar.click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart).toBeFocused();
  await cart.getByRole("button", { name: "Más", exact: true }).click();
  await expect(cart.getByRole("status").filter({ hasText: "Cantidad" })).toHaveText("Cantidad: 2");
  await expect(cart.getByText("Bs 30,00").first()).toBeVisible();
  await cart.getByRole("button", { name: "Volver al menú" }).click();
  await expect(cart).toHaveCount(0);
  const bar2 = page.getByRole("button", { name: /Ver pedido \(2\)/ });
  await expect(bar2).toBeFocused();

  // Pedido de la mesa y, encima, Tu cuenta
  const statusButton = page.getByRole("button", { name: "Pedido de la mesa" });
  await statusButton.click();
  const status = page.getByRole("dialog", { name: "Estado del pedido" });
  await expect(status).toBeFocused();
  const ask = status.getByRole("button", { name: "Pedir la cuenta" });
  await ask.click();
  const account = page.getByRole("dialog", { name: "Tu cuenta" });
  await expect(account).toBeFocused();
  // Escape cierra solo la pantalla de arriba.
  await page.keyboard.press("Escape");
  await expect(account).toHaveCount(0);
  await expect(status).toBeVisible();
  await expect(ask).toBeFocused();
  await status.getByRole("button", { name: "Volver al menú" }).click();
  await expect(status).toHaveCount(0);
  await expect(statusButton).toBeFocused();
});
