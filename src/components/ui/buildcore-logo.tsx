import React from "react";
import { cn } from "@/lib/utils";

interface BuildCoreLogoProps {
  compact?: boolean;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BuildCoreLogo({
  compact = false,
  subtitle = "Material Control Hub",
  size = "md",
  className,
}: BuildCoreLogoProps) {
  const markSize =
    size === "lg"
      ? "h-10 w-10 text-sm"
      : size === "sm"
        ? "h-7 w-7 text-[11px]"
        : "h-8 w-8 text-xs";

  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      {/* Blueprint Cobalto BC Monogram */}
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#3B82F6]/40 bg-[#111827] font-display font-bold tracking-tight text-[#F8FAFC] dark:border-[#3B82F6]/50",
          markSize
        )}
        aria-hidden="true"
      >
        {/* Subtle blueprint corner ticks + cobalt gradient */}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#3B82F6]/30 via-transparent to-[#22D3EE]/20" />
        <span className="pointer-events-none absolute top-0 left-0 h-1.5 w-1.5 border-t border-l border-[#22D3EE]" />
        <span className="pointer-events-none absolute right-0 bottom-0 h-1.5 w-1.5 border-r border-b border-[#3B82F6]" />
        <span className="relative z-10 tracking-[-0.04em]">
          B<span className="text-[#22D3EE]">C</span>
        </span>
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="font-display truncate text-sm font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              Build<span className="text-[#3B82F6]">Core</span>
            </span>
          </div>
          {subtitle && (
            <span className="block truncate text-[10px] font-medium text-slate-500 dark:text-[#94A3B8]">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
