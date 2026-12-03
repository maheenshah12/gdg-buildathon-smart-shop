"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calendar,
  Camera,
  FileSpreadsheet,
  Mic,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { AwaitingBackendNotice } from "@/components/shared/AwaitingBackendNotice";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getHomeOverviewDemoAdapter,
  getReorderDemoAdapter,
} from "@/lib/adapters/previewAdapters";
import {
  formatKarachiDate,
  formatKarachiDateTime,
  formatPkr,
} from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/supabase/auth-context";

export function HomeOverview() {
  const { config, t, isRtl } = useI18n();
  const { user } = useAuth();

  // TODO(API_CONTRACT): Replace demo adapters with live GET /sales, GET /stock,
  // GET /reorder, and pending bill drafts once backend/API_CONTRACT.md is finalized.
  const overviewEnvelope = getHomeOverviewDemoAdapter();
  const reorderEnvelope = getReorderDemoAdapter();
  const overview = overviewEnvelope.data;
  const reorderItems = reorderEnvelope.data;

  const shopNameFromMeta =
    typeof user?.user_metadata?.shop_name === "string"
      ? user.user_metadata.shop_name
      : null;
  const greetingName = shopNameFromMeta ?? user?.email ?? "Shopkeeper";
  const todayKarachiLabel = formatKarachiDate(new Date(), config.intlLocale);

  const quickActions = [
    {
      href: "/assistant",
      title: t.actions.recordSaleVoice,
      description: t.home.quickActionVoiceDesc,
      icon: Mic,
      accentClass: "bg-primary text-primary-foreground",
    },
    {
      href: "/bills",
      title: t.actions.scanSupplierBill,
      description: t.home.quickActionBillDesc,
      icon: Camera,
      accentClass: "bg-emerald-100 text-emerald-800",
    },
    {
      href: "/stock",
      title: t.nav.stock,
      description: t.home.quickActionStockDesc,
      icon: Package,
      accentClass: "bg-secondary text-foreground",
    },
  ];

  const getActivityIcon = (type: "sale" | "bill" | "stock") => {
    if (type === "sale") return ShoppingBag;
    if (type === "bill") return FileSpreadsheet;
    return Package;
  };

  return (
    <div className="space-y-6">
      {/* Welcome Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/70 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald" className="gap-1">
                <Calendar className="h-3 w-3" />
                <span>{todayKarachiLabel}</span>
              </Badge>
              <Badge variant="amber">{t.home.demoTag}</Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t.home.welcomePrefix}, {greetingName}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t.home.welcomeSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/assistant"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              <Mic className="h-4 w-4" />
              <span>{t.actions.recordSaleVoice}</span>
            </Link>
            <Link
              href="/bills"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground shadow-2xs transition-colors hover:bg-secondary"
            >
              <Camera className="h-4 w-4 text-primary" />
              <span>{t.actions.scanSupplierBill}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Summary Cards */}
      <section aria-label="Shop summary metrics" className="grid gap-4 sm:grid-cols-3">
        <Card className="transition-shadow hover:shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t.home.todaySalesLabel}
            </CardDescription>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
              <Banknote className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold tracking-tight text-foreground" dir="ltr">
              {formatPkr(overview.todaySalesPkr, { locale: config.intlLocale })}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <Badge variant="amber" className="text-[10px]">
                {t.home.demoTag} · {overview.todayTransactionsCount} txns
              </Badge>
              <Link
                href="/sales"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <span>{t.home.viewAllSales}</span>
                <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t.home.totalStockLabel}
            </CardDescription>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground">
              <Package className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold tracking-tight text-foreground" dir="ltr">
              {overview.totalStockItemsCount}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <Badge variant="amber" className="text-[10px]">
                {t.home.demoTag}
              </Badge>
              <Link
                href="/stock"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <span>{t.home.viewStock}</span>
                <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-200/80 transition-shadow hover:shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t.home.lowStockLabel}
            </CardDescription>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-bold tracking-tight text-amber-900" dir="ltr">
              {overview.lowStockItemsCount}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <Badge variant="amber" className="text-[10px]">
                {t.home.demoTag}
              </Badge>
              <Link
                href="/reorder"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <span>{t.actions.viewReorder}</span>
                <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {t.home.quickActionsTitle}
          </h2>
          <Badge variant="outline" className="gap-1 text-[11px]">
            <Sparkles className="h-3 w-3 text-primary" />
            <span>{t.app.tagline}</span>
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex min-h-24 items-start gap-3.5 rounded-xl border border-border bg-card p-4 shadow-2xs transition-all hover:border-emerald-300 hover:shadow-sm"
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${action.accentClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground group-hover:text-primary">
                    {action.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {action.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Business Activities + Alerts & Reorder Reminders */}
      <section className="grid gap-5 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{t.home.recentActivityTitle}</CardTitle>
              <CardDescription className="mt-1">
                {t.home.recentActivitySubtitle}
              </CardDescription>
            </div>
            <Badge variant="amber" className="shrink-0">
              {t.home.demoTag}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.recentActivity.map((item) => {
              const Icon = getActivityIcon(item.type);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-secondary/30 p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-2xs">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.summary}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatKarachiDateTime(
                          item.recordedAtUtc,
                          config.intlLocale
                        )}
                      </p>
                    </div>
                  </div>
                  {item.amountPkr !== null ? (
                    <span
                      className="shrink-0 text-sm font-semibold text-foreground"
                      dir="ltr"
                    >
                      {formatPkr(item.amountPkr, { locale: config.intlLocale })}
                    </span>
                  ) : (
                    <Badge variant="amber" className="shrink-0">
                      Alert
                    </Badge>
                  )}
                </div>
              );
            })}

            <AwaitingBackendNotice
              endpoint="GET /sales · GET /stock"
              description="Live activity feed will replace these synthetic demo rows once backend/API_CONTRACT.md is finalized."
            />
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader>
            <CardTitle>{t.home.alertsAndReorderTitle}</CardTitle>
            <CardDescription>{t.disclaimers.billReviewRequired}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                  <FileSpreadsheet className="h-4 w-4 text-amber-700" />
                  <span>{t.home.pendingBillAlertTitle}</span>
                </div>
                <Badge variant="amber" dir="ltr">
                  {overview.pendingBillReviewsCount}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-amber-900">
                {t.disclaimers.billReviewRequired}
              </p>
              <Link
                href="/bills"
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
              >
                <span>{t.home.reviewBills}</span>
                <ArrowRight className={`h-3 w-3 ${isRtl ? "rotate-180" : ""}`} />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <RefreshCw className="h-3.5 w-3.5 text-primary" />
                  <span>{t.home.reorderReminderTitle}</span>
                </h3>
                <Badge variant="amber" className="text-[10px]">
                  {t.home.demoTag}
                </Badge>
              </div>

              {reorderItems.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.itemName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Stock: {item.currentStock} {item.unit} · Suggest:{" "}
                      {item.suggestedOrderQty} {item.unit}
                    </p>
                  </div>
                  <Badge
                    variant={item.currentStock === 0 ? "destructive" : "amber"}
                    className="shrink-0"
                  >
                    {item.currentStock === 0 ? "Out" : "Low"}
                  </Badge>
                </div>
              ))}

              <Link
                href="/reorder"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary/50 px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
              >
                <RefreshCw className="h-4 w-4 text-primary" />
                <span>{t.actions.viewReorder}</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
