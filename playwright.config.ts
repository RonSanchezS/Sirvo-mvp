import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

// La app y las pruebas apuntan a la Supabase local que ya levantó `npm run supabase:start`.
const status = Object.fromEntries(
  execSync("npx supabase status -o env", { encoding: "utf8" })
    .split("\n")
    .map((line) => line.match(/^(\w+)="?(.*?)"?$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => [m[1], m[2]]),
);
const { localPepper } = JSON.parse(readFileSync("scripts/seed-users.fixture.json", "utf8"));

const env = {
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  STAFF_PIN_PEPPER: localPepper,
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
};
Object.assign(process.env, env);

export default defineConfig({
  testDir: "e2e",
  workers: 1, // comparten la BD local
  use: { baseURL: "http://localhost:3000", reducedMotion: "reduce" },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "npm run build && npm run start",
    port: 3000,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env,
  },
});
