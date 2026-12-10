"use client";

import { type ReactNode, useEffect, useState } from "react";

import { MotionProvider } from "@/components/motion/provider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

import { WelcomeSkeleton } from "./skeletons";

// CA-01: sesión anónima persistida en el celular; si ya hay sesión, se reutiliza.
export default function MesaLayout({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const start = () => (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return "ready" as const;
      const { error } = await supabase.auth.signInAnonymously();
      return error ? ("error" as const) : ("ready" as const);
    })().then(setState, () => setState("error"));
    start();
    // si la sesión anónima se pierde (refresh rechazado), las lecturas salían como `anon` (42501) y el canal
    // se negaba hasta recargar. Se vuelve a ingresar y, al desmontar y montar la página, join_table vincula el celular.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      console.warn("[mesa] session lost, signing in again");
      setState("loading");
      setTimeout(start, 0); // fuera del callback de Auth, que se espera en orden
    });
    return () => subscription.unsubscribe();
  }, []);

  if (state === "error") {
    return (
      <p role="alert" className="p-6 text-center font-semibold text-ink">
        No pudimos iniciar tu sesión. Recarga la página.
      </p>
    );
  }
  return <MotionProvider>{state === "ready" ? children : <WelcomeSkeleton />}</MotionProvider>;
}
