import { NextResponse } from "next/server";
import { z } from "zod";

import { derivePassword, staffEmail } from "@/lib/pin";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createSignInSupabaseClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  localCode: z.string().length(6),
  phone: z.string().regex(/^\d{8}$/),
  pin: z.string().regex(/^\d{4,6}$/),
});

// RN-03: usuario inexistente y PIN incorrecto devuelven exactamente esta respuesta.
const unauthorized = () => NextResponse.json({ code: "pin_invalid" }, { status: 401 });

export async function POST(request: Request) {
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ code: "pin_invalid" }, { status: 400 });
  const { localCode, phone, pin } = body.data;

  const admin = createAdminSupabaseClient();
  const { data: local } = await admin
    .from("locals")
    .select("id")
    .eq("staff_code", localCode.toUpperCase())
    .eq("active", true)
    .maybeSingle();
  if (!local) return unauthorized();

  const { data: staff } = await admin
    .from("staff")
    .select("id, locked, pin_must_change, staff_roles(role)")
    .eq("local_id", local.id)
    .eq("phone", phone)
    .eq("login_kind", "pin")
    .eq("active", true)
    .maybeSingle();
  if (!staff) return unauthorized();
  if (staff.locked) return NextResponse.json({ code: "locked" }, { status: 423 });

  const supabase = await createSignInSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: staffEmail(staff.id),
    password: derivePassword(staff.id, pin),
  });

  if (error) {
    // Un fallo de Auth que no sea de credenciales (límite, red) no cuenta como PIN incorrecto.
    if (error.code !== "invalid_credentials") return NextResponse.json({ code: "unknown" }, { status: 503 });
    await admin.rpc("staff_pin_failed", { p_staff_id: staff.id });
    return unauthorized();
  }

  await admin.rpc("staff_pin_succeeded", { p_staff_id: staff.id });
  return NextResponse.json({
    mustChangePin: staff.pin_must_change,
    roles: staff.staff_roles.map((r: { role: string }) => r.role),
  });
}
