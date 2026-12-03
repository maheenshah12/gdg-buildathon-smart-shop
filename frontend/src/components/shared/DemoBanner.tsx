"use client";

import { useAuth } from "@/lib/supabase/auth-context";
import { useI18n } from "@/lib/i18n/context";

export function DemoBanner() {
  const { user } = useAuth();
  const { locale } = useI18n();
  if (!user?.user_metadata?.is_demo) return null;

  const notice = locale === "ur"
    ? "نمونہ دکان کے ریکارڈ صرف مثال کے لیے ہیں۔ آپ کے کیے گئے کام اسی دکان میں محفوظ ہوتے ہیں۔"
    : locale === "ur-Latn"
      ? "Demo dukaan ke records misaal ke liye hain. Aap ke kiye gaye kaam isi dukaan mein save hote hain."
      : "Demo shop with illustrative records. Actions are saved to this shop.";

  return (
    <p data-testid="demo-shop-banner" className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
      {notice}
    </p>
  );
}
