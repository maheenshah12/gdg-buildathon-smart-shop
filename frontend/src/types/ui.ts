/**
 * Frontend UI view models used strictly for rendering screens and clearly labeled demo previews.
 * These are NOT backend API contract schemas (see `src/types/api.ts` for API placeholders).
 */

export interface DemoDataEnvelope<T> {
  source: "demo-preview";
  isSyntheticDemo: true;
  awaitingBackendIntegration: true;
  label: "Demo Preview Data — Backend Not Connected";
  data: T;
}

export interface HomeOverviewViewModel {
  todaySalesPkr: number;
  todayTransactionsCount: number;
  totalStockItemsCount: number;
  lowStockItemsCount: number;
  pendingBillReviewsCount: number;
  reorderSuggestionsCount: number;
  recentActivity: Array<{
    id: string;
    type: "sale" | "bill" | "stock";
    summary: string;
    amountPkr: number | null;
    recordedAtUtc: string;
  }>;
}

export interface StockItemViewModel {
  id: string;
  itemName: string;
  category: string;
  unit: string;
  quantityOnHand: number;
  reorderThreshold: number;
  status: "healthy" | "low" | "out";
  lastUpdatedUtc: string;
}

export interface ReorderItemViewModel {
  id: string;
  itemName: string;
  category: string;
  currentStock: number;
  thresholdQty: number;
  unit: string;
  suggestedOrderQty: number;
  estimatedUnitCostPkr: number;
  urgency: "critical" | "soon" | "planned";
  preferredSupplierLabel: string;
  reason: string;
}

export interface SaleRecordViewModel {
  id: string;
  summary: string;
  totalPkr: number;
  channel: "voice" | "text" | "manual";
  recordedAtUtc: string;
}

export interface ProductSalesBreakdownItem {
  id: string;
  itemName: string;
  quantityLabel: string;
  totalPkr: number;
  sharePercent: number;
}

export interface SalesViewModel {
  todayTotalPkr: number;
  weekTotalPkr: number;
  dailySeries: Array<{
    dateLabel: string;
    totalPkr: number;
  }>;
  productBreakdown: ProductSalesBreakdownItem[];
  recentSales: SaleRecordViewModel[];
}

export interface BillDraftLineItemViewModel {
  id: string;
  itemName: string;
  unit: string;
  billedQty: number;
  receivedQty: number;
  billedUnitPricePkr: number;
  previousRecordedPricePkr: number | null;
  hasPriceHike: boolean;
  isUncertain?: boolean;
  uncertaintyReason?: string;
}

export interface BillDraftViewModel {
  draftId: string;
  supplierName: string;
  billDateUtc: string;
  billDateInput: string;
  printedInvoiceTotalPkr: number;
  items: BillDraftLineItemViewModel[];
}

export interface SupplierComparisonRowViewModel {
  id: string;
  itemName: string;
  unit: string;
  supplierName: string;
  recordedAvgPricePkr: number;
  monthLabel: string;
  isLowestRecorded: boolean;
}

export interface AssistantMessageViewModel {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestampUtc: string;
  isDemoResponse: boolean;
  status?: "demo" | "awaiting-backend" | "error";
  channel?: "voice" | "text";
}

export interface SuggestedCommandChip {
  id: string;
  languageLabel: string;
  command: string;
  hint: string;
  dir: "ltr" | "rtl";
}
