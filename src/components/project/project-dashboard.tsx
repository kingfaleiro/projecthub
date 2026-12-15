"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  Clock,
  DollarSign,
  FileSpreadsheet,
  HelpCircle,
  Lock,
  PieChart as PieChartIcon,
  Plus,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MaterialCategory, Project, ProjectAnalytics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { formatCurrency, formatNumber } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProjectHealthBar } from "@/components/ui/project-health-bar";
import {
  EmptyState,
  KpiCard,
  MissingValue,
} from "@/components/ui/state-feedback";
import { cn } from "@/lib/utils";

interface ProjectDashboardProps {
  project: Project;
  analytics: ProjectAnalytics;
  onNavigateTab: (
    tab: "materials" | "vendors",
    options?: { openImport?: boolean; category?: MaterialCategory | "summary" }
  ) => void;
}

// Accessible, theme-balanced chart fills (higher visibility on both light & dark cards)
const CHART_STATUS_COLORS: Record<string, string> = {
  Match: "#10B981",
  Under: "#06B6D4",
  Over: "#F43F5E",
  "Unit review": "#F59E0B",
  "No final qty": "#94A3B8",
  "No MBT qty": "#64748B",
};

const CHART_STATUS_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Match: CheckCircle2,
  Under: ArrowDownRight,
  Over: AlertTriangle,
  "Unit review": AlertCircle,
  "No final qty": Clock,
  "No MBT qty": HelpCircle,
};

