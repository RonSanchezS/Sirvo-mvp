import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const config = readFileSync("supabase/config.toml", "utf8");
const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const runbook = readFileSync("docs/runbooks/supabase-environments.md", "utf8");

// Body of an uncommented [name] section, up to the next section or end of file.
function findSection(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return config.match(
    new RegExp(`^\\[${escaped}\\]\\r?\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, "m"),
  )?.[1];
}

function section(name: string) {
  const body = findSection(name);

  if (body === undefined) {
    throw new Error(`Missing [${name}] section in supabase/config.toml`);
  }

  return body;
}

describe("Supabase local authentication contract", () => {
  it("enables anonymous sign-ins", () => {
    expect(section("auth")).toMatch(/^enable_anonymous_sign_ins = true$/m);
  });

  it("allows 1000 anonymous sign-ins per hour and IP", () => {
    expect(section("auth.rate_limit")).toMatch(/^anonymous_users = 1000$/m);
  });

  it("does not require email confirmation", () => {
    expect(section("auth.email")).toMatch(/^enable_confirmations = false$/m);
  });

  it("does not enable CAPTCHA locally", () => {
    // A missing (commented-out) section means CAPTCHA is off.
    expect(findSection("auth.captcha") ?? "").not.toMatch(/^enabled\s*=\s*true\b/m);
  });

  it("reads the last section of the file", () => {
    const last = [...config.matchAll(/^\[([^\]]+)\]/gm)].at(-1)?.[1];
    expect(last).toBeDefined();
    expect(() => section(last!)).not.toThrow();
  });
});

describe("delivery automation contract", () => {
  it("runs the required CI stages in order", () => {
    const stages = [
      "npm ci",
      "npm run supabase:start",
      "npm run db:reset",
      "/auth/v1/settings",
      "npm run check",
      "npm run build",
      "npx playwright install --with-deps chromium",
      "npm run e2e",
    ];
    const positions = stages.map((stage) => workflow.indexOf(stage));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((left, right) => left - right));
  });

  it("enables Playwright automatically when E2E specs exist", () => {
    expect(workflow.match(/hashFiles\(/g)).toHaveLength(3);
    expect(workflow).toContain("tests/e2e/**/*.spec.*");
  });

  it("documents every hosted-environment control without values", () => {
    for (const control of [
      "Anonymous Sign-ins",
      "IP Address Forwarding",
      "Allow public access",
      "Preview apunta solo a development",
      "Production apunta solo a production",
    ]) {
      expect(runbook).toContain(control);
    }
  });
});
