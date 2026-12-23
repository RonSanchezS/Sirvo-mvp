import "server-only";

import { randomInt } from "node:crypto";
import { z } from "zod";

import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireSirvoAdmin } from "./admin";

const tenantSchema = z.object({
  organization: z.string().trim().min(1).max(120),
  local: z.string().trim().min(1).max(120),
  slug: z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  owner: z.string().trim().min(1).max(120),
  email: z.email().max(254),
  phone: z.string().regex(/^[0-9]{8}$/),
  planId: z.uuid(),
  period: z.enum(["mensual", "anual"]),
  founder: z.boolean(),
});

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
function temporaryPassword(): string {
  return Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

export type CreateTenantInput = z.input<typeof tenantSchema>;
export type CreateTenantResult =
  | { ok: true; password: string; email: string }
  | { ok: false; error: "auth" | "email_taken" | "slug_taken" | "creation" | "reconciliation" }
  | { ok: false; error: "invalid"; field: string };

/** Never log the result: the password is returned only in this response. */
export async function createTenant(input: CreateTenantInput): Promise<CreateTenantResult> {
  const caller = await requireSirvoAdmin();
  const parsed = tenantSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid", field: String(parsed.error.issues[0].path[0]) };
  const fields = parsed.data;
  const admin = createAdminSupabaseClient();
  const password = temporaryPassword();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: fields.email, password, email_confirm: true,
    user_metadata: { must_change_password: true },
  });
  if (authError || !created.user) return { ok: false, error: authError?.code === "email_exists" ? "email_taken" : "auth" };

  const { error } = await caller.rpc("sirvo_create_tenant", {
    p_org_name: fields.organization, p_local_name: fields.local, p_slug: fields.slug,
    p_owner_name: fields.owner, p_owner_phone: fields.phone, p_auth_user_id: created.user.id,
    p_plan_id: fields.planId, p_period: fields.period, p_founder: fields.founder,
  });
  if (error) {
    // Only a definitive PostgreSQL error proves that the transaction rolled back.
    // A transport error may arrive while the transaction is still committing.
    if (!/^(?:[0-9]{5}|[A-Z][0-9]{4})$/.test(error.code ?? "")) return { ok: false, error: "reconciliation" };
    const { error: deleteError } = await admin.auth.admin.deleteUser(created.user.id);
    if (deleteError) return { ok: false, error: "reconciliation" };
    return { ok: false, error: error.code === "23505" ? "slug_taken" : "creation" };
  }
  return { ok: true, password, email: fields.email };
}
