import { getErrorMessage, type RpcErrorCode } from "./errors";

export type JoinResult = {
  session_id: string;
  local_id: string;
  local_name: string;
  table_id: string;
  table_number: number;
  opened_via: "qr" | "nfc" | "mesero";
  can_order: boolean;
  needs_first_confirmation: boolean;
  /** Compartir la ubicación hace que el pedido entre directo (falta si la migración aún no se aplicó). */
  location_check?: boolean;
};

export const NOT_ORDERING_NOTICE = "El local no está recibiendo pedidos";

/** Errores de pedido para el comensal: sin jerga de suscripción ni de inicio de sesión (no tiene cuenta). */
export function dinerErrorMessage(code: RpcErrorCode): string {
  if (code === "subscription_paused" || code === "read_only") return `${NOT_ORDERING_NOTICE}.`;
  if (code === "not_authenticated" || code === "forbidden") return "Se perdió la conexión con tu mesa. Recarga la página para seguir pidiendo.";
  return getErrorMessage(code);
}

// `not_found` es un token inexistente, inactivo o rotado.
export function joinErrorMessage(code: RpcErrorCode): string {
  return code === "not_found" ? "QR no válido" : getErrorMessage(code);
}
