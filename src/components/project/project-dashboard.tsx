"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileDown,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Lock,
  Plus,
  Scale,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { MaterialCategory, Project, ProjectAnalytics } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { formatCurrency, formatNumber } from "@/lib/format";
import {
  computeFinancialPerformance,
  evaluateProjectForAnalytics,
} from "@/lib/analytics";
import {
  buildAnalyticsPdfReport,
  triggerAnalyticsPdfDownload,
} from "@/lib/analytics-pdf";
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
  InlineBanner,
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

const STATUS_META: Record<
  string,
  {
    colorClass: string;
    icon: React.ComponentType<{ className?: string }>;
    group: "attention" | "checked";
  }
> = {
  Over: {
    colorClass: "text-rose-600 dark:text-rose-400",
    icon: AlertTriangle,
    group: "attention",
  },
  "Unit review": {
    colorClass: "text-amber-600 dark:text-amber-400",
    icon: AlertCircle,
    group: "attention",
  },
  "No final qty": {
    colorClass: "text-slate-500 dark:text-slate-400",
    icon: Clock,
    group: "attention",
  },
  "No MBT qty": {
    colorClass: "text-slate-500 dark:text-slate-400",
    icon: HelpCircle,
    group: "attention",
  },
  Match: {
    colorClass: "text-emerald-600 dark:text-emerald-400",
    icon: CheckCircle2,
    group: "checked",
  },
  Under: {
    colorClass: "text-cyan-600 dark:text-[#22D3EE]",
    icon: ArrowDownRight,
    group: "checked",
  },
};

