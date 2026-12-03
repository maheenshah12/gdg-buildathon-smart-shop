import { formatPkr } from "@/lib/formatters";
import type { AppLocale } from "@/lib/i18n/types";
import type {
  BillDraftLineItemViewModel,
  BillDraftViewModel,
} from "@/types/ui";

export type BillWarningKind =
  | "price-increase"
  | "short-delivery"
  | "total-mismatch"
  | "uncertain-item";

export interface BillWarningItem {
  id: string;
  kind: BillWarningKind;
  severity: "amber" | "destructive";
  title: string;
  explanation: string;
}

export interface BillItemComputedFlags {
  lineBilledTotalPkr: number;
  lineReceivedValuePkr: number;
  hasPriceIncrease: boolean;
  priceDeltaPkr: number;
  hasShortDelivery: boolean;
  qtyShortfall: number;
  qtyOverage: number;
  hasQtyDiscrepancy: boolean;
  isUncertain: boolean;
}

export interface BillDraftComputedTotals {
  calculatedBilledTotalPkr: number;
  calculatedReceivedValuePkr: number;
  totalDifferencePkr: number;
  hasTotalMismatch: boolean;
}

export function computeItemFlags(
  item: BillDraftLineItemViewModel
): BillItemComputedFlags {
  const safeBilled = Number.isFinite(item.billedQty) ? Math.max(0, item.billedQty) : 0;
  const safeReceived = Number.isFinite(item.receivedQty)
    ? Math.max(0, item.receivedQty)
    : 0;
  const safePrice = Number.isFinite(item.billedUnitPricePkr)
    ? Math.max(0, item.billedUnitPricePkr)
    : 0;

  const priceDeltaPkr =
    item.previousRecordedPricePkr !== null
      ? safePrice - item.previousRecordedPricePkr
      : 0;

  return {
    lineBilledTotalPkr: safeBilled * safePrice,
    lineReceivedValuePkr: safeReceived * safePrice,
    hasPriceIncrease:
      item.previousRecordedPricePkr !== null &&
      safePrice > item.previousRecordedPricePkr,
    priceDeltaPkr,
    hasShortDelivery: safeReceived < safeBilled,
    qtyShortfall: Math.max(0, safeBilled - safeReceived),
    qtyOverage: Math.max(0, safeReceived - safeBilled),
    hasQtyDiscrepancy: safeReceived !== safeBilled,
    isUncertain: Boolean(item.isUncertain),
  };
}

export function calculateDraftTotals(
  draft: BillDraftViewModel
): BillDraftComputedTotals {
  let calculatedBilledTotalPkr = 0;
  let calculatedReceivedValuePkr = 0;

  for (const item of draft.items) {
    const flags = computeItemFlags(item);
    calculatedBilledTotalPkr += flags.lineBilledTotalPkr;
    calculatedReceivedValuePkr += flags.lineReceivedValuePkr;
  }

  const safePrinted = Number.isFinite(draft.printedInvoiceTotalPkr)
    ? Math.max(0, draft.printedInvoiceTotalPkr)
    : 0;
  const totalDifferencePkr = safePrinted - calculatedBilledTotalPkr;

  return {
    calculatedBilledTotalPkr,
    calculatedReceivedValuePkr,
    totalDifferencePkr,
    hasTotalMismatch: totalDifferencePkr !== 0,
  };
}

