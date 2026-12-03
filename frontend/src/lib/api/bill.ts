import { apiRequest } from "./apiClient";
import type {
  ApiServiceResult,
  BillDraftResponsePayload,
  BillUploadRequestInput,
} from "@/types/api";

/**
 * Uploads a supplier bill image to POST /bill to receive a reviewable extraction draft.
 *
 * TODO(API_CONTRACT):
 * - Confirm exact multipart field name(s) and draft response schema in `backend/API_CONTRACT.md`.
 * - Add supporting bill-confirmation / stock-commit endpoint call once defined in `backend/API_CONTRACT.md`.
 *   (Shared rule: bill extraction must be reviewed and received quantities verified before committing stock.)
 */
export async function uploadBillForReview(
  formData: BillUploadRequestInput,
  signal?: AbortSignal
): Promise<ApiServiceResult<BillDraftResponsePayload>> {
  return apiRequest<BillDraftResponsePayload>({
    method: "POST",
    path: "/bill",
    body: formData,
    isMultipart: true,
    signal,
  });
}

/**
 * Placeholder for confirming a reviewed supplier bill after verifying received quantities.
 *
 * TODO(API_CONTRACT):
 * - Wire to the canonical supporting bill-confirmation endpoint documented in `backend/API_CONTRACT.md`.
 * - Do NOT fabricate stock commits on the client.
 */
export async function confirmReviewedBillPlaceholder(): Promise<
  ApiServiceResult<unknown>
> {
  return {
    ok: false,
    status: 503,
    data: null,
    error:
      "Bill confirmation and stock commit await backend/API_CONTRACT.md integration.",
    awaitingBackendIntegration: true,
    endpoint: "TODO(API_CONTRACT): bill confirmation endpoint",
  };
}
