"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BarChart3,
  CalendarClock,
  Clock,
  DollarSign,
  FileDown,
  FolderKanban,
  Info,
  Layers,
  Loader2,
  Lock,
  Scale,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import {
  AnalyticsPeriodFilter,
  AnalyticsStatusFilter,
  CategoryComparisonDetail,
  computeFinancialPerformance,
  evaluateProjectForAnalytics,
  filterEvaluatedProjects,
  formatMonthKeyLabel,
  getAvailableReferenceMonths,
} from "@/lib/analytics";
import {
  buildAnalyticsPdfReport,
  triggerAnalyticsPdfDownload,
} from "@/lib/analytics-pdf";
import {
  formatCurrency,
  formatCurrencyCompact,
  formatPercent,
} from "@/lib/format";
import { ProjectStatus } from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import {
  EmptyState,
  InlineBanner,
  KpiCard,
  LoadingState,
  MissingValue,
} from "@/components/ui/state-feedback";
import { cn } from "@/lib/utils";

type CategorySubFilter = "all" | "comparable" | "manual" | "pending";

interface BudgetChartDatum {
  projectId: string;
  shortName: string;
  fullName: string;
  budget: number;
  quoted: number;
  isOverBudget: boolean;
  balance: number | null;
  balancePercent: number | null;
  quotedCategories: number;
  activeCategories: number;
}

