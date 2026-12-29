import { randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";
import { TERMS_VERSION } from "../src/lib/terms.ts";

// SCRUM-41 (F7.3): axe en cada ruta del MVP, zoom no bloqueado y reflujo al 200 %. Informe en docs/accesibilidad.md.

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
// Ventana de 640×720 al 200 %: 320 px CSS, el ancho de reflujo de WCAG 1.4.10.
const ZOOM_200 = { width: 320, height: 360 };

const must = <T,>(r: { data: T; error: unknown }) => { expect(r.error).toBeNull(); return r.data as NonNullable<T>; };
const phone = () => `7${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;

/** Espera a que terminen las animaciones finitas (aperturas de diálogos) y las fuentes antes de medir contraste. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations()
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .map((a) => a.finished.catch(() => undefined)));
  });
}

/**
 * RN-01: 0 violaciones serious/critical (WCAG 2.1 A/AA). Las moderate/minor se listan en la salida.
 * RN-02: el viewport no bloquea el zoom. `include` limita el análisis a un diálogo modal de Base UI, que marca
 * el resto de la página con aria-hidden mientras está abierto (axe lo reportaría como aria-hidden-focus).
 */
async function audit(page: Page, name: string, include?: string) {
  await settle(page);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect.soft(viewport, `meta viewport en ${name}`).toBeTruthy();
  expect.soft(viewport ?? "", `user-scalable en ${name}`).not.toMatch(/user-scalable\s*=\s*(no|0)/i);
  const max = viewport?.match(/maximum-scale\s*=\s*([\d.]+)/i);
  if (max) expect.soft(Number(max[1]), `maximum-scale en ${name}`).toBeGreaterThanOrEqual(2);

  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  const blocking = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const rest = violations.filter((v) => !blocking.includes(v));
  if (rest.length) console.log(`[a11y] ${name}: ${rest.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}`).join(", ")}`);
  expect.soft(
    blocking.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.map((n) => n.target.join(" ")) })),
    `axe serious/critical en ${name}`,
  ).toEqual([]);
}

/** CA-02: a 320 px CSS no hay scroll horizontal (página ni diálogos) y las acciones principales se alcanzan. */
async function reflow(page: Page, name: string, actions: Locator[]) {
  const before = page.viewportSize()!;
  await page.setViewportSize(ZOOM_200);
  try {
    const wide = await page.evaluate(() =>
      [document.scrollingElement!, ...document.querySelectorAll('[role="dialog"]')]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => `${el.tagName.toLowerCase()}${el.getAttribute("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""}: ${el.scrollWidth}>${el.clientWidth}`));
    expect.soft(wide, `scroll horizontal en ${name} al 200 %`).toEqual([]);
    for (const action of actions) {
      await action.scrollIntoViewIfNeeded();
      await expect.soft(action, `acción alcanzable en ${name} al 200 %`).toBeInViewport();
    }
  } finally {
    await page.setViewportSize(before);
  }
}

type Seed = Awaited<ReturnType<typeof seed>>;

