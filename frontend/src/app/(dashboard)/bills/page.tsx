"use client";

import { FileSpreadsheet } from "lucide-react";
import { BillReviewWorkspace } from "@/components/bills/BillReviewWorkspace";
import { BillUploadCard } from "@/components/bills/BillUploadCard";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";

export default function BillsPage() {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.bills.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.bills.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          <span>POST /bill</span>
        </Badge>
      </div>

      <BillUploadCard />
      <BillReviewWorkspace />
    </div>
  );
}
