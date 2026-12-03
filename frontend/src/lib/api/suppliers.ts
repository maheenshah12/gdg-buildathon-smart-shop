import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  SupplierCompareQueryParams,
  SupplierCompareResponsePayload,
} from "@/types/api";

/**
 * Fetches recorded monthly wholesale price comparison from GET /suppliers/compare.
 * Note: Recorded historical prices are not live market quotations.
 *
 * TODO(API_CONTRACT):
 * - Confirm query parameters and response schema in `backend/API_CONTRACT.md`.
 * - Replace `SupplierCompareResponsePayload` (`unknown`) with the canonical response schema.
 */
export async function fetchSupplierComparison(
  query?: SupplierCompareQueryParams,
  signal?: AbortSignal
): Promise<ApiServiceResult<SupplierCompareResponsePayload>> {
  return apiRequest<SupplierCompareResponsePayload>({
    method: "GET",
    path: "/suppliers/compare",
    query,
    signal,
  });
}
