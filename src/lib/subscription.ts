/** F6.3: estado que devuelve la RPC `admin_subscription_status`. */
export type SubscriptionStatus = {
  status: "trial" | "active" | "grace" | "paused" | "canceled" | null;
  expired_at: string | null;
  grace_ends_at: string | null;
  timezone: string;
};

const format = (iso: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-BO", { timeZone, ...options }).format(new Date(iso));
const date = (iso: string, tz: string) => format(iso, tz, { day: "2-digit", month: "2-digit", year: "numeric" });
const time = (iso: string, tz: string) => format(iso, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Aviso de /admin: en `grace`, la fecha y hora de pausa en la zona del local; en `paused`/`canceled`, solo lectura. */
export function subscriptionNotice(s: SubscriptionStatus | null): { blocked: boolean; text: string } | null {
  if (s?.status === "grace" && s.grace_ends_at) {
    const expired = s.expired_at ? ` el ${date(s.expired_at, s.timezone)}` : "";
    return {
      blocked: false,
      text: `Tu suscripción venció${expired}. Se pausará el ${date(s.grace_ends_at, s.timezone)} a las ${time(s.grace_ends_at, s.timezone)}. Registra el pago con Sirvo para seguir operando.`,
    };
  }
  if (s?.status === "paused" || s?.status === "canceled") {
    return {
      blocked: true,
      text: `Tu suscripción está ${s.status === "paused" ? "pausada" : "cancelada"}. El panel está en solo lectura y los comensales pueden ver el menú, pero no pedir. Registra el pago con Sirvo para reactivarla.`,
    };
  }
  return null;
}
