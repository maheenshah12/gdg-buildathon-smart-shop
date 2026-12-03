import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  SalesQueryParams,
  SalesResponsePayload,
} from "@/types/api";

/**
 * Fetches sales history and summaries from GET /sales.
 *
 * TODO(API_CONTRACT):
 * - Confirm query parameters and response schema in `backend/API_CONTRACT.md`.
 * - Replace `SalesResponsePayload` (`unknown`) with the canonical response schema.
 */
export async function fetchSales(
  query?: SalesQueryParams,
  signal?: AbortSignal
): Promise<ApiServiceResult<SalesResponsePayload>> {
  return apiRequest<SalesResponsePayload>({
    method: "GET",
    path: "/sales",
    query,
    signal,
  });
}
