"use client";

import {
  Armchair, ArrowRightLeft, Ban, BellRing, BrushCleaning, Check, CheckCheck, CircleCheck, CircleX, Flame, CirclePlus, Clock, CookingPot, DoorOpen, History, Hourglass, type LucideIcon,
  NotebookPen, ReceiptText, Timer, TriangleAlert, Undo2, Users, Utensils, UtensilsCrossed, Wallet,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { CARD, ScreenHeader } from "@/app/m/[token]/ui";
import { OfflineBanner } from "@/components/offline-banner";
import { StateBadge } from "@/components/state-badge";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Flash, Pop } from "@/components/motion/pop";
import { Screen } from "@/components/motion/screen";
import { SkeletonList } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import {
  canOperate, canPay, canRefund, canVoid, elapsed, type FloorData, type FloorRow, floorRows, splitReady, TABLE_STATUSES, type TableStatus,
} from "@/lib/floor";
import { allergyText } from "@/lib/kds";
import { formatBs } from "@/lib/money";
import { FADE_IN, LIST_ITEM, SPRING } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";
import { watchResync } from "@/lib/resync";
import { createBrowserSupabaseClient, hasBrowserSession } from "@/lib/supabase/browser";
import { groupByOrder, type ItemState, type StatusOrder } from "@/lib/table-status";

import { ShiftHistory } from "./history";
import { type BillItem, PaymentDialog, RefundDialog } from "./payment";
import { FloorSkeleton } from "./skeletons";
import { BTN, CANCEL, DANGER, DIALOG, PRIMARY, REASON, SECONDARY, SUCCESS } from "./styles";
import { WaiterOrder } from "./waiter-order";

type Mods = { removed_ingredients: string[]; extras: { name: string }[]; notes: string | null; allergens: string[]; allergy_note: string | null };
type Ready = Mods & {
  id: string; session_id: string; dish_id: string; dish_name: string; portion_name: string; ready_at: string | null; ready_overdue: boolean;
};
type DetailItem = BillItem & Mods & { preparing_at: string | null; ready_at: string | null; delivered_at: string | null };
const MODS = "removed_ingredients, extras, notes, allergens, allergy_note";
const EMPTY: FloorData = { tables: [], sessions: [], calls: [], pending: [], balances: [] };

const ICONS: Record<TableStatus, LucideIcon> = {
  llamando: BellRing, pide_cuenta: Wallet, por_confirmar: Hourglass, con_saldo: ReceiptText, abierta: Users, por_recoger: BrushCleaning, libre: CircleCheck,
};
const TONE: Record<TableStatus, string> = {
  llamando: "border-brand/30 bg-brand/15 text-brand-strong", pide_cuenta: "border-brand/30 bg-brand/15 text-brand-strong", por_confirmar: "border-gold bg-gold/30 text-ink",
  con_saldo: "border-border bg-border text-ink", abierta: "border-border bg-border/50 text-ink",
  por_recoger: "border-dashed border-ink-muted bg-bg text-ink", libre: "border-border bg-surface text-ink-muted",
};
const PILL = "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-[14px] font-bold";
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });

/** Desde cuándo corre el reloj de la mesa: esperando que la recojan o con la cuenta abierta. */
const sinceOf = (r: FloorRow) => r.status === "por_recoger" ? r.needs_clearing_since : r.session?.opened_at;

/** Reloj de los «hace N min»; medio minuto basta. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Salón en vivo por `local:<id>:floor` (D17: aviso mínimo y se vuelve a leer, como useKdsItems). */
function useFloor(localId: string) {
  const [data, setData] = useState<FloorData>(EMPTY);
  const [ready, setReady] = useState<Ready[]>([]);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false); // evita pintar listas vacías antes de la primera lectura
  const [signedOut, setSignedOut] = useState(false);
  const [version, setVersion] = useState(0);
  const [channelStatus, setChannelStatus] = useState<string>();
  const seq = useRef(0);

  const refetch = useCallback(async () => {
    const n = ++seq.current;
    const c = createBrowserSupabaseClient();
    try {
      // Sin sesión todas las lecturas fallan con 42501; se reintenta solo la comprobación local (p. ej. tras ingresar en otra pestaña).
      const session = await hasBrowserSession(c);
      if (n !== seq.current) return;
      setSignedOut(!session);
      if (!session) { console.warn("[floor] no session"); return setError(true); }
      const [t, s] = await Promise.all([
        c.from("tables").select("id, number, needs_clearing_since").eq("local_id", localId).eq("active", true).order("number"),
        c.from("table_sessions").select("id, table_id, assigned_staff_id, opened_at").eq("local_id", localId).eq("status", "open"),
      ]);
      const ids = (s.data ?? []).map((x) => x.id);
      // Solo lo de las mesas abiertas: los llamados que nadie marcó como atendidos se acumulan y, pasadas 1000 filas, taparían a los nuevos.
      const none = { data: [], error: null };
      const [calls, pending, items, b] = ids.length ? await Promise.all([
        c.from("waiter_calls").select("id, session_id, created_at, kind").in("session_id", ids).is("resolved_at", null).order("created_at"),
        // Un pedido anulado plato por plato ya no espera confirmación.
        c.from("orders").select("id, session_id, order_items!inner(id)").in("session_id", ids).eq("status", "pending_confirmation").eq("order_items.state", "nuevo"),
        c.from("order_items").select(`id, session_id, dish_id, dish_name, portion_name, ready_at, ready_overdue, ${MODS}`).in("session_id", ids).eq("state", "listo").order("ready_at"),
        c.from("session_balance_v").select("session_id, balance_cents, total_cents").in("session_id", ids),
      ]) : [none, none, none, none];
      if (n !== seq.current) return; // una respuesta vieja no pisa a una más nueva
      const failed = t.error ?? s.error ?? calls.error ?? pending.error ?? items.error ?? b.error;
      if (failed) { console.warn("[floor] refetch failed", failed.code ?? "unknown"); return setError(true); }
      setError(false);
      setLoaded(true);
      setData({
        tables: t.data ?? [], sessions: s.data ?? [], pending: pending.data ?? [], balances: (b.data ?? []) as FloorData["balances"],
        calls: calls.data ?? [],
      });
      setReady((items.data ?? []) as Ready[]);
      setVersion((v) => v + 1);
    } catch {
      if (n !== seq.current) return;
      console.warn("[floor] refetch threw");
      setError(true);
    }
  }, [localId]);

  // Reintenta solo mientras haya error y al volver la red/pestaña: no hace falta recargar la página.
  useEffect(() => watchResync(error, () => void refetch()), [error, refetch]);
  // Respaldo como en el KDS: un aviso en vivo perdido no deja un pedido o un llamado sin ver.
  useEffect(() => {
    const timer = setInterval(() => void refetch(), 30_000);
    return () => clearInterval(timer);
  }, [refetch]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`local:${localId}:floor`, { config: { private: true } });
    let burst: ReturnType<typeof setTimeout> | undefined;
    const listen = () => {
      void refetch();
      // Un pedido de 20 unidades son 20 avisos: se agrupan en una sola lectura.
      channel.on("broadcast", { event: "change" }, () => { clearTimeout(burst); burst = setTimeout(() => void refetch(), 300); })
        // SUBSCRIBED llega al montar y en cada reconexión: recupera los avisos perdidos.
        .subscribe((status) => { setChannelStatus(status); if (status === "SUBSCRIBED") void refetch(); });
    };
    client.realtime.setAuth().then(listen, () => { console.warn("[floor] realtime auth failed"); listen(); });
    return () => { clearTimeout(burst); void client.removeChannel(channel); };
  }, [localId, refetch]);

  return { data, ready, error, loaded, signedOut, version, channelStatus, refetch };
}

