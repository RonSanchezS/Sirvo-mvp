"use client";

import { ArrowRight, Armchair, Lock, Utensils, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { joinErrorMessage, NOT_ORDERING_NOTICE, type JoinResult } from "@/lib/join";
import { FADE, FADE_IN } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";

import { AccountView } from "./account";
import { Menu } from "./menu";
import { WelcomeSkeleton } from "./skeletons";
import { ErrorScreen } from "./ui";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; join: JoinResult };

export default function MesaPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [showMenu, setShowMenu] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  // join_table es idempotente: recargar o repetir la llamada reutiliza la misma sesión; con la mesa cerrada abre otra.
  // La última sesión cerrada en la que siguió pidiendo queda guardada: recargar no vuelve a la mesa del QR si lo trasladaron.
  const rejoin = useCallback((closedSession?: string) => {
    const key = `sirvo:continue:${token}`;
    if (closedSession) sessionStorage.setItem(key, closedSession);
    return callRpc<JoinResult>("join_table", { p_token: token, p_continue: sessionStorage.getItem(key) ?? undefined }).then((res) =>
      setState(
        res.ok && res.data
          ? { kind: "ready", join: res.data }
          : { kind: "error", message: joinErrorMessage(res.ok ? "unknown" : res.code) },
      ),
    );
  }, [token]);

  useEffect(() => { void rejoin(); }, [rejoin]);

  if (state.kind === "loading") return <WelcomeSkeleton />;
  // Un QR no válido no se arregla recargando: se pide otro al personal.
  if (state.kind === "error") {
    const badQr = state.message === joinErrorMessage("not_found");
    return <ErrorScreen message={state.message} retry={!badQr} hint={badQr ? "Pide al mesero el código de tu mesa." : undefined} />;
  }

  const { join } = state;
  return (
    <>
      {showMenu ? (
        <m.div variants={FADE} initial="initial" animate="animate">
          {/* Por sesión: al volver a abrir la mesa, el menú empieza de cero con la sesión nueva. */}
          <Menu key={join.session_id} onRejoin={rejoin}
            localId={join.local_id} sessionId={join.session_id} tableId={join.table_id} canOrder={join.can_order} locationCheck={!!join.location_check}
            localName={join.local_name} tableNumber={join.table_number} onAccount={() => setShowAccount(true)}
          />
        </m.div>
      ) : (
        // Stitch "Bienvenida Mesa 5": marca y mesa arriba, saludo al centro, acción abajo.
        <main className={`mx-auto flex min-h-dvh max-w-md flex-col items-center justify-between gap-8 px-6 pt-10 pb-6 text-center ${FADE_IN}`}>
          <div className="flex w-full flex-col items-center gap-4">
            <span className="flex size-20 items-center justify-center rounded-full bg-brand text-surface">
              <Utensils aria-hidden="true" className="size-9" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-ink">{join.local_name}</h1>
            <span className="inline-flex items-center gap-2 rounded-full bg-gold/40 px-4 py-1.5 text-[15px] font-bold text-ink">
              <Armchair aria-hidden="true" className="size-5" />
              Mesa {join.table_number}
            </span>
            {!join.can_order && (
              <p role="status" className="w-full rounded-card border border-border bg-surface p-3 text-sm font-semibold text-ink">
                {NOT_ORDERING_NOTICE}
              </p>
            )}
          </div>

          <div className="flex max-w-xs flex-col items-center">
            <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand-strong">
              <UtensilsCrossed aria-hidden="true" className="size-[30px]" />
            </span>
            <p className="text-2xl font-bold tracking-tight text-ink">¡Bienvenido!</p>
            <p className="mt-1 text-base text-ink-muted">Pide desde tu celular</p>
          </div>

          <div className="flex w-full flex-col gap-4">
            <Button className="h-14 w-full gap-2 rounded-xl text-[15px] font-bold" onClick={() => setShowMenu(true)}>
              Ver menú
              <ArrowRight aria-hidden="true" className="size-5" />
            </Button>
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold tracking-wide text-ink-muted">
              <Lock aria-hidden="true" className="size-3.5 shrink-0" />Conexión segura · Sin registro ni descargas
            </p>
            <p className="text-xs text-ink-muted">
              Usamos tu dispositivo para asociarlo a esta mesa. Más detalles en nuestro{" "}
              <Link href="/privacidad" className="font-semibold text-ink underline">aviso de privacidad</Link>.
            </p>
          </div>
        </main>
      )}
      <AnimatePresence>
        {showAccount && (
        <AccountView key="account" sessionId={join.session_id} localName={join.local_name} tableNumber={join.table_number} onClose={() => setShowAccount(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
