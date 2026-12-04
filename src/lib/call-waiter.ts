export const CALL_LABEL = "Llamar al mesero";
export const CALLED_LABEL = "Mesero avisado";

/** Texto del botón: una vez avisado (o con un llamado abierto) queda fijo. */
export function callButtonLabel(called: boolean): string {
  return called ? CALLED_LABEL : CALL_LABEL;
}
