"use client";

import { loadReorder } from "@/lib/adapters/liveAdapters";
import { sumDecimal } from "@/lib/decimal";
import { useBackendData } from "@/lib/use-backend-data";
import { BackendState } from "@/components/shared/BackendState";


import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Info,
  PackageCheck,
  RefreshCw,
  Scale,
  Store,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatPkr } from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import type { ReorderItemViewModel } from "@/types/ui";

type UrgencyFilter = "all" | ReorderItemViewModel["urgency"];

export function ReorderAdviceView() {
  const { config, t, isRtl } = useI18n();
  const state=useBackendData(loadReorder);
  const items=useMemo(()=>state.data ?? [],[state.data]);

  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("all");

  const filteredItems = useMemo(() => {
    if (urgencyFilter === "all") return items;
    return items.filter((item) => item.urgency === urgencyFilter);
  }, [items, urgencyFilter]);

  const totalBudgetPkr = useMemo(()=>sumDecimal(filteredItems.map(item=>item.estimatedCostPkr)),[filteredItems]);
  const missingCosts=filteredItems.some(item=>item.estimatedCostPkr==null);

  const renderUrgencyBadge = (urgency: ReorderItemViewModel["urgency"]) => {
    if (urgency === "critical") {
      return <Badge variant="destructive">{t.reorder.urgencyCritical}</Badge>;
    }
    if (urgency === "soon") {
      return <Badge variant="amber">{t.reorder.urgencySoon}</Badge>;
    }
    return <Badge variant="emerald">{t.reorder.urgencyPlanned}</Badge>;
  };

  if (!state.data) return <BackendState loading={state.loading} error={state.error} onRetry={state.reload} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.reorder.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.reorder.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Stock-based advice</span>
        </Badge>
      </div>

      <Alert variant="amber">
        <Info className="h-4 w-4" />
        <AlertDescription className="text-xs font-medium">
          {t.reorder.historicalNotice}
        </AlertDescription>
      </Alert>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.reorder.estTotalBudgetLabel}
            </CardDescription>
            <Banknote className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold" dir="ltr">
              {formatPkr(totalBudgetPkr, { locale: config.intlLocale })}{missingCosts ? <span className="block text-xs font-normal text-muted-foreground">Known estimates only; some supplier prices are unavailable.</span> : null}
            </span>
            <Badge variant="amber" className="text-[10px]">
              {t.home.demoTag}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.nav.suppliers}
            </CardDescription>
            <Scale className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {t.disclaimers.historicalPrices}
            </p>
            <Link
              href="/suppliers"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>{t.nav.suppliers}</span>
              <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Urgency Filters */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={urgencyFilter === "all" ? "default" : "outline"}
          onClick={() => setUrgencyFilter("all")}
        >
          {t.reorder.allUrgencies}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={urgencyFilter === "critical" ? "default" : "outline"}
          onClick={() => setUrgencyFilter("critical")}
        >
          {t.reorder.urgencyCritical}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={urgencyFilter === "soon" ? "default" : "outline"}
          onClick={() => setUrgencyFilter("soon")}
        >
          {t.reorder.urgencySoon}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={urgencyFilter === "planned" ? "default" : "outline"}
          onClick={() => setUrgencyFilter("planned")}
        >
          {t.reorder.urgencyPlanned}
        </Button>
      </div>

      {/* Recommendations List */}
      {filteredItems.length === 0 ? (
        <EmptyState
          title={t.reorder.noSuggestionsTitle}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => setUrgencyFilter("all")}
            >
              {t.reorder.allUrgencies}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const estLineCostPkr =
              item.estimatedCostPkr;

            return (
              <Card
                key={item.id}
                className={
                  item.urgency === "critical" ? "border-red-200/80" : undefined
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">
                        {item.itemName}
                      </CardTitle>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="text-[11px]">
                          {item.category}
                        </Badge>
                        <Badge variant="amber" className="text-[10px]">
                          {t.home.demoTag}
                        </Badge>
                      </div>
                    </div>
                    {renderUrgencyBadge(item.urgency)}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3.5">
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-secondary/35 p-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">
                        {t.reorder.currentStockLabel}
                      </p>
                      <p className="mt-1 font-semibold text-foreground" dir="ltr">
                        {item.currentStock} {item.unit}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">
                        {t.reorder.suggestedQtyLabel}
                      </p>
                      <p className="mt-1 font-bold text-primary" dir="ltr">
                        +{item.suggestedOrderQty} {item.unit}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">
                        {t.reorder.estUnitCostLabel}
                      </p>
                      <p className="mt-1 font-semibold text-foreground" dir="ltr">
                        {formatPkr(item.estimatedUnitCostPkr, {
                          locale: config.intlLocale,
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 rounded-xl border border-border/80 bg-card p-3 text-xs">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold text-foreground">
                        {t.reorder.reasonLabel}
                      </p>
                      <p className="mt-0.5 leading-relaxed text-muted-foreground">
                        {item.reason}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Store className="h-3.5 w-3.5 text-primary" />
                      <span>{item.preferredSupplierLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-foreground" dir="ltr">
                      <PackageCheck className="h-3.5 w-3.5 text-primary" />
                      <span>
                        Est:{" "}
                        {formatPkr(estLineCostPkr, {
                          locale: config.intlLocale,
                        })}
                      </span>
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
