import { NextResponse } from "next/server";
import { z } from "zod";

import { derivePassword, staffEmail, validatePin } from "@/lib/pin";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient, createSignInSupabaseClient } from "@/lib/supabase/server";

// currentPin solo hace falta fuera del primer ingreso: con pin_must_change la persona acaba de entrar con su PIN temporal.
const bodySchema = z.object({ currentPin: z.string().regex(/^\d{4,6}$/).optional(), newPin: z.string(), confirmPin: z.string() });

export async function POST(request: Request) {
  const { data } = await (await createServerSupabaseClient()).auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return NextResponse.json({ code: "not_authenticated" }, { status: 401 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ code: "pin_invalid" }, { status: 400 });
  const { currentPin, newPin, confirmPin } = body.data;
  if (newPin !== confirmPin) return NextResponse.json({ code: "pin_mismatch" }, { status: 422 });

  const validation = validatePin(newPin);
  if (!validation.ok) return NextResponse.json({ code: validation.code }, { status: 422 });

  const admin = createAdminSupabaseClient();
  const { data: staff } = await admin
    .from("staff")
    .select("id, locked, pin_must_change, staff_roles(role)")
    .eq("auth_user_id", userId)
    .eq("login_kind", "pin")
    .eq("active", true)
    .maybeSingle();
  if (!staff) return NextResponse.json({ code: "forbidden" }, { status: 403 });
  if (staff.locked) return NextResponse.json({ code: "locked" }, { status: 423 });

  if (!staff.pin_must_change) {
    if (!currentPin) return NextResponse.json({ code: "pin_invalid" }, { status: 400 });
    const supabase = await createSignInSupabaseClient();
    const { error: currentError } = await supabase.auth.signInWithPassword({
      email: staffEmail(staff.id),
      password: derivePassword(staff.id, currentPin),
    });
    if (currentError) {
      // Igual que el ingreso: un celular desbloqueado no sirve para probar PIN sin límite.
      if (currentError.code !== "invalid_credentials") return NextResponse.json({ code: "unknown" }, { status: 503 });
      await admin.rpc("staff_pin_failed", { p_staff_id: staff.id });
      return NextResponse.json({ code: "pin_invalid" }, { status: 401 });
    }
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    password: derivePassword(staff.id, newPin),
  });
  if (updateError) return NextResponse.json({ code: "unknown" }, { status: 500 });

  await admin.rpc("staff_pin_changed", { p_staff_id: staff.id });
  return NextResponse.json({ roles: staff.staff_roles.map((r: { role: string }) => r.role) });
}
