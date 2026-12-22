import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";

import { secretMatches } from "@/lib/push-server";
import { sentryOptions } from "@/lib/sentry";

// Datos personales sintéticos: en Sentry deben verse como [email], [number] y /m/[token] (QA-02).
const SYNTHETIC = "correo prueba.sentry@example.com, teléfono +591 70000000, PIN 1234, mesa /m/tok3n-de-prueba";

// F7.1 / QA-01: fuerza un error de prueba y devuelve su ID para buscarlo en Sentry. Solo con el secreto interno.
export async function POST(request: Request) {
  if (!secretMatches(request.headers.get("x-internal-secret"), process.env.INTERNAL_WEBHOOK_SECRET)) {
    return NextResponse.json({ code: "forbidden" }, { status: 401 });
  }
  if (!sentryOptions.enabled) return NextResponse.json({ code: "not_configured" }, { status: 503 });

  const eventId = Sentry.captureException(new Error(`Error de prueba SCRUM-40 (${SYNTHETIC})`), {
    tags: { sirvo_test: "scrum-40" },
  });
  // En Vercel la función se congela al responder: se espera el envío. Si Sentry no responde, no falla igual (CA-03).
  const delivered = await Sentry.flush(5000);
  return NextResponse.json({ eventId, delivered });
}
