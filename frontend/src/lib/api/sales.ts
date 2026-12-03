import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  SalesQueryParams,
  SalesResponsePayload,
} from "@/types/api";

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
