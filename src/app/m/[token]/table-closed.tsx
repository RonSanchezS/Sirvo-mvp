"use client";

import { CircleCheck, HandHeart, Utensils } from "lucide-react";
import { useState } from "react";

import { Screen } from "@/components/motion/screen";
import { Button } from "@/components/ui/button";

/** La mesa se cerró (cuenta saldada o todo anulado) con el comensal todavía en el menú: elige seguir o irse. */
export function TableClosed({ localName, tableNumber, onContinue }: {
  localName: string; tableNumber: number; onContinue: () => Promise<void>;
}) {
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Screen label="Mesa cerrada" layer="z-30">
      <main className="mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center gap-6 px-6 py-10 text-center">
        {leaving ? (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-gold/40 text-ink">
              <HandHeart aria-hidden="true" className="size-8" />
            </span>
            <div role="status">
              <h1 className="text-2xl font-bold tracking-tight text-ink">¡Gracias por tu visita!</h1>
              <p className="mt-2 text-base text-ink-muted">Esperamos verte pronto en {localName}.</p>
            </div>
          </>
        ) : (
          <>
            <span className="flex size-16 items-center justify-center rounded-full bg-success/15 text-success">
              <CircleCheck aria-hidden="true" className="size-8" />
            </span>
            <div role="status">
              <h1 className="text-2xl font-bold tracking-tight text-ink">Mesa {tableNumber} cerrada</h1>
              <p className="mt-2 text-base text-ink-muted">La cuenta de tu mesa se cerró.</p>
            </div>
            <p className="text-lg font-semibold text-ink">¿Vas a seguir pidiendo?</p>
            <div className="flex w-full flex-col gap-3">
              <Button className="h-14 w-full gap-2 rounded-xl text-[15px] font-bold" disabled={busy}
                onClick={async () => { setBusy(true); await onContinue(); setBusy(false); }}>
                <Utensils aria-hidden="true" className="size-5" />{busy ? "Abriendo tu mesa…" : "Sí, seguir pidiendo"}
              </Button>
              <Button variant="outline" className="h-14 w-full rounded-xl text-[15px] font-bold" disabled={busy} onClick={() => setLeaving(true)}>
                No, ya me voy
              </Button>
            </div>
          </>
        )}
      </main>
    </Screen>
  );
}
