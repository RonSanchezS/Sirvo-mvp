// F7.2: protecciones comunes de la prueba de carga. Solo development (o Supabase local); nunca producción.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PROD_REF = "ndjznhpsbrvttznvjqfs";
// Prefijos que marcan los datos de carga: la limpieza solo borra locales que cumplen ambos.
export const LOAD_SLUG_PREFIX = "loadtest-";
export const LOAD_ORG_PREFIX = "LOADTEST F7.2 ";
export const FIXTURE_PATH = fileURLToPath(new URL("./fixture.json", import.meta.url));

/** Lanza (sin tocar nada) si falta --yes-dev, falta una URL, alguna apunta a producción o la API y la base son de proyectos distintos. */
export function assertDevTarget(apiUrl: string | undefined, dbUrl: string | undefined, argv: readonly string[]): void {
  if (!argv.includes("--yes-dev")) throw new Error("Falta --yes-dev: confirma que el destino es development.");
  if (!apiUrl || !dbUrl) throw new Error("Faltan SUPABASE_URL o SUPABASE_DB_URL.");
  if (`${apiUrl} ${dbUrl}`.toLowerCase().includes(PROD_REF)) {
    throw new Error("El destino es el proyecto de producción. Abortado sin tráfico.");
  }
  let host: string;
  try {
    host = new URL(apiUrl).hostname;
  } catch {
    throw new Error("SUPABASE_URL no es una URL válida.");
  }
  const ref = host.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
  if (ref ? !dbUrl.includes(ref) : !["localhost", "127.0.0.1", "[::1]"].includes(host)) {
    throw new Error("SUPABASE_URL y SUPABASE_DB_URL no son del mismo proyecto (o no es un proyecto de Supabase).");
  }
}

/** Ejecuta SQL con el CLI de Supabase del repo (`supabase db query`); el error no muestra la cadena de conexión. */
export function runSql(dbUrl: string, sql: string): string {
  const cli = fileURLToPath(new URL("../../node_modules/supabase/dist/supabase.js", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "sirvo-load-"));
  const file = join(dir, "query.sql");
  writeFileSync(file, sql, { mode: 0o600 });
  try {
    const r = spawnSync(process.execPath, [cli, "db", "query", "--db-url", dbUrl, "-f", file], { encoding: "utf8" });
    if (r.status !== 0) {
      const password = (() => { try { return decodeURIComponent(new URL(dbUrl).password); } catch { return ""; } })();
      let detail = `${r.stderr ?? ""}${r.stdout ?? ""}${r.error?.message ?? ""}`.replaceAll(dbUrl, "<SUPABASE_DB_URL>");
      if (password) detail = detail.replaceAll(password, "<password>");
      throw new Error(`supabase db query falló: ${detail.trim()}`);
    }
    return r.stdout;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Literal SQL seguro para los valores que genera el propio script. */
export const lit = (value: string | number | boolean): string =>
  typeof value === "string" ? `'${value.replaceAll("'", "''")}'` : typeof value === "number" ? String(Math.trunc(value)) : String(value);
