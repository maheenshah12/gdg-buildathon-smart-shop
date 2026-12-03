"use client";

import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { LOCALE_CONFIGS } from "@/lib/i18n/dictionaries";
import type { AppLocale } from "@/lib/i18n/types";

const LOCALE_ORDER: AppLocale[] = ["en", "ur-Latn", "ur"];

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label={t.app.languageLabel}
    >
      {!compact ? (
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground me-1">
          <Languages className="h-3.5 w-3.5 text-primary" />
          <span>{t.app.languageLabel}:</span>
        </span>
      ) : null}
      {LOCALE_ORDER.map((code) => (
        <Button
          key={code}
          type="button"
          size="sm"
          variant={locale === code ? "default" : "outline"}
          onClick={() => setLocale(code)}
          className="h-8 px-2.5 text-xs"
        >
          {LOCALE_CONFIGS[code].nativeLabel}
        </Button>
      ))}
    </div>
  );
}
