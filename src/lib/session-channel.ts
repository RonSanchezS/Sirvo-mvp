import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Única suscripción al tópico de la sesión de mesa. `client.channel()` devuelve el mismo objeto para el mismo tópico:
 * una segunda suscripción no recibe SUBSCRIBED y, al cerrarse, cierra también la primera. Llamar una vez por sesión.
 * `onSubscribed` llega al unirse y en cada reconexión, para recuperar los avisos perdidos. Devuelve la limpieza.
 */
export function watchSession(
  client: Pick<SupabaseClient, "channel" | "realtime" | "removeChannel">,
  sessionId: string,
  onChange: () => void,
  onSubscribed: () => void,
): () => void {
  const channel = client.channel(`session:${sessionId}`, { config: { private: true } });
  let stopped = false;
  const listen = () => {
    if (stopped) return; // se desmontó mientras se autenticaba: no unirse a un canal ya retirado
    channel.on("broadcast", { event: "change" }, onChange)
      .subscribe((status) => { if (status === "SUBSCRIBED") onSubscribed(); });
  };
  client.realtime.setAuth().then(listen, () => { console.warn("[session-channel] realtime auth failed"); listen(); });
  return () => {
    stopped = true;
    void client.removeChannel(channel);
  };
}
