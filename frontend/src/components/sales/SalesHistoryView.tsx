"use client";

import { loadSales } from "@/lib/adapters/liveAdapters";
import { useBackendData } from "@/lib/use-backend-data";
import { BackendState } from "@/components/shared/BackendState";


import { useMemo, useState } from "react";
import {
  Banknote,
  BarChart3,
  Calendar,
  Keyboard,
  Mic,
  PenLine,
  Receipt,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatKarachiDate,
  formatKarachiDateTime,
  formatPkr,
  getKarachiDateKey,
} from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import { useIsClient } from "@/lib/use-is-client";
import type { SaleRecordViewModel } from "@/types/ui";

export function SalesHistoryView() {
  const { config, t } = useI18n();
  const isClient = useIsClient();
  const state=useBackendData(loadSales);
  const salesData=state.data ?? {todayTotalPkr:"0",weekTotalPkr:"0",dailySeries:[],productBreakdown:[],recentSales:[]};

  const [selectedKarachiDate, setSelectedKarachiDate] = useState<string>("all");

  const availableDates = useMemo(() => {
    const keys = new Set<string>();
    for (const sale of salesData.recentSales) {
      const key = getKarachiDateKey(sale.recordedAtUtc);
      if (key) keys.add(key);
    }
    return Array.from(keys).sort().reverse();
  }, [salesData.recentSales]);

  const filteredSales = useMemo(() => {
    if (selectedKarachiDate === "all") return salesData.recentSales;
    return salesData.recentSales.filter(
      (sale) => getKarachiDateKey(sale.recordedAtUtc) === selectedKarachiDate
    );
  }, [salesData.recentSales, selectedKarachiDate]);

  const renderChannelBadge = (channel: SaleRecordViewModel["channel"]) => {
    if(channel==="synthetic")return <Badge variant="amber" className="text-[10px]">Synthetic demo</Badge>;
    if (channel === "voice") {
      return (
        <Badge variant="emerald" className="gap-1 text-[10px]">
          <Mic className="h-3 w-3" />
          <span>Voice</span>
        </Badge>
      );
    }
    if (channel === "text") {
      return (
        <Badge variant="secondary" className="gap-1 text-[10px]">
          <Keyboard className="h-3 w-3" />
          <span>Text</span>
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="gap-1 text-[10px]">
        <PenLine className="h-3 w-3" />
        <span>Manual</span>
      </Badge>
    );
  };

  if (!state.data) return <BackendState loading={state.loading} error={state.error} onRetry={state.reload} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.sales.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.sales.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <BarChart3 className="h-3.5 w-3.5" />
          <span>Recorded revenue</span>
        </Badge>
      </div>

      {/* Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.sales.todayRevenueLabel}
            </CardDescription>
            <Banknote className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold" dir="ltr">
              {formatPkr(salesData.todayTotalPkr, {
                locale: config.intlLocale,
              })}
            </span>
            <Badge variant="amber" className="text-[10px]">
              {t.home.demoTag}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.sales.weekRevenueLabel}
            </CardDescription>
            <BarChart3 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold" dir="ltr">
              {formatPkr(salesData.weekTotalPkr, { locale: config.intlLocale })}
            </span>
            <Badge variant="amber" className="text-[10px]">
              {t.home.demoTag}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.sales.transactionsCountLabel}
            </CardDescription>
            <Receipt className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold" dir="ltr">
              {filteredSales.length}
            </span>
            <Badge variant="outline" className="text-[10px]">
              {t.app.karachiTimeLabel}
            </Badge>
          </CardContent>
        </Card>
      </section>

      {/* Chart + Product Breakdown */}
      <section className="grid gap-5 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">{t.sales.chartTitle}</CardTitle>
              <CardDescription>{t.sales.chartSubtitle}</CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full min-w-0" dir="ltr">
              {isClient ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={salesData.dailySeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E7E2DA"
                    />
                    <XAxis
                      dataKey="dateLabel"
                      tick={{ fontSize: 12, fill: "#57534E" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#57534E" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value: number) =>
                        `${Math.round(value / 1000)}k`
                      }
                      width={40}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatPkr(Number(value ?? 0), {
                          locale: config.intlLocale,
                        }),
                        "Demo Sales",
                      ]}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E7E2DA",
                        backgroundColor: "#FFFFFF",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="totalPkr"
                      fill="#059669"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full animate-pulse rounded-xl bg-secondary/50" />
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">{t.sales.breakdownTitle}</CardTitle>
              <CardDescription>{t.sales.breakdownSubtitle}</CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {salesData.productBreakdown.map((prod) => (
              <div key={prod.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {prod.itemName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {prod.quantityLabel}
                    </p>
                  </div>
                  <div className="shrink-0 text-end" dir="ltr">
                    <p className="font-semibold text-foreground">
                      {formatPkr(prod.totalPkr, { locale: config.intlLocale })}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {prod.sharePercent}%
                    </p>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${prod.sharePercent}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Asia/Karachi Date Filter + Sales History */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">{t.sales.historyTitle}</CardTitle>
              <CardDescription>{t.sales.historySubtitle}</CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground me-1">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                <span>{t.sales.dateFilterLabel}:</span>
              </span>
              <Button
                type="button"
                size="sm"
                variant={selectedKarachiDate === "all" ? "default" : "outline"}
                onClick={() => setSelectedKarachiDate("all")}
              >
                {t.sales.allDatesOption}
              </Button>
              {availableDates.map((dateKey) => (
                <Button
                  key={dateKey}
                  type="button"
                  size="sm"
                  variant={
                    selectedKarachiDate === dateKey ? "default" : "outline"
                  }
                  onClick={() => setSelectedKarachiDate(dateKey)}
                  dir="ltr"
                >
                  {formatKarachiDate(`${dateKey}T12:00:00.000Z`, config.intlLocale)}
                </Button>
              ))}
            </div>

            <Input
              type="date"
              dir="ltr"
              aria-label={t.sales.dateFilterLabel}
              value={selectedKarachiDate === "all" ? "" : selectedKarachiDate}
              onChange={(e) =>
                setSelectedKarachiDate(e.target.value || "all")
              }
              className="h-9 w-full sm:w-44"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {filteredSales.length === 0 ? (
            <EmptyState
              title={t.sales.emptyDateTitle}
              description={t.sales.emptyDateDesc}
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedKarachiDate("all")}
                >
                  {t.sales.allDatesOption}
                </Button>
              }
            />
          ) : (
            filteredSales.map((sale) => (
              <div
                key={sale.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-secondary/25 p-3.5"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-foreground">
                      {sale.summary}
                    </p>
                    {renderChannelBadge(sale.channel)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatKarachiDateTime(
                      sale.recordedAtUtc,
                      config.intlLocale
                    )}
                  </p>
                </div>
                <span
                  className="text-base font-bold text-foreground"
                  dir="ltr"
                >
                  {formatPkr(sale.totalPkr, { locale: config.intlLocale })}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