export function ProjectDashboard({
  project,
  analytics,
  onNavigateTab,
}: ProjectDashboardProps) {
  const { t, locale } = useI18n();
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleExportProjectPdf = () => {
    setIsExportingPdf(true);
    setExportFeedback(null);
    try {
      const evaluated = evaluateProjectForAnalytics(project);
      const summary = computeFinancialPerformance([evaluated]);
      const result = buildAnalyticsPdfReport({
        mode: "project",
        summary,
        filters: {
          period: "all",
          projectId: project.id,
          status: "all",
        },
        selectedProjectName: project.name,
        totalPortfolioProjectsCount: 1,
        locale,
        generatedAt: new Date(),
      });
      triggerAnalyticsPdfDownload(result);
      setExportFeedback({
        tone: "success",
        text: `${t("dashboard.exportProjectPdfSuccess")} ${result.pageCount} ${t("materials.exportSuccessPages")}.`,
      });
    } catch {
      setExportFeedback({
        tone: "error",
        text: t("dashboard.exportProjectPdfError"),
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const isBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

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

  const pendingCategoriesCount = Math.max(
    0,
    analytics.activeCategoriesCount - analytics.quotedCategoriesCount
  );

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

  const attentionStatuses = analytics.dashboardStatusDistribution.filter(
    (entry) => STATUS_META[entry.key]?.group === "attention"
  );
  const checkedStatuses = analytics.dashboardStatusDistribution.filter(
    (entry) => STATUS_META[entry.key]?.group === "checked"
  );

  const projectAnalyticsHref = `/analytics?project=${encodeURIComponent(project.id)}`;

  return (
    <div className="space-y-5">
      {exportFeedback && (
        <InlineBanner
          tone={exportFeedback.tone}
          onDismiss={() => setExportFeedback(null)}
          dismissLabel={t("common.dismiss")}
        >
          {exportFeedback.text}
        </InlineBanner>
      )}

      {/* Operational KPI Row */}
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
                className="h-4 w-4 text-amber-600 dark:text-amber-400"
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
                      : "text-amber-700 dark:text-amber-400"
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
          label={t("dashboard.kpiOperationalTitle")}
          infoTip={t("dashboard.kpiOperationalTip")}
          icon={
            analytics.alertsCount > 0 || pendingCategoriesCount > 0 ? (
              <AlertTriangle
                className="h-4 w-4 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )
          }
          value={
            analytics.alertsCount > 0 ? (
              <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px]">
                  {analytics.alertsCount}
                </span>
                <span className="font-sans text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                  {t("dashboard.operationalItemsWord")}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-base font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("dashboard.operationalAllClear")}</span>
              </div>
            )
          }
          meta={
            <div className="space-y-1 tabular-nums">
              <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                <strong className="font-semibold text-slate-800 dark:text-slate-200">
                  {pendingCategoriesCount}
                </strong>{" "}
                {t("dashboard.operationalCategoriesPending")}
              </div>
              <Link
                href={projectAnalyticsHref}
                className="inline-flex items-center gap-1 rounded font-sans text-xs font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE]"
              >
                <BarChart3 className="h-3 w-3" aria-hidden="true" />
                {t("dashboard.viewFinancialAnalytics")} →
              </Link>
            </div>
          }
        />
      </div>

      {/* Focused Operational Workspace: Material Readiness & Quotes by Category */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Compact Operational Readiness Panel (replaces general Bar/Donut chart while preserving all status data) */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{t("dashboard.readinessTitle")}</CardTitle>
                <Badge variant="default" className="text-[10px] tabular-nums">
                  {analytics.totalItems}{" "}
                  {analytics.totalItems === 1
                    ? t("common.item")
                    : t("common.items")}
                </Badge>
              </div>
              <CardDescription>{t("dashboard.readinessDesc")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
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
                <div className="space-y-1.5">
                  <ProjectHealthBar analytics={analytics} size="md" />
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {t("dashboard.healthHint")}
                  </p>
                </div>

                {/* Grouped Operational Breakdown (all 6 status counts preserved without chart bloat) */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t("dashboard.attentionGroup")}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {attentionStatuses.map((item) => {
                        const meta = STATUS_META[item.key];
                        const StatusIcon = meta?.icon ?? AlertCircle;
                        const pct =
                          analytics.totalItems > 0
                            ? Math.round(
                                (item.count / analytics.totalItems) * 100
                              )
                            : 0;
                        return (
                          <div
                            key={item.key}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-[#090D16]"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <StatusIcon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  meta?.colorClass
                                )}
                                aria-hidden="true"
                              />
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
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t("dashboard.checkedGroup")}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {checkedStatuses.map((item) => {
                        const meta = STATUS_META[item.key];
                        const StatusIcon = meta?.icon ?? CheckCircle2;
                        const pct =
                          analytics.totalItems > 0
                            ? Math.round(
                                (item.count / analytics.totalItems) * 100
                              )
                            : 0;
                        return (
                          <div
                            key={item.key}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-[#090D16]"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <StatusIcon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  meta?.colorClass
                                )}
                                aria-hidden="true"
                              />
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
                  </div>
                </div>

                {/* Operational Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-[#1F2937]">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigateTab("materials")}
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("overview.ctaOpenMaterials")}
                  </Button>
                  <Button
                    variant="ghost"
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
                </div>
              </>
            )}

            {/* Direct Handoff Banner to Dedicated Financial Performance Page & Project PDF Report */}
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/50 p-3 text-xs dark:border-blue-500/25 dark:bg-blue-500/10">
              <div className="space-y-2.5">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("dashboard.viewFinancialAnalyticsFull")}
                  </p>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                    {analytics.consolidatedSavingsVsNextOffer !== null ? (
                      <>
                        {t("dashboard.potentialSavingsPreview")}{" "}
                        <strong className="font-semibold text-cyan-800 dark:text-[#22D3EE] tabular-nums">
                          {analytics.consolidatedSavingsVsNextOffer > 0
                            ? "+"
                            : ""}
                          {formatCurrency(
                            analytics.consolidatedSavingsVsNextOffer
                          )}
                        </strong>
                      </>
                    ) : (
                      t("dashboard.financialBannerHint")
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={projectAnalyticsHref}>
                    <Button variant="outline" size="sm">
                      <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("dashboard.viewFinancialAnalytics")}
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportProjectPdf}
                    disabled={isExportingPdf}
                  >
                    {isExportingPdf ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileDown
                        className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
                        aria-hidden="true"
                      />
                    )}
                    {isExportingPdf
                      ? t("materials.exportingBtn")
                      : t("dashboard.exportProjectPdf")}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Per-Category Quotes Breakdown Card */}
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
                          <div className="text-[11px] font-medium text-cyan-800 dark:text-[#22D3EE]">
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
