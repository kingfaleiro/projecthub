"use client";

import React from "react";
import { Globe } from "lucide-react";
import { AppLocale, useI18n } from "@/lib/i18n";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface LanguageToggleProps {
  compact?: boolean;
  className?: string;
}

export function LanguageToggle({
  compact = false,
  className,
}: LanguageToggleProps) {
  const { locale, setLocale, t } = useI18n();
  const { isAuthenticated, updateUserProfile } = useAppStore();

  const handleChange = (next: AppLocale) => {
    setLocale(next);
    if (isAuthenticated) {
      updateUserProfile({ locale: next }).catch(() => {
        // local preference already updated
      });
    }
  };

  if (compact) {
    const next: AppLocale = locale === "pt-BR" ? "en" : "pt-BR";
    const switchLabel =
      locale === "pt-BR" ? "Switch to English" : "Mudar para Português";
    return (
      <button
        type="button"
        onClick={() => handleChange(next)}
        title={switchLabel}
        aria-label={switchLabel}
        className={cn(
          "inline-flex h-8 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937] cursor-pointer",
          className
        )}
      >
        <Globe
          className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
          aria-hidden="true"
        />
        <span>{locale === "pt-BR" ? "PT" : "EN"}</span>
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t("nav.language")}
      className={cn(
        "inline-grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#090D16]",
        className
      )}
    >
      {(
        [
          { id: "pt-BR", label: "PT", full: "Português (Brasil)" },
          { id: "en", label: "EN", full: "English (US)" },
        ] as const
      ).map((opt) => {
        const active = locale === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.full}
            onClick={() => handleChange(opt.id)}
            className={cn(
              "min-h-7 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
              active
                ? "border border-slate-200 bg-white text-slate-900 shadow-xs dark:border-[#3B82F6]/45 dark:bg-[#111827] dark:text-[#22D3EE]"
                : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
