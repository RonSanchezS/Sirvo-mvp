// F7.2 (SCRUM-42): hora pico contra los endpoints reales de Supabase (Auth + PostgREST), solo en development.
// 30 mesas × 3 dispositivos: join_table → add_to_cart ×3 → submit_order (10 % reintenta con la misma clave),
// 5 meseros confirman, entregan y cobran; 1 KDS avanza los ítems. Ver docs/runbook.md §11.
// k6 run -e SUPABASE_URL=... -e SUPABASE_PUBLISHABLE_KEY=... scripts/load/k6.js
import { check, fail, sleep } from "k6";
import { SharedArray } from "k6/data";
import exec from "k6/execution";
import http from "k6/http";
import { Counter } from "k6/metrics";

const PROD_REF = "ndjznhpsbrvttznvjqfs";
const BASE = (__ENV.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = __ENV.SUPABASE_PUBLISHABLE_KEY || "";
const fx = new SharedArray("fixture", () => [JSON.parse(open(__ENV.FIXTURE || "./fixture.json"))])[0];

// QA-03: se aborta en el contexto init, antes de enviar cualquier petición.
if (!BASE || !KEY) throw new Error("Faltan SUPABASE_URL o SUPABASE_PUBLISHABLE_KEY.");
if (BASE.toLowerCase().includes(PROD_REF)) throw new Error("SUPABASE_URL es producción. Abortado sin tráfico.");
if (BASE !== fx.supabaseUrl.replace(/\/$/, "")) throw new Error("SUPABASE_URL no coincide con el del fixture (seed.ts).");

const TABLES = fx.tables.length;
const DEVICES = Number(__ENV.DEVICES_PER_TABLE || 3);
const DINERS = TABLES * DEVICES;
const WAITERS = fx.staff.filter((s) => s.role === "mesero");
const KITCHEN = fx.staff.find((s) => s.role === "cocina");
const RETRY_RATE = Number(__ENV.RETRY_RATE || 0.1);
const THINK = Number(__ENV.THINK_SCALE || 1); // 1 = ritmo real; menor para un ensayo corto

const RPCS = ["join_table", "add_to_cart", "submit_order", "start_shift", "confirm_order", "deliver_item",
  "register_payment", "kds_items", "set_item_state"];

export const options = {
  scenarios: {
    peak: { executor: "constant-vus", vus: DINERS + WAITERS.length + 1, duration: __ENV.DURATION || "15m", gracefulStop: "30s" },
  },
  thresholds: {
    // Pregunta del ticket (¿agregado o por RPC?): se exige por RPC y también agregado.
    "http_req_duration{kind:rpc}": ["p(95)<500"],
    ...Object.fromEntries(RPCS.map((r) => [`http_req_duration{rpc:${r}}`, ["p(95)<500"]])),
    // Solo 5xx y errores de red cuentan como fallo (ver expectedStatuses abajo): RN-03 exige 0.
    http_req_failed: ["rate==0"],
    idempotency_mismatch: ["count==0"],
    // Red de seguridad: si todo devolviera 4xx, latencia y 5xx pasarían sin medir nada. No es 1: un cobro que
    // cierra la mesa mientras otro comensal arma su carrito da 400 forbidden (carrera de negocio esperada).
    checks: ["rate>0.9"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
};

http.setResponseCallback(http.expectedStatuses({ min: 200, max: 499 }));
const idempotencyMismatch = new Counter("idempotency_mismatch");
const ordersSubmitted = new Counter("orders_submitted");
const submitRetries = new Counter("submit_retries");
const paymentsRegistered = new Counter("payments_registered");

const rand = (min, max) => min + Math.random() * (max - min);
const think = (min, max) => sleep(rand(min, max) * THINK);
const headers = (token) => ({ apikey: KEY, Authorization: `Bearer ${token || KEY}`, "Content-Type": "application/json" });

function rpc(name, token, body) {
  const res = http.post(`${BASE}/rest/v1/rpc/${name}`, JSON.stringify(body), { headers: headers(token), tags: { kind: "rpc", rpc: name } });
  check(res, { [`${name} 2xx`]: (r) => r.status >= 200 && r.status < 300 });
  return res;
}
function read(path, token, name) {
  return http.get(`${BASE}/rest/v1/${path}`, { headers: headers(token), tags: { kind: "read", read: name } });
}
function auth(path, body, name) {
  const res = http.post(`${BASE}/auth/v1/${path}`, JSON.stringify(body), { headers: headers(), tags: { kind: "auth", auth: name } });
  if (!check(res, { [`auth ${name} 200`]: (r) => r.status === 200 })) {
    // 429 = límite de Auth (ver runbook): se espera antes de reintentar para no martillar.
    sleep(10);
    fail(`auth ${name} respondió ${res.status}`);
  }
  return res.json("access_token");
}
const rows = (res) => (res.status === 200 ? res.json() : []);

let token = null; // por VU: un dispositivo o una persona del personal
const vu = () => exec.vu.idInTest; // 1..DINERS comensales, luego meseros y al final la cocina

export default function peak() {
  const id = vu();
  if (id <= DINERS) return diner(fx.tables[(id - 1) % TABLES]);
  if (id <= DINERS + WAITERS.length) return waiter(id - DINERS - 1);
  return kitchen();
}

function diner(table) {
  if (!token) {
    sleep(Math.random() * 30 * THINK); // los comensales llegan escalonados, no todos en el mismo segundo
    token = auth("signup", {}, "anonymous");
  }
  const joined = rpc("join_table", token, { p_token: table.qr });
  if (joined.status !== 200) return think(5, 10);
  const session = joined.json("session_id");
  think(10, 30); // mira la carta

  for (let i = 0; i < 3; i++) {
    const dish = fx.dishes[Math.floor(Math.random() * fx.dishes.length)];
    rpc("add_to_cart", token, {
      p_session: session, p_dish: dish.id, p_portion: dish.portionId, p_removed: [], p_extras: [],
      p_qty: 1 + Math.floor(Math.random() * 2), p_notes: null, p_allergens: [], p_allergy_note: null,
    });
    think(3, 10);
  }

  const key = crypto.randomUUID();
  const first = rpc("submit_order", token, { p_session: session, p_idempotency_key: key });
  if (first.status === 200) ordersSubmitted.add(1);
  if (first.status === 200 && Math.random() < RETRY_RATE) {
    // Doble toque / reintento por red: misma clave, debe devolver el mismo pedido.
    submitRetries.add(1);
    const again = rpc("submit_order", token, { p_session: session, p_idempotency_key: key });
    if (again.status !== 200 || again.json("order_id") !== first.json("order_id")) idempotencyMismatch.add(1, { rpc: "submit_order" });
  }
  think(60, 180); // come y vuelve a pedir
}

function staffLogin(s) {
  return auth("token?grant_type=password", { email: s.email, password: s.password }, "password");
}

function waiter(w) {
  if (!token) {
    token = staffLogin(WAITERS[w]);
    rpc("start_shift", token, {});
  }
  const L = fx.localId;
  const mine = new Set(fx.tables.filter((t) => (t.number - 1) % WAITERS.length === w).map((t) => t.id));
  const sessions = rows(read(`table_sessions?select=id,table_id,opened_at&local_id=eq.${L}&status=eq.open`, token, "table_sessions"))
    .filter((s) => mine.has(s.table_id));
  const ids = new Set(sessions.map((s) => s.id));
  if (ids.size === 0) return think(3, 6);

  for (const o of rows(read(`orders?select=id,session_id&local_id=eq.${L}&status=eq.pending_confirmation`, token, "orders"))) {
    if (ids.has(o.session_id)) rpc("confirm_order", token, { p_order: o.id });
  }
  const live = rows(read(`order_items?select=id,session_id,state&local_id=eq.${L}&state=in.(nuevo,preparando,listo)`, token, "order_items"))
    .filter((i) => ids.has(i.session_id));
  for (const i of live.filter((x) => x.state === "listo")) {
    rpc("deliver_item", token, { p_item: i.id });
    think(1, 3);
  }

  // Cobra la mesa cuando lleva un rato abierta y no tiene nada en curso: así se cierra y se vuelve a abrir.
  const busy = new Set(live.filter((x) => x.state !== "listo").map((x) => x.session_id));
  const old = sessions.filter((s) => !busy.has(s.id) && Date.now() - Date.parse(s.opened_at) > 6 * 60_000 * THINK);
  if (old.length > 0) {
    const balances = rows(read(`session_balance_v?select=session_id,balance_cents&session_id=in.(${old.map((s) => s.id).join(",")})`, token, "session_balance_v"));
    for (const b of balances.filter((x) => x.balance_cents > 0)) {
      const key = crypto.randomUUID();
      const qr = Math.random() < 0.5;
      const body = { p_session: b.session_id, p_method: qr ? "qr" : "efectivo", p_amount_cents: b.balance_cents,
        p_reference: qr ? `LOAD-${key.slice(0, 8)}` : null, p_idempotency_key: key };
      const paid = rpc("register_payment", token, body);
      if (paid.status === 200) paymentsRegistered.add(1);
      if (paid.status === 200 && Math.random() < RETRY_RATE) {
        const again = rpc("register_payment", token, body);
        if (again.status !== 200 || again.json("id") !== paid.json("id")) idempotencyMismatch.add(1, { rpc: "register_payment" });
      }
      think(5, 15); // cobrar lleva su tiempo
    }
  }
  think(3, 8);
}

function kitchen() {
  if (!token) token = staffLogin(KITCHEN);
  const items = rows(rpc("kds_items", token, { p_local: fx.localId }));
  // Un paso por ítem y por vuelta (nuevo → preparando → listo), con un toque de pantalla entre ítems.
  for (const i of items.filter((x) => x.state !== "listo").slice(0, 40)) {
    rpc("set_item_state", token, { p_item: i.id, p_to: i.state === "nuevo" ? "preparando" : "listo" });
    think(0.1, 0.4);
  }
  think(2, 4);
}