const TABS = [["mesas", "Mesas", Armchair], ["listos", "Listos", CookingPot], ["historial", "Historial", History]] as const;

/** F5.3: pestañas Mesas, Listos e Historial de la app del mesero. */
export function Floor({ localId, staffId, roles, staffNames }: {
  localId: string; staffId: string; roles: string[]; staffNames: Record<string, string>;
}) {
  const now = useNow();
  const { data, ready, error, loaded, signedOut, version, channelStatus, refetch } = useFloor(localId);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("mesas");
  const [openId, setOpenId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const operator = canOperate(roles);
  const rows = floorRows(data, staffId);
  const mine = new Set(rows.filter((r) => r.mine).map((r) => r.session?.id));
  const { mine: myReady, others: othersReady } = splitReady(ready, rows);
  const tableOf = (sessionId: string) => rows.find((r) => r.session?.id === sessionId)?.number;
  const calls = [...data.calls].sort((a, b) => Number(mine.has(b.session_id)) - Number(mine.has(a.session_id)));
  const readyCount = (sessionId?: string) => ready.filter((i) => i.session_id === sessionId).length;
  const readyTables = [...new Set(myReady.map((i) => tableOf(i.session_id)))].map((n) => `Mesa ${n}`);
  const photos = useDishPhotos(myReady.map((i) => i.dish_id));
  const selected = rows.find((r) => r.id === openId) ?? null;
  const router = useRouter();
  const [floorNotice, setFloorNotice] = useState("");
  useEffect(() => {
    if (!floorNotice) return;
    const t = setTimeout(() => setFloorNotice(""), 6000);
    return () => clearTimeout(t);
  }, [floorNotice]);
  // Sesión con la que se abrió el detalle: si se cierra (último pago), se vuelve al salón en vez de ofrecer "Abrir mesa".
  const [openedWith, setOpenedWith] = useState<string | null>(null);
  const openTable = (id: string | null) => { setOpenedWith(null); setFailure(null); setOpenId(id); };
  const selSession = selected?.session?.id ?? null;
  if (selected && selSession && !openedWith) setOpenedWith(selSession);
  if (selected && openedWith && selSession !== openedWith) {
    // D12: la sesión y su destino deben venir de la misma lectura del salón.
    const destination = rows.find((r) => r.session?.id === openedWith);
    if (destination) {
      setOpenId(destination.id);
    } else {
      setOpenedWith(null);
      setOpenId(null);
      setFloorNotice(`Mesa ${selected.number} cerrada.${selected.needs_clearing_since ? " Falta recogerla." : ""}`);
    }
  }
  // Llamados y pedidos por confirmar de mis mesas: se ven desde cualquier pestaña.
  const mesasBadge = data.calls.filter((c) => mine.has(c.session_id)).length + data.pending.filter((o) => mine.has(o.session_id)).length;
  const target = useSearchParams().get("sesion");

  // Un aviso (push o toast) lleva a /mesero?sesion=<id>: se abre esa mesa (al renderizar, una vez por URL) y se limpia la URL.
  const [handled, setHandled] = useState<string | null>(null);
  if (target !== handled && (!target || loaded)) {
    setHandled(target);
    if (target) {
      const session = data.sessions.find((s) => s.id === target);
      setTab("mesas");
      setOpenedWith(null);
      setOpenId(session?.table_id ?? null);
      setFailure(session ? null : "Esa mesa ya se cerró.");
    }
  }
  useEffect(() => {
    if (target && handled === target) router.replace("/mesero", { scroll: false });
  }, [target, handled, router]);

  async function run(name: string, args: Record<string, unknown>) {
    if (busy) return false; // doble toque
    setBusy(true);
    setFailure(null);
    const r = await callRpc(name, args);
    setBusy(false);
    if (!r.ok) setFailure(getErrorMessage(r.code));
    void refetch();
    return r.ok;
  }

  return (
    <section aria-label="Salón" className="flex min-w-0 flex-col gap-4">
      {/* Barra inferior fija (Stitch); queda debajo de las pantallas apiladas (z-20). */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(43,43,43,0.06)]">
        <div role="tablist" aria-label="Secciones" className="mx-auto grid h-16 max-w-[720px] grid-cols-[repeat(3,minmax(0,1fr))] px-4">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`}
              onClick={() => { setTab(id); window.scrollTo(0, 0); }}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 text-[11px] leading-[14px] font-bold tracking-[0.04em] transition-colors duration-200 motion-reduce:transition-none ${tab === id ? "text-brand-strong" : "text-ink-muted"}`}>
              {tab === id && (
                <m.span layoutId="floor-tab-indicator" transition={SPRING.layout} aria-hidden="true"
                  className="absolute top-0 h-[3px] w-12 rounded-b-full bg-brand-strong" />
              )}
              <Icon aria-hidden="true" className="size-6" />
              <span>{label}</span>
              {(id === "listos" ? myReady.length : id === "mesas" ? mesasBadge : 0) > 0 && (
                <Pop value={id === "listos" ? myReady.length : mesasBadge} className="absolute top-1.5 left-[calc(50%+4px)] min-w-[18px] rounded-full bg-brand-strong px-1 text-center text-[10px] leading-[18px] tracking-normal text-white">
                  {id === "listos" ? myReady.length : mesasBadge}<span className="sr-only"> {id === "listos" ? "por retirar" : "por atender"}</span>
                </Pop>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Sin el canal en vivo el salón no se entera de llamados ni pedidos nuevos: se avisa aunque haya red. */}
      <OfflineBanner channelStatus={channelStatus} />
      {floorNotice && (
        <p role="status" className={`${CARD} flex items-center gap-2 p-3 text-base font-semibold text-ink ${FADE_IN}`}>
          <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />{floorNotice}
        </p>
      )}
      {signedOut ? (
        <p role="alert" className="text-sm font-semibold text-brand-strong">
          Tu sesión se cerró. <a href="/ingresar" className="underline">Vuelve a ingresar</a> para ver el salón.
        </p>
      ) : error && <p role="alert" className="text-sm font-semibold text-brand-strong">No pudimos actualizar el salón. Reintentando…</p>}
      {failure && !selected && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}

      {tab === "mesas" && (
        <div role="tabpanel" id="panel-mesas" aria-labelledby="tab-mesas" className={`flex min-w-0 flex-col gap-4 ${FADE_IN}`}>
          {calls.length > 0 && (
            <m.ul layout="position" transition={{ layout: SPRING.layout }} aria-label="Llamados" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
              {calls.map((c) => (
                <m.li key={c.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate" exit="exit"
                  transition={{ layout: SPRING.layout }} className={`${CARD} flex min-w-0 items-center justify-between gap-2 p-2`}>
                  <button type="button" onClick={() => openTable(rows.find((r) => r.session?.id === c.session_id)?.id ?? null)}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg text-left">
                    <span aria-hidden="true" className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-strong">
                      {c.kind === "cuenta" ? <ReceiptText className="size-5" /> : <BellRing className="size-5" />}
                      <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-brand-strong ring-2 ring-surface" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] leading-[18px] text-ink-muted">
                        <strong className="font-bold text-brand-strong">Mesa {tableOf(c.session_id)}</strong> {c.kind === "cuenta" ? "pide la cuenta" : "te llama"}
                      </span>
                      <span className="block truncate text-[11px] leading-[14px] font-bold text-ink-muted">Hace {elapsed(c.created_at, now)}</span>
                    </span>
                  </button>
                  {operator && (
                    <button type="button" disabled={busy} onClick={() => void run("resolve_call", { p_call: c.id })}
                      aria-label={`Atendido, mesa ${tableOf(c.session_id)}`} className={`${SUCCESS} shrink-0 px-3 text-[13px]`}>
                      <Check aria-hidden="true" className="size-4" />Atendido
                    </button>
                  )}
                </m.li>
              ))}
              </AnimatePresence>
            </m.ul>
          )}
          {rows.length > 0 && <StatusLegend rows={rows} />}
          <TableGroup title="Mis mesas" rows={rows.filter((r) => r.mine)} now={now} readyCount={readyCount} onOpen={openTable} />
          <TableGroup title="Otras mesas" rows={rows.filter((r) => !r.mine)} now={now} readyCount={readyCount} onOpen={openTable} />
          {!loaded && !error && <FloorSkeleton />}
          {loaded && !rows.length && <p className="text-ink-muted">Todavía no hay mesas.</p>}
        </div>
      )}

      {tab === "listos" && (
        <div role="tabpanel" id="panel-listos" aria-labelledby="tab-listos" className={FADE_IN}>
          {myReady.length ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-card bg-success p-4 text-white">
                <p className="flex items-center gap-2 text-[11px] leading-[14px] font-bold tracking-[0.04em] uppercase">
                  <BellRing aria-hidden="true" className="size-5" />Aviso de cocina
                </p>
                <p className="mt-1 text-lg leading-6 font-semibold">{myReady.length} {myReady.length === 1 ? "plato listo" : "platos listos"} para retirar</p>
                <p className="text-[13px] leading-[18px]">Cocina completó platos para {new Intl.ListFormat("es").format(readyTables)}.</p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl leading-[26px] font-semibold tracking-tight text-ink">Platos para entregar</h2>
                  <p className="text-[13px] leading-[18px] text-ink-muted">Sirve rápido para que lleguen calientes.</p>
                </div>
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold/40 text-[15px] font-bold text-ink">{myReady.length}</span>
              </div>
              <ul className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                {/* Agrupados por mesa: la bandeja se lleva a una mesa a la vez, así que la entrega en bloque es por mesa. */}
                {byTable(myReady).flatMap(([sessionId, list]) => [
                  operator && list.length > 1 && (
                    <m.li key={`all-${sessionId}`} layout="position" transition={{ layout: SPRING.layout }}>
                      <DeliverAll count={list.length} table={tableOf(sessionId)} busy={busy}
                        onClick={() => void run("deliver_items", { p_items: list.map((i) => i.id) })} />
                    </m.li>
                  ),
                  ...list.map((i) => (
                  <m.li key={i.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate" exit="exit"
                    transition={{ layout: SPRING.layout }} className={`${CARD} flex min-w-0 flex-col gap-3 p-4 shadow-[0_2px_12px_rgba(43,43,43,0.06)]`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-success px-2 py-1 text-lg leading-6 font-semibold text-white">Mesa {tableOf(i.session_id)}</span>
                      <span className={`${PILL} py-1 ${i.ready_overdue ? "bg-brand/15 text-brand-strong" : "bg-success/8 text-success"}`}>
                        {i.ready_overdue ? <TriangleAlert aria-hidden="true" className="size-3.5" /> : <Timer aria-hidden="true" className="size-3.5" />}
                        Listo hace {elapsed(i.ready_at, now)}
                      </span>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg leading-6 font-semibold break-words text-ink"><span className="text-brand-strong">1×</span> {i.dish_name}</h3>
                        <p className="text-[13px] leading-[18px] text-ink-muted">{i.portion_name}</p>
                        <ItemMods item={i} />
                      </div>
                      <DishPhoto path={photos[i.dish_id]} />
                    </div>
                    {operator ? (
                      <button type="button" disabled={busy} onClick={() => void run("deliver_item", { p_item: i.id })}
                        aria-label={`Entregar en mesa ${tableOf(i.session_id)}: ${i.dish_name}`} className={`${SUCCESS} w-full text-[15px]`}>
                        <CircleCheck aria-hidden="true" className="size-5" />Entregar en mesa {tableOf(i.session_id)}
                      </button>
                    ) : <StateBadge state="listo" className="self-start" />}
                  </m.li>
                  )),
                ])}
                </AnimatePresence>
              </ul>
            </div>
          ) : error ? <p className="text-ink-muted">No pudimos cargar tus platos listos todavía.</p>
            : !loaded ? <SkeletonList label="Cargando platos listos…" rows={2} itemClassName="h-[196px]" />
            : (
              <div className={`${CARD} flex flex-col items-center px-4 py-8 text-center`}>
                <span aria-hidden="true" className="mb-3 flex size-16 items-center justify-center rounded-full bg-success/8 text-success"><CircleCheck className="size-9" /></span>
                <h2 className="text-lg leading-6 font-semibold text-ink">Nada por retirar</h2>
                <p className="mt-1 max-w-[280px] text-sm text-ink-muted">
                No tienes platos listos para retirar.
                {othersReady > 0 && ` Hay ${othersReady} ${othersReady === 1 ? "plato listo" : "platos listos"} en otras mesas: ábrelas desde Mesas.`}
                </p>
              </div>
            )}
        </div>
      )}

      {tab === "historial" && (
        <div role="tabpanel" id="panel-historial" aria-labelledby="tab-historial" className={FADE_IN}>
          <ShiftHistory version={version} />
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <TableDetail key={selected.session?.id ?? selected.id} row={selected} now={now} waiter={staffNames[selected.session?.assigned_staff_id ?? ""]} localId={localId} roles={roles} version={version} busy={busy} failure={failure}
            calls={data.calls.filter((c) => c.session_id === selected.session?.id)}
            free={rows.filter((r) => r.status === "libre")}
            balance={data.balances.find((b) => b.session_id === selected.session?.id)?.balance_cents ?? 0}
            total={data.balances.find((b) => b.session_id === selected.session?.id)?.total_cents ?? 0}
            onRun={run} onRefetch={() => void refetch()} onClearFailure={() => setFailure(null)} onClose={() => openTable(null)} />
        )}
      </AnimatePresence>
    </section>
  );
}

/** Cuántas mesas hay en cada estado (Stitch: tira de leyenda sobre la grilla). */
function StatusLegend({ rows }: { rows: FloorRow[] }) {
  return (
    <ul aria-label="Mesas por estado" tabIndex={0} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
      {(["libre", "por_recoger", "abierta", "por_confirmar", "llamando", "pide_cuenta", "con_saldo"] as const).map((status) => {
        const Icon = ICONS[status];
        return (
          <li key={status} className={`${PILL} border py-1 ${TONE[status]}`}>
            <Icon aria-hidden="true" className="size-3.5" />{TABLE_STATUSES[status]} ({rows.filter((r) => r.status === status).length})
          </li>
        );
      })}
    </ul>
  );
}

function TableGroup({ title, rows, now, readyCount, onOpen }: {
  title: string; rows: FloorRow[]; now: number; readyCount: (sessionId?: string) => number; onOpen: (id: string) => void;
}) {
  if (!rows.length) return null;
  return (
    <m.div layout="position" transition={{ layout: SPRING.layout }} className="flex min-w-0 flex-col gap-2">
      <h2 className="text-[15px] leading-5 font-semibold text-ink">{title}</h2>
      {/* Stitch "Mesas – App Camarero" (2dc210a0…): grilla de tres columnas; el verde marca platos por retirar. */}
      <ul className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(4,minmax(0,1fr))]">
        {rows.map((r) => {
          const Icon = ICONS[r.status];
          const ready = r.session ? readyCount(r.session.id) : 0;
          const urgent = r.status === "llamando" || r.status === "pide_cuenta" || r.status === "por_confirmar";
          const green = ready > 0 && !urgent;
          const since = sinceOf(r);
          return (
            <m.li key={r.id} layout="position" layoutId={`mesa-${r.id}`} transition={{ layout: SPRING.layout }} className="min-w-0">
              <button type="button" onClick={() => onOpen(r.id)} data-testid={`mesa-${r.number}`}
                className={`relative flex min-h-[104px] w-full min-w-0 flex-col items-stretch justify-between gap-2 rounded-card border p-2 text-left shadow-[0_1px_3px_rgba(43,43,43,0.06)] ${green ? "border-success bg-success text-white" : TONE[r.status]}`}>
                <span className="flex items-start justify-between gap-1">
                  <span className={`text-lg leading-6 font-bold ${r.status === "libre" ? "text-ink" : ""}`}>
                    <span aria-hidden="true">M{r.number}</span><span className="sr-only">Mesa {r.number}</span>
                  </span>
                  {ready > 0 ? (
                    <span className={`${PILL} bg-surface px-1.5 text-success`}>
                      <Utensils aria-hidden="true" className="size-3.5" />{ready}<span className="sr-only"> {ready === 1 ? "plato listo" : "platos listos"}</span>
                    </span>
                  ) : <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
                </span>
                {green && (
                  <span aria-hidden="true" className="rounded-lg bg-surface py-1 text-center text-sm leading-5 font-bold text-success">Listo</span>
                )}
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[11px] leading-[14px] font-bold">{TABLE_STATUSES[r.status]}</span>
                  {since && (
                    <span className="flex items-center gap-1 text-[13px] leading-[18px]">
                      <Clock aria-hidden="true" className="size-3 shrink-0" /><span className="truncate">{elapsed(since, now)}</span>
                    </span>
                  )}
                </span>
                <Flash trigger={urgent ? r.status : null} />
              </button>
            </m.li>
          );
        })}
      </ul>
    </m.div>
  );
}

/** Cambios del plato y alergia: lo que el mesero comprueba antes de servir. */
function ItemMods({ item }: { item: Mods }) {
  const changes = [...item.removed_ingredients.map((n) => `Sin ${n}`), ...item.extras.map((e) => `Con ${e.name}`), item.notes].filter(Boolean).join(" · ");
  const names = useAllergenNames(item.allergens.length > 0);
  const allergy = allergyText({ ...item, allergens: item.allergens.map((code) => names[code] ?? code) });
  return (
    <>
      {changes && (
        <p className="mt-2 flex w-fit max-w-full items-start gap-1 rounded-md bg-gold/30 px-2 py-1 text-[11px] leading-[14px] font-bold text-ink">
          <NotebookPen aria-hidden="true" className="size-3.5 shrink-0" /><span className="min-w-0 break-words">{changes}</span>
        </p>
      )}
      {allergy && (
        <p className="mt-2 flex w-fit max-w-full items-start gap-1 rounded-md bg-brand/15 px-2 py-1 text-[11px] leading-[14px] font-bold text-brand-strong">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" /><span className="min-w-0 break-words">{allergy}</span>
        </p>
      )}
    </>
  );
}

/** order_items guarda códigos («mani»); el mesero lee el nombre («Maní»). Si la lectura falla queda el código: la alergia nunca se oculta. */
function useAllergenNames(needed: boolean) {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!needed) return;
    void createBrowserSupabaseClient().from("allergens").select("code, name")
      .then(({ data }) => { if (data) setNames(Object.fromEntries(data.map((a) => [a.code, a.name]))); }, () => {});
  }, [needed]);
  return names;
}

