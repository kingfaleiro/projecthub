"use client";

import React, { useState } from "react";
import { ProjectAnalytics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface HealthSegment {
  key: string;
  label: string;
  count: number;
  percent: number;
  barClass: string;
  dotClass: string;
  detail?: string;
}

interface ProjectHealthBarProps {
  analytics: ProjectAnalytics;
  size?: "sm" | "md";
  showLegend?: boolean;
  className?: string;
}

export function buildHealthSegments(
  analytics: ProjectAnalytics,
  pendingLabel: string
): HealthSegment[] {
  const total = analytics.totalItems;
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);

  const pendingCount =
    analytics.statusCounts["No final qty"] +
    analytics.statusCounts["No MBT qty"];

  return [
    {
      key: "match",
      label: "Match",
      count: analytics.statusCounts["Match"],
      percent: pct(analytics.statusCounts["Match"]),
      barClass: "bg-emerald-500 dark:bg-emerald-400",
      dotClass: "bg-emerald-500 dark:bg-emerald-400",
    },
    {
      key: "under",
      label: "Under",
      count: analytics.statusCounts["Under"],
      percent: pct(analytics.statusCounts["Under"]),
      barClass: "bg-cyan-600 dark:bg-[#22D3EE]",
      dotClass: "bg-cyan-600 dark:bg-[#22D3EE]",
    },
    {
      key: "over",
      label: "Over",
      count: analytics.statusCounts["Over"],
      percent: pct(analytics.statusCounts["Over"]),
      barClass: "bg-rose-500 dark:bg-rose-400",
      dotClass: "bg-rose-500 dark:bg-rose-400",
    },
    {
      key: "unit_review",
      label: "Unit review",
      count: analytics.unitReviewCount,
      percent: pct(analytics.unitReviewCount),
      barClass: "bg-amber-500 dark:bg-amber-400",
      dotClass: "bg-amber-500 dark:bg-amber-400",
      detail: `${analytics.statusCounts["Check units"]} Check units • ${analytics.statusCounts["Add unit"]} Add unit`,
    },
    {
      key: "pending",
      label: pendingLabel,
      count: pendingCount,
      percent: pct(pendingCount),
      barClass: "bg-slate-400 dark:bg-slate-500",
      dotClass: "bg-slate-400 dark:bg-slate-500",
      detail: `${analytics.statusCounts["No final qty"]} No final qty • ${analytics.statusCounts["No MBT qty"]} No MBT qty`,
    },
  ];
}

export function ProjectHealthBar({
  analytics,
  size = "md",
  showLegend = false,
  className,
}: ProjectHealthBarProps) {
  const { t } = useI18n();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const segments = buildHealthSegments(analytics, t("health.pending"));
  const activeSegments = segments.filter((s) => s.count > 0);
  const hovered = activeSegments.find((s) => s.key === hoveredKey) ?? null;

  return (
    <div className={cn("relative", className)}>
      <div
        role="group"
        aria-label={t("dashboard.healthTitle")}
        className={cn(
          "relative flex w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800",
          size === "sm" ? "h-2" : "h-2.5"
        )}
        onMouseLeave={() => setHoveredKey(null)}
      >
        {analytics.totalItems === 0 ? (
          <div className="h-full w-full bg-slate-200/80 dark:bg-slate-800" />
        ) : (
          activeSegments.map((seg) => (
            <button
              key={seg.key}
              type="button"
              style={{ width: `${seg.percent}%` }}
              onMouseEnter={() => setHoveredKey(seg.key)}
              onFocus={() => setHoveredKey(seg.key)}
              onBlur={() => setHoveredKey(null)}
              aria-label={`${seg.label}: ${seg.count} (${seg.percent.toFixed(1)}%)`}
              className={cn(
                "h-full transition-opacity duration-150 first:rounded-l-full last:rounded-r-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-inset cursor-pointer",
                seg.barClass,
                hoveredKey && hoveredKey !== seg.key
                  ? "opacity-45"
                  : "opacity-100"
              )}
            />
          ))
        )}
      </div>

      {hovered && (
        <div
          role="tooltip"
          className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 shadow-[var(--shadow-popover)] dark:border-slate-700 dark:bg-[#111827] dark:text-[#F8FAFC]"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <span
              className={cn("h-2 w-2 rounded-full", hovered.dotClass)}
              aria-hidden="true"
            />
            <span>{hovered.label}</span>
            <span className="text-slate-400" aria-hidden="true">
              •
            </span>
            <span className="tabular-nums">
              {hovered.count}{" "}
              {hovered.count === 1 ? t("common.item") : t("common.items")} (
              {hovered.percent.toFixed(1)}%)
            </span>
          </div>
          {hovered.detail && (
            <div className="mt-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
              {hovered.detail}
            </div>
          )}
        </div>
      )}

      {showLegend && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          {segments.map((seg) => (
            <button
              key={seg.key}
              type="button"
              disabled={seg.count === 0}
              onMouseEnter={() => seg.count > 0 && setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onFocus={() => seg.count > 0 && setHoveredKey(seg.key)}
              onBlur={() => setHoveredKey(null)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-1 py-0.5 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
                seg.count === 0
                  ? "cursor-default opacity-55"
                  : hoveredKey && hoveredKey !== seg.key
                    ? "cursor-pointer opacity-50"
                    : "cursor-pointer opacity-100"
              )}
            >
              <span
                className={cn("h-2 w-2 shrink-0 rounded-full", seg.dotClass)}
                aria-hidden="true"
              />
              <span className="text-slate-700 dark:text-slate-300">
                {seg.label}
              </span>
              <span className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {seg.count}
              </span>
              {analytics.totalItems > 0 && (
                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                  ({Math.round(seg.percent)}%)
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
