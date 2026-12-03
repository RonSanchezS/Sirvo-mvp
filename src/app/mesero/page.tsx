import { OfflineBanner } from "@/components/offline-banner";

export default function MeseroPage() {
  return (
    <main className="flex min-h-screen flex-col gap-4 px-4 py-6">
      <OfflineBanner />
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Sirvo Mesero</h1>
      <p className="text-base text-ink-muted">Tus mesas y pedidos aparecerán aquí.</p>
    </main>
  );
}
