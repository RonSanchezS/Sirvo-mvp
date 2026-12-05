import { NextResponse } from "next/server";
import { sendNotification } from "web-push";
import { z } from "zod";

import { isGoneSubscription, PUSH_MAX_ATTEMPTS, secretMatches, vapidDetails } from "@/lib/push-server";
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
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 300, urgency: "high", vapidDetails: vapid, timeout: 10_000,
        });
        return { id: s.id, outcome: "sent" as const };
      } catch (e) {
        return { id: s.id, outcome: isGoneSubscription(e) ? ("gone" as const) : ("retry" as const) };
      }
    }),
  );

  const gone = results.filter((r) => r.outcome === "gone").map((r) => r.id);
  if (gone.length > 0) await admin.from("push_subscriptions").delete().in("id", gone);

  // Un fallo transitorio deja sent_at nulo para que private.job_push_retry() lo reintente.
  const retry = results.some((r) => r.outcome === "retry");
  // shortcut: leer y sumar attempts no es atómico; el job solo reintenta pasados 30 s, así que no se solapan en la práctica.
  await admin
    .from("notifications")
    .update({ attempts: notification.attempts + 1, sent_at: retry ? null : new Date().toISOString() })
    .eq("id", notification.id);

  return NextResponse.json({
    sent: results.filter((r) => r.outcome === "sent").length, gone: gone.length, retry,
  });
}
