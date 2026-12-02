const bob = new Intl.NumberFormat("es-BO", { style: "currency", currency: "BOB" });

export function formatBs(cents: number | bigint): string {
  if (typeof cents === "number" && !Number.isSafeInteger(cents)) {
    throw new RangeError("El monto debe ser un entero seguro en centavos.");
  }

  const amount = BigInt(cents);
  const hundred = BigInt(100);
  const negative = amount < BigInt(0);
  const absolute = negative ? -amount : amount;
  const whole = bob.formatToParts(absolute / hundred)
    .filter(({ type }) => type === "integer" || type === "group")
    .map(({ value }) => value)
    .join("");
  const fraction = String(absolute % hundred).padStart(2, "0");

  return `${negative ? "-" : ""}Bs ${whole},${fraction}`;
}
