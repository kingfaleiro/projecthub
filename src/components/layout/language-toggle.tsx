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
  const { locale, setLocale } = useI18n();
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
    return (
      <button
        type="button"
        onClick={() => handleChange(next)}
        title={locale === "pt-BR" ? "Switch to English" : "Mudar para Português"}
        className={cn(
          "inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:bg-[#1F2937] cursor-pointer",
          className
        )}
      >
        <Globe className="h-3 w-3 text-[#3B82F6] dark:text-[#22D3EE]" />
        <span>{locale === "pt-BR" ? "PT" : "EN"}</span>
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn(
        "inline-grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-[#1F2937] dark:bg-[#090D16]",
        className
      )}
    >
      {(
        [
          { id: "pt-BR", label: "PT" },
          { id: "en", label: "EN" },
        ] as const
      ).map((opt) => {
        const active = locale === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => handleChange(opt.id)}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
              active
                ? "border border-slate-200 bg-white text-slate-900 dark:border-[#3B82F6]/40 dark:bg-[#111827] dark:text-[#22D3EE]"
                : "text-slate-500 hover:text-slate-800 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
