/** Verified public settings for the Render backend and its Supabase project. */
export const PRODUCTION_API_URL = "https://smart-shop-backend-2hx8.onrender.com";
export const PRODUCTION_SUPABASE_URL = "https://iydbuqrreozrgxlutnnr.supabase.co";
export const PRODUCTION_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xUptNzF_k-2Ri4nq201_aA_U-zjMTyv";

// Vercel builds must not inherit an obsolete backend or Supabase project.
// Explicit alternate settings remain available for local development.
const isProduction = process.env.NODE_ENV === "production";
const configuredBackend = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
export const PUBLIC_API_URL = isProduction
  ? PRODUCTION_API_URL
  : configuredBackend || PRODUCTION_API_URL;
const useProductionProject = isProduction || PUBLIC_API_URL === PRODUCTION_API_URL;
export const PUBLIC_SUPABASE_URL = useProductionProject
  ? PRODUCTION_SUPABASE_URL
  : process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || PRODUCTION_SUPABASE_URL;
export const PUBLIC_SUPABASE_PUBLISHABLE_KEY = useProductionProject
  ? PRODUCTION_SUPABASE_PUBLISHABLE_KEY
  : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || PRODUCTION_SUPABASE_PUBLISHABLE_KEY;
