"use client";

import { EnablePush, usePushState } from "../enable-push";

export function PushSettings() {
  const [state, refresh] = usePushState();
  return (
    <section aria-labelledby="avisos" className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <h2 id="avisos" className="text-lg font-semibold text-ink">Avisos</h2>
      <p className="text-base text-ink-muted">
        Recibe pedidos por confirmar, llamados y platos listos aunque la app esté cerrada.
      </p>
      {state && <EnablePush state={state} onChange={refresh} />}
    </section>
  );
}
