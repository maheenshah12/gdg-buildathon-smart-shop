/**
 * Placeholder API contract types.
 *
 * IMPORTANT:
 * Do NOT invent request or response schemas here.
 * Replace `unknown` placeholders once `backend/API_CONTRACT.md` and OpenAPI are available.
 */

export interface ApiServiceResult<TData = unknown> {
  ok: boolean;
  status: number;
  data: TData | null;
  error: string | null;
  awaitingBackendIntegration: boolean;
  endpoint: string;
}

/**
 * TODO(API_CONTRACT): Define POST /voice multipart field name(s) and response schema
 * from `backend/API_CONTRACT.md`.
 */
export type VoiceRequestInput = FormData;
export type VoiceResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define POST /chat JSON request and response schemas
 * from `backend/API_CONTRACT.md`.
 */
export type ChatRequestPayload = unknown;
export type ChatResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define POST /bill multipart field name(s) and draft review response schema
 * from `backend/API_CONTRACT.md`.
 */
export type BillUploadRequestInput = FormData;
export type BillDraftResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define GET /stock query parameters and response schema
 * from `backend/API_CONTRACT.md`.
 */
export type StockQueryParams = Record<string, string | number | boolean | undefined>;
export type StockResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define GET /sales query parameters and response schema
 * from `backend/API_CONTRACT.md`.
 */
export type SalesQueryParams = Record<string, string | number | boolean | undefined>;
export type SalesResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define GET /suppliers/compare query parameters and response schema
 * from `backend/API_CONTRACT.md`.
 */
export type SupplierCompareQueryParams = Record<
  string,
  string | number | boolean | undefined
>;
export type SupplierCompareResponsePayload = unknown;

/**
 * TODO(API_CONTRACT): Define GET /reorder query parameters and response schema
 * from `backend/API_CONTRACT.md`.
 */
export type ReorderQueryParams = Record<string, string | number | boolean | undefined>;
export type ReorderResponsePayload = unknown;