/** Miniatura decorativa (el nombre va al lado); sin foto no ocupa espacio. */
function DishPhoto({ path }: { path: string | null | undefined }) {
  if (!path) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={createBrowserSupabaseClient().storage.from("dish-images").getPublicUrl(path).data.publicUrl} alt="" loading="lazy"
      className="size-20 shrink-0 rounded-card bg-bg object-cover" />
  );
}

/** Fotos de los platos listos. Lectura aparte: si falla, la lista sigue completa sin fotos. */
function useDishPhotos(dishIds: string[]) {
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  const key = [...new Set(dishIds)].sort().join(",");
  useEffect(() => {
    if (!key) return;
    void createBrowserSupabaseClient().from("dishes").select("id, image_path").in("id", key.split(","))
      .then(({ data }) => { if (data) setPhotos(Object.fromEntries(data.map((d) => [d.id, d.image_path]))); }, () => {});
  }, [key]);
  return photos;
}

/**
 * Secciones del detalle de mesa (Stitch a9efe0d4…), una por estado y en el orden en que el mesero actúa:
 * primero lo que hay que llevar, luego lo que está en cocina, lo entregado y lo que salió de la cuenta.
 */
const SECTIONS: { title: string; icon: LucideIcon; states: ItemState[]; tone: string }[] = [
  { title: "Listo para entregar", icon: BellRing, states: ["listo"], tone: "bg-success text-white" },
  { title: "Preparando", icon: Flame, states: ["preparando"], tone: "bg-gold/40 text-ink" },
  { title: "En cola de cocina", icon: CookingPot, states: ["nuevo"], tone: "bg-gold/20 text-ink" },
  { title: "Entregados", icon: CircleCheck, states: ["entregado"], tone: "bg-success/8 text-ink" },
  { title: "Anulados", icon: Ban, states: ["anulado"], tone: "bg-brand/15 text-brand-strong" },
  { title: "Rechazados por alérgeno", icon: CircleX, states: ["rechazado"], tone: "bg-brand/15 text-brand-strong" },
];

