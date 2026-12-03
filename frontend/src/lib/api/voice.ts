import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  VoiceRequestInput,
  VoiceResponsePayload,
} from "@/types/api";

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
