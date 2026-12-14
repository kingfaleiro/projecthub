"use client";

import React, { useState } from "react";
import {
  Award,
  BarChart3,
  CheckSquare,
  DollarSign,
  FileSpreadsheet,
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
import { Project, ProjectAnalytics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { formatCurrency, formatDateShort } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VendorStatusBadge } from "@/components/ui/status-badges";
import { ProjectHealthBar } from "@/components/ui/project-health-bar";
import { cn } from "@/lib/utils";

interface ProjectDashboardProps {
  project: Project;
  analytics: ProjectAnalytics;
  onNavigateTab: (
    tab: "materials" | "vendors",
    options?: { openImport?: boolean }
  ) => void;
}

export function ProjectDashboard({
  analytics,
  onNavigateTab,
}: ProjectDashboardProps) {
  const { t } = useI18n();
  const [chartType, setChartType] = useState<"bar" | "donut">("bar");

  const isBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

  const nonZeroDonutData = analytics.dashboardStatusDistribution.filter(
    (d) => d.count > 0
  );

  const hasAnyVendorPrices = analytics.vendorSummaries.some(
    (v) => v.quotedItemsCount > 0
  );

  return (
    <div className="space-y-5">
      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.kpiTotalBudget")}
              </span>
              <Wallet className="h-4 w-4 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {formatCurrency(analytics.totalBudget)}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              Mat: {formatCurrency(analytics.materialBudget)} • Equip/Fuel:{" "}
              {formatCurrency(analytics.equipmentFuelBudget)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.kpiBothQty")}
              </span>
              <CheckSquare className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                {analytics.itemsWithBothQty}/{analytics.totalItems}
              </span>
              <span className="text-xs font-semibold text-[#3B82F6] dark:text-[#22D3EE]">
                {analytics.itemsWithBothQtyPercent}%
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {analytics.eligibleForQuoteCount}{" "}
              {t("dashboard.eligibleForQuote")} •{" "}
              <button
                type="button"
                onClick={() => onNavigateTab("materials")}
                className="font-medium text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
              >
                {t("dashboard.openMaterialCheck")}
              </button>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.kpiLowestQuote")}
              </span>
              {analytics.balanceVsBudget !== null && !isBalancePositive ? (
                <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              ) : (
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {analytics.lowestCompleteQuote
                ? formatCurrency(analytics.lowestCompleteQuote.totalQuote)
                : "—"}
            </div>
            {analytics.lowestCompleteQuote &&
            analytics.balanceVsBudget !== null &&
            analytics.balanceVsBudgetPercent !== null ? (
              <p className="mt-2 text-xs tabular-nums">
                <span className="text-slate-500 dark:text-[#94A3B8]">
                  {t("dashboard.balanceVsBudget")}{" "}
                </span>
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
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.noCompleteQuote")} •{" "}
                <button
                  type="button"
                  onClick={() => onNavigateTab("vendors")}
                  className="font-medium text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
                >
                  {t("dashboard.addQuotesLink")}
                </button>
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.kpiSavings")}
              </span>
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 tabular-nums">
              {analytics.savingsVsNextOffer !== null
                ? formatCurrency(analytics.savingsVsNextOffer)
                : "—"}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {analytics.lowestCompleteQuote &&
              analytics.secondLowestCompleteQuote ? (
                <>
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {analytics.lowestCompleteQuote.name}
                  </strong>{" "}
                  {t("dashboard.vsSecondOffer")} (
                  {analytics.secondLowestCompleteQuote.name}:{" "}
                  {formatCurrency(
                    analytics.secondLowestCompleteQuote.totalQuote
                  )}
                  )
                </>
              ) : (
                <>
                  {t("dashboard.availableWith2Plus")}{" "}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    {t("dashboard.twoPlusComplete")}
                  </strong>{" "}
                  ({analytics.completeVendors.length}{" "}
                  {t("dashboard.currentCount")})
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Project Health Segmented Bar Strip */}
      <Card>
        <CardContent className="p-4 sm:px-5">
          <div className="mb-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="uppercase text-xs font-semibold tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.healthTitle")}
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                •
              </span>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                {analytics.totalItems}{" "}
                {analytics.totalItems === 1
                  ? t("common.item")
                  : t("common.items")}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              {t("dashboard.healthHint")}
            </span>
          </div>

          {analytics.totalItems === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#1F2937] dark:bg-[#090D16] sm:flex-row sm:items-center">
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                {t("dashboard.noItemsYet")}
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  onNavigateTab("materials", { openImport: true })
                }
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {t("dashboard.importMbtBtn")}
              </Button>
            </div>
          ) : (
            <ProjectHealthBar analytics={analytics} size="md" showLegend />
          )}
        </CardContent>
      </Card>

      {/* Middle Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Material Status Chart */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle>{t("dashboard.statusDistTitle")}</CardTitle>
              <CardDescription>{t("dashboard.statusDistDesc")}</CardDescription>
            </div>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-[#1F2937]">
              <button
                type="button"
                onClick={() => setChartType("bar")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "bar"
                    ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                <BarChart3 className="h-3 w-3" />
                {t("dashboard.chartBars")}
              </button>
              <button
                type="button"
                onClick={() => setChartType("donut")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "donut"
                    ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                    : "text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                )}
              >
                <PieChartIcon className="h-3 w-3" />
                {t("dashboard.chartDonut")}
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {analytics.totalItems === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center dark:border-[#1F2937] dark:bg-[#090D16]">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#3B82F6] dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#22D3EE]">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {t("dashboard.emptyMaterialsTitle")}
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-[#94A3B8]">
                  {t("dashboard.emptyMaterialsDesc")}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      onNavigateTab("materials", { openImport: true })
                    }
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    {t("dashboard.importMbtBtn")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigateTab("materials")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("dashboard.addItemBtn")}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === "bar" ? (
                      <BarChart
                        data={analytics.dashboardStatusDistribution}
                        margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--chart-grid)"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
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
                          {analytics.dashboardStatusDistribution.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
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
                            <Cell key={entry.key} fill={entry.color} />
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
                  {analytics.dashboardStatusDistribution.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#1F2937] dark:bg-[#090D16]"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                          {item.label}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Vendor Comparative Cards */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>{t("dashboard.vendorsTitle")}</CardTitle>
              <CardDescription>{t("dashboard.vendorsDesc")}</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateTab("vendors")}
            >
              <Scale className="h-3.5 w-3.5" />
              {t("dashboard.manageQuotesBtn")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.vendorSummaries.length === 0 || !hasAnyVendorPrices ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center dark:border-[#1F2937] dark:bg-[#090D16]">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#3B82F6] dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#22D3EE]">
                  <Scale className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {t("dashboard.emptyVendorsTitle")}
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-[#94A3B8]">
                  {analytics.eligibleForQuoteCount > 0
                    ? `${analytics.eligibleForQuoteCount} ${t("dashboard.emptyVendorsWithEligible")}`
                    : t("dashboard.emptyVendorsNoEligible")}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onNavigateTab("vendors")}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("dashboard.addQuotesBtn")}
                  </Button>
                  {analytics.totalItems === 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onNavigateTab("materials", { openImport: true })
                      }
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      {t("dashboard.importMbtBtn")}
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              analytics.vendorSummaries.map((vendor) => {
                const isWinner =
                  analytics.lowestCompleteQuote?.vendorId === vendor.vendorId;
                const diffFromWinner =
                  analytics.lowestCompleteQuote &&
                  vendor.status === "Complete" &&
                  !isWinner
                    ? vendor.totalQuote -
                      analytics.lowestCompleteQuote.totalQuote
                    : null;

                return (
                  <div
                    key={vendor.vendorId}
                    className={cn(
                      "rounded-lg border p-4 transition-colors",
                      isWinner
                        ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-500/40 dark:bg-emerald-500/10"
                        : "border-slate-200 bg-white dark:border-[#1F2937] dark:bg-[#090D16]"
                    )}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {vendor.name}
                          </span>
                          <VendorStatusBadge status={vendor.status} />
                          {isWinner && (
                            <Badge variant="success">
                              <Award className="h-3 w-3" />
                              Best Complete Quote
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                          Quote date: {formatDateShort(vendor.quoteDate)} •{" "}
                          {t("dashboard.materialsLabel")}{" "}
                          {formatCurrency(vendor.itemsSubtotal)} •{" "}
                          {t("dashboard.freightLabel")}{" "}
                          {formatCurrency(vendor.freight)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right tabular-nums">
                        <div
                          className={cn(
                            "text-lg font-bold",
                            isWinner
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-slate-900 dark:text-[#F8FAFC]"
                          )}
                        >
                          {vendor.quotedItemsCount > 0 || vendor.freight > 0
                            ? formatCurrency(vendor.totalQuote)
                            : "—"}
                        </div>
                        {diffFromWinner !== null && (
                          <div className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
                            +{formatCurrency(diffFromWinner)}{" "}
                            {t("dashboard.vsBestOffer")}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-medium text-slate-600 dark:text-[#94A3B8]">
                          {vendor.quotedItemsCount}/
                          {vendor.totalEligibleItemsCount}{" "}
                          {t("dashboard.quotedItems")}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {vendor.completionPercent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2937]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            vendor.status === "Complete"
                              ? "bg-emerald-500"
                              : vendor.status === "Pending"
                                ? "bg-amber-500"
                                : "bg-slate-300 dark:bg-slate-600"
                          )}
                          style={{ width: `${vendor.completionPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
