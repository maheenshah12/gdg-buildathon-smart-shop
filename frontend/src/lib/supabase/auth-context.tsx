"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "./client";

export interface AuthActionResult {
  ok: boolean;
  error: string | null;
  requiresEmailConfirmation?: boolean;
}

interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  user: User | null;
  session: Session | null;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (params: {
    email: string;
    password: string;
    shopName?: string;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SUPABASE_MISSING_ERROR =
  "Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local.";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return;
    }

    let active = true;

    client.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const currentSession = data.session ?? null;

        if (!currentSession) {
          setSession(null);
          setIsLoading(false);
          return;
        }

        // Verify the persisted session with Supabase Auth rather than trusting local storage blindly.
        const { data: userData, error: userError } = await client.auth.getUser();
        if (!active) return;

        if (userError && userError.status && userError.status >= 400 && userError.status < 500) {
          await client.auth.signOut({scope:"local"});
          if (!active) return;
          setSession(null);
          setIsLoading(false);
          return;
        }

        if (!userData.user && userError) {
          setSession(null);
          setIsLoading(false);
          return;
        }

        setSession(currentSession);
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setIsLoading(false);
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setIsLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return { ok: false, error: SUPABASE_MISSING_ERROR };
      }

      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.session) {
        return {
          ok: false,
          error:
            error?.message ??
            "Authentication did not return an active session.",
        };
      }

      setSession(data.session);
      return { ok: true, error: null };
    },
    []
  );

  const signUp = useCallback(
    async ({
      email,
      password,
      shopName,
    }: {
      email: string;
      password: string;
      shopName?: string;
    }): Promise<AuthActionResult> => {
      const client = getSupabaseBrowserClient();
      if (!client) {
        return { ok: false, error: SUPABASE_MISSING_ERROR };
      }

      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: shopName ? {shop_name:shopName} : {},
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      if (data.session) {
        setSession(data.session);
        return {
          ok: true,
          error: null,
          requiresEmailConfirmation: false,
        };
      }

      // Supabase may require email confirmation before issuing a session.
      // Never pretend the user is signed in if no session was issued.
      return {
        ok: true,
        error: null,
        requiresEmailConfirmation: true,
      };
    },
    []
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return { ok: false, error: SUPABASE_MISSING_ERROR };
    }

    const { error } = await client.auth.signOut({scope:"local"});
    if (error) {
      return { ok: false, error: error.message };
    }

    setSession(null);
    return { ok: true, error: null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: configured,
      isLoading,
      user: session?.user ?? null,
      session,
      signIn,
      signUp,
      signOut,
    }),
    [configured, isLoading, session, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
