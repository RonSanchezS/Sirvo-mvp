"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { joinErrorMessage, NOT_ORDERING_NOTICE, type JoinResult } from "@/lib/join";
import { callRpc } from "@/lib/rpc";

import { AccountView } from "./account";
import { CallWaiter } from "./call-waiter";
import { Menu } from "./menu";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; join: JoinResult };

export default function MesaPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [showMenu, setShowMenu] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  useEffect(() => {
    // join_table es idempotente: recargar o repetir la llamada reutiliza la misma sesión.
    callRpc<JoinResult>("join_table", { p_token: token }).then((res) =>
      setState(
        res.ok && res.data
          ? { kind: "ready", join: res.data }
          : { kind: "error", message: joinErrorMessage(res.ok ? "unknown" : res.code) },
      ),
    );
  }, [token]);

  if (state.kind === "loading") return <p className="p-6">Cargando…</p>;
  if (state.kind === "error") {
    return (
      <main className="p-6">
        <p role="alert" className="text-lg font-semibold text-ink">{state.message}</p>
      </main>
    );
  }

  const { join } = state;
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      {!join.can_order && <p role="status" className="rounded-card border border-border bg-surface p-3">{NOT_ORDERING_NOTICE}</p>}
      <CallWaiter sessionId={join.session_id} />
      <Button variant="outline" onClick={() => setShowAccount(true)}>Tu cuenta</Button>
      {showAccount && (
        <AccountView sessionId={join.session_id} localName={join.local_name} tableNumber={join.table_number} onClose={() => setShowAccount(false)} />
      )}
      {showMenu ? (
        <Menu localId={join.local_id} sessionId={join.session_id} canOrder={join.can_order} />
      ) : (
        <>
          <h1 className="text-2xl font-semibold text-ink">{join.local_name}</h1>
          <p className="text-xl text-ink">Mesa {join.table_number}</p>
          <p className="text-sm">
            Usamos tu dispositivo para asociarlo a esta mesa. Más detalles en nuestro{" "}
            <Link href="/privacidad" className="underline">aviso de privacidad</Link>.
          </p>
          <Button size="lg" onClick={() => setShowMenu(true)}>Ver menú</Button>
        </>
      )}
    </main>
  );
}
