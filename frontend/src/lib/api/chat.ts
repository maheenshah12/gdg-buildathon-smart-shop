import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  ChatRequestPayload,
  ChatResponsePayload,
} from "@/types/api";

/**
 * Sends a text command or shop question to POST /chat.
 *
 * TODO(API_CONTRACT):
 * - Confirm exact JSON request body and response schema in `backend/API_CONTRACT.md`.
 * - Replace `ChatRequestPayload` and `ChatResponsePayload` (`unknown`) with canonical types.
 */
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
