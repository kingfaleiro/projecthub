"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building,
  Check,
  CheckCircle2,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  Palette,
  Save,
  User as UserIcon,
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
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const router = useRouter();
  const { user, updateUserProfile, sendPasswordReset, signOutUser } =
    useAppStore();
  const { locale, setLocale, t } = useI18n();

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [jobTitle, setJobTitle] = useState(user?.jobTitle ?? "");
  const [company, setCompany] = useState(user?.company ?? "");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName ?? "");
    setJobTitle(user.jobTitle ?? "");
    setCompany(user.company ?? "");
  }, [user]);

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
    if (!user?.email) return;
    setErrorMsg("");
    try {
      await sendPasswordReset(user.email);
      setResetSent(true);
    } catch {
      setErrorMsg(t("settings.saveError"));
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    router.replace("/login");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Page Header */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6] dark:text-[#22D3EE]">
          {t("settings.eyebrow")}
        </p>
        <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {t("settings.title")}
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
          {t("settings.subtitle")}
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: User Profile Form */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-4 dark:border-[#1F2937]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/15 font-display text-sm font-bold text-[#3B82F6] dark:text-[#22D3EE]">
                {initials}
              </div>
              <div className="min-w-0">
                <CardTitle>{t("settings.profileCardTitle")}</CardTitle>
                <CardDescription className="truncate">
                  {t("settings.profileCardDesc")}
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                  {t("settings.displayName")}
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t("settings.displayNamePlaceholder")}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                    {t("settings.jobTitle")}
                  </label>
                  <div className="relative">
                    <Briefcase className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                    <Input
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder={t("settings.jobTitlePlaceholder")}
                      className="pl-8"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                    {t("settings.company")}
                  </label>
                  <div className="relative">
                    <Building className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                    <Input
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder={t("settings.companyPlaceholder")}
                      className="pl-8"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-[#F8FAFC]">
                  {t("settings.emailReadonly")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400 dark:text-[#94A3B8]" />
                  <Input
                    disabled
                    value={user?.email ?? ""}
                    className="pl-8 opacity-75"
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-[#1F2937]">
                <Button type="submit" variant="primary" disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? t("common.saving") : t("settings.saveProfile")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Language + Appearance + Security */}
        <div className="space-y-5 lg:col-span-5">
          {/* Language Selection Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                <CardTitle>{t("settings.languageCardTitle")}</CardTitle>
              </div>
              <CardDescription>{t("settings.languageCardDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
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
                    onClick={() => handleSelectLanguage(lang.id)}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 rounded-lg border p-3 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-[#3B82F6] bg-blue-50/50 dark:border-[#3B82F6] dark:bg-[#3B82F6]/15"
                        : "border-slate-200 bg-white hover:border-slate-300 dark:border-[#1F2937] dark:bg-[#090D16] dark:hover:border-slate-700"
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={cn(
                          "mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold",
                          isSelected
                            ? "bg-[#3B82F6] text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-[#1F2937] dark:text-[#94A3B8]"
                        )}
                      >
                        {lang.code}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {lang.label}
                          </span>
                          {isSelected && (
                            <Badge variant="info" className="text-[10px]">
                              {t("settings.activeBadge")}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {lang.desc}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6] dark:text-[#22D3EE]" />
                    )}
                  </button>
                );
              })}
            </CardContent>
          </Card>

          {/* Appearance Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                <CardTitle>{t("settings.appearanceTitle")}</CardTitle>
              </div>
              <CardDescription>{t("settings.appearanceDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ThemeSwitcher />
            </CardContent>
          </Card>

          {/* Security & Session Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                <CardTitle>{t("settings.securityTitle")}</CardTitle>
              </div>
              <CardDescription>{t("settings.securityDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {resetSent && (
                <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
                  {t("settings.resetSentNotice")}
                </p>
              )}
              {user?.providerId === "password" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={handlePasswordReset}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {t("settings.sendReset")}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/15"
                onClick={handleSignOut}
              >
                <LogOut className="h-3.5 w-3.5" />
                {t("nav.signOutAccount")}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