const BADGE: Partial<Record<ItemState, string>> = {
  preparando: "border-transparent bg-gold/30", listo: "border-transparent bg-success text-white", entregado: "border-transparent bg-success/8 text-success",
  anulado: "border-transparent bg-brand-strong text-white", rechazado: "border-transparent bg-brand-strong text-white",
};
const isOut = (state: ItemState) => state === "anulado" || state === "rechazado";

/** Entrega en bloque (deliver_items): una sola llamada; los que ya no estén listos se omiten. */
function DeliverAll({ count, table, busy, onClick }: { count: number; table?: number; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" disabled={busy} onClick={onClick} className={`${SUCCESS} w-full text-[15px]`}>
      <CheckCheck aria-hidden="true" className="size-5" />
      {table === undefined ? `Marcar todos entregados (${count})` : `Entregar todo en mesa ${table} (${count})`}
    </button>
  );
}

/** Platos listos por mesa, en el orden en que salió el primero de cada una. */
function byTable<T extends { session_id: string }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const i of items) groups.set(i.session_id, [...(groups.get(i.session_id) ?? []), i]);
  return [...groups];
}

function SectionTitle({ icon: Icon, title, count, tone }: { icon: LucideIcon; title: ReactNode; count: number; tone: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-1">
      <h3 className="flex min-w-0 items-center gap-2 text-lg leading-6 font-semibold tracking-tight text-ink">
        <Icon aria-hidden="true" className="size-[18px] shrink-0 text-ink-muted" />{title}
      </h3>
      <span className={`${PILL} ${tone}`}>{count} {count === 1 ? "plato" : "platos"}</span>
    </div>
  );
}

