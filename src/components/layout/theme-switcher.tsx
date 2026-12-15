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
    const activeOpt = options[idx >= 0 ? idx : 0];
    const next = options[(idx + 1) % options.length];
    const ActiveIcon = activeOpt.icon;

    return (
      <button
        type="button"
        onClick={() => setTheme(next.id)}
        title={`${t("theme.label")}: ${activeOpt.label}`}
        aria-label={`${t("theme.label")}: ${activeOpt.label}`}
        className="flex h-9 w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC] cursor-pointer"
      >
        <ActiveIcon className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={t("theme.label")}
      className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-[#090D16]"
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
              "flex min-h-7 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
              active
                ? "border border-slate-200 bg-white text-slate-900 shadow-xs dark:border-[#3B82F6]/45 dark:bg-[#111827] dark:text-[#F8FAFC]"
                : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                active ? "text-[#2563EB] dark:text-[#22D3EE]" : ""
              )}
            />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
