"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { computeProjectAnalytics } from "@/lib/calculations";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Project, ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import { ProjectHealthBar } from "@/components/ui/project-health-bar";
import {
  EmptyState,
  InlineBanner,
  KpiCard,
  LoadingState,
  MissingValue,
} from "@/components/ui/state-feedback";
import { NewProjectModal } from "./new-project-modal";
import { DeleteProjectDialog } from "@/components/project/delete-project-dialog";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | ProjectStatus | "over_budget";

export function PortfolioView() {
  const { t } = useI18n();
  const {
    projects,
    isLoading,
    isDemoMode,
    syncError,
    clearSyncError,
    seedDemoProjectsToFirestore,
  } = useAppStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  const enrichedProjects = useMemo(() => {
    return projects.map((project) => ({
      project,
      analytics: computeProjectAnalytics(project),
    }));
  }, [projects]);

  const portfolioTotals = useMemo(() => {
    let totalMaterialBudget = 0;
    let totalEquipmentBudget = 0;
    let totalCommitted = 0;
    let budgetOfQuotedProjects = 0;
    let projectsWithCompleteQuote = 0;
    let awardedQuotedProjects = 0;
    let totalAlerts = 0;
    let overBudgetCount = 0;

    for (const { project, analytics } of enrichedProjects) {
      totalMaterialBudget += analytics.materialBudget;
      totalEquipmentBudget += analytics.equipmentFuelBudget;
      totalAlerts += analytics.alertsCount;

      if (analytics.lowestCompleteQuote) {
        projectsWithCompleteQuote += 1;
        if (project.status === "awarded") {
          awardedQuotedProjects += 1;
        }
        totalCommitted += analytics.lowestCompleteQuote.totalQuote;
        budgetOfQuotedProjects += analytics.totalBudget;
        if (analytics.balanceVsBudget !== null && analytics.balanceVsBudget < 0) {
          overBudgetCount += 1;
        }
      }
    }

    const totalBudget = totalMaterialBudget + totalEquipmentBudget;
    const balance =
      projectsWithCompleteQuote > 0
        ? budgetOfQuotedProjects - totalCommitted
        : null;
    const balancePercent =
      balance !== null && budgetOfQuotedProjects > 0
        ? (balance / budgetOfQuotedProjects) * 100
        : null;

    return {
      totalBudget,
      totalMaterialBudget,
      totalEquipmentBudget,
      totalCommitted,
      projectsWithCompleteQuote,
      awardedQuotedProjects,
      balance,
      balancePercent,
      totalAlerts,
      overBudgetCount,
    };
  }, [enrichedProjects]);

  const filtered = useMemo(() => {
    return enrichedProjects.filter(({ project, analytics }) => {
      const matchesSearch =
        !search.trim() ||
        project.name.toLowerCase().includes(search.toLowerCase()) ||
        project.revision.toLowerCase().includes(search.toLowerCase()) ||
        (project.location ?? "").toLowerCase().includes(search.toLowerCase());

      if (!matchesSearch) return false;

      if (statusFilter === "all") return true;
      if (statusFilter === "over_budget") {
        return (
          analytics.balanceVsBudget !== null && analytics.balanceVsBudget < 0
        );
      }
      return project.status === statusFilter;
    });
  }, [enrichedProjects, search, statusFilter]);

  if (isLoading) {
    return <LoadingState label={t("portfolio.loading")} />;
  }

  const isPortfolioBalancePositive =
    portfolioTotals.balance !== null && portfolioTotals.balance >= 0;

  const hasActiveFilters = statusFilter !== "all" || search.trim().length > 0;

  const renderProjectCard = ({
    project,
    analytics,
  }: (typeof filtered)[number]) => {
    const isPositive =
      analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

    return (
      <Card
        key={project.id}
        className="flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
      >
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="default" className="font-mono text-[10px]">
                {project.revision}
              </Badge>
              <ProjectStatusBadge status={project.status} />
            </div>
            <Link
              href={`/project?id=${project.id}&tab=overview`}
              className="mt-2 block rounded text-sm font-semibold text-slate-900 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE]"
            >
              {project.name}
            </Link>
            {project.location && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
                {project.location}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-[#090D16] tabular-nums">
            <div>
              <span className="font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                {t("portfolio.colMaterialBudget")}
              </span>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {formatCurrency(analytics.materialBudget)}
              </p>
            </div>
            <div>
              <span className="font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                {t("portfolio.colEquipBudget")}
              </span>
              <p className="mt-0.5 font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {formatCurrency(analytics.equipmentFuelBudget)}
              </p>
            </div>
            <div>
              <span className="font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                {t("portfolio.colBestQuote")}
              </span>
              <div className="mt-0.5">
                {analytics.consolidatedProjectTotal !== null ? (
                  <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {formatCurrency(analytics.consolidatedProjectTotal)}
                  </p>
                ) : (
                  <Link
                    href={`/project?id=${project.id}&tab=vendors`}
                    className="font-sans text-xs font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
                  >
                    {t("portfolio.addQuotesCta")}
                  </Link>
                )}
              </div>
            </div>
            <div>
              <span className="font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                {t("portfolio.colBalance")}
              </span>
              <div className="mt-0.5">
                {analytics.balanceVsBudget !== null ? (
                  <p
                    className={cn(
                      "font-semibold",
                      isPositive
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    {analytics.balanceVsBudget > 0 ? "+" : ""}
                    {formatCurrency(analytics.balanceVsBudget)} (
                    {formatPercent(analytics.balanceVsBudgetPercent)})
                  </p>
                ) : (
                  <MissingValue
                    label={t("state.pendingQuote")}
                    tooltip={t("portfolio.awaitingComplete")}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            {analytics.totalItems === 0 ? (
              <Link
                href={`/project/import?id=${project.id}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                {t("portfolio.importMbtCta")}
              </Link>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-slate-600 dark:text-[#94A3B8]">
                    {t("portfolio.healthShort")} {analytics.itemsWithBothQty}/
                    {analytics.totalItems} {t("portfolio.withBothQty")}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {analytics.itemsWithBothQtyPercent}%
                  </span>
                </div>
                <ProjectHealthBar analytics={analytics} size="sm" />
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[#1F2937]">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
              {analytics.alertsCount > 0 ? (
                <>
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>
                    {analytics.alertsCount} {t("portfolio.pendingAlertsCount")}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{t("portfolio.noPendingAlerts")}</span>
                </>
              )}
            </span>
            <div className="flex items-center gap-1.5">
              <Link href={`/project?id=${project.id}&tab=overview`}>
                <Button variant="outline" size="sm">
                  {t("common.open")}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setProjectToDelete(project)}
                title={t("deleteProject.tooltip")}
                aria-label={`${t("deleteProject.tooltip")}: ${project.name}`}
                className="text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#22D3EE]">
            {t("portfolio.eyebrow")}
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
            {t("portfolio.title")}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
            {t("portfolio.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link href="/analytics">
            <Button variant="outline" size="sm">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              {t("portfolio.openAnalytics")}
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsNewOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("portfolio.newProject")}
          </Button>
        </div>
      </div>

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

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t("portfolio.kpiTotalBudget")}
          infoTip={t("kpiTip.portfolioBudget")}
          icon={
            <Wallet
              className="h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
          }
          value={
            <div className="space-y-1">
              <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
                {formatCurrency(portfolioTotals.totalBudget)}
              </div>
              <Badge variant="default" className="text-[10px] tabular-nums">
                {t("portfolio.scopeAllProjects")} {projects.length}{" "}
                {t("portfolio.projectsWord")}
              </Badge>
            </div>
          }
          meta={
            <span className="tabular-nums">
              Mat: {formatCurrency(portfolioTotals.totalMaterialBudget)} •
              Equip: {formatCurrency(portfolioTotals.totalEquipmentBudget)}
            </span>
          }
        />

        <KpiCard
          label={t("portfolio.kpiCommitted")}
          infoTip={t("kpiTip.portfolioCommitted")}
          icon={
            <DollarSign
              className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
          }
          value={
            portfolioTotals.projectsWithCompleteQuote > 0 ? (
              <div className="space-y-1">
                <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
                  {formatCurrency(portfolioTotals.totalCommitted)}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="cobalt" className="text-[10px] tabular-nums">
                    {portfolioTotals.projectsWithCompleteQuote}/{projects.length}{" "}
                    {t("portfolio.quotedProjectsWord")}
                  </Badge>
                  {portfolioTotals.awardedQuotedProjects > 0 && (
                    <Badge
                      variant="success"
                      className="text-[10px] tabular-nums"
                    >
                      {portfolioTotals.awardedQuotedProjects}{" "}
                      {t("portfolio.awardedCountSuffix")}
                    </Badge>
                  )}
                </div>
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.awaitingQuotes")}
                tooltip={t("portfolio.awaitingComplete")}
              />
            )
          }
          meta={
            <span className="tabular-nums">
              {t("portfolio.selectedQuotesIn")}{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {portfolioTotals.projectsWithCompleteQuote} {t("common.of")}{" "}
                {projects.length}
              </strong>{" "}
              {t("portfolio.projectsWord")}
            </span>
          }
        />

        <KpiCard
          label={t("portfolio.kpiBalance")}
          infoTip={t("kpiTip.portfolioBalance")}
          icon={
            portfolioTotals.balance !== null && !isPortfolioBalancePositive ? (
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
            portfolioTotals.balance !== null ? (
              <div className="space-y-1">
                <div
                  className={cn(
                    "text-2xl font-bold tracking-tight sm:text-[26px] tabular-nums",
                    isPortfolioBalancePositive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-700 dark:text-rose-400"
                  )}
                >
                  {portfolioTotals.balance > 0 ? "+" : ""}
                  {formatCurrency(portfolioTotals.balance)}
                </div>
                <Badge variant="default" className="text-[10px] tabular-nums">
                  {t("portfolio.scopeQuotedOnly")}{" "}
                  {portfolioTotals.projectsWithCompleteQuote}{" "}
                  {t("portfolio.quotedProjectsWord")}
                </Badge>
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.pendingQuote")}
                tooltip={t("portfolio.awaitingComplete")}
              />
            )
          }
          meta={
            portfolioTotals.balancePercent !== null ? (
              <span className="tabular-nums">
                <strong
                  className={cn(
                    "font-semibold",
                    isPortfolioBalancePositive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-700 dark:text-rose-400"
                  )}
                >
                  {Math.abs(portfolioTotals.balancePercent).toFixed(1)}%{" "}
                  {isPortfolioBalancePositive
                    ? t("portfolio.underBudget")
                    : t("portfolio.overBudget")}
                </strong>{" "}
                {t("portfolio.onQuotedProjects")}
              </span>
            ) : (
              t("portfolio.awaitingComplete")
            )
          }
        />

        <KpiCard
          label={t("portfolio.kpiAlerts")}
          infoTip={t("kpiTip.portfolioAlerts")}
          icon={
            portfolioTotals.totalAlerts > 0 ? (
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
            <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px]">
                {portfolioTotals.totalAlerts}
              </span>
              <span className="font-sans text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                {portfolioTotals.totalAlerts === 1
                  ? t("common.item")
                  : t("common.items")}
              </span>
            </div>
          }
          meta={
            <span className="tabular-nums">
              {t("portfolio.itemsNeedingAction")}{" "}
              <strong
                className={cn(
                  "font-semibold",
                  portfolioTotals.overBudgetCount > 0
                    ? "text-rose-700 dark:text-rose-400"
                    : "text-emerald-700 dark:text-emerald-400"
                )}
              >
                {portfolioTotals.overBudgetCount}{" "}
                {t("portfolio.projectsInDeficit")}
              </strong>
            </span>
          }
        />
      </div>

      {/* Filters & Toolbar */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white p-3 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label={t("workspace.status")}
          className="flex flex-wrap items-center gap-1"
        >
          {(
            [
              { key: "all", label: `${t("common.all")} (${projects.length})` },
              { key: "active", label: t("status.active") },
              { key: "review", label: t("status.review") },
              { key: "awarded", label: t("status.awarded") },
              { key: "over_budget", label: t("portfolio.filterOverBudget") },
              { key: "archived", label: t("status.archived") },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "min-h-8 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                  active
                    ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-64 lg:flex-none">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("portfolio.searchPlaceholder")}
              aria-label={t("portfolio.searchPlaceholder")}
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("a11y.clearSearch")}
                className="absolute right-1.5 top-1 flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-400 dark:hover:bg-[#1F2937] dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Table / Grid View Toggle (visible on md+ where table view applies) */}
          <div
            role="group"
            aria-label={t("portfolio.tableView")}
            className="hidden rounded-lg border border-slate-200 bg-slate-50 p-0.5 md:flex dark:border-slate-700/80 dark:bg-[#090D16]"
          >
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label={t("portfolio.tableView")}
              aria-pressed={viewMode === "table"}
              title={t("portfolio.tableView")}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                viewMode === "table"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#1F2937] dark:text-[#F8FAFC]"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label={t("portfolio.gridView")}
              aria-pressed={viewMode === "grid"}
              title={t("portfolio.gridView")}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                viewMode === "grid"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#1F2937] dark:text-[#F8FAFC]"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        </div>

        {/* Active Filters & Result Count Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-[#1F2937]">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]">
              <span className="font-medium">{t("common.activeFilters")}</span>
              {statusFilter !== "all" && (
                <Badge variant="cobalt">
                  {statusFilter === "over_budget"
                    ? t("portfolio.filterOverBudget")
                    : t(`status.${statusFilter}`)}
                </Badge>
              )}
              {search.trim() && (
                <Badge variant="default">&ldquo;{search.trim()}&rdquo;</Badge>
              )}
              <span className="tabular-nums">
                • {t("common.showing")}{" "}
                <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {filtered.length}
                </strong>{" "}
                {t("common.of")} {projects.length} {t("portfolio.projectsWord")}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="rounded px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15 cursor-pointer"
            >
              {t("common.clearFilters")}
            </button>
          </div>
        )}
      </div>

      {/* Table / Responsive Cards / Clean Empty State */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderPlus className="h-5 w-5" aria-hidden="true" />}
          title={
            projects.length === 0
              ? t("portfolio.emptyTitleZero")
              : t("portfolio.emptyTitleFilter")
          }
          description={
            projects.length === 0
              ? t("portfolio.emptyDescZero")
              : t("portfolio.emptyDescFilter")
          }
          actions={
            <>
              {hasActiveFilters && projects.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                  }}
                >
                  {t("common.clearFilters")}
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNewOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("portfolio.newProject")}
              </Button>
              {!isDemoMode && projects.length === 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => seedDemoProjectsToFirestore()}
                >
                  {t("portfolio.seedButton")}
                </Button>
              )}
            </>
          }
        />
      ) : (
        <>
          {/* Mobile stacked cards (always shown below md to prevent squished tables) */}
          {viewMode === "table" && (
            <div className="grid grid-cols-1 gap-4 md:hidden">
              {filtered.map((entry) => renderProjectCard(entry))}
            </div>
          )}

          {/* Desktop/Tablet Table View */}
          {viewMode === "table" ? (
            <Card className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                      <th
                        scope="col"
                        className="sticky left-0 z-10 bg-slate-50 px-4 py-3 dark:bg-[#0D1321]"
                      >
                        {t("portfolio.colProject")}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {t("portfolio.colRevision")}
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        {t("portfolio.colMaterialBudget")}
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        {t("portfolio.colEquipBudget")}
                      </th>
                      <th scope="col" className="px-3 py-3">
                        {t("portfolio.colHealth")}
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        {t("portfolio.colBestQuote")}
                      </th>
                      <th scope="col" className="px-3 py-3 text-right">
                        {t("portfolio.colBalance")}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        {t("portfolio.colAction")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {filtered.map(({ project, analytics }) => {
                      const isPositive =
                        analytics.balanceVsBudget !== null &&
                        analytics.balanceVsBudget >= 0;

                      return (
                        <tr
                          key={project.id}
                          className="group bg-white transition-colors hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                        >
                          <td className="sticky left-0 z-10 bg-white px-4 py-3.5 group-hover:bg-slate-50/90 dark:bg-[#111827] dark:group-hover:bg-[#182234]">
                            <Link
                              href={`/project?id=${project.id}&tab=overview`}
                              className="rounded text-sm font-semibold text-slate-900 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE]"
                            >
                              {project.name}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <ProjectStatusBadge status={project.status} />
                              {project.location && (
                                <span className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                  {project.location}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-3 py-3.5">
                            <Badge
                              variant="default"
                              className="font-mono text-[11px]"
                            >
                              {project.revision}
                            </Badge>
                          </td>

                          <td className="px-3 py-3.5 text-right font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                            {formatCurrency(analytics.materialBudget)}
                          </td>

                          <td className="px-3 py-3.5 text-right font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                            {formatCurrency(analytics.equipmentFuelBudget)}
                          </td>

                          <td className="px-3 py-3.5">
                            {analytics.totalItems === 0 ? (
                              <Link
                                href={`/project/import?id=${project.id}`}
                                className="inline-flex items-center gap-1 rounded text-xs font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE]"
                              >
                                <FileSpreadsheet
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {t("portfolio.importMbtCta")}
                              </Link>
                            ) : (
                              <div className="w-48 space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] tabular-nums">
                                  <span className="font-medium text-slate-700 dark:text-slate-200">
                                    {analytics.itemsWithBothQty}/
                                    {analytics.totalItems}{" "}
                                    {t("portfolio.checked")}
                                  </span>
                                  <span className="text-slate-600 dark:text-[#94A3B8]">
                                    {analytics.itemsWithBothQtyPercent}%
                                  </span>
                                </div>
                                <ProjectHealthBar
                                  analytics={analytics}
                                  size="sm"
                                />
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-3.5 text-right tabular-nums">
                            {analytics.consolidatedProjectTotal !== null ? (
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                  {formatCurrency(
                                    analytics.consolidatedProjectTotal
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                  {analytics.quotedCategoriesCount}/
                                  {analytics.activeCategoriesCount}{" "}
                                  {t("vendors.categoriesWord")}
                                </div>
                              </div>
                            ) : (
                              <Link
                                href={`/project?id=${project.id}&tab=vendors`}
                                className="rounded font-sans text-xs font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE]"
                              >
                                {t("portfolio.addQuotesCta")}
                              </Link>
                            )}
                          </td>

                          <td className="px-3 py-3.5 text-right tabular-nums">
                            {analytics.balanceVsBudget !== null ? (
                              <div>
                                <div
                                  className={cn(
                                    "font-semibold",
                                    isPositive
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-rose-700 dark:text-rose-400"
                                  )}
                                >
                                  {analytics.balanceVsBudget > 0 ? "+" : ""}
                                  {formatCurrency(analytics.balanceVsBudget)}
                                </div>
                                <div
                                  className={cn(
                                    "text-[11px] font-medium",
                                    isPositive
                                      ? "text-emerald-700 dark:text-emerald-400/90"
                                      : "text-rose-700 dark:text-rose-400/90"
                                  )}
                                >
                                  {formatPercent(
                                    analytics.balanceVsBudgetPercent
                                  )}
                                </div>
                              </div>
                            ) : (
                              <MissingValue
                                label={t("state.pendingQuote")}
                                tooltip={t("portfolio.awaitingComplete")}
                              />
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Link
                                href={`/project?id=${project.id}&tab=overview`}
                              >
                                <Button variant="outline" size="sm">
                                  {t("common.open")}
                                  <ArrowUpRight
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </Link>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setProjectToDelete(project)}
                                title={t("deleteProject.tooltip")}
                                aria-label={`${t("deleteProject.tooltip")}: ${project.name}`}
                                className="text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((entry) => renderProjectCard(entry))}
            </div>
          )}
        </>
      )}

      <NewProjectModal open={isNewOpen} onClose={() => setIsNewOpen(false)} />
      <DeleteProjectDialog
        project={projectToDelete}
        open={Boolean(projectToDelete)}
        onClose={() => setProjectToDelete(null)}
      />
    </div>
  );
}
