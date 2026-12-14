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
  subtitle,
  size = "md",
  className,
}: BuildCoreLogoProps) {
  const iconHeight =
    size === "lg" ? "h-10 w-10" : size === "sm" ? "h-6 w-6" : "h-7 w-7";

  const horizontalHeight =
    size === "lg" ? "h-10" : size === "sm" ? "h-6" : "h-7";

  const wordmarkSize =
    size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";

  if (compact) {
    return (
      <div className={cn("flex items-center justify-center", className)}>
        {/* Transparent BC Monogram works cleanly on both light & dark surfaces */}
        <img
          src="/brand/bc-mark.png"
          alt="BuildCore"
          className={cn("object-contain select-none", iconHeight)}
        />
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-col justify-center", className)}>
      {/* Dark Mode: Official horizontal transparent logo with white wordmark */}
      <img
        src="/brand/buildcore-logo-dark.png"
        alt="BuildCore"
        className={cn(
          "hidden w-auto object-contain object-left select-none dark:block",
          horizontalHeight
        )}
      />

      {/* Light Mode: Official transparent BC mark + high-contrast dark wordmark */}
      <div className="flex items-center gap-2 dark:hidden">
        <img
          src="/brand/bc-mark.png"
          alt=""
          aria-hidden="true"
          className={cn("shrink-0 object-contain select-none", iconHeight)}
        />
        <span
          className={cn(
            "font-display truncate font-bold tracking-tight text-slate-900",
            wordmarkSize
          )}
        >
          BuildCore
        </span>
      </div>

      {subtitle && (
        <span className="mt-0.5 truncate text-[10px] font-medium text-slate-500 dark:text-[#94A3B8]">
          {subtitle}
        </span>
      )}
    </div>
  );
}
