"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Store,
  UserPlus,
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

const signupSchema = z
  .object({
    shopName: z
      .string()
      .trim()
      .min(2, "Shop name must be at least 2 characters."),
    email: z.string().email("Please enter a valid email address."),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long."),
    confirmPassword: z.string().min(6, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type SignupFormValues = z.infer<typeof signupSchema>;

export function SignupForm() {
  const router = useRouter();
  const { t } = useI18n();
  const { isConfigured, isLoading, signUp } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    null
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      shopName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setAuthError(null);
    setConfirmationNotice(null);

    if (!isConfigured) {
      setAuthError(t.auth.supabaseMissingDescription);
      return;
    }

    const result = await signUp({
      email: values.email,
      password: values.password,
      shopName: values.shopName,
    });

    if (!result.ok) {
      setAuthError(result.error ?? "Unable to create account.");
      return;
    }

    if (result.requiresEmailConfirmation) {
      setConfirmationNotice(t.auth.checkEmailConfirmation);
      return;
    }

    router.replace("/");
  };

  return (
    <Card className="border-border/90 shadow-sm">
      <CardHeader className="space-y-1.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <Store className="h-5 w-5" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight">
          {t.auth.signupTitle}
        </CardTitle>
        <CardDescription>{t.auth.signupSubtitle}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <SignedInNotice dashboardHref="/" />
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

        {authError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t.states.errorTitle}</AlertTitle>
            <AlertDescription>{authError}</AlertDescription>
          </Alert>
        ) : null}

        {confirmationNotice ? (
          <Alert variant="emerald">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>{t.states.successTitle}</AlertTitle>
            <AlertDescription>{confirmationNotice}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="signup-shop">{t.auth.shopNameLabel}</Label>
            <Input
              id="signup-shop"
              type="text"
              placeholder="Bismillah General Store"
              disabled={!isConfigured || isSubmitting}
              {...register("shopName")}
            />
            {errors.shopName ? (
              <p className="text-xs text-destructive">
                {errors.shopName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">{t.auth.emailLabel}</Label>
            <Input
              id="signup-email"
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="signup-password">{t.auth.passwordLabel}</Label>
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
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

            <div className="space-y-1.5">
              <Label htmlFor="signup-confirm">
                {t.auth.confirmPasswordLabel}
              </Label>
              <Input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                dir="ltr"
                disabled={!isConfigured || isSubmitting}
                {...register("confirmPassword")}
              />
              {errors.confirmPassword ? (
                <p className="text-xs text-destructive">
                  {errors.confirmPassword.message}
                </p>
              ) : null}
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!isConfigured || isSubmitting || isLoading}
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>{t.auth.signUpButton}</span>
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border/70 pt-4 text-sm text-muted-foreground">
        <span>{t.auth.alreadyHaveAccount}</span>
        <Link
          href="/login"
          className="ms-1.5 font-semibold text-primary hover:underline"
        >
          {t.nav.login}
        </Link>
      </CardFooter>
    </Card>
  );
}
