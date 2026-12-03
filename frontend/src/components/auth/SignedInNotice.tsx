"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/supabase/auth-context";

interface SignedInNoticeProps {
  dashboardHref?: string;
}

export function SignedInNotice({ dashboardHref = "/" }: SignedInNoticeProps) {
  const { t } = useI18n();
  const { user, signOut } = useAuth();

  if (!user) return null;

  return (
    <Alert variant="emerald">
      <CheckCircle2 className="h-4 w-4" />
      <AlertTitle>{t.auth.signedInAs}</AlertTitle>
      <AlertDescription className="flex flex-col gap-2 pt-1">
        <span className="break-all font-medium" dir="ltr">
          {user.email ?? user.id}
        </span>
        <div className="flex flex-wrap gap-2">
          <Link
            href={dashboardHref}
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            Go to Dashboard
          </Link>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void signOut()}
          >
            {t.auth.signOutButton}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
