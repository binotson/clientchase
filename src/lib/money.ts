/**
 * Money helpers. All amounts are integer minor units (kobo for NGN, cents for USD).
 * Stored in PostgreSQL as BIGINT; converted to JS number (exact up to 2^53) at the data boundary.
 */

export const CURRENCIES = ["NGN", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<Currency, { label: string; symbol: string; locale: string }> = {
  NGN: { label: "Nigerian Naira (NGN)", symbol: "₦", locale: "en-NG" },
  USD: { label: "US Dollar (USD)", symbol: "$", locale: "en-US" },
};

export function isCurrency(v: unknown): v is Currency {
  return typeof v === "string" && (CURRENCIES as readonly string[]).includes(v);
}

/**
 * Parse a user-entered decimal string ("1,250.50") into minor units without floats.
 * Returns null when the input is not a valid non-negative amount with <= 2 decimals.
 */
export function parseMoneyToMinor(input: string): number | null {
  const cleaned = input.trim().replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const minor = BigInt(whole) * 100n + BigInt((frac + "00").slice(0, 2));
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(minor);
}

/** Convert minor units to a plain decimal string suitable for an <input> value. */
export function minorToInput(minor: number): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

/** Human formatting, e.g. ₦1,250,000.00 or $1,250.00 */
export function formatMoney(minor: number, currency: string, opts: { compact?: boolean } = {}): string {
  const cur = isCurrency(currency) ? currency : "USD";
  const meta = CURRENCY_META[cur];
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  if (opts.compact && whole >= 1000) {
    const fmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
    return `${negative ? "-" : ""}${meta.symbol}${fmt.format(whole)}`;
  }
  const wholeStr = new Intl.NumberFormat("en-US").format(whole);
  return `${negative ? "-" : ""}${meta.symbol}${wholeStr}.${String(frac).padStart(2, "0")}`;
}

/** Plain-ASCII money for PDFs/CSVs where the ₦ glyph may not be encodable. */
export function formatMoneyAscii(minor: number, currency: string): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = new Intl.NumberFormat("en-US").format(Math.floor(abs / 100));
  return `${negative ? "-" : ""}${currency} ${whole}.${String(abs % 100).padStart(2, "0")}`;
}

/** Totals grouped by currency – we never add NGN to USD. */
export type CurrencyTotals = Partial<Record<string, number>>;

export function addTo(totals: CurrencyTotals, currency: string, minor: number) {
  totals[currency] = (totals[currency] ?? 0) + minor;
}
