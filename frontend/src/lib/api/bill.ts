import { apiRequest } from "./apiClient";
import type { ApiEnvelope, BillConfirmation, BillDraftResponsePayload, BillRecord, BillReviewInput, ConfirmInput } from "@/types/api";
export function uploadBillForReview(body:FormData,signal?:AbortSignal) {
  return apiRequest<BillDraftResponsePayload>({method:"POST",path:"/bill",body,isMultipart:true,signal});
}
export function fetchBill(id:string) {return apiRequest<ApiEnvelope<BillRecord>>({method:"GET",path:`/bills/${encodeURIComponent(id)}`});}
export function reviewBill(id:string,body:BillReviewInput,key:string) {
  return apiRequest<ApiEnvelope<BillRecord>>({method:"PATCH",path:`/bills/${encodeURIComponent(id)}`,body,idempotencyKey:key});
}
export function confirmReviewedBill(id:string,body:ConfirmInput) {
  return apiRequest<ApiEnvelope<BillConfirmation>>({method:"POST",path:`/bills/${encodeURIComponent(id)}/confirm`,body});
}
