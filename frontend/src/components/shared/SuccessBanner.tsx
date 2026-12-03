"use client";

import { CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useI18n } from "@/lib/i18n/context";

interface SuccessBannerProps {
  title?: string;
  message: string;
}

export function SuccessBanner({ title, message }: SuccessBannerProps) {
  const { t } = useI18n();

  return (
    <Alert variant="emerald">
      <CheckCircle2 className="h-4 w-4" />
      <AlertTitle>{title ?? t.states.successTitle}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}
