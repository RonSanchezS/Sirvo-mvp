// F7.2: borra TODO lo que crearon seed.ts y la carga, solo en locales con slug "loadtest-" Y organización "LOADTEST F7.2 ".
// Uso: node scripts/load/cleanup.ts --yes-dev  (env: SUPABASE_URL, SUPABASE_DB_URL)
import { rmSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { assertDevTarget, FIXTURE_PATH, LOAD_ORG_PREFIX, LOAD_SLUG_PREFIX, lit, runSql } from "./guard.ts";

// Hijos antes que padres. audit_log es solo de inserción y dish_portions exige una porción por plato:
// sus triggers se apagan dentro de esta transacción (el ALTER bloquea la tabla hasta el commit).
const BY_LOCAL = [
  "payments", "fiscal_data", "order_items", "orders", "cart_items", "waiter_calls", "session_devices",
  "notifications", "push_subscriptions", "zone_assignments", "table_sessions", "shifts", "audit_log",
  "dish_allergens", "dish_extras", "dish_ingredients", "dish_portions", "dishes", "categories", "tables", "zones",
  "nfc_tag_orders", "staff_roles", "staff",
];

export function cleanupSql(): string {
  const like = (prefix: string) => lit(`${prefix.replaceAll("_", "\\_").replaceAll("%", "\\%")}%`);
  return `begin;
alter table public.audit_log disable trigger reject_audit_log_mutation;
alter table public.dish_portions disable trigger dish_portions_keep_one;
create temp table load_locals on commit drop as
  select l.id, l.org_id from public.locals l join public.organizations o on o.id = l.org_id
  where l.slug like ${like(LOAD_SLUG_PREFIX)} and o.name like ${like(LOAD_ORG_PREFIX)};
-- Usuarios de Auth: el personal de carga y los anónimos que solo usaron esos locales.
create temp table load_users on commit drop as
  select s.auth_user_id as id from public.staff s where s.local_id in (select id from load_locals) and s.auth_user_id is not null
  union
  select d.device_uid from public.session_devices d join auth.users u on u.id = d.device_uid and u.is_anonymous
  where d.local_id in (select id from load_locals)
    and not exists (select 1 from public.session_devices o where o.device_uid = d.device_uid
                    and o.local_id not in (select id from load_locals));
${BY_LOCAL.map((t) => `delete from public.${t} where local_id in (select id from load_locals);`).join("\n")}
delete from public.subscription_payments where subscription_id in (select id from public.subscriptions
  where payer_type = 'local' and payer_id in (select id from load_locals));
delete from public.subscriptions where payer_type = 'local' and payer_id in (select id from load_locals);
delete from public.locals where id in (select id from load_locals);
delete from public.organizations o where o.id in (select org_id from load_locals)
  and not exists (select 1 from public.locals l where l.org_id = o.id);
delete from auth.users where id in (select id from load_users);
alter table public.dish_portions enable trigger dish_portions_keep_one;
alter table public.audit_log enable trigger reject_audit_log_mutation;
commit;
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    assertDevTarget(process.env.SUPABASE_URL, process.env.SUPABASE_DB_URL, process.argv);
    runSql(process.env.SUPABASE_DB_URL!, cleanupSql());
    rmSync(FIXTURE_PATH, { force: true });
    console.log("Datos de carga borrados (locales loadtest-*, su personal y sus anónimos). Fixture eliminado.");
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
