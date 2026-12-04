import { getErrorMessage, type RpcErrorCode } from "./errors";

export type JoinResult = {
  session_id: string;
  local_id: string;
  local_name: string;
  table_number: number;
  opened_via: "qr" | "nfc" | "mesero";
  can_order: boolean;
  needs_first_confirmation: boolean;
};

export const NOT_ORDERING_NOTICE = "El local no está recibiendo pedidos";

// `not_found` es un token inexistente, inactivo o rotado.
export function joinErrorMessage(code: RpcErrorCode): string {
  return code === "not_found" ? "QR no válido" : getErrorMessage(code);
}
