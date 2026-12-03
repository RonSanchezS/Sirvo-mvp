export type StaffRole = "dueno" | "encargado" | "cajero" | "mesero" | "cocina";

/** Superficie a la que llega cada rol tras iniciar sesión (CA-02). El encargado ve además el enlace al panel. */
export function destinationFor(roles: readonly string[]): string {
  if (roles.some((role) => role === "mesero" || role === "cajero" || role === "encargado")) return "/mesero";
  if (roles.includes("cocina")) return "/kds";
  if (roles.includes("dueno")) return "/admin";
  return "/ingresar";
}