export function ProjectDashboard({
  analytics,
  onNavigateTab,
}: ProjectDashboardProps) {
  const { t } = useI18n();
  const [chartType, setChartType] = useState<"bar" | "donut">("bar");

  const isBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

  const chartData = analytics.dashboardStatusDistribution.map((entry) => ({
    ...entry,
    displayColor: CHART_STATUS_COLORS[entry.key] ?? entry.color,
  }));

  const nonZeroDonutData = chartData.filter((d) => d.count > 0);

  const hasAnyVendorPrices = analytics.vendorSummaries.some(
    (v) => v.quotedItemsCount > 0
  );

  const isQuotesEmpty =
    analytics.categoryAnalytics.length === 0 || !hasAnyVendorPrices;

  // Fully checked items = both quantities present AND valid unit (Match + Under + Over)
  const checkedValidCount =
    analytics.statusCounts["Match"] +
    analytics.statusCounts["Under"] +
    analytics.statusCounts["Over"];

  const categoriesReadyForQuote = analytics.categoryAnalytics.filter(
    (c) => c.eligibleItems.length > 0
  );
  const readyItemsPreview = categoriesReadyForQuote
    .flatMap((c) => c.eligibleItems)
    .slice(0, 4);

  const consolidatedBlocker =
    analytics.totalItems === 0
      ? t("overview.blockerNoMaterials")
      : analytics.eligibleForQuoteCount === 0
        ? t("overview.blockerNoEligible")
        : t("overview.blockerNoComplete");

  return (
    <div className="space-y-5">
      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={`${t("dashboard.kpiTotalBudget")} (USD)`}
          infoTip={t("kpiTip.overviewBudget")}
          icon={
            <Wallet
              className="h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
          }
          value={
            <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
              {formatCurrency(analytics.totalBudget)}
            </div>
          }
          meta={
            <span className="tabular-nums">
              Mat: {formatCurrency(analytics.materialBudget)} • Equip/Fuel:{" "}
              {formatCurrency(analytics.equipmentFuelBudget)}
            </span>
          }
        />

        <KpiCard
          label={t("overview.kpiQuantitiesTitle")}
          infoTip={t("kpiTip.overviewQuantities")}
          icon={
            <CheckSquare
              className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
          }
          value={
            <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px]">
                {checkedValidCount}/{analytics.totalItems}
              </span>
              <span className="font-sans text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {t("overview.checkedValidLabel")}
              </span>
            </div>
          }
          meta={
            <div className="space-y-1 tabular-nums">
              <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {analytics.itemsWithBothQty}/{analytics.totalItems}
                </strong>{" "}
                {t("overview.bothQtyLabel")} ({analytics.itemsWithBothQtyPercent}
                %) •{" "}
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {analytics.eligibleForQuoteCount}
                </strong>{" "}
                {t("overview.eligibleLabel")}
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("materials")}
                className="rounded font-sans text-xs font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] cursor-pointer"
              >
                {t("dashboard.openMaterialCheck")}
              </button>
            </div>
          }
        />

        <KpiCard
          label={t("vendors.consolidatedTotalLabel")}
          infoTip={t("kpiTip.overviewConsolidated")}
          icon={
            analytics.balanceVsBudget !== null && !isBalancePositive ? (
              <TrendingDown
                className="h-4 w-4 text-rose-600 dark:text-rose-400"
                aria-hidden="true"
              />
            ) : (
              <TrendingUp
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )
          }
          value={
            <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
              {analytics.consolidatedProjectTotal !== null ? (
                <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px]">
                  {formatCurrency(analytics.consolidatedProjectTotal)}
                </span>
              ) : (
                <MissingValue
                  size="kpi"
                  showIcon
                  label={t("dashboard.noCompleteQuote")}
                  tooltip={consolidatedBlocker}
                />
              )}
              {analytics.activeCategoriesCount > 0 && (
                <Badge variant="default" className="text-[10px]">
                  {analytics.quotedCategoriesCount}/
                  {analytics.activeCategoriesCount}{" "}
                  {t("dashboard.categoriesQuoted")}
                </Badge>
              )}
            </div>
          }
          meta={
            analytics.consolidatedProjectTotal !== null &&
            analytics.balanceVsBudget !== null &&
            analytics.balanceVsBudgetPercent !== null ? (
              <span className="tabular-nums">
                <span>{t("dashboard.balanceVsBudget")} </span>
                <strong
                  className={cn(
                    "font-semibold",
                    isBalancePositive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-700 dark:text-rose-400"
                  )}
                >
                  {analytics.balanceVsBudget > 0 ? "+" : ""}
                  {formatCurrency(analytics.balanceVsBudget)} (
                  {Math.abs(analytics.balanceVsBudgetPercent).toFixed(1)}%{" "}
                  {isBalancePositive
                    ? t("portfolio.underBudget")
                    : t("portfolio.overBudget")}
                  )
                </strong>
              </span>
            ) : (
              <span className="text-[11px]">{consolidatedBlocker}</span>
            )
          }
        />

        <KpiCard
          label={t("dashboard.kpiSavings")}
          infoTip={t("kpiTip.overviewSavings")}
          icon={
            <DollarSign
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          }
          value={
            analytics.consolidatedSavingsVsNextOffer !== null ? (
              <div className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 sm:text-[26px] tabular-nums">
                {formatCurrency(analytics.consolidatedSavingsVsNextOffer)}
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.needsTwoQuotes")}
                tooltip={t("kpiTip.overviewSavings")}
              />
            )
          }
          meta={
            analytics.consolidatedSavingsVsNextOffer !== null ? (
              t("dashboard.savingsCategoriesHint")
            ) : (
              <>
                {t("dashboard.availableWith2Plus")}{" "}
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("dashboard.twoPlusComplete")}
                </strong>{" "}
                <span className="tabular-nums">
                  ({t("dashboard.currentCount")}: {analytics.quotedCategoriesCount}/
                  {analytics.activeCategoriesCount})
                </span>
              </>
            )
          }
        />
      </div>

      {/* Main Section: Unified Material Check Health + Status Chart & Quotes by Category */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Material Status Chart + Integrated Health Bar (eliminates redundant standalone card) */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{t("dashboard.statusDistTitle")}</CardTitle>
                <Badge variant="default" className="text-[10px] tabular-nums">
                  {analytics.totalItems}{" "}
                  {analytics.totalItems === 1
                    ? t("common.item")
                    : t("common.items")}
                </Badge>
              </div>
              <CardDescription>{t("dashboard.statusDistDesc")}</CardDescription>
            </div>
            <div
              role="group"
              aria-label={t("a11y.chartViewMode")}
              className="flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700/80 dark:bg-[#090D16]"
            >
              <button
                type="button"
                aria-pressed={chartType === "bar"}
                onClick={() => setChartType("bar")}
                className={cn(
                  "flex min-h-7 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                  chartType === "bar"
                    ? "bg-[#2563EB] text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("dashboard.chartBars")}
              </button>
              <button
                type="button"
                aria-pressed={chartType === "donut"}
                onClick={() => setChartType("donut")}
                className={cn(
                  "flex min-h-7 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                  chartType === "donut"
                    ? "bg-[#2563EB] text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                <PieChartIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {t("dashboard.chartDonut")}
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {analytics.totalItems === 0 ? (
              <EmptyState
                compact
                icon={
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                }
                title={t("dashboard.emptyMaterialsTitle")}
                description={t("dashboard.emptyMaterialsDesc")}
                actions={
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        onNavigateTab("materials", { openImport: true })
                      }
                    >
                      <FileSpreadsheet
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {t("dashboard.importMbtBtn")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigateTab("materials")}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("dashboard.addItemBtn")}
                    </Button>
                  </>
                }
              />
            ) : (
              <>
                <div className="mb-3 space-y-1">
                  <ProjectHealthBar analytics={analytics} size="md" />
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {t("dashboard.healthHint")}
                  </p>
                </div>

                <div
                  className="h-52 w-full"
                  role="img"
                  aria-label={`${t("dashboard.statusDistTitle")}: ${chartData
                    .map((d) => `${d.label} ${d.count}`)
                    .join(", ")}`}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === "bar" ? (
                      <BarChart
                        data={chartData}
                        margin={{ top: 10, right: 8, left: -20, bottom: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--chart-grid)"
                        />
                        <XAxis
                          dataKey="label"
                          interval={0}
                          tick={{ fontSize: 10, fill: "var(--chart-axis)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--chart-cursor)" }}
                          contentStyle={{
                            borderRadius: "8px",
                            backgroundColor: "var(--chart-tooltip-bg)",
                            border: "1px solid var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            fontSize: "12px",
                          }}
                          itemStyle={{ color: "var(--chart-tooltip-text)" }}
                          labelStyle={{
                            color: "var(--chart-tooltip-text)",
                            fontWeight: 600,
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name={t("common.items")}
                          radius={[5, 5, 0, 0]}
                          maxBarSize={36}
                        >
                          {chartData.map((entry) => (
                            <Cell key={entry.key} fill={entry.displayColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    ) : (
                      <PieChart>
                        <Pie
                          data={nonZeroDonutData}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={86}
                          paddingAngle={3}
                          stroke="var(--bg-surface)"
                          strokeWidth={2}
                        >
                          {nonZeroDonutData.map((entry) => (
                            <Cell key={entry.key} fill={entry.displayColor} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: "8px",
                            backgroundColor: "var(--chart-tooltip-bg)",
                            border: "1px solid var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            fontSize: "12px",
                          }}
                          itemStyle={{ color: "var(--chart-tooltip-text)" }}
                        />
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-[#1F2937] sm:grid-cols-3">
                  {chartData.map((item) => {
                    const StatusIcon =
                      CHART_STATUS_ICONS[item.key] ?? CheckCircle2;
                    const pct =
                      analytics.totalItems > 0
                        ? Math.round((item.count / analytics.totalItems) * 100)
                        : 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-slate-50/80 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-[#090D16]"
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            style={{ color: item.displayColor }}
                            className="shrink-0"
                            aria-hidden="true"
                          >
                            <StatusIcon className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-300">
                            {item.label}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                          {item.count}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Per-Category Quotes Breakdown Card */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle>{t("dashboard.vendorsCategoryTitle")}</CardTitle>
              <CardDescription>
                {t("dashboard.vendorsCategoryDesc")}
              </CardDescription>
            </div>
            {!isQuotesEmpty && (
              <Button
                variant="outline"
                size="sm"
                className="self-start sm:self-auto"
                onClick={() =>
                  onNavigateTab("vendors", { category: "summary" })
                }
              >
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                {t("dashboard.manageQuotesBtn")}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isQuotesEmpty ? (
              <div className="space-y-3">
                <EmptyState
                  compact
                  icon={<Scale className="h-5 w-5" aria-hidden="true" />}
                  title={t("dashboard.emptyVendorsTitle")}
                  description={
                    analytics.totalItems === 0
                      ? t("overview.blockerNoMaterials")
                      : analytics.eligibleForQuoteCount > 0
                        ? `${analytics.eligibleForQuoteCount} ${t("dashboard.emptyVendorsWithEligible")}`
                        : t("dashboard.emptyVendorsNoEligible")
                  }
                  actions={
                    analytics.totalItems === 0 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigateTab("materials")}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("overview.ctaOpenMaterials")}
                      </Button>
                    ) : analytics.eligibleForQuoteCount === 0 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigateTab("materials")}
                      >
                        <CheckSquare
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {t("overview.ctaFillFinalQty")}
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigateTab("vendors")}
                      >
                        <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("overview.ctaOpenVendors")}
                      </Button>
                    )
                  }
                />

                {categoriesReadyForQuote.length > 0 && (
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-[#090D16]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                      {t("overview.readyCategoriesTitle")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {categoriesReadyForQuote.map((cat) => (
                        <button
                          key={cat.category}
                          type="button"
                          onClick={() =>
                            onNavigateTab("vendors", { category: cat.category })
                          }
                          className="inline-flex min-h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200 dark:hover:border-[#60A5FA] dark:hover:text-[#22D3EE] cursor-pointer"
                        >
                          <span>{cat.category}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                            {cat.eligibleItems.length}
                          </span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                    {readyItemsPreview.length > 0 && (
                      <div className="mt-3 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                        <p className="text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                          {t("overview.readyItemsPreview")}
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {readyItemsPreview.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300"
                            >
                              <span className="truncate font-medium">
                                {item.quoteItem || item.material}
                              </span>
                              <span className="shrink-0 font-mono text-slate-600 tabular-nums dark:text-slate-400">
                                {formatNumber(item.finalQty)} {item.unit}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {analytics.eligibleForQuoteCount >
                          readyItemsPreview.length && (
                          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
                            +
                            {analytics.eligibleForQuoteCount -
                              readyItemsPreview.length}{" "}
                            {t("overview.moreItemsSuffix")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              analytics.categoryAnalytics.map((cat) => {
                const chosen = cat.chosenVendor;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() =>
                      onNavigateTab("vendors", { category: cat.category })
                    }
                    className={cn(
                      "flex w-full flex-col gap-2 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] sm:flex-row sm:items-center sm:justify-between cursor-pointer",
                      chosen
                        ? cat.selectionMode === "manual"
                          ? "border-blue-200 bg-blue-50/35 hover:border-blue-300 dark:border-blue-500/35 dark:bg-blue-500/10"
                          : "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300 dark:border-emerald-500/35 dark:bg-emerald-500/10"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60 dark:border-slate-800 dark:bg-[#090D16] dark:hover:border-slate-700"
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                          {cat.category}
                        </span>
                        <Badge variant="default" className="text-[10px]">
                          {cat.selectedItems.length}/{cat.eligibleItems.length}{" "}
                          {t("common.items")}
                        </Badge>
                        {chosen && cat.selectionMode === "manual" && (
                          <Badge variant="cobalt">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            {chosen.name}
                          </Badge>
                        )}
                        {chosen && cat.selectionMode === "auto" && (
                          <Badge variant="success">
                            <Award className="h-3 w-3" aria-hidden="true" />
                            {chosen.name}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
                        {chosen ? (
                          <>
                            {t("dashboard.materialsLabel")}{" "}
                            {formatCurrency(chosen.itemsSubtotal)} •{" "}
                            {t("dashboard.freightLabel")}{" "}
                            {formatCurrency(chosen.freight)} •{" "}
                            {cat.completeVendors.length}/{cat.vendors.length}{" "}
                            {t("vendors.completeShort")}
                          </>
                        ) : (
                          `${cat.vendors.length} ${t("vendors.colVendorsStatus").toLowerCase()} • ${t("vendors.awaitingCategoryQuote")}`
                        )}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end tabular-nums">
                      <div className="text-left sm:text-right">
                        {chosen ? (
                          <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(chosen.totalQuote)}
                          </div>
                        ) : (
                          <Badge variant="warning">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {t("state.pending")}
                          </Badge>
                        )}
                        {cat.savingsVsNextOffer !== null && (
                          <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            {cat.savingsVsNextOffer >= 0 ? "+" : ""}
                            {formatCurrency(cat.savingsVsNextOffer)}{" "}
                            {t("dashboard.vsSecondOffer")}
                          </div>
                        )}
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
