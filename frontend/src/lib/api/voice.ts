import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  VoiceRequestInput,
  VoiceResponsePayload,
} from "@/types/api";

/**
 * Sends a recorded audio clip to POST /voice (multipart/form-data).
 *
 * TODO(API_CONTRACT):
 * - Confirm exact multipart field name (e.g. audio file field + optional metadata fields)
 *   in `backend/API_CONTRACT.md`.
 * - Replace `VoiceResponsePayload` (`unknown`) with the canonical response schema.
 */
export async function submitVoiceCommand(
  formData: VoiceRequestInput,
  signal?: AbortSignal
): Promise<ApiServiceResult<VoiceResponsePayload>> {
  return apiRequest<VoiceResponsePayload>({
    method: "POST",
    path: "/voice",
    body: formData,
    isMultipart: true,
    signal,
  });
}
