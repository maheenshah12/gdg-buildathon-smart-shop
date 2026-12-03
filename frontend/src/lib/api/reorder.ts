import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  ReorderQueryParams,
  ReorderResponsePayload,
} from "@/types/api";

/**
 * Fetches replenishment and reorder recommendations from GET /reorder.
 *
 * TODO(API_CONTRACT):
 * - Confirm query parameters and response schema in `backend/API_CONTRACT.md`.
 * - Replace `ReorderResponsePayload` (`unknown`) with the canonical response schema.
 */
export async function fetchReorderAdvice(
  query?: ReorderQueryParams,
  signal?: AbortSignal
): Promise<ApiServiceResult<ReorderResponsePayload>> {
  return apiRequest<ReorderResponsePayload>({
    method: "GET",
    path: "/reorder",
    query,
    signal,
  });
}
