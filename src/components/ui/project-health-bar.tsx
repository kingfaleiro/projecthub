"use client";

import React, { useState } from "react";
import { ProjectAnalytics } from "@/lib/types";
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
  analytics: ProjectAnalytics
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
      barClass: "bg-emerald-500 dark:bg-emerald-500",
      dotClass: "bg-emerald-500",
    },
    {
      key: "under",
      label: "Under",
      count: analytics.statusCounts["Under"],
      percent: pct(analytics.statusCounts["Under"]),
      barClass: "bg-[#0F766E] dark:bg-teal-500",
      dotClass: "bg-[#0F766E] dark:bg-teal-500",
    },
    {
      key: "over",
      label: "Over",
      count: analytics.statusCounts["Over"],
      percent: pct(analytics.statusCounts["Over"]),
      barClass: "bg-rose-500 dark:bg-rose-500",
      dotClass: "bg-rose-500",
    },
    {
      key: "unit_review",
      label: "Unit review",
      count: analytics.unitReviewCount,
      percent: pct(analytics.unitReviewCount),
      barClass: "bg-amber-500 dark:bg-amber-500",
      dotClass: "bg-amber-500",
      detail: `${analytics.statusCounts["Check units"]} Check units • ${analytics.statusCounts["Add unit"]} Add unit`,
    },
    {
      key: "pending",
      label: "Pendentes",
      count: pendingCount,
      percent: pct(pendingCount),
      barClass: "bg-slate-300 dark:bg-slate-600",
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
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const segments = buildHealthSegments(analytics);
  const activeSegments = segments.filter((s) => s.count > 0);
  const hovered = activeSegments.find((s) => s.key === hoveredKey) ?? null;

  return (
    <div className={cn("relative", className)}>
      {/* Segmented horizontal bar */}
      <div
        className={cn(
          "relative flex w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800",
          size === "sm" ? "h-1.5" : "h-2.5"
        )}
        onMouseLeave={() => setHoveredKey(null)}
      >
        {analytics.totalItems === 0 ? (
          <div className="h-full w-full bg-slate-200/70 dark:bg-slate-800" />
        ) : (
          activeSegments.map((seg) => (
            <div
              key={seg.key}
              style={{ width: `${seg.percent}%` }}
              onMouseEnter={() => setHoveredKey(seg.key)}
              onFocus={() => setHoveredKey(seg.key)}
              tabIndex={0}
              aria-label={`${seg.label}: ${seg.count} itens (${seg.percent.toFixed(1)}%)`}
              className={cn(
                "h-full transition-opacity duration-150 first:rounded-l-full last:rounded-r-full cursor-pointer",
                seg.barClass,
                hoveredKey && hoveredKey !== seg.key
                  ? "opacity-45"
                  : "opacity-100"
              )}
            />
          ))
        )}
      </div>

      {/* Hover Tooltip */}
      {hovered && (
        <div
          role="tooltip"
          className="pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center gap-1.5 font-semibold tabular-nums">
            <span className={cn("h-2 w-2 rounded-full", hovered.dotClass)} />
            <span>{hovered.label}</span>
            <span className="text-slate-400">•</span>
            <span>
              {hovered.count} {hovered.count === 1 ? "item" : "itens"} (
              {hovered.percent.toFixed(1)}%)
            </span>
          </div>
          {hovered.detail && (
            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
              {hovered.detail}
            </div>
          )}
        </div>
      )}

      {/* Optional Executive Legend */}
      {showLegend && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
          {segments.map((seg) => (
            <button
              key={seg.key}
              type="button"
              onMouseEnter={() => seg.count > 0 && setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={cn(
                "inline-flex items-center gap-1.5 transition-opacity tabular-nums",
                seg.count === 0
                  ? "opacity-50"
                  : hoveredKey && hoveredKey !== seg.key
                    ? "opacity-50"
                    : "opacity-100"
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", seg.dotClass)} />
              <span className="text-slate-600 dark:text-slate-400">
                {seg.label}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {seg.count}
              </span>
              {analytics.totalItems > 0 && (
                <span className="text-slate-400 dark:text-slate-500">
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
