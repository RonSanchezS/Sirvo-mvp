import { readFileSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { derivePassword } from "../src/lib/pin.ts";
import { TERMS_VERSION } from "../src/lib/terms.ts";

const fixture = JSON.parse(readFileSync("scripts/seed-users.fixture.json", "utf8"));
const who = (key: string) => fixture.staff.find((s: { key: string }) => s.key === key);
const code = fixture.local.staffCode;
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
});

async function staffRow(phone: string) {
  const { data } = await admin.from("staff").select("id, auth_user_id").eq("phone", phone).single();
  return data!;
}

// Deja a una persona como la sembró el seed (PIN original, sin bloqueo).
async function restore(key: string) {
  const s = who(key);
  const row = await staffRow(s.phone);
  await admin.auth.admin.updateUserById(row.auth_user_id, { password: derivePassword(row.id, s.pin) });
  await admin
    .from("staff")
    .update({ locked: false, failed_pin_attempts: 0, pin_must_change: s.pinMustChange })
    .eq("id", row.id);
}

// pushLater: simula "Hacerlo después" para que /mesero no lleve al onboarding de avisos (SCRUM-29).
async function loginByPin(page: Page, key: string, pushLater = true) {
  await page.goto("/ingresar");
  await page.evaluate(([c, later]) => {
    localStorage.setItem("sirvo.localCode", c);
    if (later) localStorage.setItem("sirvo:avisos-despues", "1");
  }, [code, pushLater] as const);
  await page.reload();
  await page.getByLabel("Celular").fill(who(key).phone);
  await page.getByLabel("PIN", { exact: true }).fill(who(key).pin);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

const MESA = "/m/abcdefghijklmnopqrstuv";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  for (const key of ["mesero2", "cajero"]) await restore(key);
});
test.afterAll(async () => {
  for (const key of ["mesero2", "cajero"]) await restore(key);
});

test("CA-01: el comensal obtiene una sesión anónima y la reutiliza", async ({ page }) => {
  // @supabase/ssr guarda la sesión del navegador en cookies.
  const sessionCookie = async () => (await page.context().cookies()).find((c) => c.name.endsWith("-auth-token"))?.value;

  await page.goto(MESA);
  await expect(page.getByText("QR no válido")).toBeVisible();
  const first = await sessionCookie();
  expect(first).toBeTruthy();

  await page.reload();
  await expect(page.getByText("QR no válido")).toBeVisible();
  expect(await sessionCookie()).toBe(first);
});

for (const [key, destination] of [
  ["mesero1", "/mesero"],
  ["cajero", "/mesero"],
  ["encargado", "/mesero"],
  ["cocina", "/kds"],
] as const) {
  test(`CA-02: ${key} llega a ${destination}`, async ({ page }) => {
    await loginByPin(page, key);
    await expect(page).toHaveURL(new RegExp(`${destination}$`));
    if (key === "encargado") await expect(page.getByRole("link", { name: "Ir al panel" })).toBeVisible();
  });
}

test("SCRUM-29 QA-03: el primer ingreso guía la instalación y permite hacerlo después", async ({ page }) => {
  await loginByPin(page, "mesero1", false);
  await expect(page).toHaveURL(/\/mesero\/instalar$/);
  await expect(page.getByRole("heading", { name: "1. Instala la app" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Activar avisos" })).toBeVisible();
  await page.getByRole("button", { name: "Hacerlo después" }).click();
  await expect(page).toHaveURL(/\/mesero$/);
  await expect(page.getByText("Avisos desactivados", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Avisos desactivados", { exact: false })).toBeVisible();
});

test("CA-02/CA-04: PIN por cambiar va primero al cambio y valida el PIN nuevo", async ({ page }) => {
  await loginByPin(page, "mesero2");
  await expect(page).toHaveURL(/\/ingresar\/cambiar-pin$/);

  const call = (newPin: string, confirmPin = newPin) =>
    page.request.post("/api/auth/pin/cambiar", { data: { newPin, confirmPin } });
  for (const weak of ["1111", "1234"]) expect((await call(weak)).status()).toBe(422);
  expect((await call("593714", "593715")).status()).toBe(422);

  const row = await staffRow(who("mesero2").phone);
  const flag = async () =>
    (await admin.from("staff").select("pin_must_change").eq("id", row.id).single()).data!.pin_must_change;
  expect(await flag()).toBe(true);

  // Saltarse el cambio escribiendo la URL no sirve: el servidor vuelve a mandar al cambio de PIN.
  await page.goto("/mesero");
  await expect(page).toHaveURL(/\/ingresar\/cambiar-pin$/);

  await page.getByLabel(/^PIN nuevo/).fill("593714");
  await page.getByLabel("Repite el PIN nuevo").fill("593714");
  await page.getByRole("button", { name: "Guardar PIN" }).click();
  await expect(page).toHaveURL(/\/mesero$/);
  expect(await flag()).toBe(false);
  const { count } = await admin
    .from("staff")
    .select("id", { count: "exact", head: true })
    .eq("id", row.id)
    .eq("pin_must_change", false);
  expect(count).toBe(1);

  // El PIN nuevo ya funciona para ingresar.
  const login = await page.request.post("/api/auth/pin", {
    data: { localCode: code, phone: who("mesero2").phone, pin: "593714" },
  });
  expect(login.status()).toBe(200);
});

test("CA-03: respuesta idéntica para usuario inexistente y PIN incorrecto; 5 fallos bloquean", async ({ request }) => {
  const post = (phone: string, pin: string) => request.post("/api/auth/pin", { data: { localCode: code, phone, pin } });
  const { phone, pin } = who("cajero");

  const unknown = await post("79999999", "9031");
  const wrong = await post(phone, "9031");
  expect(unknown.status()).toBe(401);
  expect(wrong.status()).toBe(401);
  expect(await unknown.text()).toBe(await wrong.text());
  await restore("cajero"); // el intento anterior contó como fallo

  for (let i = 0; i < 5; i++) expect((await post(phone, "9031")).status()).toBe(401);
  const sixth = await post(phone, pin);
  expect(sixth.status()).toBe(423);
  expect(await sixth.json()).toEqual({ code: "locked" });
});

test("CA-05: el dueño entra con correo y clave; el PIN no sirve en su lugar", async ({ page, request }) => {
  const asPin = await request.post("/api/auth/pin", {
    data: { localCode: code, phone: fixture.owner.phone, pin: "4827" },
  });
  expect(asPin.status()).toBe(401);

  // El dueño demo puede haber aceptado los términos en una ejecución anterior.
  const owner = await staffRow(fixture.owner.phone);
  const { data: accepted, error } = await admin.from("terms_acceptances").select("id")
    .eq("user_id", owner.auth_user_id).eq("version", TERMS_VERSION).maybeSingle();
  expect(error).toBeNull();

  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(fixture.owner.email);
  await page.getByLabel("Contraseña").fill(fixture.owner.password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  if (!accepted) {
    await expect(page).toHaveURL(/\/admin\/terminos$/);
    await page.getByRole("button", { name: "Acepto" }).click();
  }
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Panel" })).toBeVisible();
});

test("un comensal anónimo no entra a las superficies del personal", async ({ page }) => {
  await page.goto(MESA);
  await expect(page.getByText("QR no válido")).toBeVisible();
  await page.goto("/kds");
  await expect(page).toHaveURL(/\/ingresar$/);
});
