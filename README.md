# Sirvo

Aplicación web del MVP de Sirvo, construida con Next.js App Router, React,
TypeScript, Tailwind CSS y shadcn.

## Requisitos

- Node.js 24 (`.nvmrc`)
- npm 11

## Desarrollo local

```bash
npm ci
copy .env.example .env.local
npm run dev
```

La aplicación queda disponible en `http://localhost:3000`.

## Controles

```bash
npm run lint
npm run typecheck
npm run build
```

Los scripts de pruebas, Supabase y E2E ya están reservados en `package.json` y
se habilitarán en las tareas posteriores de fundaciones.

## Supabase local y CI

```bash
npm run supabase:start
npm run db:reset
npm run check
npm run supabase:stop
```

El workflow de CI reproduce ese flujo en Ubuntu y ejecuta los E2E cuando existe
al menos una especificación. La configuración de proyectos alojados y Vercel
se valida con el [runbook de entornos](docs/runbooks/supabase-environments.md).
