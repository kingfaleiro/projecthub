"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { TranslationKey, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InlineBanner } from "@/components/ui/state-feedback";
import { BuildCoreLogo } from "@/components/ui/buildcore-logo";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { LanguageToggle } from "@/components/layout/language-toggle";

function mapFirebaseAuthError(
  err: unknown,
  t: (k: TranslationKey) => string
): string {
  const message = err instanceof Error ? err.message : String(err);
  if (
    message.includes("auth/invalid-credential") ||
    message.includes("auth/wrong-password") ||
    message.includes("auth/user-not-found")
  ) {
    return t("login.errInvalidCred");
  }
  if (message.includes("auth/email-already-in-use")) {
    return t("login.errEmailInUse");
  }
  if (message.includes("auth/weak-password")) {
    return t("login.errWeakPassword");
  }
  if (message.includes("auth/invalid-email")) {
    return t("login.errInvalidEmail");
  }
  if (message.includes("auth/popup-closed-by-user")) {
    return t("login.errPopupClosed");
  }
  if (message.includes("auth/unauthorized-domain")) {
    return t("login.errUnauthorizedDomain");
  }
  if (message.includes("auth/too-many-requests")) {
    return t("login.errTooManyRequests");
  }
  return t("login.errGeneric");
}

export default function LoginPage() {
  const router = useRouter();
  const idPrefix = useId();
  const { t } = useI18n();
  const {
    firebaseReady,
    signInEmail,
    signUpEmail,
    signInGoogle,
    sendPasswordReset,
  } = useAppStore();

  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "login") {
        await signInEmail(email.trim(), password);
        router.replace("/");
      } else if (mode === "register") {
        await signUpEmail(name, email.trim(), password);
        router.replace("/");
      } else {
        await sendPasswordReset(email.trim());
        setNotice(t("login.resetSent"));
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err, t));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      await signInGoogle();
      router.replace("/");
    } catch (err) {
      setError(mapFirebaseAuthError(err, t));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between bg-[#F8FAFC] px-4 py-6 dark:bg-[#090D16]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden bg-[radial-gradient(ellipse_at_top,_rgba(59,130,246,0.12),_transparent_55%)] dark:block"
      />

      {/* Top minimal bar with BuildCore brand + language & theme switchers */}
      <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <BuildCoreLogo size="md" />
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <div className="w-9 sm:hidden">
            <ThemeSwitcher collapsed />
          </div>
          <div className="hidden w-52 sm:block">
            <ThemeSwitcher />
          </div>
        </div>
      </div>

      {/* Centered Corporate Auth Card */}
      <div className="relative z-10 mx-auto my-8 w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <BuildCoreLogo size="lg" />
          <p className="mt-2 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
            Material Control Hub
          </p>
        </div>
        <Card className="overflow-hidden">
          <CardHeader className="space-y-1.5 border-b border-slate-100 pb-4 dark:border-[#1F2937]">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#22D3EE]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t("login.badge")}
            </div>
            <CardTitle className="text-lg">
              {mode === "login"
                ? t("login.titleLogin")
                : mode === "register"
                  ? t("login.titleRegister")
                  : t("login.titleReset")}
            </CardTitle>
            <CardDescription>
              {mode === "login"
                ? t("login.descLogin")
                : mode === "register"
                  ? t("login.descRegister")
                  : t("login.descReset")}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {!firebaseReady && (
              <InlineBanner tone="warning">
                {t("login.firebaseMissing")}
              </InlineBanner>
            )}

            {error && <InlineBanner tone="error">{error}</InlineBanner>}

            {notice && <InlineBanner tone="success">{notice}</InlineBanner>}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "register" && (
                <div className="space-y-1">
                  <label
                    htmlFor={`${idPrefix}-name`}
                    className="text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {t("login.fullName")}
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    <Input
                      id={`${idPrefix}-name`}
                      required
                      placeholder={t("settings.displayNamePlaceholder")}
                      className="pl-8"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor={`${idPrefix}-email`}
                  className="text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  {t("login.email")}
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <Input
                    id={`${idPrefix}-email`}
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    className="pl-8"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              {mode !== "reset" && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`${idPrefix}-password`}
                      className="text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      {t("login.password")}
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setNotice("");
                          setMode("reset");
                        }}
                        className="rounded text-[11px] font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] cursor-pointer"
                      >
                        {t("login.forgotPassword")}
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    <Input
                      id={`${idPrefix}-password`}
                      required
                      type="password"
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      minLength={6}
                      placeholder="••••••••"
                      className="pl-8"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={loading || !firebaseReady}
              >
                {loading && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                {loading
                  ? t("login.processing")
                  : mode === "login"
                    ? t("login.submitLogin")
                    : mode === "register"
                      ? t("login.submitRegister")
                      : t("login.submitReset")}
              </Button>
            </form>

            {mode !== "reset" && (
              <>
                <div className="relative my-2 flex items-center">
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1F2937]" />
                  <span className="mx-3 text-[11px] uppercase text-slate-500 dark:text-[#94A3B8]">
                    {t("common.or")}
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-[#1F2937]" />
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={loading || !firebaseReady}
                  onClick={handleGoogle}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
                    />
                  </svg>
                  {t("login.continueGoogle")}
                </Button>
              </>
            )}

            <div className="border-t border-slate-100 pt-3 text-center text-xs dark:border-[#1F2937]">
              {mode === "login" ? (
                <span className="text-slate-600 dark:text-[#94A3B8]">
                  {t("login.noAccount")}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setNotice("");
                      setMode("register");
                    }}
                    className="rounded font-semibold text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] cursor-pointer"
                  >
                    {t("login.createAccount")}
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setNotice("");
                    setMode("login");
                  }}
                  className="rounded font-semibold text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] cursor-pointer"
                >
                  {t("login.backToLogin")}
                </button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer note */}
      <p className="relative z-10 text-center text-xs text-slate-600 dark:text-[#94A3B8]">
        {t("login.footer")}
      </p>
    </div>
  );
}
