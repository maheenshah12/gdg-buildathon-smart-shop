import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  ChatRequestPayload,
  ChatResponsePayload,
} from "@/types/api";

export async function sendChatCommand(
  payload: ChatRequestPayload,
  signal?: AbortSignal
): Promise<ApiServiceResult<ChatResponsePayload>> {
  return apiRequest<ChatResponsePayload>({
    method: "POST",
    path: "/chat",
    body: payload,
    signal,
  });
}
