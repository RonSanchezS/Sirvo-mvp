// Usuarios de prueba del local demo (F1.5). Solo Supabase local: se niega a correr contra otra URL.
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { createClient } from "@supabase/supabase-js";

import { derivePassword, staffEmail } from "../src/lib/pin.ts";

const fixture = JSON.parse(readFileSync(new URL("./seed-users.fixture.json", import.meta.url), "utf8"));

export function isLocalUrl(url: string): boolean {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export async function seedUsers(url: string, secretKey: string) {
  if (!isLocalUrl(url)) {
    throw new Error(`seed-users solo corre contra Supabase local (recibió ${url}). No se creó ningún usuario.`);
  }
  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const ok = <T>(result: { data: T; error: { message: string } | null }) => {
    if (result.error) throw new Error(result.error.message);
    return result.data as NonNullable<T>;
  };
  const createUser = async (email: string, password: string) => {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(error.message);
    return data.user;
  };

  const { local: l, sirvoAdmin, owner, staff } = fixture;
  const existing = ok(await admin.from("locals").select("id").eq("slug", l.slug).maybeSingle());
  if (existing) return console.log("Ya existe el local demo; nada que sembrar.");

  const org = ok(await admin.from("organizations").insert({ name: l.orgName }).select("id").single());
  const local = ok(
    await admin.from("locals").insert({ org_id: org.id, name: l.name, slug: l.slug, staff_code: l.staffCode }).select("id").single(),
  );

  const adminUser = await createUser(sirvoAdmin.email, sirvoAdmin.password);
  ok(await admin.from("sirvo_admins").insert({ user_id: adminUser.id }));

  const ownerId = randomUUID();
  const ownerUser = await createUser(owner.email, owner.password);
  ok(
    await admin.from("staff").insert({
      id: ownerId, local_id: local.id, name: owner.name, phone: owner.phone,
      auth_user_id: ownerUser.id, login_kind: "email", pin_must_change: false,
    }),
  );
  ok(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: ownerId, role: "dueno" }));

  for (const s of staff) {
    const id = randomUUID();
    const user = await createUser(staffEmail(id), derivePassword(id, s.pin));
    ok(
      await admin.from("staff").insert({
        id, local_id: local.id, name: s.name, phone: s.phone, auth_user_id: user.id,
        login_kind: "pin", pin_must_change: s.pinMustChange,
      }),
    );
    ok(await admin.from("staff_roles").insert({ local_id: local.id, staff_id: id, role: s.role }));
  }
  console.log(`Local demo listo: código ${l.staffCode}, ${staff.length + 1} personas y 1 admin de Sirvo.`);
}

function localSupabaseEnv(): Record<string, string> {
  return Object.fromEntries(
    execSync("npx supabase status -o env", { encoding: "utf8" })
      .split("\n")
      .map((line) => line.match(/^(\w+)="?(.*?)"?$/))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map((m) => [m[1], m[2]]),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const status = process.env.SUPABASE_SECRET_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL ? {} : localSupabaseEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? status.API_URL;
  const secret = process.env.SUPABASE_SECRET_KEY ?? status.SECRET_KEY;
  process.env.STAFF_PIN_PEPPER ??= fixture.localPepper;
  seedUsers(url, secret).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
