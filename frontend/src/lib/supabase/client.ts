import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { PUBLIC_SUPABASE_URL as supabaseUrl, PUBLIC_SUPABASE_PUBLISHABLE_KEY as supabasePublishableKey } from "@/lib/public-config";

let cachedClient: SupabaseClient | null = null;

/**
 * Checks whether the public Supabase environment variables are present.
 * Frontend uses ONLY the Supabase URL and publishable key.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * Returns a singleton browser Supabase client when configured, or null if env vars are missing.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return cachedClient;
}

/**
 * Reads the current Supabase access token for `Authorization: Bearer <token>` API headers.
 * Never fabricates a token when unauthenticated or unconfigured.
 */
export async function getSupabaseAccessToken(): Promise<string | null> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    return null;
  }

  const { data, error } = await client.auth.getSession();
  if (error) {
    return null;
  }

  if (data.session?.expires_at && data.session.expires_at <= Date.now()/1000+30) {
    const refreshed=await client.auth.refreshSession();
    return refreshed.error ? null : refreshed.data.session?.access_token ?? null;
  }
  return data.session?.access_token ?? null;
}
