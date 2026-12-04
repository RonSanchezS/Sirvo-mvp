"use client";

import { type ReactNode, useEffect, useState } from "react";

import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

// CA-01: sesión anónima persistida en el celular; si ya hay sesión, se reutiliza.
export default function MesaLayout({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return "ready" as const;
      const { error } = await supabase.auth.signInAnonymously();
      return error ? ("error" as const) : ("ready" as const);
    })().then(setState, () => setState("error"));
  }, []);

  if (state === "error") {
    return (
      <p role="alert" className="p-6 text-center font-semibold text-ink">
        No pudimos iniciar tu sesión. Recarga la página.
      </p>
    );
  }
  return state === "ready" ? children : null;
}
