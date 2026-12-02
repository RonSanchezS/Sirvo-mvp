import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <section className="w-full max-w-xl rounded-card border border-border bg-surface p-8 sm:p-12">
        <span className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-strong">
          Fundación lista
        </span>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          Sirvo
        </h1>
        <p className="mt-4 max-w-md text-base leading-7 text-ink-muted">
          La base técnica del MVP está preparada para construir una operación de
          restaurante clara, rápida y consistente.
        </p>

        <form className="mt-10 grid gap-4" action="#">
          <div className="grid gap-2">
            <Label htmlFor="email">Correo del restaurante</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="equipo@restaurante.bo"
            />
          </div>
          <Button type="submit" size="lg" className="mt-2 min-h-12">
            Continuar
          </Button>
        </form>
      </section>
    </main>
  );
}
