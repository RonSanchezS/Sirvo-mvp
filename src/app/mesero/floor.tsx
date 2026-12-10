"use client";

import {
  ArrowRightLeft, Banknote, BellRing, Undo2, Wallet, Check, CircleDashed, CirclePlus, DoorOpen, HandPlatter, Hourglass, type LucideIcon, Users,
  UtensilsCrossed,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useEffect, useRef, useState } from "react";

import { CARD, ScreenHeader } from "@/app/m/[token]/ui";
import { StateBadge } from "@/components/state-badge";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Flash, Pop } from "@/components/motion/pop";
import { Screen } from "@/components/motion/screen";
import { SkeletonList } from "@/components/ui/skeleton";
import { getErrorMessage } from "@/lib/errors";
import {
  canOperate, canPay, canRefund, canVoid, type FloorData, type FloorRow, floorRows, splitReady, TABLE_STATUSES, type TableStatus,
} from "@/lib/floor";
import { formatBs } from "@/lib/money";
import { FADE_IN, LIST_ITEM, SPRING } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";
import { watchResync } from "@/lib/resync";
import { createBrowserSupabaseClient, hasBrowserSession } from "@/lib/supabase/browser";
import { groupByOrder, type StatusOrder } from "@/lib/table-status";

import { ShiftHistory } from "./history";
import { type BillItem, PaymentDialog, RefundDialog } from "./payment";
import { FloorSkeleton } from "./skeletons";
import { BTN, CANCEL, DANGER, DIALOG, PRIMARY, REASON, SECONDARY } from "./styles";
import { WaiterOrder } from "./waiter-order";

type Ready = { id: string; session_id: string; dish_name: string; portion_name: string };
const EMPTY: FloorData = { tables: [], sessions: [], calls: [], pending: [], balances: [] };

const ICONS: Record<TableStatus, LucideIcon> = {
  llamando: BellRing, por_confirmar: Hourglass, con_saldo: Banknote, abierta: Users, libre: CircleDashed,
};
const TONE: Record<TableStatus, string> = {
  llamando: "border-brand-strong text-brand-strong", por_confirmar: "border-brand-strong text-ink",
  con_saldo: "border-border text-ink", abierta: "border-border text-ink", libre: "border-border text-ink-muted",
};


/** Salón en vivo por `local:<id>:floor` (D17: aviso mínimo y se vuelve a leer, como useKdsItems). */
function useFloor(localId: string) {
  const [data, setData] = useState<FloorData>(EMPTY);
  const [ready, setReady] = useState<Ready[]>([]);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false); // evita pintar listas vacías antes de la primera lectura
  const [signedOut, setSignedOut] = useState(false);
  const [version, setVersion] = useState(0);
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
      const [t, s, calls, pending, items] = await Promise.all([
        c.from("tables").select("id, number").eq("local_id", localId).eq("active", true).order("number"),
        c.from("table_sessions").select("id, table_id, assigned_staff_id").eq("local_id", localId).eq("status", "open"),
        c.from("waiter_calls").select("id, session_id, created_at").eq("local_id", localId).is("resolved_at", null).order("created_at"),
        c.from("orders").select("id, session_id").eq("local_id", localId).eq("status", "pending_confirmation"),
        c.from("order_items").select("id, session_id, dish_name, portion_name").eq("local_id", localId).eq("state", "listo").order("ready_at"),
      ]);
      const ids = (s.data ?? []).map((x) => x.id);
      const b = ids.length
        ? await c.from("session_balance_v").select("session_id, balance_cents").in("session_id", ids)
        : { data: [], error: null };
      if (n !== seq.current) return; // una respuesta vieja no pisa a una más nueva
      const failed = t.error ?? s.error ?? calls.error ?? pending.error ?? items.error ?? b.error;
      if (failed) { console.warn("[floor] refetch failed", failed.code ?? "unknown"); return setError(true); }
      setError(false);
      setLoaded(true);
      const open = new Set(ids);
      setData({
        tables: t.data ?? [], sessions: s.data ?? [], pending: pending.data ?? [], balances: (b.data ?? []) as FloorData["balances"],
        calls: (calls.data ?? []).filter((x) => open.has(x.session_id)),
      });
      setReady((items.data ?? []).filter((x) => open.has(x.session_id)));
      setVersion((v) => v + 1);
    } catch {
      if (n !== seq.current) return;
      console.warn("[floor] refetch threw");
      setError(true);
    }
  }, [localId]);

  // Reintenta solo mientras haya error y al volver la red/pestaña: no hace falta recargar la página.
  useEffect(() => watchResync(error, () => void refetch()), [error, refetch]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`local:${localId}:floor`, { config: { private: true } });
    const listen = () => {
      void refetch();
      channel.on("broadcast", { event: "change" }, () => void refetch())
        // SUBSCRIBED llega al montar y en cada reconexión: recupera los avisos perdidos.
        .subscribe((status) => { if (status === "SUBSCRIBED") void refetch(); });
    };
    client.realtime.setAuth().then(listen, () => { console.warn("[floor] realtime auth failed"); listen(); });
    return () => void client.removeChannel(channel);
  }, [localId, refetch]);

  return { data, ready, error, loaded, signedOut, version, refetch };
}

