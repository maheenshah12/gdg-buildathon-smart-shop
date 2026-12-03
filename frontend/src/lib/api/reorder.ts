import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  ReorderQueryParams,
  ReorderResponsePayload,
} from "@/types/api";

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
