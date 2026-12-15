"use client";

import React, { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building,
  Check,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Palette,
  Save,
  ShieldCheck,
  User as UserIcon,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { AppLocale, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InlineBanner } from "@/components/ui/state-feedback";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const router = useRouter();
  const idPrefix = useId();
  const {
    user,
    isDemoMode,
    updateUserProfile,
    sendPasswordReset,
    signOutUser,
  } = useAppStore();
  const { locale, setLocale, t } = useI18n();

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? "");
  const [company, setCompany] = useState(user?.company ?? "");
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName ?? "");
    setJobTitle(user.jobTitle ?? "");
    setCompany(user.company ?? "");
  }, [user]);

  const hasProfileChanges =
    displayName !== (user?.displayName ?? "") ||
    jobTitle !== (user?.jobTitle ?? "") ||
    company !== (user?.company ?? "");

  // Password reset email is only genuinely supported for live Firebase email/password accounts
  const canSendPasswordReset = Boolean(
    !isDemoMode && user?.email && user?.providerId === "password"
  );

  const initials = (displayName || user?.email || "BC")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice("");
    setErrorMsg("");
    try {
      await updateUserProfile({
        displayName,
        jobTitle,
        company,
        locale,
      });
      setSavedNotice(t("settings.savedSuccess"));
    } catch {
      setErrorMsg(t("settings.saveError"));
    } finally {
      setSaving(false);
    }
  };

  const handleSelectLanguage = async (next: AppLocale) => {
    setLocale(next);
    setSavedNotice("");
    setErrorMsg("");
    try {
      await updateUserProfile({ locale: next });
      setSavedNotice(
        next === "en"
          ? "Language switched to English and saved to your profile."
          : "Idioma alterado para Português (Brasil) e salvo no seu perfil."
      );
    } catch {
      // Keep local preference active even if network fails
    }
  };

  const handlePasswordReset = async () => {
    if (!canSendPasswordReset || !user?.email) return;
    setErrorMsg("");
    setSendingReset(true);
    try {
      await sendPasswordReset(user.email);
      setResetSent(true);
    } catch {
      setErrorMsg(t("settings.saveError"));
    } finally {
      setSendingReset(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    router.replace("/login");
  };

  const securityCardTitle = canSendPasswordReset
    ? t("settings.securityTitle")
    : t("settings.sessionTitle");

  const securityCardDesc = canSendPasswordReset
    ? t("settings.securityDesc")
    : isDemoMode
      ? t("settings.securityDescDemo")
      : t("settings.securityDescExternal");

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Page Header */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#22D3EE]">
          {t("settings.eyebrow")}
        </p>
        <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {t("settings.title")}
        </h1>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
          {t("settings.subtitle")}
        </p>
      </div>

      {savedNotice && (
        <InlineBanner
          tone="success"
          onDismiss={() => setSavedNotice("")}
          dismissLabel={t("common.dismiss")}
        >
          {savedNotice}
        </InlineBanner>
      )}

      {errorMsg && (
        <InlineBanner
          tone="error"
          onDismiss={() => setErrorMsg("")}
          dismissLabel={t("common.dismiss")}
        >
          {errorMsg}
        </InlineBanner>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Column: Account Profile (Save Required) + Session/Security */}
        <div className="space-y-5 lg:col-span-7">
          <Card>
            <CardHeader className="border-b border-slate-100 pb-4 dark:border-[#1F2937]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/10 font-display text-sm font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#3B82F6]/15 dark:text-[#22D3EE]">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <CardTitle>{t("settings.profileCardTitle")}</CardTitle>
                    <CardDescription>
                      {t("settings.profileCardDesc")}
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant={hasProfileChanges ? "warning" : "default"}
                  className="shrink-0"
                >
                  <Save className="h-3 w-3" aria-hidden="true" />
                  {hasProfileChanges
                    ? t("settings.unsavedChanges")
                    : t("settings.requiresSaveBadge")}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`${idPrefix}-display-name`}
                    className="text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    {t("settings.displayName")}
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    <Input
                      id={`${idPrefix}-display-name`}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t("settings.displayNamePlaceholder")}
                      className="pl-8"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${idPrefix}-job-title`}
                      className="text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      {t("settings.jobTitle")}
                    </label>
                    <div className="relative">
                      <Briefcase
                        className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <Input
                        id={`${idPrefix}-job-title`}
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder={t("settings.jobTitlePlaceholder")}
                        className="pl-8"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${idPrefix}-company`}
                      className="text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      {t("settings.company")}
                    </label>
                    <div className="relative">
                      <Building
                        className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <Input
                        id={`${idPrefix}-company`}
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder={t("settings.companyPlaceholder")}
                        className="pl-8"
                      />
                    </div>
                  </div>
                </div>

                {/* Locked Account Field with Explicit Reason */}
                <div className="space-y-1.5 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-[#090D16]/70">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`${idPrefix}-email`}
                      className="text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      {t("settings.emailReadonly")}
                    </label>
                    <Badge variant="default" className="text-[10px]">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      {t("state.readOnly")}
                    </Badge>
                  </div>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500 dark:text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    <Input
                      id={`${idPrefix}-email`}
                      disabled
                      readOnly
                      aria-describedby={`${idPrefix}-email-reason`}
                      value={user?.email ?? ""}
                      className="pl-8"
                    />
                  </div>
                  <p
                    id={`${idPrefix}-email-reason`}
                    className="text-[11px] text-slate-600 dark:text-[#94A3B8]"
                  >
                    {t("settings.emailReadonlyReason")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-[#1F2937]">
                  <span className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {hasProfileChanges
                      ? t("settings.unsavedChanges")
                      : t("settings.requiresSaveBadge")}
                  </span>
                  <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {saving ? t("common.saving") : t("settings.saveProfile")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Security & Session Card (Truthful actions matching real auth capabilities) */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                {canSendPasswordReset ? (
                  <KeyRound
                    className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                )}
                <CardTitle>{securityCardTitle}</CardTitle>
              </div>
              <CardDescription>{securityCardDesc}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {resetSent && (
                <InlineBanner tone="success">
                  {t("settings.resetSentNotice")}
                </InlineBanner>
              )}
              {canSendPasswordReset && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={sendingReset}
                  className="w-full justify-start"
                  onClick={handlePasswordReset}
                >
                  {sendingReset ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {sendingReset ? t("common.sending") : t("settings.sendReset")}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-400 dark:hover:bg-rose-500/15"
                onClick={handleSignOut}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {t("nav.signOutAccount")}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Instant Interface Preferences (Language + Appearance) */}
        <div className="space-y-5 lg:col-span-5">
          {/* Language Selection Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe
                    className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                  <CardTitle>{t("settings.languageCardTitle")}</CardTitle>
                </div>
                <Badge variant="info" className="text-[10px]">
                  <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                  {t("settings.instantBadge")}
                </Badge>
              </div>
              <CardDescription>
                {t("settings.languageCardDesc")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                role="radiogroup"
                aria-label={t("settings.languageCardTitle")}
                className="space-y-2.5"
              >
                {(
                  [
                    {
                      id: "pt-BR" as const,
                      code: "PT",
                      label: t("settings.ptLabel"),
                      desc: t("settings.ptDesc"),
                    },
                    {
                      id: "en" as const,
                      code: "EN",
                      label: t("settings.enLabel"),
                      desc: t("settings.enDesc"),
                    },
                  ] as const
                ).map((lang) => {
                  const isSelected = locale === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectLanguage(lang.id)}
                      className={cn(
                        "flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                        isSelected
                          ? "border-[#2563EB] bg-blue-50/60 dark:border-[#3B82F6] dark:bg-[#3B82F6]/15"
                          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#090D16] dark:hover:border-slate-700"
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            "mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold",
                            isSelected
                              ? "bg-[#2563EB] text-white"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          )}
                        >
                          {lang.code}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {lang.label}
                            </span>
                            {isSelected && (
                              <Badge variant="cobalt" className="text-[10px]">
                                {t("settings.activeBadge")}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                            {lang.desc}
                          </p>
                        </div>
                      </div>
                      {isSelected && (
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Appearance Card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Palette
                    className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                  <CardTitle>{t("settings.appearanceTitle")}</CardTitle>
                </div>
                <Badge variant="info" className="text-[10px]">
                  <Zap className="h-2.5 w-2.5" aria-hidden="true" />
                  {t("settings.instantBadge")}
                </Badge>
              </div>
              <CardDescription>{t("settings.appearanceDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeSwitcher />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
