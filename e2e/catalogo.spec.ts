import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { TERMS_VERSION } from "../src/lib/terms.ts";

// Celular de 390 px de ancho (DoD de SCRUM-15).
test.use({ viewport: { width: 390, height: 844 } });

test("el dueño crea un plato completo y lo marca agotado desde el celular", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) return;
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  // Local propio y con suscripción vigente, para no depender del local demo (que no tiene suscripción).
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const email = `catalogo-${suffix}@example.org`;
  const password = `Cat-${randomUUID()}aA9`;
  const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  expect(userError).toBeNull();
  const userId = created.user!.id;
  const org = must(await admin.from("organizations").insert({ name: `Org catálogo ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local catálogo ${suffix}`, slug: `cat-${suffix}`, staff_code: `C${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const staffId = randomUUID();
  must(await admin.from("staff").insert({
    id: staffId, local_id: local.id, name: "Dueño catálogo", phone: `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`,
    auth_user_id: userId, login_kind: "email", pin_must_change: false,
  }).select("id"));
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: staffId, role: "dueno" }).select("staff_id"));
  must(await admin.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION }).select("id"));

  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("link", { name: "Catálogo", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Disponibilidad", exact: true })).toBeVisible();

  await page.goto("/admin/catalogo");
  await page.getByLabel("Nueva categoría", { exact: true }).fill("Platos");
  await page.getByRole("button", { name: "Crear categoría" }).click();
  await expect(page.getByTestId("categoria-Platos")).toBeVisible();

  await page.getByLabel("Nombre del plato", { exact: true }).fill("Pique");
  await page.getByLabel("Porción 1", { exact: true }).fill("Entera");
  await page.getByLabel("Precio de la porción 1 en Bs").fill("25");
  await page.getByLabel("Porción 2", { exact: true }).fill("Media");
  await page.getByLabel("Precio de la porción 2 en Bs").fill("15,50");
  await page.getByRole("button", { name: "Crear plato" }).click();
  const card = page.getByTestId("plato-Pique");
  await expect(card).toBeVisible();

  await card.locator("summary").click();
  await card.getByLabel("Nuevo extra de Pique", { exact: true }).fill("Huevo");
  await card.getByLabel("Precio nuevo extra de Pique", { exact: true }).fill("3");
  await card.getByRole("button", { name: "Agregar extra" }).click();
  await expect(card.getByLabel("Extra Huevo", { exact: true })).toBeVisible();
  await card.getByLabel("Nuevo ingrediente de Pique", { exact: true }).fill("Cebolla");
  await card.getByRole("button", { name: "Agregar ingrediente" }).click();
  await expect(card.getByText("Cebolla")).toBeVisible();
  await card.getByLabel("Gluten", { exact: true }).check();
  await card.getByRole("button", { name: "Guardar alérgenos" }).click();
  await expect(card.getByText("Alérgenos guardados.")).toBeVisible();

  // Persistido y ordenado al recargar.
  await page.reload();
  const again = page.getByTestId("plato-Pique");
  await expect(again.locator("summary")).toContainText(/Entera Bs 25,00 \/ Media Bs 15,50/);
  await again.locator("summary").click();
  await expect(again.getByLabel("Extra Huevo", { exact: true })).toHaveValue("Huevo");
  await expect(again.getByLabel("Gluten", { exact: true })).toBeChecked();

  // Disponibilidad a 390 px.
  await page.goto("/admin/disponibilidad");
  const toggle = page.getByRole("switch", { name: "Pique" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toContainText("Disponible");
  expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toContainText("Agotado");
  await page.reload();
  await expect(page.getByRole("switch", { name: "Pique" })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("switch", { name: "Pique" })).toContainText("Agotado");
  const { data: dish } = await admin.from("dishes").select("available").eq("local_id", local.id).eq("name", "Pique").single();
  expect(dish?.available).toBe(false);
});
