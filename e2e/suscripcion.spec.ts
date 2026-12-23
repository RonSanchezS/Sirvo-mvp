import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { TERMS_VERSION } from "../src/lib/terms.ts";

test.use({ viewport: { width: 390, height: 844 } });

// SCRUM-39 QA-04: en grace el dueño ve la fecha exacta de pausa; en paused el panel queda en solo lectura.
test("el dueño ve el aviso de gracia y, ya pausado, el servidor rechaza sus cambios", async ({ page }) => {
  test.setTimeout(90_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) return;
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const email = `suscripcion-${suffix}@example.org`;
  const password = `Sus-${randomUUID()}aA9`;
  const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  expect(userError).toBeNull();
  const userId = created.user!.id;
  const org = must(await admin.from("organizations").insert({ name: `Org suscripción ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local suscripción ${suffix}`, slug: `sus-${suffix}`, staff_code: `S${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  // Venció el 01/11/2026 10:00 y se pausa el 09/11/2026 04:00 (America/La_Paz, UTC−4).
  const subscription = must(await admin.from("subscriptions").insert({
    payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "grace",
    trial_ends_at: "2026-11-01T14:00:00Z", grace_ends_at: "2026-11-09T08:00:00Z",
  }).select("id").single());
  const staffId = randomUUID();
  must(await admin.from("staff").insert({
    id: staffId, local_id: local.id, name: "Dueña suscripción", phone: `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`,
    auth_user_id: userId, login_kind: "email", pin_must_change: false,
  }).select("id"));
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: staffId, role: "dueno" }).select("staff_id"));
  must(await admin.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION }).select("id"));

  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const notice = page.getByRole("region", { name: "Suscripción", exact: true });
  await expect(notice).toHaveText(
    "Tu suscripción venció el 01/11/2026. Se pausará el 09/11/2026 a las 04:00. Registra el pago con Sirvo para seguir operando.",
  );

  must(await admin.from("subscriptions").update({ status: "paused" }).eq("id", subscription.id).select("id"));
  await page.reload();
  await expect(notice).toContainText("Tu suscripción está pausada. El panel está en solo lectura");

  await page.goto("/admin/ajustes");
  await page.getByRole("button", { name: "Guardar ajustes", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "El local está en solo lectura porque la suscripción no está al día." })).toBeVisible();
});
