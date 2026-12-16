"use client";

import { BellOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { FADE_IN } from "@/lib/motion";
import { onboardingDone, PUSH_LATER_KEY } from "@/lib/push";

import { usePushState } from "./enable-push";

/** RN-05: sin onboarding completo lleva a /mesero/instalar; si lo pospuso, muestra un aviso persistente. */
export function PushReminder() {
  const router = useRouter();
  const [state] = usePushState();

  useEffect(() => {
    if (state && !onboardingDone(state) && localStorage.getItem(PUSH_LATER_KEY) !== "1") router.replace("/mesero/instalar");
  }, [state, router]);

  // state solo existe en el navegador, así que leer localStorage aquí no rompe la hidratación.
  if (!state || onboardingDone(state) || localStorage.getItem(PUSH_LATER_KEY) !== "1") return null;
  return (
    <div role="status" className={`flex items-center gap-3 rounded-card border border-border bg-surface p-3 ${FADE_IN}`}>
      <BellOff aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />
      <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-ink">Avisos desactivados: con la app cerrada no te llegarán pedidos ni llamados.</p>
      <Link href="/mesero/instalar" className="inline-flex min-h-12 shrink-0 items-center rounded-lg bg-brand-strong px-3 text-[13px] font-semibold text-white">
        Activar avisos
      </Link>
    </div>
  );
}
