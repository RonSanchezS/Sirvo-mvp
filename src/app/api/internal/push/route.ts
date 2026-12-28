import { NextResponse } from "next/server";
import { sendNotification } from "web-push";
import { z } from "zod";

import {
  describePushFailure, isGoneSubscription, isTransientFailure, PUSH_MAX_ATTEMPTS, secretMatches, vapidDetails,
} from "@/lib/push-server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

// RN-02: runtime Node. Con cacheComponents `export const runtime` no se admite; Node es el default y el único posible.

const bodySchema = z.object({ id: z.uuid() });

// Lo llama solo el trigger de `notifications` (pg_net) y el job de reintento, con el secreto interno.
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-internal-secret"), process.env.INTERNAL_WEBHOOK_SECRET)) {
    return NextResponse.json({ code: "forbidden" }, { status: 401 });
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ code: "invalid" }, { status: 400 });
  const vapid = vapidDetails();
  if (!vapid) return NextResponse.json({ code: "not_configured" }, { status: 503 });

  const admin = createAdminSupabaseClient();
  const { data: notification, error } = await admin
    .from("notifications")
    .select("id, staff_id, kind, title, body, url, sent_at, attempts")
    .eq("id", body.data.id)
    .maybeSingle();
  if (error) return NextResponse.json({ code: "unknown" }, { status: 500 });
  if (!notification) return NextResponse.json({ code: "not_found" }, { status: 404 });
  if (notification.sent_at || notification.attempts >= PUSH_MAX_ATTEMPTS) {
    return NextResponse.json({ skipped: true });
  }

  const { data: subscriptions, error: subsError } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("staff_id", notification.staff_id);
  if (subsError) return NextResponse.json({ code: "unknown" }, { status: 500 });

  // El service worker espera {title, body, kind, id, url}.
  const payload = JSON.stringify({
    id: notification.id, kind: notification.kind, title: notification.title, body: notification.body, url: notification.url,
  });
  const results = await Promise.all(
    (subscriptions ?? []).map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      const send = () => sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        TTL: 300, urgency: "high", vapidDetails: vapid, timeout: 10_000,
      });
      try {
        // El reintento va aquí, por dispositivo: el del job repetiría el aviso en los que ya lo recibieron.
        await send().catch((e: unknown) => {
          if (!isTransientFailure(e)) throw e;
          return send();
        });
        return { id: s.id, outcome: "sent" as const };
      } catch (e) {
        console.warn("[push] rechazado:", describePushFailure(s.endpoint, e));
        return { id: s.id, outcome: isGoneSubscription(e) ? ("gone" as const) : ("failed" as const) };
      }
    }),
  );

  const gone = results.filter((r) => r.outcome === "gone").map((r) => r.id);
  if (gone.length > 0) await admin.from("push_subscriptions").delete().in("id", gone);

  const sent = results.filter((r) => r.outcome === "sent").length;
  const failed = results.filter((r) => r.outcome === "failed").length;
  // Solo cuenta como enviado si alguien lo aceptó. Si todos fallaron, sent_at nulo deja que private.job_push_retry() lo
  // reintente; si no queda ningún dispositivo, no hay nada que reintentar y se agotan los intentos.
  // shortcut: si uno aceptó y otro falló dos veces, ese otro pierde el aviso; guardar la entrega por dispositivo si pasa.
  const retry = sent === 0 && failed > 0;
  // shortcut: leer y sumar attempts no es atómico; el job solo reintenta pasados 30 s, así que no se solapan en la práctica.
  const { error: updateError } = await admin
    .from("notifications")
    .update({
      attempts: sent + failed > 0 ? notification.attempts + 1 : PUSH_MAX_ATTEMPTS,
      sent_at: sent > 0 ? new Date().toISOString() : null,
    })
    .eq("id", notification.id);
  if (updateError) console.error("[push] no se pudo guardar el resultado del envío", updateError.code);

  return NextResponse.json({ sent, gone: gone.length, failed, retry });
}
