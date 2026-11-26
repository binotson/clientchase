/** Invoice numbering helpers: PREFIX + zero-padded sequence, e.g. INV-0007. */

export function formatInvoiceNumber(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

/**
 * If `number` looks like `${prefix}<digits>`, return digits+1 (the next sequence to suggest).
 * Otherwise return null so custom numbers don't disturb the counter.
 */
export function nextNumberAfter(number: string, prefix: string): number | null {
  if (!number.startsWith(prefix)) return null;
  const rest = number.slice(prefix.length);
  if (!/^\d{1,9}$/.test(rest)) return null;
  return Number(rest) + 1;
}
