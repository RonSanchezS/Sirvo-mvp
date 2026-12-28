const errors = {
  not_authenticated: "Inicia sesión para continuar.",
  forbidden: "No tienes permiso para realizar esta acción.",
  not_found: "No encontramos lo que buscabas.",
  invalid_state: "No se pudo: los datos cambiaron o no son válidos. Actualiza la página e intenta de nuevo.",
  reason_required: "Indica un motivo para continuar.",
  insufficient_availability: "La cantidad solicitada no está disponible.",
  cart_expired: "Se venció la reserva del pedido. Revisa tu carrito.",
  cart_changed: "Tu pedido cambió en otra pestaña. Revisa el total y envíalo de nuevo.",
  subscription_paused: "La suscripción del local está pausada.",
  read_only: "El local está en solo lectura porque la suscripción no está al día.",
  table_not_free: "Esta mesa ya está ocupada.",
  amount_exceeds_balance: "El monto supera el saldo disponible.",
  duplicate_reference: "Ya se usó esta referencia de pago.",
  refund_not_allowed: "No se puede realizar esta devolución.",
  refund_pending: "Hay dinero por devolver. Anula los platos que siguen en cocina y registra la devolución antes de liberar la mesa.",
  item_already_paid: "Ese plato ya está pagado. Actualiza la lista.",
  pin_invalid: "El PIN no es válido.",
  pin_weak: "Ese PIN es fácil de adivinar. Evita números repetidos o seguidos.",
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
  if (code === "network") return "Sin conexión. Revisa tu internet e intenta de nuevo.";
  return isBusinessErrorCode(code) ? errors[code] : "Falló el servidor. Intenta de nuevo en un momento.";
}

/** Código de un error de la base: los propios (P0001), sin permiso, sesión vencida o desconocido. */
export function dbErrorCode(error: { code?: string; message: string }): RpcErrorCode {
  if (error.code === "P0001") return isBusinessErrorCode(error.message) ? error.message : "unknown";
  if (error.code === "42501") return "forbidden";
  if (/^PGRST30[123]$/.test(error.code ?? "")) return "not_authenticated";
  return "unknown";
}