function TableDetail({ row, now, waiter, localId, roles, version, busy, failure, calls, free, balance, total, onRun, onRefetch, onClearFailure, onClose }: {
  row: FloorRow; now: number; waiter?: string; localId: string; roles: string[]; version: number; busy: boolean; failure: string | null;
  calls: FloorData["calls"]; free: FloorRow[]; balance: number; total: number;
  onRun: (name: string, args: Record<string, unknown>) => Promise<boolean>; onRefetch: () => void;
  /** Un diálogo nuevo no arrastra el error de la acción anterior. */
  onClearFailure: () => void; onClose: () => void;
}) {
  const [orders, setOrders] = useState<StatusOrder[]>([]);
  const [items, setItems] = useState<DetailItem[]>([]);
  const [paid, setPaid] = useState<string[]>([]); // platos ya cobrados "Por ítems"
  const [fiscal, setFiscal] = useState<{ nit_ci: string; razon_social: string; phone: string | null } | null>(null);
  const [voiding, setVoiding] = useState<BillItem | null>(null);
  const [reason, setReason] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [moving, setMoving] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeRef = useRef<HTMLParagraphElement>(null);
  // Como el saldo: lo "por confirmar" todavía no se cobra.
  const pendingOrders = new Set(orders.filter((o) => o.status === "pending_confirmation").map((o) => o.id));
  const billable = items.filter((i) => !pendingOrders.has(i.order_id));
  // El aviso (pago, devolución, pedido enviado) se pinta arriba; se lleva a la vista porque el botón que lo causó está abajo.
  useEffect(() => { if (notice) noticeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [notice]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [detailLoaded, setDetailLoaded] = useState(false);
  const sessionId = row.session?.id;
  const operator = canOperate(roles);
  // Cada acción propia vuelve a leer el detalle aunque la relectura del salón falle o el aviso en vivo no llegue.
  const [local, setLocal] = useState(0);
  const refresh = () => { setLocal((n) => n + 1); onRefetch(); };
  const act = async (name: string, args: Record<string, unknown>) => {
    const ok = await onRun(name, args);
    setLocal((n) => n + 1);
    return ok;
  };

  // Se vuelve a leer con cada aviso del salón (version).
  useEffect(() => {
    if (!sessionId) return;
    const c = createBrowserSupabaseClient();
    void Promise.all([
      c.from("orders").select("id, status, created_at").eq("session_id", sessionId).order("created_at"),
      c.from("order_items").select(`id, order_id, dish_name, portion_name, state, void_reason, created_at, preparing_at, ready_at, delivered_at, unit_price_cents, qty, ${MODS}`)
        .eq("session_id", sessionId).order("created_at"),
      c.from("payment_items").select("order_item_id").eq("session_id", sessionId),
      // RLS: solo la ven caja, encargado y dueño; al mesero le llega vacía.
      c.from("fiscal_data").select("nit_ci, razon_social, phone").eq("session_id", sessionId).maybeSingle(),
    ]).then(([o, i, p, f]) => {
      if (o.error || i.error || p.error || f.error) return setLoadFailed(true); // conserva lo último que se vio
      setLoadFailed(false);
      setDetailLoaded(true);
      setOrders((o.data ?? []) as StatusOrder[]);
      setItems((i.data ?? []) as DetailItem[]);
      setPaid((p.data ?? []).map((r) => r.order_item_id));
      setFiscal(f.data);
    }, () => setLoadFailed(true));
  }, [sessionId, version, local]);

  const groups = sessionId ? groupByOrder(orders, items) : [];
  const pending = groups.filter((g) => g.order.status === "pending_confirmation" && g.items.some((i) => i.state === "nuevo"));
  const sent = groups.filter((g) => !pending.includes(g)).flatMap((g) => g.items);
  const StatusIcon = ICONS[row.status];
  const since = sinceOf(row);
  const inKitchen = items.filter((i) => i.state === "nuevo" || i.state === "preparando" || i.state === "listo").length;

  async function voidItem() {
    if (!voiding || !reason.trim()) return;
    if (await act("void_item", { p_item_id: voiding.id, p_reason: reason.trim() })) setVoiding(null);
  }

  // D12: la sesión cambia de mesa y el detalle la sigue a su nueva mesa.
  async function move(tableId: string) {
    if (await act("transfer_session", { p_session: sessionId, p_dest_table: tableId })) setMoving(false);
  }

  async function release() {
    if (!reason.trim()) return;
    if (await act("release_table", { p_session: sessionId, p_reason: reason.trim() })) onClose();
  }

  const itemCard = (i: DetailItem) => {
    const at = i.state === "preparando" ? elapsed(i.preparing_at, now) : i.state === "listo" ? i.ready_at && `hace ${elapsed(i.ready_at, now)}`
      : i.state === "entregado" ? i.delivered_at && hhmm(i.delivered_at) : "";
    return (
      <m.li key={i.id} layout="position" layoutId={`item-${i.id}`} transition={{ layout: SPRING.layout }}
        className={`relative flex min-w-0 flex-col gap-3 rounded-2xl border p-3.5 ${
          i.state === "listo" ? "border-success bg-surface" : isOut(i.state) ? "border-l-4 border-brand-strong bg-brand/5" : "border-border bg-surface"}`}>
        {/* Destello al llegar o al verlo por primera vez, y en cada cambio de estado. */}
        <Flash trigger={i.state} seenKey={`item-${i.id}`} className={isOut(i.state) ? "bg-brand/20" : i.state === "listo" ? "bg-success/15" : undefined} />
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] leading-[14px] font-bold text-ink-muted">
              <Pop value={i.state}><StateBadge state={i.state} className={`h-6 gap-1 px-2 text-[11px] font-bold ${BADGE[i.state] ?? ""}`} /></Pop>
              {at}
            </div>
            <p className="text-base leading-snug font-semibold break-words text-ink">{i.dish_name}</p>
            <p className="mt-0.5 text-[13px] leading-[18px] text-ink-muted">{i.portion_name}</p>
            {isOut(i.state) && i.void_reason && (
              <p className="mt-1.5 flex items-start gap-1 text-[13px] leading-[18px] font-bold text-brand-strong">
                <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" /><span className="min-w-0 break-words">Motivo: {i.void_reason}</span>
              </p>
            )}
            <ItemMods item={i} />
            <p className={`mt-2 text-[15px] leading-[18px] font-bold ${i.state === "anulado" || i.state === "rechazado" ? "text-ink-muted line-through" : "text-ink"}`}>
              {formatBs(i.unit_price_cents * i.qty)}
            </p>
          </div>
          {canVoid(roles, i.state) && (
            <button type="button" disabled={busy} aria-label={`Anular ${i.dish_name}`}
              onClick={() => { setReason(""); onClearFailure(); setVoiding(i); }} className={`${SECONDARY} shrink-0 px-3 text-[13px]`}>
              Anular
            </button>
          )}
        </div>
        {i.state === "listo" && operator && (
          <button type="button" disabled={busy} aria-label={`Marcar entregado: ${i.dish_name}`}
            onClick={() => void act("deliver_item", { p_item: i.id })} className={`${SUCCESS} w-full text-[13px]`}>
            <Check aria-hidden="true" className="size-[18px]" />Marcar entregado
          </button>
        )}
      </m.li>
    );
  };

  return (
    <>
    <Screen label={`Mesa ${row.number}`} onClose={onClose}>
      <ScreenHeader title={`Mesa ${row.number}`} onBack={onClose} backLabel="Volver a mesas">
        <p className="mx-auto -mt-3 flex max-w-md items-center whitespace-nowrap gap-x-1.5 pr-4 pb-2.5 pl-[56px] text-[13px] leading-[18px] text-ink-muted">
          <StatusIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="font-semibold text-ink">{TABLE_STATUSES[row.status]}</span>
          {since && <span>· {elapsed(since, now)}</span>}
          {waiter && <span className="min-w-0 truncate">· Mesero: {waiter}</span>}
        </p>
      </ScreenHeader>
      <div className="mx-auto flex max-w-md min-w-0 flex-col gap-4 px-4 pt-4 pb-8">
        {failure && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}
        {notice && (
          <p ref={noticeRef} role="status" className={`${CARD} flex scroll-mt-28 items-center gap-2 p-3 text-base font-semibold text-ink`}>
            <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />{notice}
          </p>
        )}

        {!sessionId && operator && (
          <button type="button" disabled={busy} className={row.needs_clearing_since ? SECONDARY : PRIMARY}
            onClick={() => void act("staff_open_table", { p_table: row.id })}>
            <CirclePlus aria-hidden="true" className="size-5" />Abrir mesa
          </button>
        )}

        {/* Debajo de «Abrir mesa»: si otro la recoge antes, ningún botón salta al lugar que ibas a tocar. */}
        {row.needs_clearing_since && operator && (
          <button type="button" disabled={busy} className={sessionId ? SECONDARY : PRIMARY}
            onClick={() => void act("clear_table", { p_table: row.id }).then((ok) => { if (ok && !sessionId) onClose(); })}>
            <Check aria-hidden="true" className="size-5" />Mesa recogida
          </button>
        )}

        {operator && calls.map((c) => (
          <button key={c.id} type="button" disabled={busy} className={SECONDARY}
            onClick={() => void act("resolve_call", { p_call: c.id })}>
            {c.kind === "cuenta"
              ? <><ReceiptText aria-hidden="true" className="size-5 text-brand-strong" />Pide la cuenta · Atendido</>
              : <><BellRing aria-hidden="true" className="size-5 text-brand-strong" />Te llama · Atendido</>}
          </button>
        ))}

        {sessionId && operator && (
          <button type="button" className={`${BTN} border border-border bg-surface text-[13px] text-brand-strong`} onClick={() => { setNotice(""); setOrdering(true); }}>
            <UtensilsCrossed aria-hidden="true" className="size-[18px]" />Agregar pedido
          </button>
        )}

        {pending.map(({ order, items: list }) => (
          <m.section key={order.id} layout="position" transition={{ layout: SPRING.layout }} aria-label="Pedido por confirmar"
            className="relative flex min-w-0 flex-col gap-3 rounded-2xl border border-gold bg-gold/10 p-3">
            <Flash trigger={order.status} seenKey={`order-${order.id}`} />
            <SectionTitle icon={Hourglass} title={<>Por confirmar · {hhmm(order.created_at)}</>} count={list.length} tone="bg-gold/40 text-ink" />
            <ul className="flex flex-col gap-2">{list.map(itemCard)}</ul>
            {operator && (
              <button type="button" disabled={busy} className={PRIMARY}
                onClick={() => void act("confirm_order", { p_order: order.id })}>
                <Check aria-hidden="true" className="size-5" />Confirmar
              </button>
            )}
          </m.section>
        ))}
        {SECTIONS.map(({ title, icon, states, tone }) => {
          const list = sent.filter((i) => states.includes(i.state));
          return list.length > 0 && (
            <m.section key={title} layout="position" transition={{ layout: SPRING.layout }} aria-label={title} className="flex min-w-0 flex-col gap-2">
              <SectionTitle icon={icon} title={title} count={list.length} tone={tone} />
              {operator && states.includes("listo") && list.length > 1 && (
                <DeliverAll count={list.length} busy={busy} onClick={() => void act("deliver_items", { p_items: list.map((i) => i.id) })} />
              )}
              <ul className="flex flex-col gap-2">{list.map(itemCard)}</ul>
            </m.section>
          );
        })}
        {loadFailed && <p role="alert" className="text-sm font-semibold text-brand-strong">No pudimos actualizar los pedidos de la mesa. Reintentando…</p>}
        {sessionId && !groups.length && detailLoaded && !loadFailed && <p className="text-ink-muted">Sin pedidos todavía.</p>}

        {sessionId && (
          <m.section layout="position" transition={{ layout: SPRING.layout }} aria-label="Cuenta" className={`${CARD} flex min-w-0 flex-col gap-2.5 p-4`}>
            <p className="flex items-center justify-between gap-2 text-sm text-ink-muted">
              Consumo total <span className="text-[15px] font-semibold text-ink">{formatBs(total)}</span>
            </p>
            {total !== balance && (
              <p className="flex items-center justify-between gap-2 text-sm font-medium text-success">
                <span className="flex items-center gap-1.5"><ReceiptText aria-hidden="true" className="size-4" />Ya pagado</span>
                <span className="text-[15px] font-semibold">-{formatBs(total - balance)}</span>
              </p>
            )}
            <p className="flex items-center justify-between gap-2 border-t border-border pt-3 text-brand-strong">
              <span className="text-xl leading-tight font-bold">{balance < 0 ? "A devolver" : "Por cobrar"}</span>
              <span className="text-2xl font-bold tracking-tight">{formatBs(balance < 0 ? -balance : balance)}</span>
            </p>
            {fiscal && (
              <p className="border-t border-border pt-3 text-sm break-words text-ink-muted">
                <span className="font-semibold text-ink">Factura: {fiscal.razon_social}</span><br />NIT/CI {fiscal.nit_ci}{fiscal.phone && ` · Celular ${fiscal.phone}`}
              </p>
            )}
            {balance > 0 && canPay(roles) && (
              <button type="button" className={`${PRIMARY} mt-1 min-h-14`} onClick={() => { setNotice(""); setPaying(true); }}>
                <span className="mr-auto flex items-center gap-2.5"><Wallet aria-hidden="true" className="size-6" />Cobrar</span>
                <span className="rounded-lg bg-black/15 px-3 py-1 text-lg leading-[22px] font-bold">{formatBs(balance)}</span>
              </button>
            )}
            {balance < 0 && canRefund(roles) && (
              <button type="button" className={SECONDARY} onClick={() => { setNotice(""); setRefunding(true); }}>
                <Undo2 aria-hidden="true" className="size-5" />Registrar devolución
              </button>
            )}
          </m.section>
        )}

        {sessionId && operator && (
          <m.div layout="position" transition={{ layout: SPRING.layout }} className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
            <button type="button" disabled={busy} className={SECONDARY} onClick={() => { onClearFailure(); setMoving(true); }}>
              <ArrowRightLeft aria-hidden="true" className="size-5 shrink-0" />Trasladar
            </button>
            <button type="button" disabled={busy} className={`${BTN} border border-brand-strong bg-surface text-brand-strong`}
              onClick={() => { setReason(""); onClearFailure(); setReleasing(true); }}>
              <DoorOpen aria-hidden="true" className="size-5 shrink-0" />Liberar
            </button>
          </m.div>
        )}
      </div>

      <Dialog open={!!voiding} onOpenChange={(o) => { if (!o) setVoiding(null); }}>
        <DialogContent showCloseButton={false} className={DIALOG}>
          <DialogTitle className="text-xl font-black text-ink">Anular {voiding?.dish_name}</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">El motivo es obligatorio y queda en la auditoría.</DialogDescription>
          <label className="flex flex-col gap-2 text-base font-semibold text-ink">
            Motivo
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={200} required className={REASON} />
          </label>
          {failure && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}
          <div className="grid grid-cols-2 gap-3">
            <DialogClose className={CANCEL}>Cancelar</DialogClose>
            <button type="button" disabled={busy || !reason.trim()} onClick={() => void voidItem()} className={DANGER}>
              Anular
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={moving} onOpenChange={setMoving}>
        <DialogContent showCloseButton={false} className={DIALOG}>
          <DialogTitle className="text-xl font-black text-ink">Trasladar mesa {row.number}</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">
            Elige una mesa libre. Los pedidos, el saldo y los comensales pasan con la sesión.
          </DialogDescription>
          {free.length ? (
            <ul className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
              {free.map((t) => (
                <li key={t.id}>
                  <button type="button" disabled={busy} aria-label={`Trasladar a mesa ${t.number}`}
                    onClick={() => void move(t.id)} className={`${SECONDARY} w-full`}>
                    {t.number}
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-base text-ink">No hay mesas libres.</p>}
          {failure && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}
          <DialogClose className={CANCEL}>Cancelar</DialogClose>
        </DialogContent>
      </Dialog>

      <Dialog open={releasing} onOpenChange={setReleasing}>
        <DialogContent showCloseButton={false} className={DIALOG}>
          <DialogTitle className="text-xl font-black text-ink">Liberar mesa {row.number}</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">
            La sesión se cierra. El motivo es obligatorio y queda en la auditoría.
          </DialogDescription>
          {balance > 0 && <p className="text-base font-semibold text-brand-strong">Saldo pendiente: {formatBs(balance)}</p>}
          {inKitchen > 0 && (
            <p className="flex items-start gap-2 text-base font-semibold text-brand-strong">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              Se {inKitchen === 1 ? "anulará 1 plato que sigue" : `anularán ${inKitchen} platos que siguen`} en cocina.
            </p>
          )}
          <label className="flex flex-col gap-2 text-base font-semibold text-ink">
            Motivo
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={200} required className={REASON} />
          </label>
          {failure && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}
          <div className="grid grid-cols-2 gap-3">
            <DialogClose className={CANCEL}>Cancelar</DialogClose>
            <button type="button" disabled={busy || !reason.trim()} onClick={() => void release()} className={DANGER}>
              Liberar
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {sessionId && (
        <>
          <PaymentDialog open={paying} onOpenChange={(open) => { setPaying(open); if (!open) refresh(); }} sessionId={sessionId} tableNumber={row.number} balance={balance}
            items={billable} paid={paid} onDone={(msg) => { setPaying(false); setNotice(msg); refresh(); }} />
          <RefundDialog open={refunding} onOpenChange={(open) => { setRefunding(open); if (!open) refresh(); }} sessionId={sessionId} tableNumber={row.number} balance={balance}
            items={billable} onDone={(msg) => { setRefunding(false); setNotice(msg); refresh(); }} />
        </>
      )}

    </Screen>
    {/* Hermano de Screen: una pantalla `fixed` no puede vivir dentro del transform de otra (plan §9.3). */}
    <AnimatePresence>
      {ordering && sessionId && (
        <WaiterOrder key="waiter-order" localId={localId} sessionId={sessionId} tableNumber={row.number}
          onClose={() => setOrdering(false)} onSent={(msg) => { setOrdering(false); setNotice(msg); refresh(); }} />
      )}
    </AnimatePresence>
    </>
  );
}
