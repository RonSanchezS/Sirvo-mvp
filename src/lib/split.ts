// F5.5: solo proponen montos para el campo "Monto"; el servidor valida el saldo al registrar.

/** Partes iguales en centavos: floor(balance / n) en cada parte y el resto en la última (RN-04). */
export function splitEqual(balance: number, n: number): number[] {
  if (!Number.isInteger(n) || n <= 0) throw new RangeError("La cantidad de partes debe ser un entero mayor que 0.");
  if (!Number.isSafeInteger(balance)) throw new RangeError("El saldo debe ser un entero en centavos.");
  const part = Math.floor(balance / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? balance - part * (n - 1) : part));
}

/** Suma en centavos de los ítems elegidos. */
export function sumItems(items: { id: string; unit_price_cents: number; qty: number }[], selectedIds: Iterable<string>): number {
  const selected = new Set(selectedIds);
  return items.reduce((sum, i) => (selected.has(i.id) ? sum + i.unit_price_cents * i.qty : sum), 0);
}
