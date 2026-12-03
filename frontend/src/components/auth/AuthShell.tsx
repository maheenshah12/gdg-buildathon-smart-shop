"use client";

import Link from "next/link";
import {
  CheckCircle2,
  FileText,
  Mic,
  PackageCheck,
  ShieldCheck,
  Store,
} from "lucide-react";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";

interface AuthShellProps {
  children: React.ReactNode;
}

export function AuthShell({ children }: AuthShellProps) {
  const { t } = useI18n();

  const highlights = [
    {
      icon: Mic,
      title: "Voice & Text Sales",
      description:
        "Speak naturally in Urdu, Roman Urdu, or English to record daily sales.",
    },
    {
      icon: FileText,
      title: "Supplier Bill Review",
      description:
        "Scan wholesale invoices, spot rate hikes, and verify received quantities.",
    },
    {
      icon: PackageCheck,
      title: "Smart Stock & Reorder",
      description:
        "Track low-stock alerts, compare recorded wholesale rates, and plan reorders.",
    },
  ];

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-emerald-50/80 to-transparent"
      />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-foreground">
              {t.app.name}
            </span>
            <span className="block text-xs text-muted-foreground">
              {t.app.tagline}
            </span>
          </div>
        </Link>

        <LanguageToggle compact />
      </header>

      <main className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:py-12">
        <section className="hidden lg:col-span-6 lg:block">
          <div className="rounded-2xl border border-emerald-900/10 bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900 p-8 text-white shadow-sm">
            <Badge
              variant="emerald"
              className="border-emerald-400/30 bg-emerald-500/20 text-emerald-100"
            >
              Pakistan Retail · PKR · Asia/Karachi
            </Badge>

            <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight">
              Run your dukaan with clarity, speed, and confidence.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/85">
              Built for Pakistani shopkeepers — fast mobile workflows for daily
              sales, supplier bills, and inventory control.
            </p>

            <div className="mt-8 space-y-4">
              {highlights.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-3.5"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/75">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 flex items-center gap-2 border-t border-white/10 pt-5 text-xs text-emerald-100/80">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              <span>
                Authenticated via Supabase Auth. No secrets or private keys are
                stored in the browser.
              </span>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full min-w-0 max-w-md lg:col-span-6">
          {children}
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground lg:hidden">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            <span>Urdu · Roman Urdu · English · PKR</span>
          </div>
        </section>
      </main>
    </div>
  );
}