/** Local propio con suscripción, personal de cada rol, catálogo, mesas con pedidos y un llamado. */
async function seed() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Requiere Supabase local y sus claves de prueba.");
  if (!url || !secret) throw new Error("unreachable");
  test.skip(!["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname), "Solo se ejecuta con una base local descartable.");

  const admin: SupabaseClient = createClient(url, secret, { auth: { persistSession: false } });
  const suffix = randomUUID().slice(0, 8);
  const pin = "5139";
  const org = must(await admin.from("organizations").insert({ name: `Org A11y ${suffix}` }).select("id").single());
  const staffCode = `A${suffix.slice(0, 5).toUpperCase()}`;
  const local = must(await admin.from("locals").insert({
    org_id: org.id, name: `Local A11y ${suffix}`, slug: `a11y-${suffix}`, staff_code: staffCode,
  }).select("id").single());
  const plan = must(await admin.from("plans").select("id").eq("key", "entrada").single());
  must(await admin.from("subscriptions").insert({ payer_type: "org", payer_id: org.id, plan_id: plan.id, period: "mensual", status: "active" }).select("id"));

  const authUser = async (email: string, password: string) => {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    expect(error).toBeNull();
    return data.user!.id;
  };
  const addStaff = async (name: string, role: string, opts: { email?: string; password?: string; pinMustChange?: boolean } = {}) => {
    const id = randomUUID();
    const tel = phone();
    const authId = opts.email ? await authUser(opts.email, opts.password!) : await authUser(staffEmail(id), derivePassword(id, pin));
    must(await admin.from("staff").insert({
      id, local_id: local.id, name, phone: tel, auth_user_id: authId,
      login_kind: opts.email ? "email" : "pin", pin_must_change: opts.pinMustChange ?? false,
    }).select("id"));
    must(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: id, role }).select("staff_id"));
    return { id, phone: tel, authId };
  };

  const owner = { email: `a11y-dueno-${suffix}@example.org`, password: `A11y-${randomUUID()}aA9` };
  const newOwner = { email: `a11y-nuevo-${suffix}@example.org`, password: `A11y-${randomUUID()}aA9` };
  const ownerRow = await addStaff("Dueña A11y", "dueno", owner);
  must(await admin.from("terms_acceptances").insert({ user_id: ownerRow.authId, version: TERMS_VERSION }).select("id"));
  await addStaff("Dueño sin términos", "dueno", newOwner);
  const mesero = await addStaff("Mesero A11y", "mesero");
  const meseroNuevo = await addStaff("Mesero Nuevo", "mesero", { pinMustChange: true });
  const cocina = await addStaff("Cocina A11y", "cocina");
  must(await admin.from("shifts").insert({ local_id: local.id, staff_id: mesero.id }).select("id"));

  const category = must(await admin.from("categories").insert({ local_id: local.id, name: "Platos", position: 1, active: true }).select("id").single());
  must(await admin.from("categories").insert({ local_id: local.id, name: "Bebidas", position: 2, active: true }).select("id"));
  const dishes = must(await admin.from("dishes").insert([
    { local_id: local.id, category_id: category.id, name: "Sopa", description: "Sopa de maní con papas fritas", position: 1 },
    { local_id: local.id, category_id: category.id, name: "Pique", position: 2 },
  ]).select("id, name"));
  const sopa = dishes.find((d) => d.name === "Sopa")!.id;
  const pique = dishes.find((d) => d.name === "Pique")!.id;
  must(await admin.from("dish_portions").insert([
    { local_id: local.id, dish_id: sopa, name: "Entera", price_cents: 2500, position: 1 },
    { local_id: local.id, dish_id: sopa, name: "Media", price_cents: 1500, position: 2 },
    { local_id: local.id, dish_id: pique, name: "Única", price_cents: 4000, position: 1 },
  ]).select("id"));
  must(await admin.from("dish_extras").insert({ local_id: local.id, dish_id: sopa, name: "Huevo", price_cents: 300 }).select("id"));
  must(await admin.from("dish_ingredients").insert({ local_id: local.id, dish_id: sopa, name: "Perejil" }).select("id"));
  must(await admin.from("dish_allergens").insert({ local_id: local.id, dish_id: sopa, allergen_code: "mani" }).select("dish_id"));

  // Mesa 1: del mesero, con un plato entregado (saldo), uno listo y un llamado. Mesa 2: pedido en cocina; ahí entra
  // el comensal. Mesa 3: libre.
  const tables = must(await admin.from("tables").insert([1, 2, 3].map((number) => ({ local_id: local.id, number })))
    .select("id, number, qr_token")).sort((a, b) => a.number - b.number);
  const sessions = must(await admin.from("table_sessions").insert([1, 0].map((i) => ({
    local_id: local.id, table_id: tables[i].id, status: "open", opened_via: "qr", assigned_staff_id: mesero.id,
  }))).select("id, table_id"));
  const sessionOf = (n: number) => sessions.find((s) => s.table_id === tables[n - 1].id)!.id;
  const now = new Date().toISOString();
  for (const [n, items] of [
    [1, [["Sopa", sopa, 2500, "entregado"], ["Pique", pique, 4000, "listo"]]],
    [2, [["Sopa", sopa, 2500, "nuevo"], ["Pique", pique, 4000, "preparando"]]],
  ] as const) {
    const order = must(await admin.from("orders").insert({
      local_id: local.id, session_id: sessionOf(n), source: "mesero", status: "sent", idempotency_key: randomUUID(), sent_at: now,
    }).select("id").single());
    must(await admin.from("order_items").insert(items.map(([name, dish_id, unit_price_cents, state]) => ({
      local_id: local.id, session_id: sessionOf(n), order_id: order.id, dish_id, dish_name: name, portion_name: "Única",
      removed_ingredients: [], extras: [], unit_price_cents, state, allergens: name === "Sopa" ? ["mani"] : [],
      ready_at: state === "listo" || state === "entregado" ? now : null, delivered_at: state === "entregado" ? now : null,
    }))).select("id"));
  }
  must(await admin.from("waiter_calls").insert({ local_id: local.id, session_id: sessionOf(1), device_uid: randomUUID() }).select("id"));

  return { admin, suffix, pin, staffCode, owner, newOwner, mesero, meseroNuevo, cocina, qrToken: tables[1].qr_token as string };
}

