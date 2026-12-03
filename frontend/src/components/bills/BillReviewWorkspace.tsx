"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Minus,
  PackageMinus,
  Plus,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { AwaitingBackendNotice } from "@/components/shared/AwaitingBackendNotice";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getBillDraftDemoAdapter } from "@/lib/adapters/previewAdapters";
import { formatPkr } from "@/lib/formatters";
import { useI18n } from "@/lib/i18n/context";
import type {
  BillDraftLineItemViewModel,
  BillDraftViewModel,
} from "@/types/ui";
import {
  calculateDraftTotals,
  computeItemFlags,
  deriveBillWarnings,
  type BillWarningKind,
} from "./bill-warnings";

function cloneDraft(source: BillDraftViewModel): BillDraftViewModel {
  return {
    ...source,
    items: source.items.map((item) => ({ ...item })),
  };
}

function getWarningIcon(kind: BillWarningKind) {
  switch (kind) {
    case "price-increase":
      return TrendingUp;
    case "short-delivery":
      return PackageMinus;
    case "total-mismatch":
      return Calculator;
    case "uncertain-item":
      return HelpCircle;
  }
}

export function BillReviewWorkspace() {
  const { locale, config, t } = useI18n();
  const demoEnvelope = useMemo(() => getBillDraftDemoAdapter(), []);

  const [draft, setDraft] = useState<BillDraftViewModel>(() =>
    cloneDraft(demoEnvelope.data)
  );
  const [physicallyVerified, setPhysicallyVerified] = useState(false);

  const totals = useMemo(() => calculateDraftTotals(draft), [draft]);
  const warnings = useMemo(
    () => deriveBillWarnings(draft, locale, config.intlLocale),
    [config.intlLocale, draft, locale]
  );

  const handleResetDemo = () => {
    setDraft(cloneDraft(demoEnvelope.data));
    setPhysicallyVerified(false);
  };

  const updateItem = (
    itemId: string,
    updater: (prev: BillDraftLineItemViewModel) => BillDraftLineItemViewModel
  ) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? updater(item) : item)),
    }));
  };

  const renderStatusBadges = (item: BillDraftLineItemViewModel) => {
    const flags = computeItemFlags(item);
    return (
      <div className="flex flex-wrap gap-1.5">
        {flags.hasPriceIncrease ? (
          <Badge variant="amber" className="text-[10px]">
            +{formatPkr(flags.priceDeltaPkr, { locale: config.intlLocale })} Rate
          </Badge>
        ) : null}
        {flags.hasShortDelivery ? (
          <Badge variant="destructive" className="text-[10px]">
            -{flags.qtyShortfall} {item.unit} Short
          </Badge>
        ) : null}
        {flags.qtyOverage > 0 ? (
          <Badge variant="amber" className="text-[10px]">
            +{flags.qtyOverage} {item.unit} Extra
          </Badge>
        ) : null}
        {flags.isUncertain ? (
          <Badge variant="amber" className="text-[10px]">
            Uncertain
          </Badge>
        ) : null}
        {!flags.hasPriceIncrease &&
        !flags.hasQtyDiscrepancy &&
        !flags.isUncertain ? (
          <Badge variant="emerald" className="text-[10px]">
            Verified Match
          </Badge>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Synthetic Demo Warning */}
      <Alert variant="amber">
        <ShieldAlert className="h-4 w-4" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <AlertTitle className="flex flex-wrap items-center gap-2">
              <span>{t.bills.syntheticDraftTitle}</span>
              <Badge variant="amber">{t.home.demoTag}</Badge>
            </AlertTitle>
            <AlertDescription>{t.bills.notRealAiNotice}</AlertDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleResetDemo}
            className="w-fit shrink-0 border-amber-300 bg-white text-amber-950 hover:bg-amber-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.bills.resetDemoDraft}</span>
          </Button>
        </div>
      </Alert>

      {/* Bill Header Review Fields + Totals Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">
                {t.bills.syntheticDraftTitle}
              </CardTitle>
              <CardDescription className="mt-1">
                {t.bills.syntheticDraftSubtitle}
              </CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="bill-supplier-name">
                {t.bills.supplierNameLabel}
              </Label>
              <Input
                id="bill-supplier-name"
                value={draft.supplierName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, supplierName: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bill-date-input">{t.bills.billDateLabel}</Label>
              <Input
                id="bill-date-input"
                type="date"
                dir="ltr"
                value={draft.billDateInput}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, billDateInput: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bill-printed-total">
                {t.bills.printedTotalLabel}
              </Label>
              <Input
                id="bill-printed-total"
                type="number"
                min={0}
                dir="ltr"
                value={draft.printedInvoiceTotalPkr}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    printedInvoiceTotalPkr: Number.isNaN(next)
                      ? 0
                      : Math.max(0, next),
                  }));
                }}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-secondary/35 p-3.5">
              <p className="text-xs text-muted-foreground">
                {t.bills.printedTotalLabel}
              </p>
              <p className="mt-1 text-lg font-bold text-foreground" dir="ltr">
                {formatPkr(draft.printedInvoiceTotalPkr, {
                  locale: config.intlLocale,
                })}
              </p>
            </div>

            <div
              className={`rounded-xl border p-3.5 ${
                totals.hasTotalMismatch
                  ? "border-red-200 bg-red-50/70"
                  : "border-emerald-200 bg-accent/60"
              }`}
            >
              <p className="text-xs text-muted-foreground">
                {t.bills.calculatedTotalLabel}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="text-lg font-bold text-foreground" dir="ltr">
                  {formatPkr(totals.calculatedBilledTotalPkr, {
                    locale: config.intlLocale,
                  })}
                </p>
                {totals.hasTotalMismatch ? (
                  <Badge variant="destructive" dir="ltr" className="text-[10px]">
                    Diff:{" "}
                    {formatPkr(Math.abs(totals.totalDifferencePkr), {
                      locale: config.intlLocale,
                    })}
                  </Badge>
                ) : (
                  <Badge variant="emerald" className="text-[10px]">
                    Matched
                  </Badge>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-secondary/35 p-3.5">
              <p className="text-xs text-muted-foreground">
                {t.bills.receivedValueLabel}
              </p>
              <p className="mt-1 text-lg font-bold text-primary" dir="ltr">
                {formatPkr(totals.calculatedReceivedValuePkr, {
                  locale: config.intlLocale,
                })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Warning System */}
      <Card className={warnings.length > 0 ? "border-amber-200" : undefined}>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertTriangle
                  className={`h-5 w-5 ${
                    warnings.length > 0 ? "text-amber-600" : "text-primary"
                  }`}
                />
                <span>{t.bills.warningsTitle}</span>
              </CardTitle>
              <CardDescription className="mt-1">
                {t.bills.warningsSubtitle}
              </CardDescription>
            </div>
            <Badge
              variant={warnings.length > 0 ? "amber" : "emerald"}
              dir="ltr"
            >
              {warnings.length}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {warnings.length === 0 ? (
            <Alert variant="emerald">
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>{t.bills.noWarningsText}</AlertDescription>
            </Alert>
          ) : (
            warnings.map((warning) => {
              const Icon = getWarningIcon(warning.kind);
              return (
                <Alert key={warning.id} variant={warning.severity}>
                  <Icon className="h-4 w-4" />
                  <AlertTitle>{warning.title}</AlertTitle>
                  <AlertDescription>{warning.explanation}</AlertDescription>
                </Alert>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Extracted Items + Delivery Verification */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-lg">{t.bills.itemsTitle}</CardTitle>
              <CardDescription className="mt-1">
                {t.bills.itemsSubtitle}
              </CardDescription>
            </div>
            <Badge variant="amber">{t.home.demoTag}</Badge>
          </div>
        </CardHeader>

        <CardContent>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="py-3 pe-3 text-start">{t.bills.colItem}</th>
                  <th className="px-2 py-3 text-start">
                    {t.bills.colBilledQty}
                  </th>
                  <th className="px-2 py-3 text-start">
                    {t.bills.colReceivedQty}
                  </th>
                  <th className="px-2 py-3 text-start">
                    {t.bills.colUnitPrice}
                  </th>
                  <th className="px-2 py-3 text-start">
                    {t.bills.colLineTotal}
                  </th>
                  <th className="py-3 ps-2 text-start">{t.bills.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {draft.items.map((item) => {
                  const flags = computeItemFlags(item);
                  return (
                    <tr
                      key={item.id}
                      className={
                        flags.hasShortDelivery
                          ? "bg-red-50/35"
                          : flags.isUncertain || flags.hasPriceIncrease
                            ? "bg-amber-50/35"
                            : undefined
                      }
                    >
                      <td className="min-w-48 py-3.5 pe-3 align-top">
                        <Input
                          aria-label={`${t.bills.colItem} ${item.itemName}`}
                          value={item.itemName}
                          onChange={(e) =>
                            updateItem(item.id, (prev) => ({
                              ...prev,
                              itemName: e.target.value,
                            }))
                          }
                          className="h-10"
                        />
                        {flags.isUncertain ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                isUncertain: false,
                              }))
                            }
                            className="mt-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
                          >
                            Mark item name verified
                          </button>
                        ) : null}
                      </td>

                      <td className="w-32 px-2 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <Input
                            aria-label={`${t.bills.colBilledQty} ${item.itemName}`}
                            type="number"
                            min={0}
                            dir="ltr"
                            value={item.billedQty}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                billedQty: Number.isNaN(val)
                                  ? 0
                                  : Math.max(0, val),
                              }));
                            }}
                            className="h-10 w-20"
                          />
                          <span className="text-xs text-muted-foreground">
                            {item.unit}
                          </span>
                        </div>
                      </td>

                      <td className="w-44 px-2 py-3.5 align-top">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={`Decrease received quantity for ${item.itemName}`}
                            onClick={() =>
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                receivedQty: Math.max(0, prev.receivedQty - 1),
                              }))
                            }
                            className="h-10 w-9 shrink-0"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Input
                            aria-label={`${t.bills.colReceivedQty} ${item.itemName}`}
                            type="number"
                            min={0}
                            dir="ltr"
                            value={item.receivedQty}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                receivedQty: Number.isNaN(val)
                                  ? 0
                                  : Math.max(0, val),
                              }));
                            }}
                            className={`h-10 w-16 text-center font-semibold ${
                              flags.hasQtyDiscrepancy
                                ? "border-red-300 bg-red-50 text-red-900"
                                : "border-emerald-300 bg-accent/40 text-emerald-950"
                            }`}
                          />
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={`Increase received quantity for ${item.itemName}`}
                            onClick={() =>
                              updateItem(item.id, (prev) => ({
                                ...prev,
                                receivedQty: prev.receivedQty + 1,
                              }))
                            }
                            className="h-10 w-9 shrink-0"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>

                      <td className="w-32 px-2 py-3.5 align-top">
                        <Input
                          aria-label={`${t.bills.colUnitPrice} ${item.itemName}`}
                          type="number"
                          min={0}
                          dir="ltr"
                          value={item.billedUnitPricePkr}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            updateItem(item.id, (prev) => ({
                              ...prev,
                              billedUnitPricePkr: Number.isNaN(val)
                                ? 0
                                : Math.max(0, val),
                            }));
                          }}
                          className="h-10 w-24"
                        />
                        {item.previousRecordedPricePkr !== null ? (
                          <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
                            Last:{" "}
                            {formatPkr(item.previousRecordedPricePkr, {
                              locale: config.intlLocale,
                            })}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-2 py-4 align-top font-semibold text-foreground" dir="ltr">
                        {formatPkr(flags.lineBilledTotalPkr, {
                          locale: config.intlLocale,
                        })}
                      </td>

                      <td className="py-3.5 ps-2 align-top">
                        {renderStatusBadges(item)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="space-y-3 md:hidden">
            {draft.items.map((item) => {
              const flags = computeItemFlags(item);
              return (
                <div
                  key={item.id}
                  className={`space-y-3 rounded-2xl border p-4 ${
                    flags.hasShortDelivery
                      ? "border-red-200 bg-red-50/35"
                      : flags.isUncertain || flags.hasPriceIncrease
                        ? "border-amber-200 bg-amber-50/35"
                        : "border-border bg-secondary/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 space-y-1.5">
                      <Label>{t.bills.colItem}</Label>
                      <Input
                        value={item.itemName}
                        onChange={(e) =>
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            itemName: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  {renderStatusBadges(item)}

                  {flags.isUncertain ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(item.id, (prev) => ({
                          ...prev,
                          isUncertain: false,
                        }))
                      }
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Mark item name verified
                    </button>
                  ) : null}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {t.bills.colBilledQty} ({item.unit})
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={item.billedQty}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            billedQty: Number.isNaN(val) ? 0 : Math.max(0, val),
                          }));
                        }}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">{t.bills.colUnitPrice}</Label>
                      <Input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={item.billedUnitPricePkr}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            billedUnitPricePkr: Number.isNaN(val)
                              ? 0
                              : Math.max(0, val),
                          }));
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-border bg-card p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        {t.bills.colReceivedQty} ({item.unit})
                      </span>
                      <span className="font-semibold text-foreground" dir="ltr">
                        {t.bills.colLineTotal}:{" "}
                        {formatPkr(flags.lineBilledTotalPkr, {
                          locale: config.intlLocale,
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`Decrease received quantity for ${item.itemName}`}
                        onClick={() =>
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            receivedQty: Math.max(0, prev.receivedQty - 1),
                          }))
                        }
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input
                        type="number"
                        min={0}
                        dir="ltr"
                        value={item.receivedQty}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            receivedQty: Number.isNaN(val)
                              ? 0
                              : Math.max(0, val),
                          }));
                        }}
                        className={`flex-1 text-center font-semibold ${
                          flags.hasQtyDiscrepancy
                            ? "border-red-300 bg-red-50 text-red-900"
                            : "border-emerald-300 bg-accent/40 text-emerald-950"
                        }`}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        aria-label={`Increase received quantity for ${item.itemName}`}
                        onClick={() =>
                          updateItem(item.id, (prev) => ({
                            ...prev,
                            receivedQty: prev.receivedQty + 1,
                          }))
                        }
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Confirmation (Awaiting Backend Integration) */}
      <Card className="border-emerald-200/80">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <span>{t.bills.confirmCardTitle}</span>
          </CardTitle>
          <CardDescription>{t.bills.confirmCardSubtitle}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-secondary/35 p-3.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={physicallyVerified}
              onChange={(e) => setPhysicallyVerified(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600"
            />
            <span className="leading-relaxed text-foreground">
              {t.bills.verifyCheckboxLabel}
            </span>
          </label>

          <AwaitingBackendNotice
            endpoint="TODO(API_CONTRACT): bill confirmation endpoint"
            description="Bill confirmation and deterministic stock updates are disabled until backend/API_CONTRACT.md defines the canonical confirmation endpoint. No stock has been updated."
          />

          <Button
            type="button"
            size="lg"
            disabled
            className="h-auto min-h-12 w-full whitespace-normal py-2.5 text-center leading-snug"
            title={t.app.awaitingBackendBadge}
          >
            <ClipboardCheck className="h-4 w-4 shrink-0" />
            <span>{t.bills.confirmButtonDisabled}</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
