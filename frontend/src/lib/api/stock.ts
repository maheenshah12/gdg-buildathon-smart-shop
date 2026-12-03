import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  StockQueryParams,
  StockResponsePayload,
} from "@/types/api";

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
