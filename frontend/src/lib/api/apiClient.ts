import { getSupabaseAccessToken } from "@/lib/supabase/client";
import type { ApiServiceResult } from "@/types/api";

/**
 * Canonical base URL without any extra API prefix (e.g. http://localhost:8000).
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:8000"
).replace(/\/+$/, "");

/**
 * TODO(API_CONTRACT): Flip to `true` after `backend/API_CONTRACT.md` is finalized
 * and the FastAPI backend is ready for live integration.
 */
export const BACKEND_INTEGRATION_ENABLED = false;

export interface ApiRequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: `/${string}`;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  isMultipart?: boolean;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Shared HTTP client for SmartShop backend endpoints.
 * Automatically attaches `Authorization: Bearer <supabase_access_token>` when enabled.
 */
export async function apiRequest<TData = unknown>(
  options: ApiRequestOptions
): Promise<ApiServiceResult<TData>> {
  const endpointLabel = `${options.method} ${options.path}`;

  if (!BACKEND_INTEGRATION_ENABLED) {
    return {
      ok: false,
      status: 503,
      data: null,
      error:
        "Backend integration is not enabled yet. Awaiting backend/API_CONTRACT.md.",
      awaitingBackendIntegration: true,
      endpoint: endpointLabel,
    };
  }

  const accessToken = await getSupabaseAccessToken();
  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      data: null,
      error: "Authentication required. Missing Supabase access token.",
      awaitingBackendIntegration: false,
      endpoint: endpointLabel,
    };
  }

  const headers = new Headers({
    Authorization: `Bearer ${accessToken}`,
  });

  let requestBody: BodyInit | undefined;
  if (options.isMultipart && options.body instanceof FormData) {
    requestBody = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    requestBody = JSON.stringify(options.body);
  }

  const response = await fetch(buildUrl(options.path, options.query), {
    method: options.method,
    headers,
    body: requestBody,
    signal: options.signal,
  });

  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    parsedBody = await response.json().catch(() => null);
  } else {
    parsedBody = await response.text().catch(() => null);
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data: null,
      error:
        typeof parsedBody === "string" && parsedBody
          ? parsedBody
          : `Request failed with status ${response.status}`,
      awaitingBackendIntegration: false,
      endpoint: endpointLabel,
    };
  }

  return {
    ok: true,
    status: response.status,
    data: parsedBody as TData,
    error: null,
    awaitingBackendIntegration: false,
    endpoint: endpointLabel,
  };
}
