"use client";

import { loadSuppliers } from "@/lib/adapters/liveAdapters";
import { useBackendData } from "@/lib/use-backend-data";
import { BackendState } from "@/components/shared/BackendState";


import { useMemo, useState } from "react";
import { Award, Info, Scale } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { useIsClient } from "@/lib/use-is-client";

const SUPPLIER_COLORS = ["#059669", "#0284C7", "#D97706"];

export function SuppliersComparisonView() {
  const { config, t } = useI18n();
  const isClient = useIsClient();
  const state=useBackendData(loadSuppliers);
  const rows=useMemo(()=>state.data?.rows ?? [],[state.data]);

  const [selectedItem, setSelectedItem] = useState<string>("all");

  const productNames = useMemo(
    () => Array.from(new Set(rows.map((row) => row.itemName))),
    [rows]
  );

  const supplierNames = useMemo(
    () => Array.from(new Set(rows.map((row) => row.supplierName))),
    [rows]
  );

  const filteredRows = useMemo(() => {
    if (selectedItem === "all") return rows;
    return rows.filter((row) => row.itemName === selectedItem);
  }, [rows, selectedItem]);

  const chartData = useMemo(() => {
    const targetProducts =
      selectedItem === "all" ? productNames : [selectedItem];

    return targetProducts.map((product) => {
      const entry: Record<string, string | number> = {
        product,
      };
      for (const supplier of supplierNames) {
        const match = rows.find(
          (r) => r.itemName === product && r.supplierName === supplier
        );
        if (match) {
          entry[supplier] = Number(match.recordedAvgPricePkr); // Chart position only; displayed rates retain strings.
        }
      }
      return entry;
    });
  }, [productNames, rows, selectedItem, supplierNames]);

  if (!state.data) return <BackendState loading={state.loading} error={state.error} onRetry={state.reload} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.suppliers.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.suppliers.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <Scale className="h-3.5 w-3.5" />
          <span>Historical purchases</span>
        </Badge>
      </div>

      {/* Mandatory Historical Price Disclaimer */}
      <Alert variant="amber" data-testid="historical-price-disclaimer">
        <Info className="h-4 w-4" />
        <AlertTitle>{t.home.demoTag}</AlertTitle>
        <AlertDescription className="font-medium">
          {t.disclaimers.historicalPrices} {state.data?.limitation} {state.data?.bestSupplier ? `Common-basket historical supplier: ${state.data.bestSupplier}; observed savings ${formatPkr(state.data.savings)}.` : "No overall winner without a common basket."}
        </AlertDescription>
      </Alert>

      {/* Product Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground me-1">
          {t.suppliers.itemFilterLabel}:
        </span>
        <Button
          type="button"
          size="sm"
          variant={selectedItem === "all" ? "default" : "outline"}
          onClick={() => setSelectedItem("all")}
        >
          {t.suppliers.allItemsOption}
        </Button>
        {productNames.map((name) => (
          <Button
            key={name}
            type="button"
            size="sm"
            variant={selectedItem === name ? "default" : "outline"}
            onClick={() => setSelectedItem(name)}
          >
            {name}
          </Button>
        ))}
      </div>

      {/* Price Comparison Chart */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg">{t.suppliers.chartTitle}</CardTitle>
            <CardDescription>{t.suppliers.chartSubtitle}</CardDescription>
          </div>
          <Badge variant="amber">{t.home.demoTag}</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full min-w-0" dir="ltr">
            {isClient ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E7E2DA"
                  />
                  <XAxis
                    dataKey="product"
                    tick={{ fontSize: 12, fill: "#57534E" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#57534E" }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(val: number) => `Rs ${val}`}
                  />
                  <Tooltip
                    formatter={(value) =>
                      formatPkr(Number(value ?? 0), {
                        locale: config.intlLocale,
                      })
                    }
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E7E2DA",
                      backgroundColor: "#FFFFFF",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {supplierNames.map((supplier, idx) => (
                    <Bar
                      key={supplier}
                      dataKey={supplier}
                      fill={SUPPLIER_COLORS[idx % SUPPLIER_COLORS.length]}
                      radius={[6, 6, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-secondary/50" />
            )}
          </div>
        </CardContent>
      </Card>

      {/* Comparison Table & Mobile Cards */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-lg">{t.suppliers.tableTitle}</CardTitle>
            <CardDescription>{t.suppliers.tableSubtitle}</CardDescription>
          </div>
          <Badge variant="amber">{t.home.demoTag}</Badge>
        </CardHeader>

        <CardContent>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="py-3 pe-3 text-start">Product</th>
                  <th className="px-3 py-3 text-start">Supplier</th>
                  <th className="px-3 py-3 text-start">
                    {t.suppliers.recordedRateLabel}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {t.suppliers.monthLabel}
                  </th>
                  <th className="py-3 ps-3 text-start">Highlight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isLowestRecorded ? "bg-accent/35" : undefined
                    }
                  >
                    <td className="py-3.5 pe-3 font-medium text-foreground">
                      {row.itemName}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({row.unit})
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-foreground">
                      {row.supplierName}
                    </td>
                    <td className="px-3 py-3.5 font-bold text-foreground" dir="ltr">
                      {formatPkr(row.recordedAvgPricePkr, {
                        locale: config.intlLocale,
                      })}
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground" dir="ltr">
                      {row.monthLabel}
                    </td>
                    <td className="py-3.5 ps-3">
                      {row.isLowestRecorded ? (
                        <Badge variant="emerald" className="gap-1">
                          <Award className="h-3 w-3" />
                          <span>{t.suppliers.bestHistoricalBadge}</span>
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredRows.map((row) => (
              <div
                key={row.id}
                className={`space-y-2 rounded-xl border p-4 ${
                  row.isLowestRecorded
                    ? "border-emerald-200 bg-accent/35"
                    : "border-border bg-secondary/25"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {row.itemName} ({row.unit})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.supplierName}
                    </p>
                  </div>
                  <span
                    className="shrink-0 text-base font-bold text-foreground"
                    dir="ltr"
                  >
                    {formatPkr(row.recordedAvgPricePkr, {
                      locale: config.intlLocale,
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs">
                  <span className="text-muted-foreground" dir="ltr">
                    {row.monthLabel}
                  </span>
                  {row.isLowestRecorded ? (
                    <Badge variant="emerald" className="gap-1 text-[10px]">
                      <Award className="h-3 w-3" />
                      <span>{t.suppliers.bestHistoricalBadge}</span>
                    </Badge>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
