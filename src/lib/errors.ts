const errors = {
  not_authenticated: "Inicia sesión para continuar.",
  forbidden: "No tienes permiso para realizar esta acción.",
  not_found: "No encontramos lo que buscabas.",
  invalid_state: "Esta acción ya no está disponible.",
  reason_required: "Indica un motivo para continuar.",
  insufficient_availability: "La cantidad solicitada no está disponible.",
  cart_expired: "Se venció la reserva del pedido. Revisa tu carrito.",
  subscription_paused: "La suscripción del local está pausada.",
  read_only: "El local está en modo de solo lectura.",
  table_not_free: "Esta mesa ya está ocupada.",
  amount_exceeds_balance: "El monto supera el saldo disponible.",
  duplicate_reference: "Ya se usó esta referencia de pago.",
  refund_not_allowed: "No se puede realizar esta devolución.",
  item_already_paid: "Ese plato ya está pagado. Actualiza la lista.",
  pin_invalid: "El PIN no es válido.",
  pin_weak: "Elige un PIN más seguro.",
  pin_mismatch: "Los dos PIN no coinciden. Escríbelo igual en ambos campos.",
  locked: "El acceso está bloqueado. Contacta a la persona encargada.",
  terms_required: "Acepta los términos para continuar.",
  invalid_range: "Revisa las fechas: el inicio no puede ser posterior al fin y el rango es de hasta 92 días.",
} as const;

type BusinessErrorCode = keyof typeof errors;
export type RpcErrorCode = BusinessErrorCode | "network" | "unknown";

export function isBusinessErrorCode(code: string): code is BusinessErrorCode {
  return Object.hasOwn(errors, code);
}

export function getErrorMessage(code: string): string {
  return isBusinessErrorCode(code) ? errors[code] : "Algo salió mal. Intenta de nuevo.";
}
