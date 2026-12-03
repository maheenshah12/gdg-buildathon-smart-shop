"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  LayoutGrid,
  LogIn,
  LogOut,
  ShieldAlert,
  Store,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { LanguageToggle } from "@/components/shared/LanguageToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/supabase/auth-context";
import { cn } from "@/lib/utils";
import { DASHBOARD_NAV_ITEMS } from "./nav-items";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();
  const { isConfigured, user, signOut } = useAuth();
  const [signOutError,setSignOutError]=useState<string|null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const handleSignOut = async () => {
    setMobileMoreOpen(false);
    const result=await signOut();
    if(!result.ok){setSignOutError(result.error);return;}
    router.replace("/login");
  };

  const primaryMobileItems = DASHBOARD_NAV_ITEMS.filter(
    (item) => item.mobilePrimary
  );
  const secondaryMobileItems = DASHBOARD_NAV_ITEMS.filter(
    (item) => !item.mobilePrimary
  );

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-border bg-card md:flex">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight">
              {t.app.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {t.app.tagline}
            </p>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          {DASHBOARD_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border border-emerald-200 bg-accent text-accent-foreground shadow-2xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                />
                <span className="truncate">{t.nav[item.id]}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-border p-4">
          <LanguageToggle />

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span>{t.app.karachiTimeLabel}</span>
          </div>

          <div className="rounded-xl border border-border bg-secondary/40 p-3">
            {user ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate" dir="ltr">
                    {user.email ?? user.id}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.auth.signOutButton}</span>
                </Button>
                {signOutError?<p role="alert" className="text-xs text-destructive">{signOutError}</p>:null}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t.auth.notSignedIn}
                  </span>
                  {!isConfigured ? (
                    <Badge variant="amber" className="text-[10px]">
                      <ShieldAlert className="me-1 h-3 w-3" />
                      Setup
                    </Badge>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{t.nav.login}</span>
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{t.nav.signup}</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col md:ps-64">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-card/95 px-4 py-3 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold leading-none">
                {t.app.name}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {t.app.tagline}
              </span>
            </div>
          </Link>

          <LanguageToggle compact />
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 py-5 pb-24 sm:px-6 md:py-7 md:pb-8">
          <DemoBanner />
          {children}
        </main>
      </div>

      {/* Mobile More Navigation Sheet */}
      {mobileMoreOpen ? (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.more}
            className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">
                {t.nav.more}
              </span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Close menu"
                onClick={() => setMobileMoreOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {secondaryMobileItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMoreOpen(false)}
                    className={cn(
                      "flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition-colors",
                      active
                        ? "border-emerald-200 bg-accent text-accent-foreground"
                        : "border-border bg-secondary/40 text-foreground hover:bg-secondary"
                    )}
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <span className="text-center">{t.nav[item.id]}</span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 border-t border-border pt-4">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-xs text-muted-foreground" dir="ltr">
                    {user.email ?? user.id}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleSignOut()}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t.auth.signOutButton}</span>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => setMobileMoreOpen(false)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium text-foreground"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t.nav.login}</span>
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMoreOpen(false)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-primary-foreground"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{t.nav.signup}</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 px-1 py-1.5 backdrop-blur md:hidden"
      >
        {primaryMobileItems.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{t.nav[item.id]}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium transition-colors cursor-pointer",
            secondaryMobileItems.some((item) => isRouteActive(item.href))
              ? "text-primary"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <LayoutGrid className="h-5 w-5" />
          <span className="truncate">{t.nav.more}</span>
        </button>
      </nav>
    </div>
  );
}
