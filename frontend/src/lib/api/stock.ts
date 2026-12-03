import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  StockQueryParams,
  StockResponsePayload,
} from "@/types/api";

/**
 * Fetches current inventory and stock warnings from GET /stock.
 *
 * TODO(API_CONTRACT):
 * - Confirm query parameters and response schema in `backend/API_CONTRACT.md`.
 * - Replace `StockResponsePayload` (`unknown`) with the canonical response schema.
 */
export async function fetchStock(
  query?: StockQueryParams,
  signal?: AbortSignal
): Promise<ApiServiceResult<StockResponsePayload>> {
  return apiRequest<StockResponsePayload>({
    method: "GET",
    path: "/stock",
    query,
    signal,
  });
}
