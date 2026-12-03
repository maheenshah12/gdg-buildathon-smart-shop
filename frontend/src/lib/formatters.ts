export const BUSINESS_TIMEZONE = "Asia/Karachi";
export const CURRENCY_CODE = "PKR";

/**
 * Formats a numeric amount in Pakistani Rupees (PKR).
 * Returns a localized placeholder dash when the value is null/undefined/NaN.
 */
export function formatPkr(
  amount: number | string | null | undefined,
  options?: {
    locale?: string;
    compact?: boolean;
    maximumFractionDigits?: number;
  }
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "PKR —";
  }

  const locale = options?.locale ?? "en-PK";
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
    notation: options?.compact ? "compact" : "standard",
  }).format(amount as number);

  return `PKR ${formatted}`;
}

/**
 * Formats an ISO UTC timestamp or Date into an Asia/Karachi business date string.
 */
export function formatKarachiDate(
  value: string | Date | null | undefined,
  locale = "en-PK"
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

/**
 * Formats an ISO UTC timestamp or Date into an Asia/Karachi date and time string.
 */
export function formatKarachiDateTime(
  value: string | Date | null | undefined,
  locale = "en-PK"
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Returns the YYYY-MM-DD business date key in Asia/Karachi.
 */
export function getKarachiDateKey(value: Date | string = new Date()): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}
