"use client";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/supabase/auth-context";
import { useI18n } from "@/lib/i18n/context";
export function DemoBanner() {
  const {user}=useAuth(); const {locale}=useI18n();
  if (!user?.user_metadata?.is_demo) return null;
  const title=locale==="ur"?"نمونہ دکان کے محفوظ ریکارڈ":locale==="ur-Latn"?"Demo dukaan ke mehfooz records":"Connected demo shop";
  return <Alert variant="amber" data-testid="demo-shop-banner" className="rounded-xl border-amber-300/80 bg-amber-50/95 shadow-xs">
    <AlertTriangle className="h-4 w-4"/><div><AlertTitle>{title}</AlertTitle>
    <AlertDescription>These saved records are synthetic test data. Commands perform real operations in this demo shop. Supplier prices are historical examples.</AlertDescription></div>
    <Badge variant="amber">Demo account</Badge>
  </Alert>;
}
