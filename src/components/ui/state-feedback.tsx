"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { Card, CardContent } from "./card";
import { cn } from "@/lib/utils";

export type BannerTone = "error" | "warning" | "success" | "info";

interface InlineBannerProps {
  tone: BannerTone;
  title?: string;
  children: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

const BANNER_STYLES: Record<
  BannerTone,
  { container: string; icon: React.ComponentType<{ className?: string }> }
> = {
  error: {
    container:
      "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200",
    icon: AlertCircle,
  },
  warning: {
    container:
      "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200",
    icon: AlertTriangle,
  },
  success: {
    container:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200",
    icon: CheckCircle2,
  },
  info: {
    container:
      "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200",
    icon: Info,
  },
};

export function InlineBanner({
  tone,
  title,
  children,
  onDismiss,
  dismissLabel = "Close",
  className,
}: InlineBannerProps) {
  const { container, icon: Icon } = BANNER_STYLES[tone];
  const isUrgent = tone === "error" || tone === "warning";

  return (
    <div
      role={isUrgent ? "alert" : "status"}
      aria-live={isUrgent ? "assertive" : "polite"}
      className={cn(
        "flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium",
        container,
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 leading-relaxed">
          {title && <strong className="mr-1.5 font-semibold">{title}</strong>}
          {children}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface MissingValueProps {
  label: string;
  tooltip?: string;
  size?: "sm" | "md" | "kpi";
  showIcon?: boolean;
  className?: string;
}

/**
 * Explicit visual representation for missing, pending, or uncalculated values.
 * Distinguishes absent/pending data cleanly from literal numeric 0 without
 * altering underlying null/number calculation semantics.
 */
export function MissingValue({
  label,
  tooltip,
  size = "sm",
  showIcon = false,
  className,
}: MissingValueProps) {
  return (
    <span
      title={tooltip ?? label}
      className={cn(
        "inline-flex items-center gap-1.5 font-sans font-medium text-slate-600 dark:text-slate-400",
        size === "kpi" && "text-base font-semibold tracking-tight",
        size === "md" && "text-xs",
        size === "sm" && "text-[11px]",
        className
      )}
    >
      {showIcon && (
        <Clock className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

interface KpiCardProps {
  label: string;
  infoTip?: string;
  icon?: React.ReactNode;
  value: React.ReactNode;
  meta?: React.ReactNode;
  tone?: "default" | "success" | "cobalt" | "info";
  className?: string;
}

export function KpiCard({
  label,
  infoTip,
  icon,
  value,
  meta,
  tone = "default",
  className,
}: KpiCardProps) {
  const toneClasses =
    tone === "success"
      ? "border-emerald-200/90 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/10"
      : tone === "cobalt"
        ? "border-blue-200/90 bg-blue-50/35 dark:border-blue-500/35 dark:bg-blue-500/10"
        : tone === "info"
          ? "border-cyan-200/90 bg-cyan-50/30 dark:border-cyan-500/30 dark:bg-cyan-500/10"
          : "";

  return (
    <Card className={cn("h-full", toneClasses, className)}>
      <CardContent className="flex h-full flex-col justify-between gap-2.5 p-4 sm:p-5">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase leading-snug tracking-wider text-slate-600 dark:text-[#94A3B8]">
              <span>{label}</span>
              {infoTip && (
                <span
                  tabIndex={0}
                  role="img"
                  title={infoTip}
                  aria-label={infoTip}
                  className="inline-flex shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-500 dark:hover:text-slate-200"
                >
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </span>
            {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
          </div>
          <div>{value}</div>
        </div>
        {meta && (
          <div className="text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            {meta}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actions?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300/80 bg-slate-50/70 px-6 text-center dark:border-slate-700/80 dark:bg-[#090D16]/70",
        compact ? "py-9" : "py-14",
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#2563EB] shadow-xs dark:border-slate-700 dark:bg-[#111827] dark:text-[#22D3EE]">
        {icon}
      </div>
      <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-[#94A3B8]">
        {description}
      </p>
      {actions && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

interface LoadingStateProps {
  label: string;
  variant?: "page" | "inline";
}

export function LoadingState({ label, variant = "page" }: LoadingStateProps) {
  if (variant === "inline") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[40vh] flex-col items-center justify-center gap-2.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]"
      >
        <Loader2
          className="h-5 w-5 animate-spin text-[#2563EB] dark:text-[#22D3EE]"
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <div className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
        <Loader2
          className="h-4 w-4 animate-spin text-[#2563EB] dark:text-[#22D3EE]"
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="space-y-3 p-5">
              <div className="h-3 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-7 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-44 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="space-y-3 p-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70"
            />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
