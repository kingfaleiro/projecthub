"use client";

import React, { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface ThemeSwitcherProps {
  collapsed?: boolean;
}

export function ThemeSwitcher({ collapsed = false }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const options = [
    { id: "system", label: t("theme.system"), icon: Monitor },
    { id: "light", label: t("theme.light"), icon: Sun },
    { id: "dark", label: t("theme.dark"), icon: Moon },
  ] as const;

  const current = mounted ? theme ?? "system" : "system";

  if (collapsed) {
    const idx = options.findIndex((o) => o.id === current);
    const next = options[(idx + 1) % options.length];
    const ActiveIcon = options[idx >= 0 ? idx : 0].icon;

    return (
      <button
        type="button"
        onClick={() => setTheme(next.id)}
        title={`${options[idx >= 0 ? idx : 0].label}`}
        className="flex h-8 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
      >
        <ActiveIcon className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t("theme.label")}
      className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-[#1F2937] dark:bg-[#090D16]"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = current === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(opt.id)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              active
                ? "border border-slate-200 bg-white text-slate-900 dark:border-[#3B82F6]/40 dark:bg-[#111827] dark:text-[#F8FAFC]"
                : "text-slate-500 hover:text-slate-800 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            )}
          >
            <Icon
              className={cn(
                "h-3 w-3 shrink-0",
                active ? "text-[#3B82F6] dark:text-[#22D3EE]" : ""
              )}
            />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
