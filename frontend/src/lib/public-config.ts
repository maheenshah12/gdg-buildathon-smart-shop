/** Public configuration for the verified production backend/project pair. */
export const PRODUCTION_API_URL = "https://smart-shop-backend-658293569276.asia-south1.run.app";
export const PRODUCTION_SUPABASE_URL = "https://iydbuqrreozrgxlutnnr.supabase.co";
export const PRODUCTION_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xUptNzF_k-2Ri4nq201_aA_U-zjMTyv";
const configuredBackend=process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
const safeProductionOverride=configuredBackend?.startsWith("https://") && !/^https:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(configuredBackend);
export const PUBLIC_API_URL=(process.env.NODE_ENV==="production" && !safeProductionOverride) ? PRODUCTION_API_URL : configuredBackend || PRODUCTION_API_URL;
const productionBackend=PUBLIC_API_URL===PRODUCTION_API_URL;
// The existing Vercel build targets another Supabase project. Use this verified
// public pair for the default Cloud Run backend; alternate backends may override.
export const PUBLIC_SUPABASE_URL = productionBackend ? PRODUCTION_SUPABASE_URL :
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || PRODUCTION_SUPABASE_URL;
export const PUBLIC_SUPABASE_PUBLISHABLE_KEY = productionBackend ? PRODUCTION_SUPABASE_PUBLISHABLE_KEY :
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || PRODUCTION_SUPABASE_PUBLISHABLE_KEY;
