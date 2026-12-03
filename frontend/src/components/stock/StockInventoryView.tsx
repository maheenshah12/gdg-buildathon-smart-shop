"use client";

import { loadStock } from "@/lib/adapters/liveAdapters";
import { useBackendData } from "@/lib/use-backend-data";
import { BackendState } from "@/components/shared/BackendState";


import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Package,
  PackageX,
  Search,
} from "lucide-react";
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
import { formatKarachiDateTime, formatPkr } from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import type { StockItemViewModel } from "@/types/ui";

type StatusFilter = "all" | "attention" | "healthy";

export function StockInventoryView() {
  const { config, t, isRtl } = useI18n();
  const state=useBackendData(loadStock);
  const items=useMemo(()=>state.data ?? [],[state.data]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))),
    [items]
  );

  const summary = useMemo(() => {
    const lowCount = items.filter((item) => item.status === "low").length;
    const outCount = items.filter((item) => item.status === "out").length;
    return {
      totalCount: items.length,
      lowCount,
      outCount,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (statusFilter === "attention" && item.status === "healthy") {
        return false;
      }
      if (statusFilter === "healthy" && item.status !== "healthy") {
        return false;
      }
      if (!query) return true;
      return (
        item.itemName.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) || (item.aliases ?? []).some(alias=>alias.toLowerCase().includes(query))
      );
    });
  }, [items, searchQuery, selectedCategory, statusFilter]);

  const renderStatusBadge = (status: StockItemViewModel["status"]) => {
    if (status === "out") {
      return <Badge variant="destructive">{t.stock.statusOut}</Badge>;
    }
    if (status === "low") {
      return <Badge variant="amber">{t.stock.statusLow}</Badge>;
    }
    return <Badge variant="emerald">{t.stock.statusHealthy}</Badge>;
  };

  if (!state.data) return <BackendState loading={state.loading} error={state.error} onRetry={state.reload} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t.stock.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t.stock.subtitle}
          </p>
        </div>
        <Badge variant="emerald" className="w-fit gap-1.5 px-3 py-1">
          <Package className="h-3.5 w-3.5" />
          <span>Recorded inventory</span>
        </Badge>
      </div>

      {/* KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.stock.totalItemsCard}
            </CardDescription>
            <Package className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold" dir="ltr">
              {summary.totalCount}
            </span>
            <Badge variant="amber" className="text-[10px]">
              {t.home.demoTag}
            </Badge>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.stock.lowStockCard}
            </CardDescription>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold text-amber-900" dir="ltr">
              {summary.lowCount}
            </span>
            <Badge variant="amber" className="text-[10px]">
              {t.home.demoTag}
            </Badge>
          </CardContent>
        </Card>

        <Card className="border-red-200/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide">
              {t.stock.outOfStockCard}
            </CardDescription>
            <PackageX className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <span className="text-2xl font-bold text-destructive" dir="ltr">
              {summary.outCount}
            </span>
            <Link
              href="/reorder"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>{t.nav.reorder}</span>
              <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Search & Filter Controls */}
      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.stock.searchPlaceholder}
              className="ps-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={selectedCategory === "all" ? "default" : "outline"}
              onClick={() => setSelectedCategory("all")}
            >
              {t.stock.allCategories}
            </Button>
            {categories.map((category) => (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={selectedCategory === category ? "default" : "outline"}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "all" ? "secondary" : "ghost"}
              onClick={() => setStatusFilter("all")}
            >
              {t.stock.allStatuses}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "attention" ? "secondary" : "ghost"}
              onClick={() => setStatusFilter("attention")}
            >
              {t.stock.statusLow} / {t.stock.statusOut}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "healthy" ? "secondary" : "ghost"}
              onClick={() => setStatusFilter("healthy")}
            >
              {t.stock.statusHealthy}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Inventory List */}
      {filteredItems.length === 0 ? (
        <EmptyState
          title={t.stock.emptySearchTitle}
          description={t.stock.emptySearchDesc}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("all");
                setStatusFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-lg">{t.nav.stock}</CardTitle>
              <CardDescription>
                Showing {filteredItems.length} of {items.length} recorded
                items
              </CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </CardHeader>

          <CardContent>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="py-3 pe-3 text-start">Item</th>
                    <th className="px-3 py-3 text-start">Category</th>
                    <th className="px-3 py-3 text-start">Quantity</th>
                    <th className="px-3 py-3 text-start">
                      {t.stock.thresholdLabel}
                    </th>
                    <th className="px-3 py-3 text-start">Status</th>
                    <th className="py-3 ps-3 text-start">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/80">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-secondary/25">
                      <td className="py-3.5 pe-3 font-medium text-foreground">
                        {item.itemName}<span className="block text-xs font-normal text-muted-foreground">{formatPkr(item.sellingPricePkr)} / {item.unit}</span>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge variant="secondary">{item.category}</Badge>
                      </td>
                      <td className="px-3 py-3.5 font-semibold" dir="ltr">
                        {item.quantityOnHand} {item.unit}
                      </td>
                      <td
                        className="px-3 py-3.5 text-muted-foreground"
                        dir="ltr"
                      >
                        {item.reorderThreshold} {item.unit}
                      </td>
                      <td className="px-3 py-3.5">
                        {renderStatusBadge(item.status)}
                      </td>
                      <td className="py-3.5 ps-3 text-xs text-muted-foreground">
                        {formatKarachiDateTime(
                          item.lastUpdatedUtc,
                          config.intlLocale
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="space-y-2.5 rounded-xl border border-border bg-secondary/25 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">
                        {item.itemName}<span className="block text-xs font-normal text-muted-foreground">{formatPkr(item.sellingPricePkr)} / {item.unit}</span>
                      </p>
                      <Badge variant="secondary" className="mt-1 text-[11px]">
                        {item.category}
                      </Badge>
                    </div>
                    {renderStatusBadge(item.status)}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-xs">
                    <span className="font-semibold text-foreground" dir="ltr">
                      {item.quantityOnHand} {item.unit}
                    </span>
                    <span className="text-muted-foreground" dir="ltr">
                      {t.stock.thresholdLabel}: {item.reorderThreshold}{" "}
                      {item.unit}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
