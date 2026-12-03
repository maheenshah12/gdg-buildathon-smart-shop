"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Wrench,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/supabase/auth-context";
import { SignedInNotice } from "./SignedInNotice";

function getSafeNextPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/";
  }
  if (nextParam.startsWith("/login") || nextParam.startsWith("/signup")) {
    return "/";
  }
  return nextParam;
}

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));
  const { t } = useI18n();
  const { isConfigured, isLoading, signIn } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setAuthSuccess(null);

    if (!isConfigured) {
      setAuthError(t.auth.supabaseMissingDescription);
      return;
    }

    const result = await signIn(values.email, values.password);
    if (!result.ok) {
      setAuthError(result.error ?? "Unable to sign in. Please try again.");
      return;
    }

    setAuthSuccess("Signed in successfully.");
    router.replace(nextPath);
  };

  return (
    <Card className="border-border/90 shadow-sm">
      <CardHeader className="space-y-1.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <KeyRound className="h-5 w-5" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight">
          {t.auth.loginTitle}
        </CardTitle>
        <CardDescription>{t.auth.loginSubtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!isConfigured ? (
          <Alert variant="amber" data-testid="supabase-setup-notice">
            <Wrench className="h-4 w-4" />
            <AlertTitle>{t.auth.supabaseMissingTitle}</AlertTitle>
            <AlertDescription className="space-y-1.5 break-words">
              <p>{t.auth.supabaseMissingDescription}</p>
              <p className="break-all font-mono text-[11px] text-amber-900" dir="ltr">
                NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
              </p>
            </AlertDescription>
          </Alert>
        ) : null}

        <SignedInNotice dashboardHref={nextPath} />

        {authError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t.states.errorTitle}</AlertTitle>
            <AlertDescription>{authError}</AlertDescription>
          </Alert>
        ) : null}

        {authSuccess ? (
          <Alert variant="emerald">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>{t.states.successTitle}</AlertTitle>
            <AlertDescription>{authSuccess}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="login-email">{t.auth.emailLabel}</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="ahmed.store@example.com"
              dir="ltr"
              disabled={!isConfigured || isSubmitting}
              {...register("email")}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">{t.auth.passwordLabel}</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              dir="ltr"
              disabled={!isConfigured || isSubmitting}
              {...register("password")}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!isConfigured || isSubmitting || isLoading}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>{t.auth.signInButton}</span>
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border/70 pt-4 text-sm text-muted-foreground">
        <span>{t.auth.needAccount}</span>
        <Link
          href="/signup"
          className="ms-1.5 font-semibold text-primary hover:underline"
        >
          {t.nav.signup}
        </Link>
      </CardFooter>
    </Card>
  );
}