async function loginByPin(page: Page, s: Seed, staffPhone: string) {
  await page.goto("/ingresar");
  // Sin onboarding de avisos (SCRUM-29), como en mesas.spec.ts.
  await page.evaluate((c) => { localStorage.setItem("sirvo.localCode", c); localStorage.setItem("sirvo:avisos-despues", "1"); }, s.staffCode);
  await page.reload();
  await page.getByLabel("Celular").fill(staffPhone);
  await page.getByLabel("PIN", { exact: true }).fill(s.pin);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
}

async function loginByEmail(page: Page, email: string, password: string) {
  await page.goto("/admin/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
}

test("rutas públicas: inicio, ingreso del personal y QR no válido", async ({ page }) => {
  test.setTimeout(60_000);
  // La portada redirige a /ingresar hasta que exista la landing.
  await page.goto("/");
  await expect(page).toHaveURL(/\/ingresar$/);
  await expect(page.getByLabel("Código del local")).toBeVisible();
  await audit(page, "/ingresar");
  await reflow(page, "/ingresar", [page.getByRole("button", { name: "Ingresar", exact: true })]);
  // Error anunciado con role="alert" (celular inexistente: no bloquea a nadie).
  await page.getByLabel("Código del local").fill("ZZZZZZ");
  await page.getByLabel("Celular").fill(phone());
  await page.getByLabel("PIN", { exact: true }).fill("0000");
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await audit(page, "/ingresar (error)");

  await page.goto("/privacidad");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await audit(page, "/privacidad");

  await page.goto("/admin/ingresar");
  await expect(page.getByLabel("Correo")).toBeVisible();
  await audit(page, "/admin/ingresar");
  await page.goto("/admin/recuperar");
  await expect(page.getByRole("button", { name: "Enviar enlace" })).toBeVisible();
  await audit(page, "/admin/recuperar");
  await page.goto("/admin/recuperar/nueva?token_hash=x");
  await expect(page.getByRole("button", { name: "Guardar contraseña" })).toBeVisible();
  await audit(page, "/admin/recuperar/nueva");

  await page.goto("/m/abcdefghijklmnopqrstuv");
  await expect(page.getByText("QR no válido")).toBeVisible();
  await audit(page, "/m/[token] (QR no válido)");
});

test("comensal: bienvenida, menú, detalle, carrito, pedido de la mesa y cuenta", async ({ page }) => {
  test.setTimeout(120_000);
  const s = await seed();
  await page.goto(`/m/${s.qrToken}`);
  const verMenu = page.getByRole("button", { name: "Ver menú" });
  await expect(verMenu).toBeVisible();
  await audit(page, "/m/[token] bienvenida");
  await reflow(page, "/m/[token] bienvenida", [verMenu]);

  await verMenu.click();
  await expect(page.getByRole("tab", { name: "Platos" })).toBeVisible();
  await expect(page.getByTestId("plato-Sopa")).toBeVisible();
  await audit(page, "/m/[token] menú");
  await reflow(page, "/m/[token] menú", [
    page.getByRole("button", { name: "Agregar Sopa" }), page.getByRole("button", { name: "Llamar al mesero" }),
    page.getByRole("button", { name: "Pedido de la mesa" }),
  ]);

  await page.getByRole("button", { name: "Agregar Sopa" }).click();
  const detail = page.getByRole("dialog", { name: "Sopa" });
  await expect(detail.getByRole("heading", { name: "Sopa" })).toBeVisible();
  await expect(detail).toBeFocused();
  await audit(page, "/m/[token] detalle de plato");
  await detail.getByText("Entera", { exact: true }).click();
  await reflow(page, "/m/[token] detalle de plato", [detail.getByRole("button", { name: /Agregar al pedido/ })]);
  await detail.getByRole("button", { name: /Agregar al pedido/ }).click();
  await expect(detail).toHaveCount(0);

  await page.getByRole("button", { name: /Ver pedido/ }).click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart.getByTestId("carrito-Sopa")).toBeVisible();
  await audit(page, "/m/[token] carrito");
  await reflow(page, "/m/[token] carrito", [cart.getByRole("button", { name: "Enviar pedido" })]);
  await cart.getByRole("button", { name: "Volver al menú" }).click();
  await expect(cart).toHaveCount(0);

  await page.getByRole("button", { name: "Pedido de la mesa" }).click();
  const status = page.getByRole("dialog", { name: "Estado del pedido" });
  await expect(status.getByRole("button", { name: "Pedir la cuenta" })).toBeVisible();
  await audit(page, "/m/[token] pedido de la mesa");
  await reflow(page, "/m/[token] pedido de la mesa", [status.getByRole("button", { name: "Pedir la cuenta" })]);

  await status.getByRole("button", { name: "Pedir la cuenta" }).click();
  const account = page.getByRole("dialog", { name: "Tu cuenta" });
  await expect(account.getByRole("heading", { name: "Detalle de cuenta" })).toBeVisible();
  await audit(page, "/m/[token] cuenta");
  await reflow(page, "/m/[token] cuenta", [account.getByRole("button", { name: "Cerrar" })]);
});

