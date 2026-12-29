import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

// SCRUM-30: local propio con un mesero (PIN) con dos mesas abiertas y un encargado que las recibe.
test("el mesero comienza su turno y al cerrarlo pasa sus mesas al encargado elegido", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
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
  const org = must(await admin.from("organizations").insert({ name: `Org Turno ${suffix}` }).select("id").single());
  const staffCode = `T${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Turno ${suffix}`, slug: `turno-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));
  const encargadoId = randomUUID();
  const duenoId = randomUUID();
  must(await admin.from("staff").insert([
    { id: meseroId, local_id: local.id, name: "Mesero Turno", phone: meseroPhone, auth_user_id: created.user!.id, login_kind: "pin", pin_must_change: false },
    { id: encargadoId, local_id: local.id, name: "Encargado Turno", phone: phone(), login_kind: "pin", pin_must_change: false },
    { id: duenoId, local_id: local.id, name: "Dueño Turno", phone: phone(), login_kind: "email", pin_must_change: false },
  ]).select("id"));
  must(await admin.from("staff_roles").insert([
    { local_id: local.id, staff_id: meseroId, role: "mesero" },
    { local_id: local.id, staff_id: encargadoId, role: "encargado" },
    { local_id: local.id, staff_id: duenoId, role: "dueno" },
  ]).select("staff_id"));
  const tables = must(await admin.from("tables").insert([{ local_id: local.id, number: 1 }, { local_id: local.id, number: 2 }]).select("id"));
  const sessions = must(await admin.from("table_sessions").insert(tables.map((t) => ({
    local_id: local.id, table_id: t.id, status: "open", opened_via: "qr", assigned_staff_id: meseroId,
  }))).select("id"));

  // "Hacerlo después" del onboarding de avisos (SCRUM-29) para quedarse en /mesero.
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

  // QA-01: comenzar deja un turno y la cabecera dice "En turno"; recargar no duplica.
  await page.getByRole("button", { name: "Comenzar turno" }).click();
  await expect(page.getByRole("status").filter({ hasText: "En turno" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "En turno" })).toBeVisible();
  const open = await admin.from("shifts").select("id", { count: "exact", head: true }).eq("staff_id", meseroId).is("ended_at", null);
  expect(open.count).toBe(1);

  // QA-02: cerrar eligiendo al encargado le pasa las dos mesas.
  await page.getByRole("button", { name: "Cerrar turno" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Tienes 2 mesas abiertas.", { exact: false })).toBeVisible();
  await expect(dialog.getByText("encargado en turno", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("radio", { name: /Dueño/ })).toHaveCount(0); // el dueño no recibe mesas
  await dialog.getByRole("radio", { name: /Encargado Turno/ }).check();
  await dialog.getByRole("button", { name: "Cerrar turno" }).click();
  await expect(page.getByRole("button", { name: "Comenzar turno" })).toBeVisible();

  const after = must(await admin.from("table_sessions").select("assigned_staff_id").in("id", sessions.map((s) => s.id)));
  expect(after.map((s) => s.assigned_staff_id)).toEqual([encargadoId, encargadoId]);
  const shift = must(await admin.from("shifts").select("ended_at, handed_over_to").eq("staff_id", meseroId).single());
  expect(shift.ended_at).not.toBeNull();
  expect(shift.handed_over_to).toBe(encargadoId);
});