function truncateLabel(value: string, maxLen = 20): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, maxLen - 1).trimEnd()}…`;
}

export function AnalyticsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale } = useI18n();
  const { projects, isLoading, syncError, clearSyncError } = useAppStore();

  const urlProjectId = searchParams.get("project");
  const [period, setPeriod] = useState<AnalyticsPeriodFilter>("all");
  const [projectId, setProjectId] = useState<string>(urlProjectId || "all");
  const [status, setStatus] = useState<AnalyticsStatusFilter>("all");
  const [categoryFilter, setCategoryFilter] =
    useState<CategorySubFilter>("all");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Keep project selector synchronized with URL param when deep-linked from a project
  useEffect(() => {
    if (urlProjectId) {
      setProjectId(urlProjectId);
    } else {
      setProjectId("all");
    }
  }, [urlProjectId]);

  const evaluatedProjects = useMemo(
    () => projects.map((project) => evaluateProjectForAnalytics(project)),
    [projects]
  );

  // If URL requested a project that no longer exists, fall back cleanly to "all"
  const effectiveProjectId = useMemo(() => {
    if (projectId === "all") return "all";
    return projects.some((p) => p.id === projectId) ? projectId : "all";
  }, [projectId, projects]);

  const availableMonths = useMemo(
    () => getAvailableReferenceMonths(evaluatedProjects),
    [evaluatedProjects]
  );

  const filteredProjects = useMemo(
    () =>
      filterEvaluatedProjects(evaluatedProjects, {
        period,
        projectId: effectiveProjectId,
        status,
      }),
    [evaluatedProjects, period, effectiveProjectId, status]
  );

  const summary = useMemo(
    () => computeFinancialPerformance(filteredProjects),
    [filteredProjects]
  );

  const selectedProjectObj = useMemo(
    () =>
      effectiveProjectId !== "all"
        ? projects.find((p) => p.id === effectiveProjectId) ?? null
        : null,
    [effectiveProjectId, projects]
  );

  const handleProjectFilterChange = (nextId: string) => {
    setProjectId(nextId);
    if (nextId === "all") {
      router.replace("/analytics");
    } else {
      router.replace(`/analytics?project=${encodeURIComponent(nextId)}`);
    }
  };

  const handleClearFilters = () => {
    setPeriod("all");
    setStatus("all");
    handleProjectFilterChange("all");
  };

  const handleExportPdfReport = () => {
    setIsExportingPdf(true);
    setExportFeedback(null);
    try {
      const result = buildAnalyticsPdfReport({
        mode: "analytics",
        summary,
        filters: {
          period,
          projectId: effectiveProjectId,
          status,
        },
        selectedProjectName: selectedProjectObj?.name ?? null,
        totalPortfolioProjectsCount: projects.length,
        locale,
        generatedAt: new Date(),
      });
      triggerAnalyticsPdfDownload(result);
      setExportFeedback({
        tone: "success",
        text: `${t("analytics.exportPdfSuccess")} ${result.pageCount} ${t("materials.exportSuccessPages")}.`,
      });
    } catch {
      setExportFeedback({
        tone: "error",
        text: t("analytics.exportPdfError"),
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const hasActiveFilters =
    period !== "all" || effectiveProjectId !== "all" || status !== "all";

  const budgetChartData: BudgetChartDatum[] = useMemo(() => {
    return summary.projects
      .filter((entry) => entry.analytics.consolidatedProjectTotal !== null)
      .map((entry) => ({
        projectId: entry.project.id,
        shortName: truncateLabel(entry.project.name, 22),
        fullName: entry.project.name,
        budget: entry.analytics.totalBudget,
        quoted: entry.analytics.consolidatedProjectTotal ?? 0,
        isOverBudget: entry.budgetPosition === "over",
        balance: entry.analytics.balanceVsBudget,
        balancePercent: entry.analytics.balanceVsBudgetPercent,
        quotedCategories: entry.analytics.quotedCategoriesCount,
        activeCategories: entry.analytics.activeCategoriesCount,
      }));
  }, [summary.projects]);

  const filteredCategoryRows = useMemo(() => {
    return summary.categoryRows.filter((row) => {
      if (categoryFilter === "all") return true;
      if (categoryFilter === "comparable") return row.isComparable;
      if (categoryFilter === "manual") return row.selectionMode === "manual";
      return row.completeVendorsCount === 0;
    });
  }, [summary.categoryRows, categoryFilter]);

  const temporalChartData = useMemo(() => {
    return summary.temporalEvolution.points.map((point) => ({
      ...point,
      label: formatMonthKeyLabel(point.monthKey, locale),
    }));
  }, [summary.temporalEvolution.points, locale]);

  if (isLoading) {
    return <LoadingState label={t("analytics.loading")} />;
  }

  const isBalancePositive =
    summary.balanceVsBudget !== null && summary.balanceVsBudget >= 0;
  const isPotentialPositive =
    summary.selectedVsNextEligibleDelta !== null &&
    summary.selectedVsNextEligibleDelta >= 0;

  const categoryCoveragePercent =
    summary.totalActiveCategoriesCount > 0
      ? Math.round(
          (summary.categoriesWithCompleteQuoteCount /
            summary.totalActiveCategoriesCount) *
            100
        )
      : 0;

  const singleCompleteCategoriesCount = Math.max(
    0,
    summary.categoriesWithCompleteQuoteCount -
      summary.categoriesWithTwoPlusCompleteCount
  );

  const periodLabel = (value: AnalyticsPeriodFilter): string => {
    if (value === "all") return t("analytics.periodAll");
    if (value === "30d") return t("analytics.period30d");
    if (value === "90d") return t("analytics.period90d");
    if (value === "365d") return t("analytics.period365d");
    return formatMonthKeyLabel(value.slice("month:".length), locale);
  };

  const renderCategoryDelta = (row: CategoryComparisonDetail) => {
    if (row.deltaVsNextEligible !== null) {
      const positive = row.deltaVsNextEligible >= 0;
      return (
        <span
          className={cn(
            "font-semibold tabular-nums",
            positive
              ? "text-emerald-700 dark:text-emerald-400"
              : "text-amber-700 dark:text-amber-400"
          )}
        >
          {positive ? "+" : ""}
          {formatCurrency(row.deltaVsNextEligible)}
        </span>
      );
    }

    if (row.selectionMode === "manual" && !row.chosenIsComplete) {
      return (
        <MissingValue
          label={t("analytics.partialManualCell")}
          tooltip={t("vendors.incompleteChosenWarn")}
        />
      );
    }

    if (row.completeVendorsCount === 1) {
      return (
        <MissingValue
          label={t("analytics.awaitingSecondOffer")}
          tooltip={t("analytics.kpiPotentialSavingsTip")}
        />
      );
    }

    return (
      <MissingValue
        label={t("analytics.stateAwaitingComplete")}
        tooltip={t("vendors.winnerCompleteRuleTip")}
      />
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#22D3EE]">
            {t("analytics.eyebrow")}
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {t("analytics.title")}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
            {t("analytics.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportPdfReport}
            disabled={isExportingPdf || projects.length === 0}
          >
            {isExportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <FileDown
                className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
                aria-hidden="true"
              />
            )}
            {isExportingPdf
              ? t("materials.exportingBtn")
              : t("analytics.exportPdfBtn")}
          </Button>
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {t("analytics.backToPortfolio")}
            </Button>
          </Link>
          {selectedProjectObj && (
            <Link href={`/project?id=${selectedProjectObj.id}&tab=overview`}>
              <Button variant="primary" size="sm">
                {t("analytics.openProject")}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          )}
        </div>
      </div>

      {exportFeedback && (
        <InlineBanner
          tone={exportFeedback.tone}
          onDismiss={() => setExportFeedback(null)}
          dismissLabel={t("common.dismiss")}
        >
          {exportFeedback.text}
        </InlineBanner>
      )}

      {syncError && (
        <InlineBanner
          tone="error"
          title={t("portfolio.firestoreWarn")}
          onDismiss={clearSyncError}
          dismissLabel={t("common.dismiss")}
        >
          {syncError}
        </InlineBanner>
      )}

      {/* Global Analytics Filters Toolbar */}
      <div className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          {/* Period Filter */}
          <div className="space-y-1 md:col-span-3">
            <label
              htmlFor="analytics-period-filter"
              className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]"
            >
              <span>{t("analytics.filterPeriod")}</span>
              <span
                tabIndex={0}
                role="img"
                title={t("analytics.filterPeriodTip")}
                aria-label={t("analytics.filterPeriodTip")}
                className="inline-flex rounded-full text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-500 dark:hover:text-slate-200"
              >
                <Info className="h-3 w-3" aria-hidden="true" />
              </span>
            </label>
            <select
              id="analytics-period-filter"
              value={period}
              onChange={(e) =>
                setPeriod(e.target.value as AnalyticsPeriodFilter)
              }
              className="h-9 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
            >
              <option value="all">{t("analytics.periodAll")}</option>
              <option value="30d">{t("analytics.period30d")}</option>
              <option value="90d">{t("analytics.period90d")}</option>
              <option value="365d">{t("analytics.period365d")}</option>
              {availableMonths.length > 0 && (
                <optgroup label={t("analytics.periodMonthsGroup")}>
                  {availableMonths.map((monthKey) => (
                    <option key={monthKey} value={`month:${monthKey}`}>
                      {formatMonthKeyLabel(monthKey, locale)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Project Filter */}
          <div className="space-y-1 md:col-span-4">
            <label
              htmlFor="analytics-project-filter"
              className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]"
            >
              {t("analytics.filterProject")}
            </label>
            <select
              id="analytics-project-filter"
              value={effectiveProjectId}
              onChange={(e) => handleProjectFilterChange(e.target.value)}
              disabled={projects.length === 0}
              className="h-9 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
            >
              <option value="all">
                {t("analytics.allProjects")} ({projects.length})
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.revision})
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="space-y-1 md:col-span-5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
              {t("analytics.filterStatus")}
            </span>
            <div
              role="group"
              aria-label={t("analytics.filterStatus")}
              className="flex flex-wrap items-center gap-1"
            >
              {(
                [
                  { key: "all", label: t("common.all") },
                  { key: "active", label: t("status.active") },
                  { key: "review", label: t("status.review") },
                  { key: "awarded", label: t("status.awarded") },
                  { key: "archived", label: t("status.archived") },
                ] as { key: AnalyticsStatusFilter; label: string }[]
              ).map((item) => {
                const active = status === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(item.key)}
                    className={cn(
                      "min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                      active
                        ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        : "border border-slate-200/80 bg-slate-50/80 text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Scope / Clear Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-[#1F2937]">
          <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {summary.totalProjectsCount}
              </strong>{" "}
              {t("portfolio.projectsWord")} •{" "}
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {summary.totalActiveCategoriesCount}
              </strong>{" "}
              {t("analytics.activeCategoriesWord")}{" "}
              {t("analytics.scopeSummary")}
            </span>
            {hasActiveFilters && (
              <>
                <span aria-hidden="true">•</span>
                {period !== "all" && (
                  <Badge variant="cobalt">{periodLabel(period)}</Badge>
                )}
                {selectedProjectObj && (
                  <Badge variant="default">{selectedProjectObj.name}</Badge>
                )}
                {status !== "all" && (
                  <Badge variant="cobalt">
                    {t(`status.${status as ProjectStatus}`)}
                  </Badge>
                )}
              </>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15 cursor-pointer"
            >
              {t("common.clearFilters")}
            </button>
          )}
        </div>
      </div>

      {/* Empty State when 0 projects match */}
      {summary.totalProjectsCount === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title={
            projects.length === 0
              ? t("analytics.emptyZeroTitle")
              : t("analytics.emptyTitle")
          }
          description={
            projects.length === 0
              ? t("analytics.emptyZeroDesc")
              : t("analytics.emptyDesc")
          }
          actions={
            <>
              {hasActiveFilters && projects.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                >
                  {t("common.clearFilters")}
                </Button>
              )}
              <Link href="/">
                <Button variant="primary" size="sm">
                  {t("analytics.goToPortfolio")}
                </Button>
              </Link>
            </>
          }
        />
      ) : (
        <>
          {/* Methodological Basis Strip (prevents conflating Budget, Quoted, Committed, Paid & Potential Savings) */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-[#0D1321] dark:text-[#94A3B8]">
            <div className="flex items-start gap-2">
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("analytics.methodTitle")}
                </p>
                <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-4">
                  <span>{t("analytics.methodBudget")}</span>
                  <span>{t("analytics.methodQuoted")}</span>
                  <span>{t("analytics.methodCommitted")}</span>
                  <span>{t("analytics.methodSavings")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* KPI Row 1: Budget, Consolidated Quoted, Awarded Committed, Budget Position */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={t("analytics.kpiBudgetTitle")}
              infoTip={t("analytics.kpiBudgetTip")}
              icon={
                <Wallet
                  className="h-4 w-4 text-slate-500 dark:text-slate-400"
                  aria-hidden="true"
                />
              }
              value={
                <div className="space-y-1">
                  <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {formatCurrency(summary.totalBudget)}
                  </div>
                  <Badge variant="default" className="text-[10px] tabular-nums">
                    {summary.totalProjectsCount} {t("portfolio.projectsWord")}
                  </Badge>
                </div>
              }
              meta={
                <span className="tabular-nums">
                  Mat: {formatCurrency(summary.totalMaterialBudget)} • Equip:{" "}
                  {formatCurrency(summary.totalEquipmentFuelBudget)}
                </span>
              }
            />

            <KpiCard
              label={t("analytics.kpiQuotedTitle")}
              infoTip={t("analytics.kpiQuotedTip")}
              icon={
                <DollarSign
                  className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                  aria-hidden="true"
                />
              }
              value={
                summary.totalQuotedConsolidated !== null ? (
                  <div className="space-y-1">
                    <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatCurrency(summary.totalQuotedConsolidated)}
                    </div>
                    <Badge variant="cobalt" className="text-[10px] tabular-nums">
                      {summary.quotedProjectsCount}/{summary.totalProjectsCount}{" "}
                      {t("portfolio.quotedProjectsWord")}
                    </Badge>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("analytics.stateAwaitingComplete")}
                    tooltip={t("analytics.kpiQuotedTip")}
                  />
                )
              }
              meta={
                summary.totalQuotedConsolidated !== null ? (
                  <span className="tabular-nums">
                    {t("dashboard.materialsLabel")}{" "}
                    {formatCurrency(summary.totalMaterialsSubtotal)} •{" "}
                    {t("dashboard.freightLabel")}{" "}
                    {formatCurrency(summary.totalFreightTotal)}
                  </span>
                ) : (
                  t("overview.blockerNoComplete")
                )
              }
            />

            <KpiCard
              label={t("analytics.kpiCommittedTitle")}
              infoTip={t("analytics.kpiCommittedTip")}
              icon={
                <Award
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              }
              value={
                summary.awardedCommittedTotal !== null ? (
                  <div className="space-y-1">
                    <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatCurrency(summary.awardedCommittedTotal)}
                    </div>
                    <Badge
                      variant="success"
                      className="text-[10px] tabular-nums"
                    >
                      {summary.awardedProjectsWithQuotesCount}{" "}
                      {t("portfolio.awardedCountSuffix")} •{" "}
                      {t("analytics.badgeAwardedOnly")}
                    </Badge>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("analytics.stateNoAwarded")}
                    tooltip={t("analytics.kpiCommittedTip")}
                  />
                )
              }
              meta={
                summary.awardedCommittedTotal !== null
                  ? t("analytics.committedPaymentNote")
                  : t("analytics.noAwardedMeta")
              }
            />

            <KpiCard
              label={t("analytics.kpiBalanceTitle")}
              infoTip={t("analytics.kpiBalanceTip")}
              icon={
                summary.balanceVsBudget !== null && !isBalancePositive ? (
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
                summary.balanceVsBudget !== null ? (
                  <div className="space-y-1">
                    <div
                      className={cn(
                        "text-2xl font-bold tracking-tight tabular-nums",
                        isBalancePositive
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {summary.balanceVsBudget > 0 ? "+" : ""}
                      {formatCurrency(summary.balanceVsBudget)}
                    </div>
                    <Badge variant="default" className="text-[10px]">
                      {t("analytics.badgeQuotedScope")} (
                      {summary.quotedProjectsCount})
                    </Badge>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("analytics.stateAwaitingComplete")}
                    tooltip={t("analytics.kpiBalanceTip")}
                  />
                )
              }
              meta={
                summary.balanceVsBudgetPercent !== null ? (
                  <span className="tabular-nums">
                    <strong
                      className={cn(
                        "font-semibold",
                        isBalancePositive
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {Math.abs(summary.balanceVsBudgetPercent).toFixed(1)}%{" "}
                      {isBalancePositive
                        ? t("analytics.underBudgetMarginLabel")
                        : t("analytics.overBudgetVarianceLabel")}
                    </strong>
                  </span>
                ) : (
                  t("portfolio.awaitingComplete")
                )
              }
            />
          </div>

          {/* KPI Row 2: Potential Savings (Estimated), Realized Savings (Transparent Limit), Complete Quote Coverage */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <KpiCard
              tone={
                summary.selectedVsNextEligibleDelta !== null &&
                isPotentialPositive
                  ? "info"
                  : "default"
              }
              label={t("analytics.kpiPotentialSavingsTitle")}
              infoTip={t("analytics.kpiPotentialSavingsTip")}
              icon={
                <Scale
                  className="h-4 w-4 text-[#0891B2] dark:text-[#22D3EE]"
                  aria-hidden="true"
                />
              }
              value={
                summary.selectedVsNextEligibleDelta !== null ? (
                  <div className="space-y-1.5">
                    <div
                      className={cn(
                        "text-2xl font-bold tracking-tight tabular-nums",
                        isPotentialPositive
                          ? "text-cyan-800 dark:text-[#22D3EE]"
                          : "text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {summary.selectedVsNextEligibleDelta > 0 ? "+" : ""}
                      {formatCurrency(summary.selectedVsNextEligibleDelta)}
                    </div>
                    <Badge variant="info" className="text-[10px]">
                      {t("analytics.badgeEstimated")}
                    </Badge>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("analytics.stateAwaitingTwoComplete")}
                    tooltip={t("analytics.kpiPotentialSavingsTip")}
                  />
                )
              }
              meta={
                <div className="space-y-1">
                  {summary.selectedVsNextEligibleDelta !== null ? (
                    <p className="tabular-nums">
                      {!isPotentialPositive && (
                        <span className="mr-1 font-medium text-amber-700 dark:text-amber-400">
                          {t("analytics.potentialNegativeLabel")} •
                        </span>
                      )}
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        {summary.comparableCategoriesCount}
                      </strong>{" "}
                      {t("analytics.comparableCategoriesMeta")}
                    </p>
                  ) : (
                    <p>
                      {t("dashboard.availableWith2Plus")}{" "}
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        {t("dashboard.twoPlusComplete")}
                      </strong>
                    </p>
                  )}
                  {summary.manualSelectionDeltaVsLowest !== null &&
                    summary.manualSelectionDeltaVsLowest > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                        {t("analytics.manualPremiumNote")}{" "}
                        <strong>
                          +{formatCurrency(summary.manualSelectionDeltaVsLowest)}
                        </strong>{" "}
                        {t("analytics.belowLowestSuffix")}.
                      </p>
                    )}
                  {summary.partialManualSelectionsCount > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                      {summary.partialManualSelectionsCount}{" "}
                      {t("analytics.partialManualWarn")}
                    </p>
                  )}
                </div>
              }
            />

            <KpiCard
              label={t("analytics.kpiRealizedSavingsTitle")}
              infoTip={t("analytics.kpiRealizedSavingsTip")}
              icon={
                <ShieldAlert
                  className="h-4 w-4 text-slate-500 dark:text-slate-400"
                  aria-hidden="true"
                />
              }
              value={
                <div className="space-y-1.5">
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("analytics.stateNoPaymentData")}
                    tooltip={t("analytics.kpiRealizedSavingsTip")}
                  />
                  <div>
                    <Badge variant="default" className="text-[10px]">
                      {t("analytics.badgeUnavailable")}
                    </Badge>
                  </div>
                </div>
              }
              meta={
                <div className="space-y-1">
                  <p>{t("analytics.stateNoPaymentMeta")}</p>
                  {summary.awardedQuoteBasedDelta !== null && (
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                      {t("analytics.awardedQuoteRef")}{" "}
                      <strong>
                        {summary.awardedQuoteBasedDelta > 0 ? "+" : ""}
                        {formatCurrency(summary.awardedQuoteBasedDelta)}
                      </strong>
                    </p>
                  )}
                </div>
              }
            />

            <KpiCard
              label={t("analytics.kpiCoverageTitle")}
              infoTip={t("analytics.kpiCoverageTip")}
              icon={
                <Layers
                  className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                  aria-hidden="true"
                />
              }
              value={
                summary.totalActiveCategoriesCount > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                      <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                        {summary.categoriesWithCompleteQuoteCount}/
                        {summary.totalActiveCategoriesCount}
                      </span>
                      <span className="text-xs font-semibold text-[#2563EB] dark:text-[#22D3EE]">
                        ({categoryCoveragePercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#2563EB] transition-all dark:bg-[#22D3EE]"
                        style={{ width: `${categoryCoveragePercent}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("state.noQuotes")}
                    tooltip={t("analytics.kpiCoverageTip")}
                  />
                )
              }
              meta={
                <span className="tabular-nums">
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {summary.projectsWithCompleteQuoteCount}/
                    {summary.totalProjectsCount}
                  </strong>{" "}
                  {t("portfolio.projectsWord")}{" "}
                  {t("analytics.projectsWithQuotesShort")} •{" "}
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {summary.fullyQuotedProjectsCount}
                  </strong>{" "}
                  {t("analytics.projectsFullyQuotedShort")}
                </span>
              }
            />
          </div>

          {/* Primary Decision Visuals: Budget vs Quoted Chart + Budget Position & Quote Maturity */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {/* Grouped Bar Chart: Budget vs Quoted by Project */}
            <Card className="flex flex-col lg:col-span-7">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      {t("analytics.chartBudgetVsQuotedTitle")}
                    </CardTitle>
                    <CardDescription>
                      {t("analytics.chartBudgetVsQuotedDesc")}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between pt-2">
                {budgetChartData.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
                    title={t("analytics.chartEmptyTitle")}
                    description={t("analytics.chartEmptyDesc")}
                  />
                ) : (
                  <>
                    <div
                      className="h-72 w-full"
                      role="img"
                      aria-label={`${t("analytics.chartBudgetVsQuotedTitle")}: ${budgetChartData
                        .map(
                          (d) =>
                            `${d.fullName}: budget ${formatCurrency(d.budget)}, quoted ${formatCurrency(d.quoted)}`
                        )
                        .join("; ")}`}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={budgetChartData}
                          margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                          barGap={6}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="var(--chart-grid)"
                          />
                          <XAxis
                            dataKey="shortName"
                            interval={0}
                            tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={(val: number) =>
                              formatCurrencyCompact(val)
                            }
                            tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
                            axisLine={false}
                            tickLine={false}
                            width={68}
                          />
                          <Tooltip
                            cursor={{ fill: "var(--chart-cursor)" }}
                            content={({ active, payload }) => {
                              if (!active || !payload || payload.length === 0) {
                                return null;
                              }
                              const datum = payload[0]
                                .payload as BudgetChartDatum;
                              return (
                                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 shadow-[var(--shadow-popover)] dark:border-slate-700 dark:bg-[#111827] dark:text-[#F8FAFC]">
                                  <p className="font-semibold">
                                    {datum.fullName}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                    {t("analytics.colCoverage")}:{" "}
                                    {datum.quotedCategories}/
                                    {datum.activeCategories}{" "}
                                    {t("vendors.categoriesWord")}
                                  </p>
                                  <div className="mt-2 space-y-1 tabular-nums">
                                    <div className="flex items-center justify-between gap-4">
                                      <span className="text-slate-600 dark:text-[#94A3B8]">
                                        {t("analytics.chartLegendBudget")}:
                                      </span>
                                      <span className="font-semibold">
                                        {formatCurrency(datum.budget)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-4">
                                      <span className="text-slate-600 dark:text-[#94A3B8]">
                                        {t("analytics.colQuotedTotal")}:
                                      </span>
                                      <span className="font-semibold">
                                        {formatCurrency(datum.quoted)}
                                      </span>
                                    </div>
                                    {datum.balance !== null && (
                                      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1 dark:border-slate-800">
                                        <span className="text-slate-600 dark:text-[#94A3B8]">
                                          {t("analytics.colBudgetVariance")}:
                                        </span>
                                        <span
                                          className={cn(
                                            "font-semibold",
                                            datum.balance >= 0
                                              ? "text-emerald-700 dark:text-emerald-400"
                                              : "text-amber-700 dark:text-amber-400"
                                          )}
                                        >
                                          {datum.balance > 0 ? "+" : ""}
                                          {formatCurrency(datum.balance)} (
                                          {formatPercent(datum.balancePercent)})
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Bar
                            dataKey="budget"
                            name={t("analytics.chartLegendBudget")}
                            fill="#94A3B8"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={38}
                          />
                          <Bar
                            dataKey="quoted"
                            name={t("analytics.colQuotedTotal")}
                            radius={[5, 5, 0, 0]}
                            maxBarSize={38}
                          >
                            {budgetChartData.map((entry) => (
                              <Cell
                                key={entry.projectId}
                                fill={
                                  entry.isOverBudget ? "#F59E0B" : "#2563EB"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600 dark:border-[#1F2937] dark:text-[#94A3B8]">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-xs bg-[#94A3B8]"
                            aria-hidden="true"
                          />
                          {t("analytics.chartLegendBudget")}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-xs bg-[#2563EB]"
                            aria-hidden="true"
                          />
                          {t("analytics.chartLegendQuotedUnder")}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]"
                            aria-hidden="true"
                          />
                          {t("analytics.chartLegendQuotedOver")}
                        </span>
                      </div>
                      <span>{t("analytics.chartCoverageNote")}</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Structured Breakdown: Budget Position + Category Quote Maturity + Market Benchmarks */}
            <Card className="flex flex-col lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle>{t("analytics.breakdownTitle")}</CardTitle>
                <CardDescription>
                  {t("analytics.breakdownDesc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between space-y-5 pt-2">
                {/* 1. Projects vs Budget */}
                <div className="space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                    {t("analytics.budgetPositionHeading")}
                  </p>
                  {(
                    [
                      {
                        key: "under",
                        label: t("analytics.underBudgetRow"),
                        count: summary.underBudgetProjectsCount,
                        barClass: "bg-emerald-500 dark:bg-emerald-400",
                        badgeVariant: "success" as const,
                        detail:
                          summary.underBudgetProjectsCount > 0
                            ? `${t("analytics.marginPrefix")} +${formatCurrency(summary.underBudgetTotalMargin)}`
                            : null,
                      },
                      {
                        key: "over",
                        label: t("analytics.overBudgetRow"),
                        count: summary.overBudgetProjectsCount,
                        barClass: "bg-amber-500 dark:bg-amber-400",
                        badgeVariant: "warning" as const,
                        detail:
                          summary.overBudgetProjectsCount > 0
                            ? `${t("analytics.variancePrefix")} +${formatCurrency(summary.overBudgetTotalVariance)}`
                            : null,
                      },
                      {
                        key: "unquoted",
                        label: t("analytics.unquotedRow"),
                        count: summary.unquotedProjectsCount,
                        barClass: "bg-slate-400 dark:bg-slate-500",
                        badgeVariant: "default" as const,
                        detail:
                          summary.unquotedProjectsCount > 0
                            ? `${t("analytics.unquotedBudgetPrefix")} ${formatCurrency(summary.budgetOfUnquotedProjects)}`
                            : null,
                      },
                    ] as const
                  ).map((row) => {
                    const pct =
                      summary.totalProjectsCount > 0
                        ? Math.round(
                            (row.count / summary.totalProjectsCount) * 100
                          )
                        : 0;
                    return (
                      <div key={row.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {row.label}
                          </span>
                          <div className="flex items-center gap-2 tabular-nums">
                            {row.detail && (
                              <span className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                {row.detail}
                              </span>
                            )}
                            <Badge variant={row.badgeVariant}>
                              {row.count} ({pct}%)
                            </Badge>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              row.barClass
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 2. Category Quote Maturity */}
                <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-[#1F2937]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                    {t("analytics.quoteMaturityHeading")} (
                    {summary.totalActiveCategoriesCount})
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    {(
                      [
                        {
                          label: t("analytics.catComparableRow"),
                          count: summary.categoriesWithTwoPlusCompleteCount,
                          dot: "bg-emerald-500 dark:bg-emerald-400",
                        },
                        {
                          label: t("analytics.catSingleCompleteRow"),
                          count: singleCompleteCategoriesCount,
                          dot: "bg-[#2563EB] dark:bg-[#22D3EE]",
                        },
                        {
                          label: t("analytics.catPendingRow"),
                          count: summary.categoriesAwaitingCompleteCount,
                          dot: "bg-slate-400 dark:bg-slate-500",
                        },
                      ] as const
                    ).map((item) => {
                      const pct =
                        summary.totalActiveCategoriesCount > 0
                          ? Math.round(
                              (item.count /
                                summary.totalActiveCategoriesCount) *
                                100
                            )
                          : 0;
                      return (
                        <div
                          key={item.label}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-[#090D16]"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-300">
                            <span
                              className={cn(
                                "h-2 w-2 shrink-0 rounded-full",
                                item.dot
                              )}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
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

                {/* 3. Complementary Benchmarks (Spread + Theoretical Split Order) */}
                <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-[#1F2937]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                    {t("analytics.marketBenchmarksHeading")}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-[#090D16]">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                        <span className="truncate">
                          {t("analytics.marketSpreadLabel")}
                        </span>
                        <span
                          tabIndex={0}
                          role="img"
                          title={t("analytics.marketSpreadTip")}
                          aria-label={t("analytics.marketSpreadTip")}
                          className="shrink-0 text-slate-400"
                        >
                          <Info className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="mt-1">
                        {summary.totalMarketSpread !== null ? (
                          <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                            {formatCurrency(summary.totalMarketSpread)}
                          </span>
                        ) : (
                          <MissingValue
                            label={t("state.needsTwoQuotes")}
                            tooltip={t("analytics.marketSpreadTip")}
                          />
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-[#090D16]">
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                        <span className="truncate">
                          {t("analytics.splitOrderLabel")}
                        </span>
                        <span
                          tabIndex={0}
                          role="img"
                          title={t("analytics.splitOrderTip")}
                          aria-label={t("analytics.splitOrderTip")}
                          className="shrink-0 text-slate-400"
                        >
                          <Info className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="mt-1">
                        {summary.theoreticalSplitSavings !== null ? (
                          <span className="text-sm font-bold text-cyan-800 dark:text-[#22D3EE] tabular-nums">
                            {summary.theoreticalSplitSavings > 0 ? "+" : ""}
                            {formatCurrency(summary.theoreticalSplitSavings)}
                          </span>
                        ) : (
                          <MissingValue
                            label={t("state.awaitingQuotes")}
                            tooltip={t("analytics.splitOrderTip")}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Section: Selected Offer vs. Next Eligible Offer by Category */}
          <Card>
            <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <CardTitle>{t("analytics.categoryTableTitle")}</CardTitle>
                <CardDescription>
                  {t("analytics.categoryTableDesc")}
                </CardDescription>
              </div>
              <div
                role="group"
                aria-label={t("analytics.categoryTableTitle")}
                className="flex flex-wrap items-center gap-1"
              >
                {(
                  [
                    {
                      key: "all",
                      label: `${t("analytics.catFilterAll")} (${summary.categoryRows.length})`,
                    },
                    {
                      key: "comparable",
                      label: `${t("analytics.catFilterComparable")} (${summary.comparableCategoriesCount})`,
                    },
                    {
                      key: "manual",
                      label: t("analytics.catFilterManual"),
                    },
                    {
                      key: "pending",
                      label: t("analytics.catFilterPending"),
                    },
                  ] as { key: CategorySubFilter; label: string }[]
                ).map((tab) => {
                  const active = categoryFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategoryFilter(tab.key)}
                      className={cn(
                        "min-h-7 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                        active
                          ? "bg-[#2563EB] text-white"
                          : "border border-slate-200/80 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937]"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              {filteredCategoryRows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300/80 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-600 dark:border-slate-700 dark:bg-[#090D16] dark:text-[#94A3B8]">
                  {t("analytics.emptyCategoryFilter")}
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="space-y-2.5 md:hidden">
                    {filteredCategoryRows.map((row) => (
                      <div
                        key={`${row.projectId}-${row.category}`}
                        className="rounded-lg border border-slate-200/90 bg-slate-50/60 p-3.5 text-xs dark:border-slate-800 dark:bg-[#090D16]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {row.category}
                            </p>
                            <p className="truncate text-[11px] text-slate-600 dark:text-[#94A3B8]">
                              {row.projectName}
                            </p>
                          </div>
                          <Link
                            href={`/project?id=${row.projectId}&tab=vendors&category=${encodeURIComponent(row.category)}`}
                            className="shrink-0 text-[11px] font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
                          >
                            {t("common.open")} →
                          </Link>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {t("analytics.colSelectedOffer")}
                            </span>
                            <div className="mt-0.5">
                              {row.chosenVendor ? (
                                <p className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                                  {formatCurrency(row.chosenVendor.totalQuote)}
                                </p>
                              ) : (
                                <MissingValue
                                  label={t("analytics.stateAwaitingComplete")}
                                />
                              )}
                            </div>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {t("analytics.colDeltaNext")}
                            </span>
                            <div className="mt-0.5">
                              {renderCategoryDelta(row)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                          <th scope="col" className="px-3.5 py-2.5">
                            {t("analytics.colProjectCategory")}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-center">
                            {t("analytics.colCompleteness")}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right">
                            {t("analytics.colSelectedOffer")}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right">
                            {t("analytics.colNextOffer")}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right">
                            {t("analytics.colDeltaNext")}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right">
                            {t("analytics.colSpread")}
                          </th>
                          <th scope="col" className="px-3.5 py-2.5 text-right">
                            {t("portfolio.colAction")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                        {filteredCategoryRows.map((row) => (
                          <tr
                            key={`${row.projectId}-${row.category}`}
                            className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#182234]"
                          >
                            <td className="px-3.5 py-3">
                              <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                {row.category}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                {row.projectName}
                              </div>
                            </td>

                            <td className="px-3 py-3 text-center tabular-nums">
                              <Badge
                                variant={
                                  row.completeVendorsCount >= 2
                                    ? "success"
                                    : row.completeVendorsCount === 1
                                      ? "cobalt"
                                      : "default"
                                }
                              >
                                {row.completeVendorsCount}/
                                {row.totalVendorsCount}{" "}
                                {t("vendors.completeShort")}
                              </Badge>
                            </td>

                            <td className="px-3 py-3 text-right">
                              {row.chosenVendor ? (
                                <div className="space-y-0.5">
                                  <div className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                                    {formatCurrency(
                                      row.chosenVendor.totalQuote
                                    )}
                                  </div>
                                  <div className="flex items-center justify-end gap-1 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                    <span>{row.chosenVendor.name}</span>
                                    {row.selectionMode === "manual" ? (
                                      <Badge
                                        variant={
                                          row.chosenIsComplete
                                            ? "cobalt"
                                            : "warning"
                                        }
                                        className="px-1.5 py-0 text-[10px]"
                                      >
                                        <Lock
                                          className="h-2.5 w-2.5"
                                          aria-hidden="true"
                                        />
                                        {row.chosenIsComplete
                                          ? t("vendors.badgeManual")
                                          : t("vendors.partialBadge")}
                                      </Badge>
                                    ) : (
                                      <Badge
                                        variant="success"
                                        className="px-1.5 py-0 text-[10px]"
                                      >
                                        {t("vendors.badgeAuto")}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <MissingValue
                                  label={t("analytics.stateAwaitingComplete")}
                                />
                              )}
                            </td>

                            <td className="px-3 py-3 text-right">
                              {row.nextEligibleOffer ? (
                                <div className="space-y-0.5">
                                  <div className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                                    {formatCurrency(
                                      row.nextEligibleOffer.totalQuote
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                    {row.nextEligibleOffer.name}
                                  </div>
                                </div>
                              ) : (
                                <MissingValue
                                  label={
                                    row.completeVendorsCount === 1
                                      ? t("analytics.awaitingSecondOffer")
                                      : t("state.pendingQuote")
                                  }
                                />
                              )}
                            </td>

                            <td className="px-3 py-3 text-right">
                              {renderCategoryDelta(row)}
                            </td>

                            <td className="px-3 py-3 text-right tabular-nums">
                              {row.spreadHighestMinusLowest !== null ? (
                                <span className="font-medium text-slate-800 dark:text-slate-200">
                                  {formatCurrency(row.spreadHighestMinusLowest)}
                                </span>
                              ) : (
                                <MissingValue label={t("state.needsTwoShort")} />
                              )}
                            </td>

                            <td className="px-3.5 py-3 text-right">
                              <Link
                                href={`/project?id=${row.projectId}&tab=vendors&category=${encodeURIComponent(row.category)}`}
                                title={t("analytics.compareLink")}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15"
                              >
                                {t("vendors.openCategory")}
                                <ArrowUpRight
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Section: Consolidated Financial Performance by Project */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>{t("analytics.projectTableTitle")}</CardTitle>
              <CardDescription>
                {t("analytics.projectTableDesc")}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {summary.projects.map((entry) => {
                  const { project, analytics } = entry;
                  const under = entry.budgetPosition === "under";
                  return (
                    <div
                      key={project.id}
                      className="space-y-3 rounded-lg border border-slate-200/90 bg-slate-50/60 p-3.5 text-xs dark:border-slate-800 dark:bg-[#090D16]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/project?id=${project.id}&tab=overview`}
                            className="font-semibold text-slate-900 hover:text-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE]"
                          >
                            {project.name}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <ProjectStatusBadge status={project.status} />
                            <Badge variant="default" className="tabular-nums">
                              {entry.completeCategoriesCount}/
                              {analytics.activeCategoriesCount}{" "}
                              {t("vendors.categoriesWord")}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t("analytics.colTotalBudget")}
                          </span>
                          <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {formatCurrency(analytics.totalBudget)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t("analytics.colQuotedTotal")}
                          </span>
                          <div>
                            {analytics.consolidatedProjectTotal !== null ? (
                              <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                {formatCurrency(
                                  analytics.consolidatedProjectTotal
                                )}
                              </p>
                            ) : (
                              <MissingValue
                                label={t("analytics.stateAwaitingComplete")}
                              />
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t("analytics.colBudgetVariance")}
                          </span>
                          <div>
                            {analytics.balanceVsBudget !== null ? (
                              <p
                                className={cn(
                                  "font-semibold",
                                  under
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : "text-amber-700 dark:text-amber-400"
                                )}
                              >
                                {analytics.balanceVsBudget > 0 ? "+" : ""}
                                {formatCurrency(analytics.balanceVsBudget)}
                              </p>
                            ) : (
                              <MissingValue label={t("state.pendingQuote")} />
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t("analytics.colPotentialSavings")}
                          </span>
                          <div>
                            {entry.reliablePotentialSavings !== null ? (
                              <p className="font-semibold text-cyan-800 dark:text-[#22D3EE]">
                                {entry.reliablePotentialSavings > 0 ? "+" : ""}
                                {formatCurrency(entry.reliablePotentialSavings)}
                              </p>
                            ) : (
                              <MissingValue label={t("state.needsTwoQuotes")} />
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                      <th scope="col" className="px-3.5 py-2.5">
                        {t("portfolio.colProject")}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-center">
                        {t("analytics.colCoverage")}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        {t("analytics.colTotalBudget")}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        {t("analytics.colQuotedTotal")}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        {t("analytics.colBudgetVariance")}
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right">
                        {t("analytics.colPotentialSavings")}
                      </th>
                      <th scope="col" className="px-3.5 py-2.5 text-right">
                        {t("portfolio.colAction")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {summary.projects.map((entry) => {
                      const { project, analytics } = entry;
                      const under = entry.budgetPosition === "under";
                      return (
                        <tr
                          key={project.id}
                          className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#182234]"
                        >
                          <td className="px-3.5 py-3">
                            <Link
                              href={`/project?id=${project.id}&tab=overview`}
                              className="rounded font-semibold text-slate-900 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE]"
                            >
                              {project.name}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <ProjectStatusBadge status={project.status} />
                              <Badge
                                variant="default"
                                className="font-mono text-[10px]"
                              >
                                {project.revision}
                              </Badge>
                            </div>
                          </td>

                          <td className="px-3 py-3 text-center tabular-nums">
                            <div className="flex flex-col items-center gap-1">
                              <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                {entry.completeCategoriesCount}/
                                {analytics.activeCategoriesCount}
                              </span>
                              <Badge
                                variant={
                                  entry.quoteCoverageStatus === "complete"
                                    ? "success"
                                    : entry.quoteCoverageStatus === "partial"
                                      ? "warning"
                                      : "default"
                                }
                                className="text-[10px]"
                              >
                                {entry.quoteCoverageStatus === "complete"
                                  ? t("analytics.badgeFullCoverage")
                                  : entry.quoteCoverageStatus === "partial"
                                    ? t("analytics.badgePartialCoverage")
                                    : t("analytics.badgeUnquoted")}
                              </Badge>
                            </div>
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {formatCurrency(analytics.totalBudget)}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                              Mat: {formatCurrency(analytics.materialBudget)}
                            </div>
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            {analytics.consolidatedProjectTotal !== null ? (
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                  {formatCurrency(
                                    analytics.consolidatedProjectTotal
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                  {t("dashboard.freightLabel")}{" "}
                                  {formatCurrency(
                                    analytics.consolidatedFreightTotal
                                  )}
                                </div>
                              </div>
                            ) : (
                              <MissingValue
                                label={t("analytics.stateAwaitingComplete")}
                              />
                            )}
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            {analytics.balanceVsBudget !== null ? (
                              <div className="space-y-0.5">
                                <div
                                  className={cn(
                                    "font-semibold",
                                    under
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-amber-700 dark:text-amber-400"
                                  )}
                                >
                                  {analytics.balanceVsBudget > 0 ? "+" : ""}
                                  {formatCurrency(analytics.balanceVsBudget)}
                                </div>
                                <div className="flex items-center justify-end gap-1.5">
                                  <span className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                    {formatPercent(
                                      analytics.balanceVsBudgetPercent
                                    )}
                                  </span>
                                  <Badge
                                    variant={under ? "success" : "warning"}
                                    className="px-1.5 py-0 text-[10px]"
                                  >
                                    {under
                                      ? t("analytics.badgeUnderBudget")
                                      : t("analytics.badgeOverBudget")}
                                  </Badge>
                                </div>
                              </div>
                            ) : (
                              <MissingValue label={t("state.pendingQuote")} />
                            )}
                          </td>

                          <td className="px-3 py-3 text-right tabular-nums">
                            {entry.reliablePotentialSavings !== null ? (
                              <div>
                                <div
                                  className={cn(
                                    "font-semibold",
                                    entry.reliablePotentialSavings >= 0
                                      ? "text-cyan-800 dark:text-[#22D3EE]"
                                      : "text-amber-700 dark:text-amber-400"
                                  )}
                                >
                                  {entry.reliablePotentialSavings > 0
                                    ? "+"
                                    : ""}
                                  {formatCurrency(
                                    entry.reliablePotentialSavings
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                  {entry.comparableCategoriesCount}{" "}
                                  {t("vendors.categoriesWord")}
                                </div>
                              </div>
                            ) : (
                              <MissingValue
                                label={t("state.needsTwoQuotes")}
                              />
                            )}
                          </td>

                          <td className="px-3.5 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Link
                                href={`/project?id=${project.id}&tab=vendors`}
                              >
                                <Button variant="outline" size="sm">
                                  <Scale
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  {t("vendors.openCategory")}
                                </Button>
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Section: Temporal Evolution (ONLY plotted if >= 2 distinct months of complete quotes exist) */}
          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>{t("analytics.temporalTitle")}</CardTitle>
                  {!summary.temporalEvolution.hasSufficientHistory && (
                    <Badge variant="default" className="text-[10px]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {t("analytics.temporalInsufficientBadge")}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  {t("analytics.temporalDesc")}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              {!summary.temporalEvolution.hasSufficientHistory ? (
                <div className="rounded-xl border border-dashed border-slate-300/80 bg-slate-50/70 p-5 dark:border-slate-700/80 dark:bg-[#090D16]/70">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#111827] dark:text-[#94A3B8]">
                      <CalendarClock className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {t("analytics.temporalInsufficientTitle")}
                      </p>
                      <p className="leading-relaxed text-slate-600 dark:text-[#94A3B8]">
                        {t("analytics.temporalInsufficientDesc")}
                      </p>
                      <p className="pt-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {summary.temporalEvolution.distinctMonthsCount > 0 ? (
                          <>
                            {t("analytics.temporalFoundPrefix")}{" "}
                            <strong>
                              {summary.temporalEvolution.distinctMonthsCount}
                            </strong>{" "}
                            {summary.temporalEvolution.distinctMonthsCount === 1
                              ? t("analytics.temporalMonthSingular")
                              : t("analytics.temporalMonthPlural")}{" "}
                            (
                            {temporalChartData
                              .map((p) => p.label)
                              .join(", ")}
                            ) •{" "}
                            {summary.temporalEvolution.completeQuotesWithDateCount}{" "}
                            {t("vendors.completeQuotes")}.
                          </>
                        ) : (
                          t("analytics.temporalNoDatedQuotes")
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="h-64 w-full"
                  role="img"
                  aria-label={`${t("analytics.temporalTitle")}: ${temporalChartData
                    .map(
                      (p) =>
                        `${p.label}: ${p.completeQuotesCount} ${t("analytics.temporalQuotesCount")}, ${formatCurrency(p.quotedTotalSum)}`
                    )
                    .join("; ")}`}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={temporalChartData}
                      margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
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
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) {
                            return null;
                          }
                          const point = payload[0]
                            .payload as (typeof temporalChartData)[number];
                          return (
                            <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-900 shadow-[var(--shadow-popover)] dark:border-slate-700 dark:bg-[#111827] dark:text-[#F8FAFC] tabular-nums">
                              <p className="font-semibold">{point.label}</p>
                              <div className="mt-1.5 space-y-1">
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-600 dark:text-[#94A3B8]">
                                    {t("analytics.temporalQuotesCount")}:
                                  </span>
                                  <span className="font-semibold">
                                    {point.completeQuotesCount}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-slate-600 dark:text-[#94A3B8]">
                                    {t("analytics.temporalQuotedSum")}:
                                  </span>
                                  <span className="font-semibold">
                                    {formatCurrency(point.quotedTotalSum)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="completeQuotesCount"
                        name={t("analytics.temporalQuotesCount")}
                        fill="#2563EB"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={42}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
