"use client";

import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";

export function DemoBanner() {
  const { t } = useI18n();

  return (
    <Alert
      variant="amber"
      data-testid="demo-preview-banner"
      className="rounded-xl border-amber-300/80 bg-amber-50/95 shadow-xs"
    >
      <AlertTriangle className="h-4 w-4" />
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <AlertTitle className="text-sm">{t.app.demoBannerTitle}</AlertTitle>
          <AlertDescription>{t.app.demoBannerDescription}</AlertDescription>
        </div>
        <Badge
          variant="amber"
          className="w-fit shrink-0 border-amber-300 bg-amber-100 text-amber-900"
        >
          {t.app.awaitingBackendBadge}
        </Badge>
      </div>
    </Alert>
  );
}
