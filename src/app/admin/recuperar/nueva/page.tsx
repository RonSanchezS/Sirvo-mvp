import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPage } from "../../auth-card";
import { NewPasswordForm } from "./form";

// El enlace lleva un token: que no salga en la cabecera Referer hacia otros sitios.
export const metadata: Metadata = { title: "Contraseña nueva · Sirvo", referrer: "same-origin" };

async function Form({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[] }> }) {
  const { token_hash } = await searchParams;
  return <NewPasswordForm tokenHash={typeof token_hash === "string" ? token_hash : ""} />;
}

export default function NewPasswordPage(props: { searchParams: Promise<{ token_hash?: string | string[] }> }) {
  return (
    <AuthPage title="Crea una contraseña nueva" description="Al guardarla se cierra tu sesión en todos los dispositivos.">
      <Suspense><Form {...props} /></Suspense>
    </AuthPage>
  );
}
