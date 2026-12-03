import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  SupplierCompareQueryParams,
  SupplierCompareResponsePayload,
} from "@/types/api";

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