test("mesero: pestañas, detalle de mesa, cobro, ajustes, instalación y cambio de PIN", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const s = await seed();
  await loginByPin(page, s, s.mesero.phone);
  await expect(page).toHaveURL(/\/mesero$/);
  await expect(page.getByTestId("mesa-1")).toBeVisible();
  await audit(page, "/mesero Mesas");
  await reflow(page, "/mesero Mesas", [page.getByRole("tab", { name: "Mesas" }), page.getByTestId("mesa-1")]);

  await page.getByRole("tab", { name: /^Listos/ }).click();
  await expect(page.getByRole("tabpanel").getByRole("button", { name: /^Entregar en mesa \d+: Pique/ })).toBeVisible();
  await audit(page, "/mesero Listos");
  await page.getByRole("tab", { name: "Historial" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Todavía no cerraste mesas.");
  await audit(page, "/mesero Historial");

  await page.getByRole("tab", { name: "Mesas" }).click();
  await page.getByTestId("mesa-1").click();
  const detail = page.getByRole("dialog", { name: "Mesa 1" });
  const cobrar = detail.getByRole("button", { name: /^Cobrar/ });
  await expect(cobrar).toBeVisible();
  await audit(page, "/mesero detalle de mesa");
  await reflow(page, "/mesero detalle de mesa", [cobrar, detail.getByRole("button", { name: "Agregar pedido" })]);

  await cobrar.click();
  const payment = page.getByRole("dialog", { name: "Cobrar mesa 1" });
  await expect(payment.getByRole("button", { name: "Registrar pago" })).toBeVisible();
  await audit(page, "/mesero diálogo de cobro", '[role="dialog"]');
  await reflow(page, "/mesero diálogo de cobro", [payment.getByRole("button", { name: "Registrar pago" })]);
  await payment.getByRole("button", { name: "Cancelar" }).click();
  await expect(payment).toHaveCount(0);

  await page.goto("/mesero/ajustes");
  await expect(page.getByRole("heading", { name: "Ajustes", level: 1 })).toBeVisible();
  await audit(page, "/mesero/ajustes");
  await page.goto("/mesero/instalar");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await audit(page, "/mesero/instalar");

  // Primer ingreso con PIN temporal: /ingresar/cambiar-pin.
  const context = await browser.newContext();
  const nuevo = await context.newPage();
  await loginByPin(nuevo, s, s.meseroNuevo.phone);
  await expect(nuevo).toHaveURL(/\/ingresar\/cambiar-pin$/);
  await expect(nuevo.getByRole("button", { name: /Guardar|Cambiar/ })).toBeVisible();
  await audit(nuevo, "/ingresar/cambiar-pin");
  await context.close();
});

test.describe("cocina", () => {
  // Tablet horizontal de 1024 px, como kds.spec.ts.
  test.use({ viewport: { width: 1024, height: 768 }, isMobile: false, hasTouch: true });

  test("KDS interactivo y modo TV", async ({ page }) => {
    test.setTimeout(90_000);
    const s = await seed();
    await page.goto("/ingresar");
    await page.getByLabel("Código del local").fill(s.staffCode);
    await page.getByLabel("Celular").fill(s.cocina.phone);
    await page.getByLabel("PIN", { exact: true }).fill(s.pin);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page).toHaveURL(/\/kds$/);
    await expect(page.getByRole("region", { name: "Nuevos", exact: true }).getByText("Sopa · Única")).toBeVisible();
    await audit(page, "/kds");

    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/kds?modo=tv");
    await expect(page.getByRole("region", { name: "Preparando", exact: true }).getByText("Pique · Única")).toBeVisible();
    await audit(page, "/kds?modo=tv");
  });
});