export function deriveBillWarnings(
  draft: BillDraftViewModel,
  locale: AppLocale,
  intlLocale: string
): BillWarningItem[] {
  const warnings: BillWarningItem[] = [];
  const totals = calculateDraftTotals(draft);

  if (totals.hasTotalMismatch) {
    const absDiff = formatPkr(Math.abs(totals.totalDifferencePkr), {
      locale: intlLocale,
    });
    const printedStr = formatPkr(draft.printedInvoiceTotalPkr, {
      locale: intlLocale,
    });
    const calcStr = formatPkr(totals.calculatedBilledTotalPkr, {
      locale: intlLocale,
    });

    const title =
      locale === "ur"
        ? "بل کے کل حساب میں فرق"
        : locale === "ur-Latn"
          ? "Bill Total Mein Farq"
          : "Bill Total Mismatch";

    const explanation =
      locale === "ur"
        ? `بل پر درج رقم (${printedStr}) اشیاء کے مجموعے (${calcStr}) سے ${absDiff} مختلف ہے۔ براہِ کرم مقدار اور نرخ چیک کریں۔`
        : locale === "ur-Latn"
          ? `Bill par likha total (${printedStr}) items ke hisaab (${calcStr}) se ${absDiff} mukhtalif hai. Miqdar aur rate check karein.`
          : `The printed bill total (${printedStr}) differs from the sum of extracted items (${calcStr}) by ${absDiff}. Check quantities and rates.`;

    warnings.push({
      id: "warn-total-mismatch",
      kind: "total-mismatch",
      severity: "destructive",
      title,
      explanation,
    });
  }

  for (const item of draft.items) {
    const flags = computeItemFlags(item);

    if (flags.hasPriceIncrease && item.previousRecordedPricePkr !== null) {
      const deltaStr = formatPkr(flags.priceDeltaPkr, { locale: intlLocale });
      const prevStr = formatPkr(item.previousRecordedPricePkr, {
        locale: intlLocale,
      });
      const newStr = formatPkr(item.billedUnitPricePkr, { locale: intlLocale });

      const title =
        locale === "ur"
          ? `قیمت میں اضافہ: ${item.itemName}`
          : locale === "ur-Latn"
            ? `Qeemat Barh Gayi: ${item.itemName}`
            : `Possible Price Increase: ${item.itemName}`;

      const explanation =
        locale === "ur"
          ? `نیا نرخ (${newStr}) آپ کے پچھلے ریکارڈ شدہ نرخ (${prevStr}) سے فی ${item.unit} ${deltaStr} زیادہ ہے۔`
          : locale === "ur-Latn"
            ? `Naya rate (${newStr}) pichle record shuda rate (${prevStr}) se fi ${item.unit} ${deltaStr} zyada hai.`
            : `Billed rate (${newStr}) is ${deltaStr} higher per ${item.unit} than your last recorded rate (${prevStr}).`;

      warnings.push({
        id: `warn-price-${item.id}`,
        kind: "price-increase",
        severity: "amber",
        title,
        explanation,
      });
    }

    if (flags.hasShortDelivery) {
      const title =
        locale === "ur"
          ? `کم ترسیل: ${item.itemName}`
          : locale === "ur-Latn"
            ? `Kam Samaan Mila: ${item.itemName}`
            : `Short Delivery: ${item.itemName}`;

      const explanation =
        locale === "ur"
          ? `بل میں ${item.billedQty} ${item.unit} درج ہیں لیکن موصول ${item.receivedQty} ${item.unit} ہوئے (${flags.qtyShortfall} ${item.unit} کم)۔`
          : locale === "ur-Latn"
            ? `Bill mein ${item.billedQty} ${item.unit} likhe hain lekin ${item.receivedQty} ${item.unit} mile (${flags.qtyShortfall} ${item.unit} kam).`
            : `Supplier billed ${item.billedQty} ${item.unit}, but you marked ${item.receivedQty} ${item.unit} received (${flags.qtyShortfall} ${item.unit} short).`;

      warnings.push({
        id: `warn-short-${item.id}`,
        kind: "short-delivery",
        severity: "destructive",
        title,
        explanation,
      });
    }

    if (flags.isUncertain) {
      const title =
        locale === "ur"
          ? `غیر واضح آئٹم: ${item.itemName}`
          : locale === "ur-Latn"
            ? `Ghair-Wazeh Item: ${item.itemName}`
            : `Uncertain Item: ${item.itemName}`;

      const explanation =
        locale === "ur"
          ? "ہاتھ سے لکھے ہوئے بل پر اس آئٹم کا نام یا تفصیل واضح نہیں ہے۔ براہِ کرم خود پڑھ کر درست کریں۔"
          : locale === "ur-Latn"
            ? "Bill par is item ka naam saaf nahi parha ja saka. Meherbani karke isay verify aur edit karein."
            : item.uncertaintyReason ??
              "Item details on the invoice look unclear. Please verify and edit before confirming.";

      warnings.push({
        id: `warn-uncertain-${item.id}`,
        kind: "uncertain-item",
        severity: "amber",
        title,
        explanation,
      });
    }
  }

  return warnings;
}
