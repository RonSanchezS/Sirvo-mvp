import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };

test("el dueño recupera su contraseña con el enlace y el enlace sirve una sola vez", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const email = `dueno-${suffix}@example.com`;
  const oldPassword = `Vieja-${randomUUID()}aA9`, newPassword = `Nueva-${randomUUID()}aA9`;
  const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password: oldPassword, email_confirm: true });
  expect(userError).toBeNull();
  const org = must(await admin.from("organizations").insert({ name: `Org Clave ${suffix}` }).select("id").single());
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local Clave ${suffix}`, slug: `clave-${suffix}`, staff_code: `C${suffix.slice(0, 5).toUpperCase()}`,
  }).select("id").single());
  const staff = must(await admin.from("staff").insert({
    local_id: local.id, name: "Dueño Clave", phone: `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`,
    auth_user_id: created.user!.id, login_kind: "email", must_change_password: true,
  }).select("id").single());
  must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: staff.id, role: "dueno" }).select("staff_id"));

  // Pedir el enlace responde lo mismo aunque la cuenta no exista.
  await page.goto("/admin/ingresar");
  await page.getByRole("link", { name: "Olvidé mi contraseña" }).click();
  await expect(page.getByRole("heading", { name: "Recupera tu contraseña" })).toBeVisible(); // las dos pantallas tienen "Correo"
  await page.getByLabel("Correo").fill(`nadie-${suffix}@example.com`);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Si ese correo tiene una cuenta" })).toBeVisible();

  // Mismo token que lleva el correo, sin depender del buzón.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "recovery", email });
  expect(linkError).toBeNull();
  const target = `/admin/recuperar/nueva?token_hash=${link.properties!.hashed_token}`;
  const save = async (password: string) => {
    await page.getByLabel("Nueva contraseña").fill(password);
    await page.getByLabel("Confirma la contraseña").fill(password);
    await page.getByRole("button", { name: "Guardar contraseña" }).click();
  };
  await page.goto(target);
  await save(newPassword);
  await expect(page.getByText("Contraseña cambiada.", { exact: false })).toBeVisible();

  await page.goto(target);
  await save(`Otra-${randomUUID()}aA9`);
  await expect(page.getByText("Este enlace venció o ya se usó.", { exact: false })).toBeVisible();

  const verifier = createClient(url, secret, { auth: { persistSession: false } });
  expect((await verifier.auth.signInWithPassword({ email, password: oldPassword })).error).not.toBeNull();
  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/admin\/terminos$/);
  expect(must(await admin.from("staff").select("must_change_password").eq("id", staff.id).single()).must_change_password).toBe(false);
});
