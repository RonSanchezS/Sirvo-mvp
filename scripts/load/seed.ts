// F7.2: siembra un local desechable para la prueba de carga y escribe scripts/load/fixture.json (secreto, ignorado por git).
// Uso: node scripts/load/seed.ts --yes-dev  (env: SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_DB_URL, STAFF_PIN_PEPPER)
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail, validatePin } from "../../src/lib/pin.ts";
import { assertDevTarget, FIXTURE_PATH, LOAD_ORG_PREFIX, LOAD_SLUG_PREFIX, lit, runSql } from "./guard.ts";

const TABLES = 30;
const WAITERS = 5;
const DISHES = [
  ["Salteña", 1200], ["Sopa de maní", 2500], ["Silpancho", 4500], ["Pique macho", 6500],
  ["Limonada", 1000], ["Mocochinchi", 900],
] as const;

const token = () => randomBytes(16).toString("base64url"); // 22 caracteres, igual que generate_table_tokens
const code = () => Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(31)]).join("");
function pin(): string {
  for (;;) {
    const p = String(randomInt(10_000)).padStart(4, "0");
    if (validatePin(p).ok) return p;
  }
}

export function seedSql(f: Fixture, orgId: string, categoryId: string): string {
  const v = (rows: (string | number | boolean | null)[][]) =>
    rows.map((r) => `(${r.map((x) => (x === null ? "null" : lit(x))).join(", ")})`).join(",\n  ");
  const L = lit(f.localId);
  return `begin;
insert into public.organizations (id, name) values (${lit(orgId)}, ${lit(`${LOAD_ORG_PREFIX}${new Date().toISOString()}`)});
insert into public.locals (id, org_id, name, slug, staff_code) values (${L}, ${lit(orgId)}, 'Carga F7.2', ${lit(f.slug)}, ${lit(f.staffCode)});
insert into public.subscriptions (payer_type, payer_id, plan_id, period, status, current_period_end)
  select 'local', ${L}, id, 'mensual', 'active', now() + interval '30 days' from public.plans where key = 'principal';
insert into public.tables (id, local_id, number) values
  ${v(f.tables.map((t) => [t.id, f.localId, t.number]))};
-- El trigger genera tokens al insertar; se fijan los del fixture para que k6 los conozca.
update public.tables t set qr_token = x.qr, nfc_token = x.nfc from (values
  ${v(f.tables.map((t) => [t.id, t.qr, token()]))}) as x(id, qr, nfc) where t.id = x.id::uuid;
insert into public.categories (id, local_id, name, position, active) values (${lit(categoryId)}, ${L}, 'Carga', 1, true);
insert into public.dishes (id, local_id, category_id, name, position) values
  ${v(f.dishes.map((d, i) => [d.id, f.localId, categoryId, d.name, i + 1]))};
insert into public.dish_portions (id, local_id, dish_id, name, price_cents, position) values
  ${v(f.dishes.map((d) => [d.portionId, f.localId, d.id, "Única", d.priceCents]))};
insert into public.staff (id, local_id, name, phone, auth_user_id, login_kind, pin_must_change) values
  ${v(f.staff.map((s) => [s.id, f.localId, s.name, s.phone, s.authUserId, "pin", false]))};
insert into public.staff_roles (local_id, staff_id, role) values
  ${v(f.staff.map((s) => [f.localId, s.id, s.role]))};
commit;
`;
}

type Staff = { id: string; authUserId: string; role: "mesero" | "cocina"; name: string; phone: string; pin: string; email: string; password: string };
export type Fixture = {
  supabaseUrl: string; localId: string; slug: string; staffCode: string;
  tables: { id: string; number: number; qr: string }[];
  dishes: { id: string; portionId: string; name: string; priceCents: number }[];
  staff: Staff[];
};

async function seed() {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, SUPABASE_DB_URL: dbUrl } = process.env;
  assertDevTarget(url, dbUrl, process.argv);
  if (!secret) throw new Error("Falta SUPABASE_SECRET_KEY.");
  if (!process.env.STAFF_PIN_PEPPER) throw new Error("Falta STAFF_PIN_PEPPER (el de development, para que el PIN sirva también en la app).");

  const suffix = randomBytes(4).toString("hex");
  const f: Fixture = {
    supabaseUrl: url!, localId: randomUUID(), slug: `${LOAD_SLUG_PREFIX}${suffix}`, staffCode: code(),
    tables: Array.from({ length: TABLES }, (_, i) => ({ id: randomUUID(), number: i + 1, qr: token() })),
    dishes: DISHES.map(([name, priceCents]) => ({ id: randomUUID(), portionId: randomUUID(), name, priceCents })),
    staff: [],
  };

  const admin = createClient(url!, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  const roles = [...Array.from({ length: WAITERS }, () => "mesero" as const), "cocina" as const];
  try {
    for (const [i, role] of roles.entries()) {
      const id = randomUUID();
      const p = pin();
      const email = staffEmail(id);
      const password = derivePassword(id, p);
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) throw new Error(`No se pudo crear el usuario de ${role}: ${error.message}`);
      const name = role === "cocina" ? "Cocina Carga" : `Mesero Carga ${i + 1}`;
      f.staff.push({ id, authUserId: data.user.id, role, name, phone: `799000${String(i + 1).padStart(2, "0")}`, pin: p, email, password });
    }
    runSql(dbUrl!, seedSql(f, randomUUID(), randomUUID()));
  } catch (error) {
    // Sin filas en la base no hay nada que limpie cleanup.ts: se borran aquí los usuarios ya creados.
    for (const s of f.staff) await admin.auth.admin.deleteUser(s.authUserId);
    throw error;
  }

  writeFileSync(FIXTURE_PATH, JSON.stringify(f, null, 2), { mode: 0o600 });
  console.log(`Local de carga listo: ${f.slug} (código ${f.staffCode}), ${TABLES} mesas, ${f.dishes.length} platos, ` +
    `${WAITERS} meseros y 1 cocina. Fixture en scripts/load/fixture.json (contiene credenciales: no lo compartas).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
