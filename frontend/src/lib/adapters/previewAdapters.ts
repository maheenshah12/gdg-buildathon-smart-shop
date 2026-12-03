import {
  DEMO_ASSISTANT_MESSAGES,
  DEMO_BILL_DRAFT,
  DEMO_HOME_OVERVIEW,
  DEMO_REORDER_ITEMS,
  DEMO_SALES_VIEW,
  DEMO_STOCK_ITEMS,
  DEMO_SUGGESTED_COMMANDS,
  DEMO_SUPPLIER_COMPARISON,
} from "@/lib/demo/previewData";
import type {
  AssistantMessageViewModel,
  BillDraftViewModel,
  DemoDataEnvelope,
  HomeOverviewViewModel,
  ReorderItemViewModel,
  SalesViewModel,
  StockItemViewModel,
  SuggestedCommandChip,
  SupplierComparisonRowViewModel,
} from "@/types/ui";

function wrapDemo<T>(data: T): DemoDataEnvelope<T> {
  return {
    source: "demo-preview",
    isSyntheticDemo: true,
    awaitingBackendIntegration: true,
    label: "Demo Preview Data — Backend Not Connected",
    data,
  };
}

/**
 * TODO(API_CONTRACT): Replace with live mapping from GET /stock, GET /sales,
 * GET /reorder, and pending bill drafts once `backend/API_CONTRACT.md` is available.
 */
export function getHomeOverviewDemoAdapter(): DemoDataEnvelope<HomeOverviewViewModel> {
  return wrapDemo(DEMO_HOME_OVERVIEW);
}

/**
 * TODO(API_CONTRACT): Map `StockResponsePayload` from `GET /stock` into `StockItemViewModel[]`.
 */
export function getStockDemoAdapter(): DemoDataEnvelope<StockItemViewModel[]> {
  return wrapDemo(DEMO_STOCK_ITEMS);
}

/**
 * TODO(API_CONTRACT): Map `ReorderResponsePayload` from `GET /reorder` into `ReorderItemViewModel[]`.
 */
export function getReorderDemoAdapter(): DemoDataEnvelope<ReorderItemViewModel[]> {
  return wrapDemo(DEMO_REORDER_ITEMS);
}

/**
 * TODO(API_CONTRACT): Map `SalesResponsePayload` from `GET /sales` into `SalesViewModel`.
 */
export function getSalesDemoAdapter(): DemoDataEnvelope<SalesViewModel> {
  return wrapDemo(DEMO_SALES_VIEW);
}

/**
 * TODO(API_CONTRACT): Map `BillDraftResponsePayload` from `POST /bill` into `BillDraftViewModel`.
 */
export function getBillDraftDemoAdapter(): DemoDataEnvelope<BillDraftViewModel> {
  return wrapDemo(DEMO_BILL_DRAFT);
}

/**
 * TODO(API_CONTRACT): Map `SupplierCompareResponsePayload` from `GET /suppliers/compare`
 * into `SupplierComparisonRowViewModel[]`.
 */
export function getSupplierCompareDemoAdapter(): DemoDataEnvelope<
  SupplierComparisonRowViewModel[]
> {
  return wrapDemo(DEMO_SUPPLIER_COMPARISON);
}

/**
 * TODO(API_CONTRACT): Map `ChatResponsePayload` / `VoiceResponsePayload` into assistant messages.
 */
export function getAssistantDemoAdapter(): DemoDataEnvelope<
  AssistantMessageViewModel[]
> {
  return wrapDemo(DEMO_ASSISTANT_MESSAGES);
}

export function getSuggestedCommandsDemoAdapter(): DemoDataEnvelope<
  SuggestedCommandChip[]
> {
  return wrapDemo(DEMO_SUGGESTED_COMMANDS);
}
