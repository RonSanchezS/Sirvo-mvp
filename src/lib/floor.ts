import type { ItemState } from "./table-status";

// F5.3: estado de cada mesa en la grilla del mesero (RN-01: texto e icono, propias primero).
export const TABLE_STATUSES = {
  llamando: "Llamando",
  pide_cuenta: "Pide la cuenta",
  por_confirmar: "Por confirmar",
  con_saldo: "Con saldo",
  abierta: "Abierta",
  por_recoger: "Por recoger",
  libre: "Libre",
} as const;
export type TableStatus = keyof typeof TABLE_STATUSES;

export type FloorTable = { id: string; number: number; needs_clearing_since?: string | null };
export type FloorSession = { id: string; table_id: string; assigned_staff_id: string | null; opened_at?: string };
export type FloorData = {
  tables: FloorTable[];
  sessions: FloorSession[];
  /** kind: "atencion" (Llamar al mesero) o "cuenta" (Pedir la cuenta). */
  calls: { id: string; session_id: string; created_at: string; kind?: "atencion" | "cuenta" }[];
  pending: { id: string; session_id: string }[];
  balances: { session_id: string; balance_cents: number; total_cents?: number }[];
};
export type FloorRow = FloorTable & { session: FloorSession | null; status: TableStatus; mine: boolean };

/** Lo urgente gana: llamado, luego pedido de cuenta, pedido por confirmar y saldo pendiente. */
export function tableStatus(session: FloorSession | null, data: Omit<FloorData, "tables" | "sessions">): TableStatus {
  if (!session) return "libre";
  const calls = data.calls.filter((c) => c.session_id === session.id);
  if (calls.some((c) => c.kind !== "cuenta")) return "llamando";
  if (calls.length) return "pide_cuenta";
  if (data.pending.some((o) => o.session_id === session.id)) return "por_confirmar";
  if (data.balances.some((b) => b.session_id === session.id && b.balance_cents > 0)) return "con_saldo";
  return "abierta";
}

/** Tiempo transcurrido para el salón: «<1 min», «35 min», «1 h 5 min»; vacío si no hay fecha. */
export function elapsed(since: string | null | undefined, now: number): string {
  if (!since) return "";
  const min = Math.floor((now - Date.parse(since)) / 60_000);
  if (min < 1) return "<1 min";
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** Mis mesas primero y, dentro de cada grupo, por número. */
export function floorRows(data: FloorData, staffId: string): FloorRow[] {
  return data.tables
    .map((t) => {
      const session = data.sessions.find((s) => s.table_id === t.id) ?? null;
      const status: TableStatus = !session && t.needs_clearing_since ? "por_recoger" : tableStatus(session, data);
      return { ...t, session, status, mine: !!session && session.assigned_staff_id === staffId };
    })
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.number - b.number);
}

/** «Listos» muestra solo mis mesas; `others` cuenta los de otras mesas para no presentar la lista vacía como «no hay nada». */
export function splitReady<T extends { session_id: string }>(ready: T[], rows: FloorRow[]): { mine: T[]; others: number } {
  const mine = new Set(rows.filter((r) => r.mine).map((r) => r.session?.id));
  const own = ready.filter((i) => mine.has(i.session_id));
  return { mine: own, others: ready.length - own.length };
}

const OPERATORS = ["mesero", "encargado", "dueno"];
const MANAGERS = ["encargado", "dueno"];

/** Mismos roles que validan resolve_call, confirm_order, staff_submit_order, staff_open_table,
 * deliver_item, transfer_session, release_table (D24) y clear_table. */
export const canOperate = (roles: readonly string[]): boolean => roles.some((r) => OPERATORS.includes(r));

/** Plantilla 4.2 de void_item: en nuevo anula también el mesero; después, solo encargado o dueño. */
export function canVoid(roles: readonly string[], state: ItemState): boolean {
  if (state === "anulado" || state === "rechazado") return false;
  return roles.some((r) => (state === "nuevo" ? OPERATORS : MANAGERS).includes(r));
}

/** RN-01 de F5.5: mismos roles que valida register_payment (cocina no cobra). */
export const canPay = (roles: readonly string[]): boolean => roles.some((r) => [...OPERATORS, "cajero"].includes(r));

/** D14: solo encargado o dueño registran devoluciones, como valida register_refund. */
export const canRefund = (roles: readonly string[]): boolean => roles.some((r) => MANAGERS.includes(r));
