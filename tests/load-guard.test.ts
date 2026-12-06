import { describe, expect, it } from "vitest";

import { cleanupSql } from "../scripts/load/cleanup.ts";
import { assertDevTarget, lit, PROD_REF } from "../scripts/load/guard.ts";

const DEV = "https://abcdefghijklmnopqrst.supabase.co";
const DEV_DB = "postgresql://postgres.abcdefghijklmnopqrst:pw@aws-0-sa-east-1.pooler.supabase.com:5432/postgres";
const ok = ["node", "seed.ts", "--yes-dev"];

describe("prueba de carga F7.2: guard (QA-03)", () => {
  it("acepta development y Supabase local con --yes-dev", () => {
    expect(() => assertDevTarget(DEV, DEV_DB, ok)).not.toThrow();
    expect(() => assertDevTarget("http://127.0.0.1:54321", "postgresql://postgres:postgres@127.0.0.1:54322/postgres", ok)).not.toThrow();
  });

  it.each([
    ["sin --yes-dev", DEV, DEV_DB, ["node", "seed.ts"], /--yes-dev/],
    ["API de producción", `https://${PROD_REF}.supabase.co`, DEV_DB, ok, /producción/],
    ["base de producción", DEV, `postgresql://postgres.${PROD_REF}:pw@pooler.supabase.com:5432/postgres`, ok, /producción/],
    ["API y base de proyectos distintos", DEV, "postgresql://postgres.zzzzzzzzzzzzzzzzzzzz:pw@pooler.supabase.com:5432/postgres", ok, /mismo proyecto/],
    ["host ajeno", "https://evil.example.com", DEV_DB, ok, /mismo proyecto/],
    ["sin URLs", undefined, undefined, ok, /Faltan/],
  ])("se niega: %s", (_name, api, db, argv, message) => {
    expect(() => assertDevTarget(api, db, argv)).toThrow(message);
  });

  it("escapa literales y la limpieza solo toca locales con ambos prefijos", () => {
    expect(lit("O'Brien")).toBe("'O''Brien'");
    const sql = cleanupSql();
    expect(sql).toContain("l.slug like 'loadtest-%' and o.name like 'LOADTEST F7.2 %'");
    expect(sql.match(/^delete from public\.\w+ where local_id in \(select id from load_locals\);$/gm)).toHaveLength(24);
    expect(sql.trim().endsWith("commit;")).toBe(true);
  });
});
