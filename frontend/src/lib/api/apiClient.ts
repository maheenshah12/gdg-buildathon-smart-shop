import { getSupabaseAccessToken } from "@/lib/supabase/client";
import type { ApiEnvelope, ApiServiceResult } from "@/types/api";

import { PUBLIC_API_URL } from "@/lib/public-config";
export const API_BASE_URL = PUBLIC_API_URL;
export const BACKEND_INTEGRATION_ENABLED = true;
export interface ApiRequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: `/${string}`; query?: Record<string, string | number | boolean | undefined>;
  body?: unknown; isMultipart?: boolean; signal?: AbortSignal; idempotencyKey?: string;
}

function buildUrl(options: ApiRequestOptions): string {
  // Development-only same-origin proxy permits local testing without loosening
  // the production CORS allowlist. Production browsers call Cloud Run directly.
  const base = process.env.NODE_ENV === "development" && typeof window !== "undefined"
    ? `${window.location.origin}/api/backend` : API_BASE_URL;
  const url = new URL(`${base}${options.path}`);
  for (const [key,value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key,String(value));
  }
  return url.toString();
}

/** No automatic retries: callers retain a logical operation's idempotency key. */
export async function apiRequest<TData = unknown>(options: ApiRequestOptions): Promise<ApiServiceResult<TData>> {
  const endpoint = `${options.method} ${options.path}`;
  const failure = (status: number, error: string, uncertain = false): ApiServiceResult<TData> =>
    ({ok:false,status,data:null,error,uncertain,awaitingBackendIntegration:false,endpoint});
  try {
    const accessToken = await getSupabaseAccessToken();
    if (!accessToken) return failure(401,"Your session has expired. Please sign in again.");
    const headers = new Headers({Authorization:`Bearer ${accessToken}`});
    if (options.idempotencyKey) headers.set("Idempotency-Key",options.idempotencyKey);
    let body: BodyInit | undefined;
    if (options.isMultipart && options.body instanceof FormData) body=options.body;
    else if (options.body !== undefined) {headers.set("Content-Type","application/json");body=JSON.stringify(options.body);}
    const response = await fetch(buildUrl(options),{method:options.method,headers,body,signal:options.signal,cache:"no-store"});
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.success) {
      const uncertain = options.method !== "GET" && response.status>=500;
      return failure(response.status,response.status===401 ? "Your session is no longer valid. Please sign in again." :
        (payload?.message || `Request failed (${response.status}).`)+(uncertain ? " The outcome may be uncertain. Retry the same request; do not create a duplicate transaction." : ""),uncertain);
    }
    return {ok:true,status:response.status,data:payload as TData,error:null,awaitingBackendIntegration:false,endpoint};
  } catch {
    return failure(0,"Connection interrupted. Retry the same request with its original retry key; check recent activity before submitting it again.",options.method!=="GET");
  }
}

export function unwrap<T>(result: ApiServiceResult<ApiEnvelope<T>>): T {
  if (!result.ok || !result.data) throw new Error(result.error || "Unable to load shop records.");
  return result.data.data;
}
export function notifyDataChanged() {if (typeof window!=="undefined") window.dispatchEvent(new Event("smartshop:data-changed"));}
