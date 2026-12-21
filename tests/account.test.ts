import { describe, expect, it } from "vitest";

import { buildShareText, whatsappUrl } from "@/lib/account";

const acc = {
  items: [
    { id: "1", dish_name: "Pique & macho", portion_name: "Grande", unit_price_cents: 4550 },
    { id: "2", dish_name: "Ñandú «especial» 100%", portion_name: "Única", unit_price_cents: 1000 },
  ],
  total_cents: 5550, paid_cents: 1500, balance_cents: 4050,
};

describe("account share", () => {
  it("lists items, total, paid and balance, without tip", () => {
    const t = buildShareText("Café Sirvo", 7, acc);
    expect(t).toContain("Café Sirvo · Mesa 7");
    expect(t).toContain("- Pique & macho (Grande): Bs 45,50");
    expect(t).toContain("Total: Bs 55,50");
    expect(t).toContain("Pagado: Bs 15,00");
    expect(t).toContain("Saldo: Bs 40,50");
    expect(t.toLowerCase()).not.toContain("propina");
  });

  it("groups repeated units and hides the single portion name", () => {
    const t = buildShareText("Café Sirvo", 7, { ...acc, items: [acc.items[1], { ...acc.items[1], id: "3" }] });
    expect(t).toContain("- 2 × Ñandú «especial» 100%: Bs 20,00");
    expect(t).not.toContain("Única");
  });

  it("builds a numberless wa.me URL that round-trips special characters", () => {
    const t = buildShareText("Café Sirvo", 7, acc);
    const url = whatsappUrl(t);
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const q = url.slice("https://wa.me/?text=".length);
    expect(q).not.toMatch(/[ \n&"«]/);
    expect(q).toContain("%26");
    expect(decodeURIComponent(q)).toBe(t);
  });
});
