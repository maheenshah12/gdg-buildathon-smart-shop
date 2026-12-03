/** Canonical SmartShop v1 schemas from backend/API_CONTRACT.md and OpenAPI. */
export type DecimalString = string;
export type Language = "auto" | "en" | "ur" | "roman_ur";
export interface ApiEnvelope<T> {
  success: boolean;
  status: "completed" | "pending_review" | "confirmed" | "cancelled" | "clarification_required" | "error";
  action: string | null;
  message: string;
  data: T;
}
export interface ApiServiceResult<TData = unknown> {
  ok: boolean; status: number; data: TData | null; error: string | null;
  awaitingBackendIntegration: boolean; endpoint: string;
  uncertain?: boolean;
}
export interface StockRecord {
  id: string; name: string; aliases: string[]; category: string | null;
  brand: string | null; base_unit: "kg" | "L" | "piece" | "packet";
  pack_size: DecimalString | null; selling_price: DecimalString | null;
  quantity: DecimalString; average_cost: DecimalString | null;
  low_stock_threshold: DecimalString; updated_at: string;
  status: "in_stock" | "low_stock" | "out_of_stock";
}
export interface SaleRecord {
  id: string; product_id: string; quantity: DecimalString; unit_price: DecimalString;
  total_amount: DecimalString; cost_at_sale: DecimalString | null;
  input_source: string; transaction_id: string; created_at: string;
}
export interface SalesReport {
  start: string; end: string; currency: "PKR"; records: SaleRecord[];
  page: number; page_size: number; total_records: number; revenue: DecimalString;
  transaction_count: number; quantities_by_unit: Record<string, DecimalString>;
  estimated_gross_profit_known_costs: DecimalString | null;
  cost_coverage: {known_lines: number; total_lines: number; known_revenue: DecimalString; complete: boolean};
  top_products: {product_id: string; name: string; unit: string; quantity: DecimalString; revenue: DecimalString}[];
  daily_revenue: {date: string; revenue: DecimalString}[];
}
export interface SupplierObservation {
  supplier_id: string; supplier_name: string; latest_rate: DecimalString; latest_date: string;
  min_rate: DecimalString; max_rate: DecimalString; weighted_average_rate: DecimalString | null;
  purchase_quantity: DecimalString; purchase_count: number; trend_percent: DecimalString | null;
}
export interface ComparisonReport {
  start: string; end: string; historical_only: true; quantity_basis: string; price_basis: string;
  products: {product_id: string; name: string; unit: string; suppliers: SupplierObservation[];
    cheapest_historical_supplier: SupplierObservation | null; possible_savings_per_unit: DecimalString | null}[];
  basket_quantities: Record<string, DecimalString>;
  basket: {supplier_id: string; supplier_name: string; basket_cost: DecimalString | null; missing_products: string[]}[];
  common_product_count: number; observed_product_count: number; best_historical_supplier: string | null;
  potential_basket_savings: DecimalString | null; limitation: string;
}
export interface ReorderItem {
  product_id: string; name: string; unit: string; current_stock: DecimalString;
  observed_days: number; average_daily_sales: DecimalString; days_remaining: DecimalString | null;
  target_stock: DecimalString; reorder_quantity: DecimalString;
  urgency: "critical" | "high" | "medium" | "low";
  historical_supplier: SupplierObservation | null; estimated_cost: DecimalString | null; limitation: string;
}
export interface ReorderReport {lookback_days: number; coverage_days: number; safety_stock_days: number; products: ReorderItem[]}
export interface AgentResponse extends ApiEnvelope<Record<string, unknown>> {
  transcript?: string | null; language?: string | null; replayed?: boolean;
}
export interface AgentAction {
  id: string; input_source: string; tool_name: string; status: string; response_message: string;
  result_data: Record<string, unknown>; created_at: string;
}
export interface ShopContext {user_id: string; shop: {id: string; name: string; preferred_language: string}}
export interface ProductInput {
  name: string; aliases?: string[]; category?: string | null; brand?: string | null;
  base_unit: StockRecord["base_unit"]; pack_size?: DecimalString | null;
  selling_price?: DecimalString | null; low_stock_threshold?: DecimalString;
}
export interface BillItemInput {
  raw_product_name: string | null; product_id: string | null; new_product: ProductInput | null;
  quantity: DecimalString | null; received_quantity: DecimalString | null; unit: string | null;
  pack_size: DecimalString | null; unit_rate: DecimalString | null; line_total: DecimalString | null;
  line_discount: DecimalString | null;
}
export interface BillFlag {flag_type: string; severity: string; message: string; details: Record<string, unknown>}
export interface BillDocument {
  supplier_name: string | null; supplier_contact: string | null; supplier_location: string | null;
  invoice_number: string | null; invoice_date: string | null; declared_total: DecimalString | null;
  subtotal: DecimalString | null; discount: DecimalString | null; tax: DecimalString | null; other_charges: DecimalString | null;
  extraction_warnings: string[]; items: BillItemInput[];
  calculated_total?: DecimalString | null; flags?: BillFlag[]; cost_uncertain?: boolean; cost_note?: string;
}
export interface BillRecord {id: string; shop_id: string; status: "pending_review" | "confirmed" | "cancelled"; version: number; document: BillDocument; created_at: string}
export interface BillPage {records: BillRecord[]; total_records: number; page: number; page_size: number}
export type BillReviewInput = Omit<BillDocument, "calculated_total" | "flags" | "cost_uncertain" | "cost_note"> & {version: number};
export interface BillConfirmation {bill_id: string; status: "confirmed"; items: {product_id: string; received: DecimalString; remaining_stock: DecimalString; average_cost: DecimalString | null}[]; flags: BillFlag[]; cost_uncertain: boolean}
export interface ConfirmInput {version: number; all_items_received: boolean; acknowledge_financial_warnings: boolean; idempotency_key: string}
export type VoiceRequestInput = FormData;
export type VoiceResponsePayload = AgentResponse;
export interface ChatRequestPayload {message: string; language: Language; idempotency_key: string}
export type ChatResponsePayload = AgentResponse;
export type BillUploadRequestInput = FormData;
export type BillDraftResponsePayload = ApiEnvelope<BillRecord>;
export type QueryParams = Record<string, string | number | boolean | undefined>;
export type StockQueryParams = QueryParams;
export type SalesQueryParams = QueryParams;
export type SupplierCompareQueryParams = QueryParams;
export type ReorderQueryParams = QueryParams;
export type StockResponsePayload = ApiEnvelope<StockRecord[]>;
export type SalesResponsePayload = ApiEnvelope<SalesReport>;
export type SupplierCompareResponsePayload = ApiEnvelope<ComparisonReport>;
export type ReorderResponsePayload = ApiEnvelope<ReorderReport>;