const TABS = [["mesas", "Mesas"], ["listos", "Listos"], ["historial", "Historial"]] as const;

/** F5.3: pestañas Mesas, Listos e Historial de la app del mesero. */
export function Floor({ localId, staffId, roles }: { localId: string; staffId: string; roles: string[] }) {
  const { data, ready, error, loaded, signedOut, version, refetch } = useFloor(localId);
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
  const selected = rows.find((r) => r.id === openId) ?? null;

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
      <div role="tablist" aria-label="Secciones" className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-1 rounded-lg border border-border bg-surface p-1">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`relative min-h-12 min-w-0 rounded-md px-2 text-base font-semibold transition-colors duration-200 motion-reduce:transition-none ${tab === id ? "text-white" : "text-ink-muted"}`}>
            {tab === id && (
              <m.span layoutId="floor-tab-indicator" transition={SPRING.layout} aria-hidden="true"
                className="absolute inset-0 rounded-md bg-brand-strong" />
            )}
            <span className="relative">{label}{id === "listos" && myReady.length > 0 && <> <Pop value={myReady.length}>({myReady.length})</Pop></>}</span>
          </button>
        ))}
      </div>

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
                  transition={{ layout: SPRING.layout }} className={`${CARD} flex min-w-0 items-center justify-between gap-3 border-brand-strong p-3`}>
                  <span className="flex min-w-0 items-center gap-2 text-base font-semibold text-ink">
                    <BellRing aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />
                    <span className="truncate">Mesa {tableOf(c.session_id)} te llama</span>
                  </span>
                  {operator && (
                    <button type="button" disabled={busy} onClick={() => void run("resolve_call", { p_call: c.id })}
                      aria-label={`Atendido, mesa ${tableOf(c.session_id)}`} className={`${PRIMARY} shrink-0`}>
                      <Check aria-hidden="true" className="size-5" />Atendido
                    </button>
                  )}
                </m.li>
              ))}
              </AnimatePresence>
            </m.ul>
          )}
          <TableGroup title="Mis mesas" rows={rows.filter((r) => r.mine)} onOpen={setOpenId} />
          <TableGroup title="Otras mesas" rows={rows.filter((r) => !r.mine)} onOpen={setOpenId} />
          {!loaded && !error && <FloorSkeleton />}
          {loaded && !rows.length && <p className="text-ink-muted">Todavía no hay mesas.</p>}
        </div>
      )}

      {tab === "listos" && (
        <div role="tabpanel" id="panel-listos" aria-labelledby="tab-listos" className={FADE_IN}>
          {myReady.length ? (
            <ul className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
              {myReady.map((i) => (
                <m.li key={i.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate" exit="exit"
                  transition={{ layout: SPRING.layout }} className={`${CARD} flex min-w-0 items-center justify-between gap-3 p-3`}>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-semibold text-ink">{i.dish_name}</span>
                    <span className="block text-sm text-ink-muted">Mesa {tableOf(i.session_id)} · {i.portion_name}</span>
                  </span>
                  {operator ? (
                    <button type="button" disabled={busy} onClick={() => void run("deliver_item", { p_item: i.id })}
                      aria-label={`Entregar ${i.dish_name}, mesa ${tableOf(i.session_id)}`} className={`${PRIMARY} shrink-0`}>
                      <HandPlatter aria-hidden="true" className="size-5" />Entregar
                    </button>
                  ) : <StateBadge state="listo" className="shrink-0" />}
                </m.li>
              ))}
              </AnimatePresence>
            </ul>
          ) : error ? <p className="text-ink-muted">No pudimos cargar tus platos listos todavía.</p>
            : !loaded ? <SkeletonList label="Cargando platos listos…" rows={2} itemClassName="h-[74px]" />
            : (
              <p className="text-ink-muted">
                No tienes platos listos para retirar.
                {othersReady > 0 && ` Hay ${othersReady} ${othersReady === 1 ? "plato listo" : "platos listos"} en otras mesas: ábrelas desde Mesas.`}
              </p>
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
          <TableDetail key="table-detail" row={selected} localId={localId} roles={roles} version={version} busy={busy} failure={failure}
            calls={data.calls.filter((c) => c.session_id === selected.session?.id)}
            free={rows.filter((r) => !r.session)}
            balance={data.balances.find((b) => b.session_id === selected.session?.id)?.balance_cents ?? 0}
            onRun={run} onRefetch={() => void refetch()} onMoved={setOpenId} onClose={() => { setOpenId(null); setFailure(null); }} />
        )}
      </AnimatePresence>
    </section>
  );
}

function TableGroup({ title, rows, onOpen }: { title: string; rows: FloorRow[]; onOpen: (id: string) => void }) {
  if (!rows.length) return null;
  return (
    <m.div layout="position" transition={{ layout: SPRING.layout }} className="flex min-w-0 flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {/* Stitch "Mesas – App Camarero" (2dc210a0…): grilla de tarjetas con número grande y estado. */}
      <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {rows.map((r) => {
          const Icon = ICONS[r.status];
          return (
            <m.li key={r.id} layout="position" layoutId={`mesa-${r.id}`} transition={{ layout: SPRING.layout }} className="min-w-0">
              <button type="button" onClick={() => onOpen(r.id)} data-testid={`mesa-${r.number}`}
                className={`${CARD} relative flex min-h-24 w-full min-w-0 flex-col items-start justify-between gap-2 p-3 text-left ${TONE[r.status]}`}>
                <span className="text-2xl font-bold text-ink">Mesa {r.number}</span>
                <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{TABLE_STATUSES[r.status]}</span>
                </span>
                <Flash trigger={r.status === "por_confirmar" || r.status === "llamando" ? r.status : null} />
              </button>
            </m.li>
          );
        })}
      </ul>
    </m.div>
  );
}

function TableDetail({ row, localId, roles, version, busy, failure, calls, free, balance, onRun, onRefetch, onMoved, onClose }: {
  row: FloorRow; localId: string; roles: string[]; version: number; busy: boolean; failure: string | null;
  calls: FloorData["calls"]; free: FloorRow[]; balance: number;
  onRun: (name: string, args: Record<string, unknown>) => Promise<boolean>; onRefetch: () => void; onMoved: (tableId: string) => void; onClose: () => void;
}) {
  const [orders, setOrders] = useState<StatusOrder[]>([]);
  const [items, setItems] = useState<BillItem[]>([]);
  const [voiding, setVoiding] = useState<BillItem | null>(null);
  const [reason, setReason] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [moving, setMoving] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [detailLoaded, setDetailLoaded] = useState(false);
  const sessionId = row.session?.id;
  const operator = canOperate(roles);

  // Se vuelve a leer con cada aviso del salón (version).
  useEffect(() => {
    if (!sessionId) return;
    const c = createBrowserSupabaseClient();
    void Promise.all([
      c.from("orders").select("id, status, created_at").eq("session_id", sessionId).order("created_at"),
      c.from("order_items").select("id, order_id, dish_name, portion_name, state, void_reason, created_at, unit_price_cents, qty")
        .eq("session_id", sessionId).order("created_at"),
    ]).then(([o, i]) => {
      if (o.error || i.error) return setLoadFailed(true); // conserva lo último que se vio
      setLoadFailed(false);
      setDetailLoaded(true);
      setOrders((o.data ?? []) as StatusOrder[]);
      setItems((i.data ?? []) as BillItem[]);
    }, () => setLoadFailed(true));
  }, [sessionId, version]);

  const groups = sessionId ? groupByOrder(orders, items) : [];

  async function voidItem() {
    if (!voiding || !reason.trim()) return;
    if (await onRun("void_item", { p_item_id: voiding.id, p_reason: reason.trim() })) setVoiding(null);
  }

  // D12: la sesión cambia de mesa y el detalle la sigue a su nueva mesa.
  async function move(tableId: string) {
    if (await onRun("transfer_session", { p_session: sessionId, p_dest_table: tableId })) { setMoving(false); onMoved(tableId); }
  }

  async function release() {
    if (!reason.trim()) return;
    if (await onRun("release_table", { p_session: sessionId, p_reason: reason.trim() })) onClose();
  }

  return (
    <>
    <Screen label={`Mesa ${row.number}`}>
      <ScreenHeader title={`Mesa ${row.number}`} onBack={onClose} backLabel="Volver a mesas" />
      <div className="mx-auto flex max-w-md min-w-0 flex-col gap-4 px-4 pt-4 pb-8">
        <p className="inline-flex items-center gap-2 text-base font-semibold text-ink">
          {(() => { const Icon = ICONS[row.status]; return <Icon aria-hidden="true" className="size-5" />; })()}
          {TABLE_STATUSES[row.status]}
        </p>
        {failure && <p role="alert" className="text-sm font-semibold text-brand-strong">{failure}</p>}
        {notice && <p role="status" className="text-base font-semibold text-ink">{notice}</p>}

        {!sessionId && operator && (
          <button type="button" disabled={busy} className={PRIMARY}
            onClick={() => void onRun("staff_open_table", { p_table: row.id })}>
            <CirclePlus aria-hidden="true" className="size-5" />Abrir mesa
          </button>
        )}

        {operator && calls.map((c) => (
          <button key={c.id} type="button" disabled={busy} className={SECONDARY}
            onClick={() => void onRun("resolve_call", { p_call: c.id })}>
            <BellRing aria-hidden="true" className="size-5 text-brand-strong" />Atendido
          </button>
        ))}

        {groups.map(({ order, items: list }) => (
          <m.section key={order.id} layout="position" transition={{ layout: SPRING.layout }}
            aria-label={order.status === "pending_confirmation" ? "Pedido por confirmar" : "Pedido"}
            className={`${CARD} relative flex min-w-0 flex-col gap-2 p-3 ${order.status === "pending_confirmation" ? "border-brand-strong" : ""}`}>
            <Flash trigger={order.status} />
            <h3 className="flex items-center gap-2 text-base font-semibold text-ink">
              {order.status === "pending_confirmation" && <Hourglass aria-hidden="true" className="size-5 text-brand-strong" />}
              {order.status === "pending_confirmation" ? "Por confirmar" : "Pedido"} ·{" "}
              {new Date(order.created_at).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false })}
            </h3>
            <ul className="flex flex-col gap-2">
              {list.map((i) => (
                <li key={i.id} className="relative flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <Flash trigger={i.state} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base text-ink">{i.dish_name}</span>
                    <span className="block text-sm text-ink-muted">{i.portion_name}{i.void_reason ? ` · ${i.void_reason}` : ""}</span>
                  </span>
                  <Pop value={i.state}><StateBadge state={i.state} /></Pop>
                  {i.state === "listo" && operator && (
                    <button type="button" disabled={busy} aria-label={`Entregar ${i.dish_name}`}
                      onClick={() => void onRun("deliver_item", { p_item: i.id })} className={PRIMARY}>
                      <HandPlatter aria-hidden="true" className="size-5" />Entregar
                    </button>
                  )}
                  {canVoid(roles, i.state) && (
                    <button type="button" disabled={busy} aria-label={`Anular ${i.dish_name}`}
                      onClick={() => { setReason(""); setVoiding(i); }} className={`${SECONDARY} min-w-12`}>
                      Anular
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {order.status === "pending_confirmation" && operator && (
              <button type="button" disabled={busy} className={PRIMARY}
                onClick={() => void onRun("confirm_order", { p_order: order.id })}>
                <Check aria-hidden="true" className="size-5" />Confirmar
              </button>
            )}
          </m.section>
        ))}
        {loadFailed && <p role="alert" className="text-sm font-semibold text-brand-strong">No pudimos actualizar los pedidos de la mesa. Reintentando…</p>}
        {sessionId && !groups.length && detailLoaded && !loadFailed && <p className="text-ink-muted">Sin pedidos todavía.</p>}

        {sessionId && (
          <m.section layout="position" transition={{ layout: SPRING.layout }} aria-label="Cuenta" className={`${CARD} flex min-w-0 flex-col gap-3 p-3`}>
            <p className="flex items-center justify-between gap-2 text-base text-ink">
              <span className="font-semibold">{balance < 0 ? "A devolver" : "Saldo"}</span>
              <span className="text-xl font-bold">{formatBs(balance < 0 ? -balance : balance)}</span>
            </p>
            {balance > 0 && canPay(roles) && (
              <button type="button" className={PRIMARY} onClick={() => { setNotice(""); setPaying(true); }}>
                <Wallet aria-hidden="true" className="size-5" />Cobrar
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
          <m.button layout="position" transition={{ layout: SPRING.layout }} type="button" className={PRIMARY} onClick={() => { setNotice(""); setOrdering(true); }}>
            <UtensilsCrossed aria-hidden="true" className="size-5" />Agregar pedido
          </m.button>
        )}

        {sessionId && operator && (
          <m.div layout="position" transition={{ layout: SPRING.layout }} className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
            <button type="button" disabled={busy} className={SECONDARY} onClick={() => setMoving(true)}>
              <ArrowRightLeft aria-hidden="true" className="size-5 shrink-0" />Trasladar
            </button>
            <button type="button" disabled={busy} className={`${BTN} border border-brand-strong bg-surface text-brand-strong`}
              onClick={() => { setReason(""); setReleasing(true); }}>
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
          <PaymentDialog open={paying} onOpenChange={setPaying} sessionId={sessionId} tableNumber={row.number} balance={balance}
            items={items} onDone={(msg) => { setPaying(false); setNotice(msg); onRefetch(); }} />
          <RefundDialog open={refunding} onOpenChange={setRefunding} sessionId={sessionId} tableNumber={row.number} balance={balance}
            items={items} onDone={(msg) => { setRefunding(false); setNotice(msg); onRefetch(); }} />
        </>
      )}

    </Screen>
    {/* Hermano de Screen: una pantalla `fixed` no puede vivir dentro del transform de otra (plan §9.3). */}
    <AnimatePresence>
      {ordering && sessionId && (
        <WaiterOrder key="waiter-order" localId={localId} sessionId={sessionId} tableNumber={row.number}
          onClose={() => setOrdering(false)} onSent={(msg) => { setOrdering(false); setNotice(msg); }} />
      )}
    </AnimatePresence>
    </>
  );
}