test("panel del dueño: todas las rutas de /admin", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const s = await seed();
  await loginByEmail(page, s.owner.email, s.owner.password);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Panel", level: 1 })).toBeVisible();
  await audit(page, "/admin");
  await reflow(page, "/admin", [page.getByRole("link", { name: "Catálogo", exact: true }), page.getByRole("link", { name: "Reporte", exact: true })]);

  for (const [path, heading] of [
    ["/admin/ajustes", "Ajustes del local"],
    ["/admin/personal", "Personal"],
    ["/admin/mesas", "Mesas y zonas"],
    ["/admin/mesas/imprimir", "Tarjetas QR"],
    ["/admin/catalogo", "Menú y Catálogo"],
    ["/admin/disponibilidad", "Disponibilidad"],
    ["/admin/reporte", "Reporte"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    await audit(page, path);
  }
  await expect(page.getByRole("heading", { name: "Ventas por día" })).toBeVisible();
  await reflow(page, "/admin/reporte", [page.getByRole("button", { name: "Ver reporte" })]);

  // Términos y cambio de contraseña, con una persona que aún no aceptó los términos.
  const context = await browser.newContext();
  const fresh = await context.newPage();
  await loginByEmail(fresh, s.newOwner.email, s.newOwner.password);
  await expect(fresh).toHaveURL(/\/admin\/terminos$/);
  await expect(fresh.getByRole("button", { name: "Acepto" })).toBeVisible();
  await audit(fresh, "/admin/terminos");
  await fresh.getByRole("button", { name: "Acepto" }).click();
  await expect(fresh).not.toHaveURL(/\/admin\/terminos$/);
  await fresh.goto("/admin/cambiar-clave");
  await expect(fresh.getByLabel("Nueva contraseña")).toBeVisible();
  await audit(fresh, "/admin/cambiar-clave");
  await context.close();
});

test("backoffice de Sirvo: /sirvo y alta de cliente", async ({ page }) => {
  test.setTimeout(90_000);
  const s = await seed();
  const email = `a11y-sirvo-${s.suffix}@example.org`;
  const password = `Op-${randomUUID()}aA9`;
  const { data: operator, error } = await s.admin.auth.admin.createUser({ email, password, email_confirm: true });
  expect(error).toBeNull();
  must(await s.admin.from("sirvo_admins").insert({ user_id: operator.user!.id }).select("user_id"));

  await page.setViewportSize({ width: 1280, height: 800 });
  await loginByEmail(page, email, password);
  await expect(page).toHaveURL(/\/sirvo$/);
  await expect(page.getByRole("heading", { name: "Clientes", level: 1 })).toBeVisible();
  await audit(page, "/sirvo");

  await page.getByRole("button", { name: "+ Nuevo cliente" }).click();
  await expect(page.getByRole("dialog", { name: "Nuevo cliente" })).toBeVisible();
  await audit(page, "/sirvo alta de cliente");
});
