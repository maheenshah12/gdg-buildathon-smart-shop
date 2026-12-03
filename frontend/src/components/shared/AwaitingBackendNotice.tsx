"use client";

import { PlugZap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";

interface AwaitingBackendNoticeProps {
  endpoint?: string;
  description?: string;
}

export function AwaitingBackendNotice({
  endpoint,
  description,
}: AwaitingBackendNoticeProps) {
  const { t } = useI18n();

  return (
    <Alert variant="default" className="bg-secondary/50">
      <PlugZap className="h-4 w-4 text-primary" />
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <AlertTitle className="flex flex-wrap items-center gap-2 text-sm">
            <span>{t.app.awaitingBackendBadge}</span>
            {endpoint ? (
              <Badge
                variant="outline"
                dir="ltr"
                className="max-w-full whitespace-normal break-words font-mono text-[11px]"
              >
                {endpoint}
              </Badge>
            ) : null}
          </AlertTitle>
          <AlertDescription>
            {description ??
              "This action is wired to a TODO placeholder in src/lib/api/ and will connect once backend/API_CONTRACT.md is finalized."}
          </AlertDescription>
        </div>
      </div>
    </Alert>
  );
}
