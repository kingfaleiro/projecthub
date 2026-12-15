"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  CircleDashed,
  Clock,
  DownloadCloud,
  FileDown,
  Info,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  MinusCircle,
  MoveHorizontal,
  Plus,
  RotateCcw,
  Scale,
  Split,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  CategoryQuoteAnalytics,
  MaterialCategory,
  Project,
  ProjectAnalytics,
  VendorQuote,
  VendorSummary,
} from "@/lib/types";
import { formatCurrency, formatNumber } from "@/lib/format";
import {
  VENDOR_MATRIX_FIXED_BOUNDS,
  VENDOR_SUBCOL_BOUNDS,
  VENDOR_SUMMARY_ACTION_WIDTH,
  VENDOR_SUMMARY_COLUMN_BOUNDS,
  VendorMatrixColumnWidths,
  VendorMatrixFixedKey,
  VendorSummaryColumnKey,
  VendorSummaryColumnWidths,
  clampMatrixFixedWidth,
  clampVendorSubColumnWidth,
  clampVendorSummaryWidth,
  clearVendorMatrixWidths,
  clearVendorSummaryWidths,
  getDefaultVendorMatrixWidths,
  getDefaultVendorSubColumnWidths,
  getDefaultVendorSummaryWidths,
  getTotalVendorMatrixWidth,
  getTotalVendorSummaryWidth,
  getVendorSubWidths,
  hasCustomVendorMatrixWidths,
  hasCustomVendorSummaryWidths,
  loadVendorMatrixWidths,
  loadVendorSummaryWidths,
  persistVendorMatrixWidths,
  persistVendorSummaryWidths,
  resizeVendorGroupWidths,
} from "@/lib/vendor-columns";
import {
  VendorPdfScope,
  buildCategoryVendorPdf,
  buildConsolidatedVendorPdf,
  triggerVendorPdfDownload,
} from "@/lib/vendor-pdf";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  EmptyState,
  InlineBanner,
  KpiCard,
  MissingValue,
} from "@/components/ui/state-feedback";
import { cn } from "@/lib/utils";

interface VendorComparisonViewProps {
  project: Project;
  analytics: ProjectAnalytics;
  initialCategory?: MaterialCategory | "summary" | null;
}

type ActiveVendorTab = "summary" | MaterialCategory;

export function VendorComparisonView({
  project,
  analytics,
  initialCategory,
}: VendorComparisonViewProps) {
  const { t, locale } = useI18n();
  const {
    addVendor,
    updateVendor,
    updateVendorPrice,
    removeVendor,
    setSelectedQuoteItems,
    setCategoryChosenVendor,
    syncStatus,
    isDemoMode,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<ActiveVendorTab>(
    initialCategory ?? "summary"
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportScope, setExportScope] = useState<VendorPdfScope>("summary");
  const [exportCategory, setExportCategory] = useState<MaterialCategory | "">(
    ""
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [summaryColWidths, setSummaryColWidths] =
    useState<VendorSummaryColumnWidths>(() => getDefaultVendorSummaryWidths());
  const [activeSummaryResizeCol, setActiveSummaryResizeCol] =
    useState<VendorSummaryColumnKey | null>(null);
  const summaryResizeCleanupRef = useRef<(() => void) | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  useEffect(() => {
    setSummaryColWidths(loadVendorSummaryWidths());
    return () => {
      summaryResizeCleanupRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (initialCategory) {
      setActiveTab(initialCategory);
    }
  }, [initialCategory]);

  // If the currently selected category no longer exists in analytics, fall back to summary
  const activeCategoryData: CategoryQuoteAnalytics | null = useMemo(() => {
    if (activeTab === "summary") return null;
    return (
      analytics.categoryAnalytics.find((c) => c.category === activeTab) ?? null
    );
  }, [activeTab, analytics.categoryAnalytics]);

  const effectiveTab: ActiveVendorTab =
    activeTab !== "summary" && !activeCategoryData ? "summary" : activeTab;

  const selectedSet = useMemo(
    () => new Set(project.selectedQuoteItemIds),
    [project.selectedQuoteItemIds]
  );

  const handleImportAllCategoryEligible = (cat: CategoryQuoteAnalytics) => {
    const next = new Set(project.selectedQuoteItemIds);
    for (const item of cat.eligibleItems) {
      next.add(item.id);
    }
    setSelectedQuoteItems(project.id, Array.from(next));
    setFeedback({
      tone: "success",
      text: t("vendors.importedEligibleSuccess"),
    });
  };

  const handleClearCategorySelection = (cat: CategoryQuoteAnalytics) => {
    const catIds = new Set(cat.eligibleItems.map((m) => m.id));
    const next = project.selectedQuoteItemIds.filter((id) => !catIds.has(id));
    setSelectedQuoteItems(project.id, next);
  };

  const toggleItemSelection = (itemId: string) => {
    const next = new Set(project.selectedQuoteItemIds);
    if (next.has(itemId)) {
      next.delete(itemId);
    } else {
      next.add(itemId);
    }
    setSelectedQuoteItems(project.id, Array.from(next));
  };

  const handleAddVendor = async (category: MaterialCategory) => {
    setFeedback(null);
    const ok = await addVendor(project.id, undefined, category);
    if (ok) {
      setFeedback({ tone: "success", text: t("vendors.vendorAddedSuccess") });
    } else {
      setFeedback({ tone: "error", text: t("nav.syncErrorTip") });
    }
  };

  const handleRemoveVendor = async (vendorId: string): Promise<boolean> => {
    setFeedback(null);
    const ok = await removeVendor(project.id, vendorId);
    if (ok) {
      setFeedback({
        tone: "success",
        text: t("vendors.vendorDeletedSuccess"),
      });
    } else {
      setFeedback({ tone: "error", text: t("vendors.vendorDeleteError") });
    }
    return ok;
  };

  const isConsolidatedBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

  const budgetUtilizationPercent =
    analytics.consolidatedProjectTotal !== null && analytics.totalBudget > 0
      ? Math.min(
          100,
          Math.round(
            (analytics.consolidatedProjectTotal / analytics.totalBudget) * 100
          )
        )
      : 0;

  const hasCustomSummaryWidths = useMemo(
    () => hasCustomVendorSummaryWidths(summaryColWidths),
    [summaryColWidths]
  );

  const totalSummaryTableWidth = useMemo(
    () => getTotalVendorSummaryWidth(summaryColWidths),
    [summaryColWidths]
  );

  const updateSummaryColWidth = useCallback(
    (key: VendorSummaryColumnKey, nextWidth: number) => {
      const clamped = clampVendorSummaryWidth(key, nextWidth);
      setSummaryColWidths((prev) => {
        if (prev[key] === clamped) return prev;
        const updated = { ...prev, [key]: clamped };
        persistVendorSummaryWidths(updated);
        return updated;
      });
    },
    []
  );

  const handleResetSummaryCols = () => {
    setSummaryColWidths(getDefaultVendorSummaryWidths());
    clearVendorSummaryWidths();
    setFeedback({ tone: "success", text: t("vendors.resetColumnsSuccess") });
  };

  const handleStartSummaryResize = (
    key: VendorSummaryColumnKey,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    summaryResizeCleanupRef.current?.();
    const startX = e.clientX;
    const startWidth = summaryColWidths[key];
    setActiveSummaryResizeCol(key);

    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (me: PointerEvent) => {
      updateSummaryColWidth(key, startWidth + (me.clientX - startX));
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      setActiveSummaryResizeCol(null);
      summaryResizeCleanupRef.current = null;
    };

    summaryResizeCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const handleSummaryResizeKeyDown = (
    key: VendorSummaryColumnKey,
    e: React.KeyboardEvent<HTMLDivElement>
  ) => {
    const bounds = VENDOR_SUMMARY_COLUMN_BOUNDS[key];
    const step = e.shiftKey ? 40 : 16;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      updateSummaryColWidth(key, summaryColWidths[key] + step);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      updateSummaryColWidth(key, summaryColWidths[key] - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      updateSummaryColWidth(key, bounds.minWidth);
    } else if (e.key === "End") {
      e.preventDefault();
      updateSummaryColWidth(key, bounds.maxWidth);
    } else if (e.key === "Enter" || e.key === "Backspace" || e.key === "0") {
      e.preventDefault();
      updateSummaryColWidth(key, bounds.defaultWidth);
    }
  };

  const renderSummaryResizeHandle = (
    key: VendorSummaryColumnKey,
    label: string
  ) => {
    const bounds = VENDOR_SUMMARY_COLUMN_BOUNDS[key];
    const cur = summaryColWidths[key];
    const isResizing = activeSummaryResizeCol === key;
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
        aria-label={`${t("materials.resizeColumnAria")} ${label} (${cur}px)`}
        aria-valuemin={bounds.minWidth}
        aria-valuemax={bounds.maxWidth}
        aria-valuenow={cur}
        title={t("materials.resizeColumnHint")}
        onPointerDown={(e) => handleStartSummaryResize(key, e)}
        onDoubleClick={() => updateSummaryColWidth(key, bounds.defaultWidth)}
        onKeyDown={(e) => handleSummaryResizeKeyDown(key, e)}
        className={cn(
          "group/resize absolute right-0 top-0 z-10 flex h-full w-3 translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-none",
          isResizing && "z-20"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-4 w-0.5 rounded-full transition-all",
            isResizing
              ? "h-full w-[2.5px] bg-[#2563EB] dark:bg-[#22D3EE]"
              : "bg-slate-300/80 group-hover/resize:h-6 group-hover/resize:w-[2px] group-hover/resize:bg-[#2563EB] group-focus-visible/resize:h-full group-focus-visible/resize:w-[2.5px] group-focus-visible/resize:bg-[#2563EB] dark:bg-slate-700 dark:group-hover/resize:bg-[#22D3EE] dark:group-focus-visible/resize:bg-[#22D3EE]"
          )}
        />
      </div>
    );
  };

  const openExportPdfDialog = (preferredScope?: VendorPdfScope) => {
    const defaultCat =
      effectiveTab !== "summary"
        ? effectiveTab
        : analytics.categoryAnalytics[0]?.category ?? "";
    const resolvedScope: VendorPdfScope =
      preferredScope ??
      (effectiveTab !== "summary" ? "category" : "summary");
    setExportScope(
      resolvedScope === "category" && !defaultCat ? "summary" : resolvedScope
    );
    setExportCategory(defaultCat);
    setExportDialogOpen(true);
  };

  const handleConfirmExportPdf = () => {
    setIsExportingPdf(true);
    setFeedback(null);
    try {
      const projectMeta = {
        name: project.name,
        revision: project.revision,
        code: project.code,
        location: project.location,
        status: project.status,
      };

      if (exportScope === "category") {
        const targetCategoryData =
          analytics.categoryAnalytics.find(
            (c) => c.category === exportCategory
          ) ?? activeCategoryData;

        if (!targetCategoryData) {
          setFeedback({ tone: "error", text: t("vendors.exportError") });
          return;
        }

        const result = buildCategoryVendorPdf({
          project: projectMeta,
          categoryData: targetCategoryData,
          locale,
          generatedAt: new Date(),
        });
        triggerVendorPdfDownload(result);
        setExportDialogOpen(false);
        const bandNote =
          result.vendorBandCount > 1
            ? ` • ${result.vendorBandCount} ${t("vendors.exportBandsSuffix")}`
            : "";
        setFeedback({
          tone: "success",
          text: `${t("vendors.exportSuccessPrefix")} ${targetCategoryData.category} (${result.pageCount} ${t("materials.exportSuccessPages")}${bandNote}).`,
        });
      } else {
        const result = buildConsolidatedVendorPdf({
          project: projectMeta,
          analytics,
          locale,
          generatedAt: new Date(),
        });
        triggerVendorPdfDownload(result);
        setExportDialogOpen(false);
        setFeedback({
          tone: "success",
          text: `${t("vendors.exportSuccessPrefix")} ${t("vendors.summaryTab")} (${result.pageCount} ${t("materials.exportSuccessPages")}).`,
        });
      }
    } catch {
      setFeedback({ tone: "error", text: t("vendors.exportError") });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <InlineBanner
          tone={feedback.tone}
          onDismiss={() => setFeedback(null)}
          dismissLabel={t("common.dismiss")}
        >
          {feedback.text}
        </InlineBanner>
      )}

      {/* Category Navigation Bar */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827]">
        <div
          role="tablist"
          aria-label={t("a11y.categoryTabs")}
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {/* Consolidated Project Summary Pill */}
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === "summary"}
            title={`${analytics.quotedCategoriesCount}/${analytics.activeCategoriesCount} ${t("vendors.categoriesQuotedLabel")}`}
            onClick={() => setActiveTab("summary")}
            className={cn(
              "inline-flex min-h-8 shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
              effectiveTab === "summary"
                ? "bg-[#2563EB] text-white shadow-xs"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-200 dark:hover:bg-[#1F2937]"
            )}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("vendors.summaryTab")}</span>
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                effectiveTab === "summary"
                  ? "bg-white/20 text-white"
                  : "bg-slate-200/80 text-slate-700 dark:bg-[#1F2937] dark:text-slate-300"
              )}
            >
              {analytics.quotedCategoriesCount}/
              {analytics.activeCategoriesCount} {t("vendors.categoriesWord")}
            </span>
          </button>

          {analytics.categoryAnalytics.length > 0 && (
            <div
              aria-hidden="true"
              className="mx-1 hidden h-5 w-px bg-slate-200 dark:bg-[#1F2937] sm:block"
            />
          )}

          {/* Individual Category Pills with Semantic Icons (4 explicit states) */}
          {analytics.categoryAnalytics.map((cat) => {
            const isActive = effectiveTab === cat.category;
            const hasNoEligible = cat.eligibleItems.length === 0;
            const hasChosen = cat.chosenVendor !== null;
            const hasPending =
              !hasChosen &&
              cat.vendorSummaries.some((v) => v.quotedItemsCount > 0);
            const statusText = hasNoEligible
              ? t("vendors.catNoEligible")
              : hasChosen
                ? t("vendors.completeShort")
                : hasPending
                  ? t("vendors.catInProgress")
                  : t("vendors.catReadyToQuote");

            return (
              <button
                key={cat.category}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={`${cat.category} — ${statusText} (${cat.selectedItems.length} ${t("vendors.itemsSelectedLabel")} ${cat.eligibleItems.length} ${t("vendors.pickerEligible")})`}
                onClick={() => setActiveTab(cat.category)}
                className={cn(
                  "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                  isActive
                    ? "bg-[#2563EB] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-200 dark:hover:bg-[#1F2937]"
                )}
              >
                {hasNoEligible ? (
                  <MinusCircle
                    aria-hidden="true"
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      isActive
                        ? "text-white/65"
                        : "text-slate-400 dark:text-slate-500"
                    )}
                  />
                ) : hasChosen ? (
                  <CheckCircle2
                    aria-hidden="true"
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      isActive
                        ? "text-emerald-200"
                        : "text-emerald-600 dark:text-emerald-400"
                    )}
                  />
                ) : hasPending ? (
                  <Clock
                    aria-hidden="true"
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      isActive
                        ? "text-amber-200"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  />
                ) : (
                  <CircleDashed
                    aria-hidden="true"
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      isActive
                        ? "text-blue-200"
                        : "text-[#2563EB] dark:text-[#22D3EE]"
                    )}
                  />
                )}
                <span>{cat.category}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  {cat.selectedItems.length}/{cat.eligibleItems.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* VIEW A: CONSOLIDATED PROJECT DASHBOARD (ALL CATEGORIES)           */}
      {/* ================================================================= */}
      {effectiveTab === "summary" && (
        <div className="space-y-4">
          {/* 4 Consolidated KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              tone={
                analytics.consolidatedProjectTotal !== null
                  ? "success"
                  : "default"
              }
              label={t("vendors.consolidatedTotalLabel")}
              infoTip={t("kpiTip.overviewConsolidated")}
              icon={
                <Award
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              }
              value={
                analytics.consolidatedProjectTotal !== null ? (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatCurrency(analytics.consolidatedProjectTotal)}
                    </span>
                    <Badge variant="success">
                      {analytics.quotedCategoriesCount}/
                      {analytics.activeCategoriesCount}{" "}
                      {t("vendors.categoriesQuotedLabel")}
                    </Badge>
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("state.awaitingQuotes")}
                    tooltip={t("vendors.consolidatedEmpty")}
                  />
                )
              }
              meta={
                analytics.consolidatedProjectTotal !== null ? (
                  <span className="tabular-nums">
                    {t("dashboard.materialsLabel")}{" "}
                    {formatCurrency(
                      analytics.consolidatedMaterialsSubtotal ?? 0
                    )}{" "}
                    • {t("dashboard.freightLabel")}{" "}
                    {formatCurrency(analytics.consolidatedFreightTotal ?? 0)}
                  </span>
                ) : (
                  t("vendors.consolidatedEmpty")
                )
              }
            />

            <KpiCard
              label={t("vendors.balanceLabel")}
              infoTip={t("kpiTip.portfolioBalance")}
              icon={
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-[#94A3B8] tabular-nums">
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatCurrency(analytics.totalBudget)}
                </span>
              }
              value={
                analytics.balanceVsBudget !== null ? (
                  <div
                    className={cn(
                      "text-2xl font-bold tracking-tight tabular-nums",
                      isConsolidatedBalancePositive
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    {analytics.balanceVsBudget > 0 ? "+" : ""}
                    {formatCurrency(analytics.balanceVsBudget)}
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("state.pendingQuote")}
                    tooltip={t("vendors.balanceEmpty")}
                  />
                )
              }
              meta={
                analytics.balanceVsBudgetPercent !== null ? (
                  <span
                    className={cn(
                      "font-medium tabular-nums",
                      isConsolidatedBalancePositive
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    {Math.abs(analytics.balanceVsBudgetPercent).toFixed(1)}%{" "}
                    {isConsolidatedBalancePositive
                      ? t("portfolio.underBudget")
                      : t("portfolio.overBudget")}
                  </span>
                ) : (
                  t("vendors.balanceEmpty")
                )
              }
            />

            <KpiCard
              label={t("vendors.consolidatedSavingsLabel")}
              infoTip={t("kpiTip.overviewSavings")}
              icon={
                <TrendingUp
                  className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                  aria-hidden="true"
                />
              }
              value={
                analytics.consolidatedSavingsVsNextOffer !== null ? (
                  <div
                    className={cn(
                      "text-2xl font-bold tracking-tight tabular-nums",
                      analytics.consolidatedSavingsVsNextOffer >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                    )}
                  >
                    {formatCurrency(analytics.consolidatedSavingsVsNextOffer)}
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("state.needsTwoQuotes")}
                    tooltip={t("vendors.consolidatedSavingsDesc")}
                  />
                )
              }
              meta={t("vendors.consolidatedSavingsDesc")}
            />

            <KpiCard
              tone="info"
              label={t("vendors.consolidatedSplitLabel")}
              infoTip={t("kpiTip.vendorSplit")}
              icon={
                <Split
                  className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                  aria-hidden="true"
                />
              }
              value={
                analytics.consolidatedSplitOrderTotal !== null ? (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                      {formatCurrency(analytics.consolidatedSplitOrderTotal)}
                    </span>
                    {analytics.splitOrderPricedCount <
                      analytics.splitOrderSelectedCount && (
                      <Badge variant="warning" className="text-[10px]">
                        {t("vendors.partialBadge")}
                      </Badge>
                    )}
                  </div>
                ) : (
                  <MissingValue
                    size="kpi"
                    showIcon
                    label={t("state.noUnitPrices")}
                    tooltip={t("vendors.splitUnavailableHint")}
                  />
                )
              }
              meta={
                <span className="tabular-nums">
                  {analytics.splitOrderSavingsVsLowestVendor !== null ? (
                    <>
                      {t("vendors.splitSavingsPrefix")}{" "}
                      <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        {formatCurrency(
                          analytics.splitOrderSavingsVsLowestVendor
                        )}
                      </strong>{" "}
                      {t("vendors.splitSavingsSuffix")}
                    </>
                  ) : analytics.splitOrderPricedCount > 0 ? (
                    `${analytics.splitOrderPricedCount} ${t("common.of")} ${analytics.splitOrderSelectedCount} ${t("vendors.splitPricedSuffix")}`
                  ) : (
                    t("vendors.splitUnavailableHint")
                  )}
                </span>
              }
            />
          </div>

          {/* Budget Utilization Strip */}
          {analytics.consolidatedProjectTotal !== null &&
            analytics.totalBudget > 0 && (
              <Card>
                <CardContent className="p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {t("vendors.budgetProgressTitle")}
                    </span>
                    <span className="text-slate-600 dark:text-[#94A3B8]">
                      <strong className="text-slate-900 dark:text-[#F8FAFC]">
                        {formatCurrency(analytics.consolidatedProjectTotal)}
                      </strong>{" "}
                      / {formatCurrency(analytics.totalBudget)} (
                      {(
                        (analytics.consolidatedProjectTotal /
                          analytics.totalBudget) *
                        100
                      ).toFixed(1)}
                      %)
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={budgetUtilizationPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t("vendors.budgetProgressTitle")}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        isConsolidatedBalancePositive
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                      )}
                      style={{ width: `${budgetUtilizationPercent}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            )}

          {/* Category Breakdown Summary Table */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-[#1F2937] dark:bg-[#0D1321]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {t("vendors.categoryBreakdownTitle")}
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  {t("vendors.categoryBreakdownDesc")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {analytics.categoryAnalytics.length > 0 &&
                  hasCustomSummaryWidths && (
                    <button
                      type="button"
                      onClick={handleResetSummaryCols}
                      title={t("materials.resetColumnsTip")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#1F2937] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      {t("vendors.resetColumnsBtn")}
                    </button>
                  )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openExportPdfDialog("summary")}
                >
                  <FileDown
                    className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
                    aria-hidden="true"
                  />
                  {t("vendors.exportPdfBtn")}
                </Button>
                {analytics.categoryAnalytics.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 xl:hidden dark:text-[#94A3B8]">
                    <MoveHorizontal
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    {t("state.scrollTableHint")}
                  </span>
                )}
              </div>
            </div>

            {analytics.categoryAnalytics.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  icon={<Scale className="h-5 w-5" aria-hidden="true" />}
                  title={t("vendors.categoryBreakdownTitle")}
                  description={t("vendors.noCategoriesYet")}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  className="table-fixed border-collapse text-left text-xs"
                  style={{
                    width: `${totalSummaryTableWidth}px`,
                    minWidth: "100%",
                  }}
                >
                  <colgroup>
                    <col style={{ width: `${summaryColWidths.category}px` }} />
                    <col
                      style={{ width: `${summaryColWidths.itemsQuoted}px` }}
                    />
                    <col
                      style={{ width: `${summaryColWidths.vendorsStatus}px` }}
                    />
                    <col
                      style={{ width: `${summaryColWidths.chosenVendor}px` }}
                    />
                    <col style={{ width: `${summaryColWidths.materials}px` }} />
                    <col style={{ width: `${summaryColWidths.freight}px` }} />
                    <col
                      style={{ width: `${summaryColWidths.categoryTotal}px` }}
                    />
                    <col style={{ width: `${summaryColWidths.savings}px` }} />
                    <col style={{ width: `${VENDOR_SUMMARY_ACTION_WIDTH}px` }} />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                      <th
                        scope="col"
                        className="relative bg-slate-50 px-4 py-2.5 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.06)] sm:sticky sm:left-0 sm:z-10 dark:bg-[#0D1321]"
                      >
                        <span className="block truncate pr-2">
                          {t("vendors.colCategory")}
                        </span>
                        {renderSummaryResizeHandle(
                          "category",
                          t("vendors.colCategory")
                        )}
                      </th>
                      <th
                        scope="col"
                        title={`${t("vendors.itemsSelectedLabel")} ${t("vendors.pickerEligible")}`}
                        className="relative px-3 py-2.5 text-center"
                      >
                        <span className="block truncate">
                          {t("vendors.colItemsQuoted")}
                        </span>
                        {renderSummaryResizeHandle(
                          "itemsQuoted",
                          t("vendors.colItemsQuoted")
                        )}
                      </th>
                      <th
                        scope="col"
                        className="relative px-3 py-2.5 text-center"
                      >
                        <span className="block truncate">
                          {t("vendors.colVendorsStatus")}
                        </span>
                        {renderSummaryResizeHandle(
                          "vendorsStatus",
                          t("vendors.colVendorsStatus")
                        )}
                      </th>
                      <th scope="col" className="relative px-3 py-2.5">
                        <span className="block truncate pr-2">
                          {t("vendors.colChosenVendor")}
                        </span>
                        {renderSummaryResizeHandle(
                          "chosenVendor",
                          t("vendors.colChosenVendor")
                        )}
                      </th>
                      <th
                        scope="col"
                        className="relative px-3 py-2.5 text-right"
                      >
                        <span className="block truncate pr-1">
                          {t("vendors.colMaterials")}
                        </span>
                        {renderSummaryResizeHandle(
                          "materials",
                          t("vendors.colMaterials")
                        )}
                      </th>
                      <th
                        scope="col"
                        className="relative px-3 py-2.5 text-right"
                      >
                        <span className="block truncate pr-1">
                          {t("vendors.colFreight")}
                        </span>
                        {renderSummaryResizeHandle(
                          "freight",
                          t("vendors.colFreight")
                        )}
                      </th>
                      <th
                        scope="col"
                        className="relative px-3 py-2.5 text-right"
                      >
                        <span className="block truncate pr-1">
                          {t("vendors.colCategoryTotal")}
                        </span>
                        {renderSummaryResizeHandle(
                          "categoryTotal",
                          t("vendors.colCategoryTotal")
                        )}
                      </th>
                      <th
                        scope="col"
                        className="relative px-3 py-2.5 text-right"
                      >
                        <span className="block truncate pr-1">
                          {t("vendors.colSavings")}
                        </span>
                        {renderSummaryResizeHandle(
                          "savings",
                          t("vendors.colSavings")
                        )}
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        {t("portfolio.colAction")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {analytics.categoryAnalytics.map((cat) => {
                      const chosen = cat.chosenVendor;
                      const hasNoEligible = cat.eligibleItems.length === 0;
                      const hasPending =
                        !chosen &&
                        cat.vendorSummaries.some((v) => v.quotedItemsCount > 0);
                      return (
                        <tr
                          key={cat.category}
                          className="group bg-white transition-colors hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                        >
                          <td className="bg-white px-4 py-3 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.05)] group-hover:bg-slate-50 sm:sticky sm:left-0 sm:z-10 dark:bg-[#111827] dark:group-hover:bg-[#182234]">
                            <button
                              type="button"
                              onClick={() => setActiveTab(cat.category)}
                              className="flex items-center gap-2 rounded font-semibold text-slate-900 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE] cursor-pointer"
                            >
                              {hasNoEligible ? (
                                <MinusCircle
                                  className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
                                  aria-hidden="true"
                                />
                              ) : chosen ? (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                                  aria-hidden="true"
                                />
                              ) : hasPending ? (
                                <Clock
                                  className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CircleDashed
                                  className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{cat.category}</span>
                            </button>
                          </td>

                          <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {cat.selectedItems.length}/
                            {cat.eligibleItems.length}{" "}
                            <span className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                              {t("common.items")}
                            </span>
                          </td>

                          <td className="px-3 py-3 text-center tabular-nums">
                            {cat.vendors.length === 0 ? (
                              <Badge variant="default">
                                {t("state.noVendors")}
                              </Badge>
                            ) : (
                              <Badge
                                variant={
                                  cat.completeVendors.length > 0
                                    ? "success"
                                    : "warning"
                                }
                              >
                                {cat.completeVendors.length}/
                                {cat.vendors.length}{" "}
                                {t("vendors.completeShort")}
                              </Badge>
                            )}
                          </td>

                          <td className="px-3 py-3">
                            {chosen ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                                  {chosen.name}
                                </span>
                                {cat.selectionMode === "manual" ? (
                                  <Badge variant="cobalt">
                                    <Lock
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    {t("vendors.badgeManual")}
                                  </Badge>
                                ) : (
                                  <Badge variant="success">
                                    <Award
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    {t("vendors.badgeAuto")}
                                  </Badge>
                                )}
                                {chosen.status !== "Complete" && (
                                  <Badge variant="warning">
                                    {t("vendors.partialBadge")} (
                                    {chosen.completionPercent}%)
                                  </Badge>
                                )}
                              </div>
                            ) : hasNoEligible ? (
                              <MissingValue
                                label={t("vendors.catNoEligible")}
                              />
                            ) : hasPending ? (
                              <Badge variant="warning">
                                <Clock
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {t("vendors.catInProgress")}
                              </Badge>
                            ) : (
                              <Badge variant="cobalt">
                                <CircleDashed
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {t("vendors.catReadyToQuote")}
                              </Badge>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {chosen ? (
                              formatCurrency(chosen.itemsSubtotal)
                            ) : (
                              <MissingValue label={t("state.pending")} />
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {chosen ? (
                              formatCurrency(chosen.freight)
                            ) : (
                              <MissingValue label={t("state.pending")} />
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {chosen ? (
                              formatCurrency(chosen.totalQuote)
                            ) : (
                              <MissingValue label={t("state.pending")} />
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            {cat.savingsVsNextOffer !== null ? (
                              <span
                                className={cn(
                                  "font-medium",
                                  cat.savingsVsNextOffer >= 0
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : "text-rose-700 dark:text-rose-400"
                                )}
                              >
                                {cat.savingsVsNextOffer > 0 ? "+" : ""}
                                {formatCurrency(cat.savingsVsNextOffer)}
                              </span>
                            ) : (
                              <MissingValue
                                label={t("state.needsTwoShort")}
                                tooltip={t("vendors.spreadEmpty")}
                              />
                            )}
                          </td>

                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setActiveTab(cat.category)}
                            >
                              {chosen
                                ? t("vendors.openCategory")
                                : t("vendors.quoteCategory")}
                              <ArrowRight
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  {analytics.consolidatedProjectTotal !== null && (
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold dark:border-[#1F2937] dark:bg-[#090D16]">
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-3 text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200"
                        >
                          {t("vendors.grandTotalRow")} (
                          {analytics.quotedCategoriesCount}/
                          {analytics.activeCategoriesCount}{" "}
                          {t("vendors.categoriesQuotedLabel")})
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-200">
                          {formatCurrency(
                            analytics.consolidatedMaterialsSubtotal ?? 0
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(
                            analytics.consolidatedFreightTotal ?? 0
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatCurrency(analytics.consolidatedProjectTotal)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {analytics.consolidatedSavingsVsNextOffer !== null ? (
                            formatCurrency(
                              analytics.consolidatedSavingsVsNextOffer
                            )
                          ) : (
                            <MissingValue
                              label={t("state.needsTwoShort")}
                              tooltip={t("vendors.spreadEmpty")}
                            />
                          )}
                        </td>
                        <td className="px-4 py-3" />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW B: PER-CATEGORY VENDOR COMPARISON MATRIX                     */}
      {/* ================================================================= */}
      {effectiveTab !== "summary" && activeCategoryData && (
        <CategoryComparisonSection
          project={project}
          categoryData={activeCategoryData}
          selectedSet={selectedSet}
          pickerOpen={pickerOpen}
          setPickerOpen={setPickerOpen}
          syncStatus={syncStatus}
          isDemoMode={isDemoMode}
          onImportAllEligible={() =>
            handleImportAllCategoryEligible(activeCategoryData)
          }
          onClearSelection={() =>
            handleClearCategorySelection(activeCategoryData)
          }
          onToggleItem={toggleItemSelection}
          onAddVendor={() => handleAddVendor(activeCategoryData.category)}
          onUpdateVendor={(vendorId, patch) =>
            updateVendor(project.id, vendorId, patch)
          }
          onUpdateVendorPrice={(vendorId, itemId, price) =>
            updateVendorPrice(project.id, vendorId, itemId, price)
          }
          onRemoveVendor={handleRemoveVendor}
          onSelectChosenVendor={(vendorId) =>
            setCategoryChosenVendor(
              project.id,
              activeCategoryData.category,
              vendorId
            )
          }
          onOpenExportPdf={() => openExportPdfDialog("category")}
          onInfoFeedback={(msg) => setFeedback({ tone: "success", text: msg })}
          onValidationError={(msg) =>
            setFeedback(msg ? { tone: "warning", text: msg } : null)
          }
        />
      )}

      {/* Export Vendor Comparison PDF Dialog */}
      <Dialog
        open={exportDialogOpen}
        onClose={() => !isExportingPdf && setExportDialogOpen(false)}
        title={t("vendors.exportPdfTitle")}
        description={t("vendors.exportPdfDesc")}
        maxWidthClassName="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#090D16]">
            <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {project.name}
            </span>
            <Badge variant="default" className="font-mono text-[10px]">
              {project.revision}
            </Badge>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
              {t("vendors.exportScopeLabel")}
            </legend>

            {analytics.categoryAnalytics.length > 0 && (
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors",
                  exportScope === "category"
                    ? "border-[#2563EB] bg-blue-50/50 dark:border-[#3B82F6] dark:bg-[#3B82F6]/15"
                    : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#090D16] dark:hover:border-slate-700"
                )}
              >
                <input
                  type="radio"
                  name="vendor-pdf-scope"
                  value="category"
                  checked={exportScope === "category"}
                  onChange={() => setExportScope("category")}
                  className="mt-0.5 accent-[#2563EB]"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {t("vendors.exportScopeCategoryTitle")}
                    </span>
                    {exportCategory && (
                      <Badge variant="cobalt" className="text-[10px]">
                        {exportCategory}
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    {t("vendors.exportScopeCategoryDesc")}
                  </p>
                  {exportScope === "category" && (
                    <div className="pt-1">
                      <label
                        htmlFor="vendor-pdf-category-select"
                        className="sr-only"
                      >
                        {t("vendors.exportSelectCategoryLabel")}
                      </label>
                      <select
                        id="vendor-pdf-category-select"
                        value={exportCategory}
                        onChange={(e) =>
                          setExportCategory(e.target.value as MaterialCategory)
                        }
                        className="h-8 w-full rounded-md border border-slate-300/90 bg-white px-2 text-xs font-medium text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-[#111827] dark:text-[#F8FAFC]"
                      >
                        {analytics.categoryAnalytics.map((cat) => (
                          <option key={cat.category} value={cat.category}>
                            {cat.category} ({cat.selectedItems.length}{" "}
                            {t("common.items")} • {cat.vendors.length}{" "}
                            {t("vendors.colVendorsStatus").toLowerCase()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </label>
            )}

            <label
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors",
                exportScope === "summary"
                  ? "border-[#2563EB] bg-blue-50/50 dark:border-[#3B82F6] dark:bg-[#3B82F6]/15"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#090D16] dark:hover:border-slate-700"
              )}
            >
              <input
                type="radio"
                name="vendor-pdf-scope"
                value="summary"
                checked={exportScope === "summary"}
                onChange={() => setExportScope("summary")}
                className="mt-0.5 accent-[#2563EB]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("vendors.exportScopeSummaryTitle")}
                  </span>
                  <Badge variant="default" className="tabular-nums text-[10px]">
                    {analytics.quotedCategoriesCount}/
                    {analytics.activeCategoriesCount}{" "}
                    {t("vendors.categoriesWord")}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  {t("vendors.exportScopeSummaryDesc")}
                </p>
              </div>
            </label>
          </fieldset>

          <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#94A3B8]">
            {t("vendors.exportIncludesNote")}
          </p>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExportDialogOpen(false)}
              disabled={isExportingPdf}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleConfirmExportPdf}
              disabled={
                isExportingPdf ||
                (exportScope === "category" && !exportCategory)
              }
            >
              {isExportingPdf ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isExportingPdf
                ? t("materials.exportingBtn")
                : t("materials.exportConfirmBtn")}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

interface CategoryComparisonSectionProps {
  project: Project;
  categoryData: CategoryQuoteAnalytics;
  selectedSet: Set<string>;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  syncStatus: "idle" | "saving" | "saved" | "error";
  isDemoMode: boolean;
  onImportAllEligible: () => void;
  onClearSelection: () => void;
  onToggleItem: (itemId: string) => void;
  onAddVendor: () => void;
  onUpdateVendor: (
    vendorId: string,
    patch: { name?: string; quoteDate?: string; freight?: number }
  ) => void;
  onUpdateVendorPrice: (
    vendorId: string,
    itemId: string,
    unitPrice: number | null
  ) => void;
  onRemoveVendor: (vendorId: string) => Promise<boolean>;
  onSelectChosenVendor: (vendorId: string | null) => void;
  onOpenExportPdf: () => void;
  onInfoFeedback: (msg: string) => void;
  onValidationError: (msg: string | null) => void;
}

function CategoryComparisonSection({
  categoryData,
  selectedSet,
  pickerOpen,
  setPickerOpen,
  syncStatus,
  isDemoMode,
  onImportAllEligible,
  onClearSelection,
  onToggleItem,
  onAddVendor,
  onUpdateVendor,
  onUpdateVendorPrice,
  onRemoveVendor,
  onSelectChosenVendor,
  onOpenExportPdf,
  onInfoFeedback,
  onValidationError,
}: CategoryComparisonSectionProps) {
  const { t } = useI18n();
  const [vendorToDelete, setVendorToDelete] = useState<VendorQuote | null>(
    null
  );
  const [isDeletingVendor, setIsDeletingVendor] = useState(false);
  const [matrixWidths, setMatrixWidths] = useState<VendorMatrixColumnWidths>(
    () => getDefaultVendorMatrixWidths()
  );
  const [activeMatrixResizeId, setActiveMatrixResizeId] = useState<
    string | null
  >(null);
  const matrixResizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMatrixWidths(loadVendorMatrixWidths());
    return () => {
      matrixResizeCleanupRef.current?.();
    };
  }, []);

  const activeVendorIds = useMemo(
    () => categoryData.vendors.map((v) => v.id),
    [categoryData.vendors]
  );

  const hasCustomMatrixCols = useMemo(
    () => hasCustomVendorMatrixWidths(matrixWidths, activeVendorIds),
    [matrixWidths, activeVendorIds]
  );

  const totalMatrixWidth = useMemo(
    () => getTotalVendorMatrixWidth(matrixWidths, activeVendorIds),
    [matrixWidths, activeVendorIds]
  );

  const updateFixedColWidth = useCallback(
    (key: VendorMatrixFixedKey, nextWidth: number) => {
      const clamped = clampMatrixFixedWidth(key, nextWidth);
      setMatrixWidths((prev) => {
        if (prev.fixed[key] === clamped) return prev;
        const updated: VendorMatrixColumnWidths = {
          ...prev,
          fixed: { ...prev.fixed, [key]: clamped },
        };
        persistVendorMatrixWidths(updated);
        return updated;
      });
    },
    []
  );

  const updateVendorSubColWidth = useCallback(
    (vendorId: string, subKey: "unitPrice" | "subtotal", nextWidth: number) => {
      const clamped = clampVendorSubColumnWidth(subKey, nextWidth);
      setMatrixWidths((prev) => {
        const cur = getVendorSubWidths(prev, vendorId);
        if (cur[subKey] === clamped) return prev;
        const updated: VendorMatrixColumnWidths = {
          ...prev,
          vendors: {
            ...prev.vendors,
            [vendorId]: { ...cur, [subKey]: clamped },
          },
        };
        persistVendorMatrixWidths(updated);
        return updated;
      });
    },
    []
  );

  const updateVendorGroupWidth = useCallback(
    (vendorId: string, startPair: { unitPrice: number; subtotal: number }, deltaPx: number) => {
      const nextPair = resizeVendorGroupWidths(startPair, deltaPx);
      setMatrixWidths((prev) => {
        const cur = getVendorSubWidths(prev, vendorId);
        if (
          cur.unitPrice === nextPair.unitPrice &&
          cur.subtotal === nextPair.subtotal
        ) {
          return prev;
        }
        const updated: VendorMatrixColumnWidths = {
          ...prev,
          vendors: {
            ...prev.vendors,
            [vendorId]: nextPair,
          },
        };
        persistVendorMatrixWidths(updated);
        return updated;
      });
    },
    []
  );

  const handleResetMatrixCols = () => {
    setMatrixWidths(getDefaultVendorMatrixWidths());
    clearVendorMatrixWidths();
    onInfoFeedback(t("vendors.resetColumnsSuccess"));
  };

  const startPointerDrag = (
    resizeId: string,
    onDelta: (deltaPx: number) => void,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    matrixResizeCleanupRef.current?.();
    const startX = e.clientX;
    setActiveMatrixResizeId(resizeId);

    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (me: PointerEvent) => {
      onDelta(me.clientX - startX);
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      setActiveMatrixResizeId(null);
      matrixResizeCleanupRef.current = null;
    };

    matrixResizeCleanupRef.current = cleanup;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
  };

  const renderFixedResizeHandle = (
    key: VendorMatrixFixedKey,
    label: string
  ) => {
    const bounds = VENDOR_MATRIX_FIXED_BOUNDS[key];
    const cur = matrixWidths.fixed[key];
    const resizeId = `fixed:${key}`;
    const isResizing = activeMatrixResizeId === resizeId;

    return (
      <div
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
        aria-label={`${t("materials.resizeColumnAria")} ${label} (${cur}px)`}
        aria-valuemin={bounds.minWidth}
        aria-valuemax={bounds.maxWidth}
        aria-valuenow={cur}
        title={t("materials.resizeColumnHint")}
        onPointerDown={(e) => {
          const startW = matrixWidths.fixed[key];
          startPointerDrag(
            resizeId,
            (delta) => updateFixedColWidth(key, startW + delta),
            e
          );
        }}
        onDoubleClick={() => updateFixedColWidth(key, bounds.defaultWidth)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 16;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            updateFixedColWidth(key, cur + step);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            updateFixedColWidth(key, cur - step);
          } else if (e.key === "Home") {
            e.preventDefault();
            updateFixedColWidth(key, bounds.minWidth);
          } else if (e.key === "End") {
            e.preventDefault();
            updateFixedColWidth(key, bounds.maxWidth);
          } else if (
            e.key === "Enter" ||
            e.key === "Backspace" ||
            e.key === "0"
          ) {
            e.preventDefault();
            updateFixedColWidth(key, bounds.defaultWidth);
          }
        }}
        className={cn(
          "group/resize absolute right-0 top-0 z-10 flex h-full w-3 translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-none",
          isResizing && "z-20"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-4 w-0.5 rounded-full transition-all",
            isResizing
              ? "h-full w-[2.5px] bg-[#2563EB] dark:bg-[#22D3EE]"
              : "bg-slate-300/80 group-hover/resize:h-6 group-hover/resize:w-[2px] group-hover/resize:bg-[#2563EB] group-focus-visible/resize:h-full group-focus-visible/resize:w-[2.5px] group-focus-visible/resize:bg-[#2563EB] dark:bg-slate-700 dark:group-hover/resize:bg-[#22D3EE] dark:group-focus-visible/resize:bg-[#22D3EE]"
          )}
        />
      </div>
    );
  };

  const renderVendorGroupResizeHandle = (vendor: VendorQuote) => {
    const pair = getVendorSubWidths(matrixWidths, vendor.id);
    const total = pair.unitPrice + pair.subtotal;
    const minTotal =
      VENDOR_SUBCOL_BOUNDS.unitPrice.minWidth +
      VENDOR_SUBCOL_BOUNDS.subtotal.minWidth;
    const maxTotal =
      VENDOR_SUBCOL_BOUNDS.unitPrice.maxWidth +
      VENDOR_SUBCOL_BOUNDS.subtotal.maxWidth;
    const resizeId = `vgroup:${vendor.id}`;
    const isResizing = activeMatrixResizeId === resizeId;

    return (
      <div
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
        aria-label={`${t("vendors.resizeVendorGroupAria")} ${vendor.name} (${total}px)`}
        aria-valuemin={minTotal}
        aria-valuemax={maxTotal}
        aria-valuenow={total}
        title={t("materials.resizeColumnHint")}
        onPointerDown={(e) => {
          const startPair = getVendorSubWidths(matrixWidths, vendor.id);
          startPointerDrag(
            resizeId,
            (delta) => updateVendorGroupWidth(vendor.id, startPair, delta),
            e
          );
        }}
        onDoubleClick={() => {
          const def = getDefaultVendorSubColumnWidths();
          updateVendorSubColWidth(vendor.id, "unitPrice", def.unitPrice);
          updateVendorSubColWidth(vendor.id, "subtotal", def.subtotal);
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 16;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            updateVendorGroupWidth(vendor.id, pair, step);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            updateVendorGroupWidth(vendor.id, pair, -step);
          } else if (e.key === "Home") {
            e.preventDefault();
            updateVendorSubColWidth(
              vendor.id,
              "unitPrice",
              VENDOR_SUBCOL_BOUNDS.unitPrice.minWidth
            );
            updateVendorSubColWidth(
              vendor.id,
              "subtotal",
              VENDOR_SUBCOL_BOUNDS.subtotal.minWidth
            );
          } else if (e.key === "End") {
            e.preventDefault();
            updateVendorSubColWidth(
              vendor.id,
              "unitPrice",
              VENDOR_SUBCOL_BOUNDS.unitPrice.maxWidth
            );
            updateVendorSubColWidth(
              vendor.id,
              "subtotal",
              VENDOR_SUBCOL_BOUNDS.subtotal.maxWidth
            );
          } else if (
            e.key === "Enter" ||
            e.key === "Backspace" ||
            e.key === "0"
          ) {
            e.preventDefault();
            const def = getDefaultVendorSubColumnWidths();
            updateVendorSubColWidth(vendor.id, "unitPrice", def.unitPrice);
            updateVendorSubColWidth(vendor.id, "subtotal", def.subtotal);
          }
        }}
        className={cn(
          "group/resize absolute right-0 top-0 z-10 flex h-full w-3 translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-none",
          isResizing && "z-20"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-6 w-0.5 rounded-full transition-all",
            isResizing
              ? "h-full w-[2.5px] bg-[#2563EB] dark:bg-[#22D3EE]"
              : "bg-slate-300/80 group-hover/resize:h-10 group-hover/resize:w-[2px] group-hover/resize:bg-[#2563EB] group-focus-visible/resize:h-full group-focus-visible/resize:w-[2.5px] group-focus-visible/resize:bg-[#2563EB] dark:bg-slate-700 dark:group-hover/resize:bg-[#22D3EE] dark:group-focus-visible/resize:bg-[#22D3EE]"
          )}
        />
      </div>
    );
  };

  const renderVendorSubResizeHandle = (
    vendor: VendorQuote,
    subKey: "unitPrice" | "subtotal"
  ) => {
    const bounds = VENDOR_SUBCOL_BOUNDS[subKey];
    const cur = getVendorSubWidths(matrixWidths, vendor.id)[subKey];
    const subLabel =
      subKey === "unitPrice"
        ? t("vendors.resizeSubColUnitPrice")
        : t("vendors.resizeSubColSubtotal");
    const resizeId = `vsub:${vendor.id}:${subKey}`;
    const isResizing = activeMatrixResizeId === resizeId;

    return (
      <div
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
        aria-label={`${t("materials.resizeColumnAria")} ${vendor.name} — ${subLabel} (${cur}px)`}
        aria-valuemin={bounds.minWidth}
        aria-valuemax={bounds.maxWidth}
        aria-valuenow={cur}
        title={t("materials.resizeColumnHint")}
        onPointerDown={(e) => {
          const startW = getVendorSubWidths(matrixWidths, vendor.id)[subKey];
          startPointerDrag(
            resizeId,
            (delta) => updateVendorSubColWidth(vendor.id, subKey, startW + delta),
            e
          );
        }}
        onDoubleClick={() =>
          updateVendorSubColWidth(vendor.id, subKey, bounds.defaultWidth)
        }
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 16;
          if (e.key === "ArrowRight") {
            e.preventDefault();
            updateVendorSubColWidth(vendor.id, subKey, cur + step);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            updateVendorSubColWidth(vendor.id, subKey, cur - step);
          } else if (e.key === "Home") {
            e.preventDefault();
            updateVendorSubColWidth(vendor.id, subKey, bounds.minWidth);
          } else if (e.key === "End") {
            e.preventDefault();
            updateVendorSubColWidth(vendor.id, subKey, bounds.maxWidth);
          } else if (
            e.key === "Enter" ||
            e.key === "Backspace" ||
            e.key === "0"
          ) {
            e.preventDefault();
            updateVendorSubColWidth(vendor.id, subKey, bounds.defaultWidth);
          }
        }}
        className={cn(
          "group/resize absolute right-0 top-0 z-10 flex h-full w-3 translate-x-1/2 cursor-col-resize touch-none select-none items-center justify-center focus-visible:outline-none",
          isResizing && "z-20"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-3.5 w-0.5 rounded-full transition-all",
            isResizing
              ? "h-full w-[2.5px] bg-[#2563EB] dark:bg-[#22D3EE]"
              : "bg-slate-300/80 group-hover/resize:h-5 group-hover/resize:w-[2px] group-hover/resize:bg-[#2563EB] group-focus-visible/resize:h-full group-focus-visible/resize:w-[2.5px] group-focus-visible/resize:bg-[#2563EB] dark:bg-slate-700 dark:group-hover/resize:bg-[#22D3EE] dark:group-focus-visible/resize:bg-[#22D3EE]"
          )}
        />
      </div>
    );
  };

  const summaryByVendorId = useMemo(
    () => new Map(categoryData.vendorSummaries.map((v) => [v.vendorId, v])),
    [categoryData.vendorSummaries]
  );

  const chosen = categoryData.chosenVendor;

  const handleUnitPriceChange = (
    vendorId: string,
    itemId: string,
    raw: string
  ) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      onValidationError(null);
      onUpdateVendorPrice(vendorId, itemId, null);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      onValidationError(t("vendors.invalidPriceError"));
      return;
    }
    onValidationError(null);
    onUpdateVendorPrice(vendorId, itemId, num);
  };

  const handleFreightChange = (vendorId: string, raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      onValidationError(null);
      onUpdateVendor(vendorId, { freight: 0 });
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      onValidationError(t("vendors.invalidFreightError"));
      return;
    }
    onValidationError(null);
    onUpdateVendor(vendorId, { freight: num });
  };

  const handleConfirmDeleteVendor = async () => {
    if (!vendorToDelete) return;
    setIsDeletingVendor(true);
    const ok = await onRemoveVendor(vendorToDelete.id);
    setIsDeletingVendor(false);
    if (ok) setVendorToDelete(null);
  };

  // Explicit 4-state vendor quote badge (distinguishing Pending 0/N vs Incomplete X/N vs Complete vs Awaiting items)
  const renderVendorProgressBadge = (vSum: VendorSummary) => {
    if (vSum.status === "Complete") {
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            Complete ({vSum.quotedItemsCount}/{vSum.totalEligibleItemsCount})
          </span>
        </Badge>
      );
    }
    if (vSum.status === "Awaiting items") {
      return (
        <Badge variant="default">
          <CircleDashed className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Awaiting items</span>
        </Badge>
      );
    }
    if (vSum.quotedItemsCount === 0) {
      return (
        <Badge variant="default">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {t("vendors.statusPendingZero")} (0/{vSum.totalEligibleItemsCount})
          </span>
        </Badge>
      );
    }
    return (
      <Badge variant="warning">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {t("vendors.statusIncomplete")} ({vSum.quotedItemsCount}/
          {vSum.totalEligibleItemsCount})
        </span>
      </Badge>
    );
  };

  const pricedCountForDeleteTarget = vendorToDelete
    ? Object.values(vendorToDelete.prices).filter(
        (p) => p !== null && p !== undefined && !Number.isNaN(p)
      ).length
    : 0;

  return (
    <div className="space-y-4">
      {/* Category KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          tone={
            chosen
              ? categoryData.selectionMode === "manual"
                ? "cobalt"
                : "success"
              : "default"
          }
          label={
            categoryData.selectionMode === "manual"
              ? t("vendors.chosenManualLabel")
              : t("vendors.winnerLabel")
          }
          infoTip={t("vendors.winnerCompleteRuleTip")}
          icon={
            categoryData.selectionMode === "manual" ? (
              <Lock
                className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
                aria-hidden="true"
              />
            ) : (
              <Award
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
            )
          }
          value={
            chosen ? (
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {formatCurrency(chosen.totalQuote)}
                </span>
                <Badge
                  variant={
                    categoryData.selectionMode === "manual"
                      ? "cobalt"
                      : "success"
                  }
                >
                  {chosen.name}
                </Badge>
                {chosen.status !== "Complete" && (
                  <Badge
                    variant="warning"
                    title={t("vendors.incompleteChosenWarn")}
                  >
                    {t("vendors.partialBadge")} ({chosen.completionPercent}%)
                  </Badge>
                )}
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.awaitingQuotes")}
                tooltip={t("vendors.winnerEmptyCategory")}
              />
            )
          }
          meta={
            chosen ? (
              <div className="flex flex-wrap items-center justify-between gap-1 tabular-nums">
                <span>
                  {categoryData.completeVendors.length}{" "}
                  {t("vendors.completeQuotes")} • {t("vendors.freightIncluded")}{" "}
                  ({formatCurrency(chosen.freight)})
                </span>
                {categoryData.selectionMode === "manual" && (
                  <button
                    type="button"
                    onClick={() => onSelectChosenVendor(null)}
                    className="inline-flex items-center gap-1 rounded font-sans font-medium text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    {t("vendors.resetAuto")}
                  </button>
                )}
              </div>
            ) : (
              t("vendors.winnerEmptyCategory")
            )
          }
        />

        <KpiCard
          label={t("vendors.spreadLabel")}
          infoTip={t("kpiTip.vendorSpread")}
          icon={
            <TrendingUp
              className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
          }
          value={
            categoryData.spreadHighestMinusLowest !== null ? (
              <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {formatCurrency(categoryData.spreadHighestMinusLowest)}
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.needsTwoQuotes")}
                tooltip={t("vendors.spreadEmpty")}
              />
            )
          }
          meta={
            categoryData.highestCompleteQuote &&
            categoryData.lowestCompleteQuote &&
            categoryData.completeVendors.length >= 2 ? (
              <span className="tabular-nums">
                {t("vendors.highestPrefix")}{" "}
                {categoryData.highestCompleteQuote.name} (
                {formatCurrency(categoryData.highestCompleteQuote.totalQuote)})
              </span>
            ) : (
              t("vendors.spreadEmpty")
            )
          }
        />

        <KpiCard
          label={t("dashboard.kpiSavings")}
          infoTip={t("kpiTip.overviewSavings")}
          icon={
            <Award
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          }
          value={
            categoryData.savingsVsNextOffer !== null ? (
              <div
                className={cn(
                  "text-2xl font-bold tracking-tight tabular-nums",
                  categoryData.savingsVsNextOffer >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
                )}
              >
                {formatCurrency(categoryData.savingsVsNextOffer)}
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.needsTwoQuotes")}
                tooltip={t("vendors.spreadEmpty")}
              />
            )
          }
          meta={
            categoryData.completeVendors.length >= 2
              ? t("vendors.savingsCategoryHint")
              : t("vendors.spreadEmpty")
          }
        />

        <KpiCard
          tone="info"
          label={t("vendors.splitLabel")}
          infoTip={t("kpiTip.vendorSplit")}
          icon={
            <Split
              className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
          }
          value={
            categoryData.splitOrderTotal !== null ? (
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {formatCurrency(categoryData.splitOrderTotal)}
                </span>
                {categoryData.splitOrderPricedCount <
                  categoryData.splitOrderSelectedCount && (
                  <Badge variant="warning" className="text-[10px]">
                    {t("vendors.partialBadge")}
                  </Badge>
                )}
              </div>
            ) : (
              <MissingValue
                size="kpi"
                showIcon
                label={t("state.noUnitPrices")}
                tooltip={t("vendors.splitUnavailableHint")}
              />
            )
          }
          meta={
            <span className="tabular-nums">
              {categoryData.splitOrderSavingsVsChosen !== null ? (
                <>
                  {t("vendors.splitSavingsPrefix")}{" "}
                  <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {formatCurrency(categoryData.splitOrderSavingsVsChosen)}
                  </strong>{" "}
                  {t("vendors.splitSavingsSuffix")}
                </>
              ) : categoryData.splitOrderPricedCount > 0 ? (
                `${categoryData.splitOrderPricedCount} ${t("common.of")} ${categoryData.splitOrderSelectedCount} ${t("vendors.splitPricedSuffix")}`
              ) : (
                t("vendors.splitUnavailableHint")
              )}
            </span>
          }
        />
      </div>

      {/* Category Action Bar + Real Save Status */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="cobalt" className="py-1 text-xs">
            {categoryData.category}
          </Badge>
          <Button
            variant="primary"
            size="sm"
            onClick={onImportAllEligible}
            disabled={categoryData.eligibleItems.length === 0}
          >
            <DownloadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            {t("vendors.importCategoryEligible")} (
            {categoryData.eligibleItems.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPickerOpen(true)}
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            {t("vendors.selectItems")} ({categoryData.comparisonRows.length}/
            {categoryData.eligibleItems.length} {t("common.items")})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {syncStatus === "saving" && (
            <Badge variant="cobalt" role="status" aria-live="polite">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              {t("nav.syncSaving")}
            </Badge>
          )}
          {syncStatus === "saved" && (
            <Badge variant="success" role="status" aria-live="polite">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {isDemoMode ? t("nav.syncSavedLocal") : t("nav.syncSaved")}
            </Badge>
          )}
          {syncStatus === "error" && (
            <Badge variant="danger" role="alert">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              {t("nav.syncError")}
            </Badge>
          )}

          <Button variant="outline" size="sm" onClick={onOpenExportPdf}>
            <FileDown
              className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
            {t("vendors.exportPdfBtn")}
          </Button>
          <Button variant="outline" size="sm" onClick={onAddVendor}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("vendors.addVendorInCategory")} {categoryData.category}
          </Button>
        </div>
      </div>

      {/* Explicit Criteria Strip + Reset Columns + Narrow Viewport Scroll Hint */}
      {categoryData.vendors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-[11px] text-slate-700 dark:border-slate-800 dark:bg-[#0D1321] dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Info
              className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
            {t("vendors.rulesBanner")}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {hasCustomMatrixCols && (
              <button
                type="button"
                onClick={handleResetMatrixCols}
                title={t("materials.resetColumnsTip")}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#1F2937] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                {t("vendors.resetColumnsBtn")}
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 text-slate-600 xl:hidden dark:text-[#94A3B8]">
              <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              {t("state.scrollTableHint")}
            </span>
          </div>
        </div>
      )}

      {/* Category Vendor Matrix */}
      <Card className="overflow-hidden">
        {categoryData.vendors.length === 0 ? (
          <div className="space-y-4 p-5">
            <EmptyState
              compact
              icon={<Scale className="h-5 w-5" aria-hidden="true" />}
              title={`${t("vendors.emptyCategoryVendorsTitle")} (${categoryData.category})`}
              description={t("vendors.emptyCategoryVendorsDesc")}
              actions={
                <>
                  <Button variant="primary" size="sm" onClick={onAddVendor}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t("vendors.addVendorInCategory")} {categoryData.category}
                  </Button>
                  {categoryData.eligibleItems.length > 0 &&
                    categoryData.comparisonRows.length === 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onImportAllEligible}
                      >
                        <DownloadCloud
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {t("vendors.importCategoryEligible")} (
                        {categoryData.eligibleItems.length})
                      </Button>
                    )}
                </>
              }
            />
            <ol className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-700 sm:grid-cols-3 dark:border-slate-800 dark:bg-[#090D16] dark:text-slate-300">
              <li className="rounded-md bg-white px-3 py-2 shadow-xs dark:bg-[#111827]">
                {t("vendors.guideStep1")}
              </li>
              <li className="rounded-md bg-white px-3 py-2 shadow-xs dark:bg-[#111827]">
                {t("vendors.guideStep2")}
              </li>
              <li className="rounded-md bg-white px-3 py-2 shadow-xs dark:bg-[#111827]">
                {t("vendors.guideStep3")}
              </li>
            </ol>
          </div>
        ) : (
          <div className="max-h-[calc(100vh-350px)] overflow-auto">
            <table
              className="table-fixed border-collapse text-left text-xs"
              style={{ width: `${totalMatrixWidth}px`, minWidth: "100%" }}
            >
              <colgroup>
                <col style={{ width: `${matrixWidths.fixed.quoteItem}px` }} />
                <col style={{ width: `${matrixWidths.fixed.unit}px` }} />
                <col style={{ width: `${matrixWidths.fixed.qty}px` }} />
                {categoryData.vendors.map((vendor) => {
                  const pair = getVendorSubWidths(matrixWidths, vendor.id);
                  return (
                    <React.Fragment key={`col-${vendor.id}`}>
                      <col style={{ width: `${pair.unitPrice}px` }} />
                      <col style={{ width: `${pair.subtotal}px` }} />
                    </React.Fragment>
                  );
                })}
                <col style={{ width: `${matrixWidths.fixed.lowestUnit}px` }} />
                <col style={{ width: `${matrixWidths.fixed.bestVendor}px` }} />
              </colgroup>
              <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0D1321]">
                <tr className="border-b border-slate-200 dark:border-[#1F2937]">
                  <th
                    scope="col"
                    rowSpan={2}
                    className="relative top-0 z-30 border-r border-slate-200 bg-slate-50 px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)] sm:sticky sm:left-0 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]"
                  >
                    <span className="block truncate pr-2">Quote Item</span>
                    {renderFixedResizeHandle("quoteItem", "Quote Item")}
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className="relative border-r border-slate-200 bg-slate-50 px-2.5 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]"
                  >
                    <span className="block truncate">Unit</span>
                    {renderFixedResizeHandle("unit", "Unit")}
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className="relative border-r border-slate-200 bg-slate-50 px-2.5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]"
                  >
                    <span className="block truncate pr-1">Qty</span>
                    {renderFixedResizeHandle("qty", "Qty")}
                  </th>

                  {categoryData.vendors.map((vendor) => {
                    const vSum = summaryByVendorId.get(vendor.id);
                    const isAutoWinner =
                      categoryData.lowestCompleteQuote?.vendorId === vendor.id;
                    const isManualChosen =
                      categoryData.manualSelectedVendorId === vendor.id;
                    const isChosen = chosen?.vendorId === vendor.id;

                    return (
                      <th
                        key={vendor.id}
                        scope="colgroup"
                        colSpan={2}
                        className={cn(
                          "relative border-r border-slate-200 px-3 py-2.5 align-top dark:border-[#1F2937]",
                          isManualChosen
                            ? "bg-blue-50 dark:bg-[#14233F]"
                            : isChosen
                              ? "bg-emerald-50 dark:bg-[#0E2620]"
                              : "bg-slate-50 dark:bg-[#0D1321]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <input
                            type="text"
                            value={vendor.name}
                            title={vendor.name}
                            aria-label={`${t("a11y.vendorName")}: ${vendor.name}`}
                            onChange={(e) =>
                              onUpdateVendor(vendor.id, {
                                name: e.target.value,
                              })
                            }
                            className="h-7 w-full min-w-0 truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs font-semibold text-slate-900 hover:border-slate-300 focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:text-[#F8FAFC] dark:hover:border-slate-700 dark:focus-visible:bg-[#090D16]"
                          />
                          <button
                            type="button"
                            onClick={() => setVendorToDelete(vendor)}
                            title={t("vendors.removeVendor")}
                            aria-label={`${t("vendors.removeVendor")}: ${vendor.name}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="date"
                            value={vendor.quoteDate}
                            aria-label={`${t("a11y.quoteDateFor")} ${vendor.name}`}
                            onChange={(e) =>
                              onUpdateVendor(vendor.id, {
                                quoteDate: e.target.value,
                              })
                            }
                            className="max-w-full rounded border border-slate-300/90 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-700 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-300"
                          />
                          {vSum && renderVendorProgressBadge(vSum)}
                        </div>

                        {/* Optional Manual Chosen Vendor Toggle */}
                        <div className="mt-2 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            aria-pressed={isManualChosen}
                            onClick={() =>
                              onSelectChosenVendor(
                                isManualChosen ? null : vendor.id
                              )
                            }
                            className={cn(
                              "inline-flex min-h-7 w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                              isManualChosen
                                ? "border-[#2563EB] bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                                : isChosen
                                  ? "border-emerald-300 bg-emerald-100/80 text-emerald-900 hover:bg-emerald-200/70 dark:border-emerald-500/45 dark:bg-emerald-500/20 dark:text-emerald-200"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-300 dark:hover:border-[#60A5FA] dark:hover:text-[#22D3EE]"
                            )}
                          >
                            {isManualChosen ? (
                              <>
                                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t("vendors.chosenManualBtn")}</span>
                              </>
                            ) : isAutoWinner &&
                              !categoryData.manualSelectedVendorId ? (
                              <>
                                <CheckCircle2
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{t("vendors.autoWinnerBtn")}</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t("vendors.chooseVendorBtn")}</span>
                              </>
                            )}
                          </button>
                        </div>
                        {renderVendorGroupResizeHandle(vendor)}
                      </th>
                    );
                  })}

                  <th
                    scope="col"
                    rowSpan={2}
                    className="relative border-r border-slate-200 bg-slate-50 px-2.5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]"
                  >
                    <span className="block truncate pr-1">Lowest Unit</span>
                    {renderFixedResizeHandle("lowestUnit", "Lowest Unit")}
                  </th>
                  <th
                    scope="col"
                    rowSpan={2}
                    className="relative bg-slate-50 px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-[#0D1321] dark:text-[#94A3B8]"
                  >
                    <span className="block truncate pr-2">Best Vendor</span>
                    {renderFixedResizeHandle("bestVendor", "Best Vendor")}
                  </th>
                </tr>

                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-slate-300">
                  {categoryData.vendors.map((vendor) => (
                    <React.Fragment key={`${vendor.id}-sub`}>
                      <th
                        scope="col"
                        className="relative border-r border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-right dark:border-[#1F2937] dark:bg-[#0D1321]"
                      >
                        <span className="block truncate pr-1">Unit Price</span>
                        {renderVendorSubResizeHandle(vendor, "unitPrice")}
                      </th>
                      <th
                        scope="col"
                        className="relative border-r border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right dark:border-[#1F2937] dark:bg-[#0D1321]"
                      >
                        <span className="block truncate pr-1">Subtotal</span>
                        {renderVendorSubResizeHandle(vendor, "subtotal")}
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                {categoryData.comparisonRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5 + categoryData.vendors.length * 2}
                      className="px-6 py-12 text-center text-xs text-slate-600 dark:text-[#94A3B8]"
                    >
                      {t("vendors.emptyCategoryMatrix")}
                    </td>
                  </tr>
                ) : (
                  categoryData.comparisonRows.map((row) => {
                    const bestVendorDisplay =
                      row.lowestVendorNames.length === 1
                        ? row.lowestVendorNames[0]
                        : row.lowestVendorNames.length > 1
                          ? `${t("state.tiePrefix")} (${row.lowestVendorNames.join(", ")})`
                          : null;

                    return (
                      <tr
                        key={row.item.id}
                        className="group bg-white hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                      >
                        <td className="border-r border-slate-200 bg-white px-3.5 py-2 font-medium text-slate-900 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.06)] group-hover:bg-slate-50 sm:sticky sm:left-0 sm:z-10 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#F8FAFC] dark:group-hover:bg-[#182234]">
                          <div
                            title={row.item.quoteItem}
                            className="w-full truncate"
                          >
                            {row.item.quoteItem}
                          </div>
                          {row.item.finish && (
                            <div
                              title={row.item.finish}
                              className="w-full truncate text-[11px] font-normal text-slate-600 dark:text-slate-400"
                            >
                              {row.item.finish}
                            </div>
                          )}
                        </td>

                        <td className="border-r border-slate-200 px-3 py-2 text-center font-mono text-[11px] font-medium text-slate-700 dark:border-[#1F2937] dark:text-slate-300">
                          {row.item.unit ? (
                            row.item.unit
                          ) : (
                            <Badge variant="warning" className="text-[10px]">
                              {t("state.missingUnit")}
                            </Badge>
                          )}
                        </td>

                        <td className="border-r border-slate-200 px-3 py-2 text-right font-semibold text-slate-800 dark:border-[#1F2937] dark:text-slate-200 tabular-nums">
                          {formatNumber(row.qty)}
                        </td>

                        {categoryData.vendors.map((vendor) => {
                          const cell = row.vendorCells[vendor.id];
                          const rawPrice = vendor.prices[row.item.id];
                          const isEnteredZero = rawPrice === 0;
                          return (
                            <React.Fragment key={`${row.item.id}-${vendor.id}`}>
                              <td
                                className={cn(
                                  "border-r border-slate-100 px-2 py-1.5 dark:border-[#1F2937]",
                                  cell?.isLowest &&
                                    "bg-emerald-50/75 dark:bg-emerald-500/15",
                                  isEnteredZero &&
                                    "bg-amber-50/60 dark:bg-amber-500/10"
                                )}
                              >
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={rawPrice ?? ""}
                                  placeholder={t("state.enterPrice")}
                                  title={
                                    isEnteredZero
                                      ? t("vendors.zeroPriceTip")
                                      : undefined
                                  }
                                  aria-label={`${t("a11y.unitPriceFor")} ${row.item.material} — ${vendor.name}`}
                                  onChange={(e) =>
                                    handleUnitPriceChange(
                                      vendor.id,
                                      row.item.id,
                                      e.target.value
                                    )
                                  }
                                  className={cn(
                                    "h-8 w-full rounded border px-2 py-1 text-right text-xs tabular-nums placeholder:font-sans placeholder:text-[11px] placeholder:text-slate-500 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:placeholder:text-slate-500",
                                    cell?.isLowest
                                      ? "border-emerald-400 bg-white font-semibold text-emerald-800 dark:border-emerald-500/50 dark:bg-[#090D16] dark:text-emerald-300"
                                      : isEnteredZero
                                        ? "border-amber-400 bg-white font-semibold text-amber-900 dark:border-amber-500/50 dark:bg-[#090D16] dark:text-amber-300"
                                        : rawPrice === null ||
                                            rawPrice === undefined
                                          ? "border-dashed border-slate-300 bg-slate-50/50 text-slate-900 dark:border-slate-700 dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                          : "border-slate-300/90 bg-white text-slate-900 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                  )}
                                />
                              </td>
                              <td
                                className={cn(
                                  "border-r border-slate-200 px-2.5 py-1.5 text-right tabular-nums dark:border-[#1F2937]",
                                  cell?.isLowest
                                    ? "bg-emerald-50/75 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    : isEnteredZero
                                      ? "bg-amber-50/60 dark:bg-amber-500/10"
                                      : "text-slate-700 dark:text-slate-300"
                                )}
                              >
                                {cell?.subtotal !== null &&
                                cell?.subtotal !== undefined ? (
                                  formatCurrency(cell.subtotal)
                                ) : isEnteredZero ? (
                                  <span
                                    title={t("vendors.zeroPriceTip")}
                                    className="font-sans text-[11px] font-medium text-amber-800 dark:text-amber-300"
                                  >
                                    {t("vendors.zeroPriceNotice")}
                                  </span>
                                ) : (
                                  <MissingValue label={t("state.unquoted")} />
                                )}
                              </td>
                            </React.Fragment>
                          );
                        })}

                        <td className="border-r border-slate-200 px-3 py-2 text-right font-semibold text-emerald-700 dark:border-[#1F2937] dark:text-emerald-400 tabular-nums">
                          {row.lowestUnit !== null ? (
                            formatCurrency(row.lowestUnit)
                          ) : (
                            <MissingValue label={t("state.unquoted")} />
                          )}
                        </td>

                        <td className="px-3 py-2">
                          {bestVendorDisplay ? (
                            <Badge
                              variant={
                                row.lowestVendorNames.length === 1
                                  ? "success"
                                  : "info"
                              }
                            >
                              {row.lowestVendorNames.length === 1 && (
                                <Award
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {bestVendorDisplay}
                            </Badge>
                          ) : (
                            <MissingValue label={t("state.noQuotes")} />
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Category Summary Footer */}
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 dark:border-[#1F2937] dark:bg-[#090D16]">
                <tr className="border-b border-slate-200 dark:border-[#1F2937]">
                  <td
                    colSpan={3}
                    className="border-r border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-800 sm:sticky sm:left-0 sm:z-10 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200"
                  >
                    Items Subtotal ({categoryData.category})
                  </td>
                  {categoryData.vendors.map((vendor) => {
                    const vSum = summaryByVendorId.get(vendor.id);
                    const hasAnyQuoted = (vSum?.quotedItemsCount ?? 0) > 0;
                    return (
                      <td
                        key={`${vendor.id}-sub-total`}
                        colSpan={2}
                        className="border-r border-slate-200 px-3 py-2.5 text-right font-semibold text-slate-900 dark:border-[#1F2937] dark:text-slate-200 tabular-nums"
                      >
                        {vSum && hasAnyQuoted ? (
                          formatCurrency(vSum.itemsSubtotal)
                        ) : (
                          <MissingValue label={t("vendors.noPricesYet")} />
                        )}
                      </td>
                    );
                  })}
                  <td
                    colSpan={2}
                    className="px-3 py-2.5 text-right text-xs font-medium text-slate-600 dark:text-[#94A3B8] tabular-nums"
                  >
                    Split:{" "}
                    {categoryData.splitOrderTotal !== null ? (
                      formatCurrency(categoryData.splitOrderTotal)
                    ) : (
                      <MissingValue label={t("state.noUnitPrices")} />
                    )}
                  </td>
                </tr>

                <tr className="border-b border-slate-200 bg-white dark:border-[#1F2937] dark:bg-[#111827]">
                  <td
                    colSpan={3}
                    className="border-r border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 sm:sticky sm:left-0 sm:z-10 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-300"
                  >
                    {t("vendors.freightOptional")} ({categoryData.category})
                  </td>
                  {categoryData.vendors.map((vendor) => (
                    <td
                      key={`${vendor.id}-freight`}
                      colSpan={2}
                      className="border-r border-slate-200 px-3 py-1.5 dark:border-[#1F2937]"
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <span
                          className="text-xs font-medium text-slate-600 dark:text-slate-400"
                          aria-hidden="true"
                        >
                          $
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={vendor.freight}
                          aria-label={`${t("a11y.freightFor")} ${vendor.name}`}
                          onChange={(e) =>
                            handleFreightChange(vendor.id, e.target.value)
                          }
                          className="h-8 w-28 rounded border border-slate-300/90 bg-slate-50 px-2 py-1 text-right text-xs font-medium text-slate-900 focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus-visible:border-[#60A5FA] tabular-nums"
                        />
                      </div>
                    </td>
                  ))}
                  <td
                    colSpan={2}
                    className="px-3 py-2 text-right text-[11px] text-slate-600 dark:text-[#94A3B8]"
                  >
                    {t("vendors.includedInTotal")}
                  </td>
                </tr>

                <tr className="bg-slate-900 text-white dark:bg-[#05080F]">
                  <td
                    colSpan={3}
                    className="border-r border-slate-700 bg-slate-900 px-3.5 py-3 text-xs font-bold uppercase tracking-wider sm:sticky sm:left-0 sm:z-10 dark:border-[#1F2937] dark:bg-[#05080F]"
                  >
                    TOTAL ({categoryData.category})
                  </td>
                  {categoryData.vendors.map((vendor) => {
                    const vSum = summaryByVendorId.get(vendor.id);
                    const isChosen = chosen?.vendorId === vendor.id;
                    const isManual =
                      categoryData.manualSelectedVendorId === vendor.id;
                    const hasAnyPricesOrFreight =
                      (vSum?.quotedItemsCount ?? 0) > 0 ||
                      (vSum?.freight ?? 0) > 0;
                    return (
                      <td
                        key={`${vendor.id}-grand`}
                        colSpan={2}
                        className={cn(
                          "border-r border-slate-700 px-3 py-3 text-right tabular-nums dark:border-[#1F2937]",
                          isManual
                            ? "bg-[#2563EB]/35 text-blue-100"
                            : isChosen
                              ? "bg-emerald-600/30 text-emerald-200"
                              : ""
                        )}
                      >
                        <div className="text-sm font-bold">
                          {vSum && hasAnyPricesOrFreight ? (
                            formatCurrency(vSum.totalQuote)
                          ) : (
                            <span className="font-sans text-xs font-semibold text-slate-300">
                              {t("vendors.pendingQuoteTotal")}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {vSum
                            ? `${vSum.quotedItemsCount}/${vSum.totalEligibleItemsCount} ${t("vendors.itemsPricedLabel")} (${vSum.completionPercent}%)`
                            : ""}
                        </div>
                      </td>
                    );
                  })}
                  <td colSpan={2} className="px-3 py-3 text-right text-xs">
                    {chosen ? (
                      <span
                        className={cn(
                          "font-semibold",
                          categoryData.selectionMode === "manual"
                            ? "text-blue-200"
                            : "text-emerald-300"
                        )}
                      >
                        {categoryData.selectionMode === "manual"
                          ? t("vendors.chosenPrefix")
                          : t("vendors.winnerPrefix")}{" "}
                        {chosen.name}
                      </span>
                    ) : (
                      <span className="text-slate-300">
                        {t("vendors.awaitingComplete")}
                      </span>
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Category-Scoped Eligible Items Picker Modal */}
      <Dialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`${t("vendors.pickerTitle")} — ${categoryData.category}`}
        description={t("vendors.pickerDesc")}
        maxWidthClassName="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
              {categoryData.selectedItems.length} {t("vendors.pickerCount")}{" "}
              {categoryData.eligibleItems.length} {t("vendors.pickerEligible")}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onImportAllEligible}
              >
                {t("vendors.selectAll")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onClearSelection}
              >
                {t("vendors.clearSelection")}
              </Button>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200 dark:divide-[#1F2937] dark:border-[#1F2937]">
            {categoryData.eligibleItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-600 dark:text-[#94A3B8]">
                {t("vendors.pickerEmptyCategory")}
              </div>
            ) : (
              categoryData.eligibleItems.map((item) => {
                const checked = selectedSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggleItem(item.id)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] cursor-pointer",
                      checked
                        ? "bg-blue-50/60 dark:bg-[#3B82F6]/15"
                        : "hover:bg-slate-50 dark:hover:bg-[#1F2937]/60"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          checked
                            ? "border-[#2563EB] bg-[#2563EB] text-white"
                            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-[#090D16]"
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                          {item.quoteItem}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                          {item.category}
                          {item.finish ? ` • ${item.finish}` : ""}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatNumber(item.finalQty)} {item.unit}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-[#1F2937]">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setPickerOpen(false)}
            >
              {t("common.done")}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Confirmation Dialog before deleting a Vendor */}
      <Dialog
        open={Boolean(vendorToDelete)}
        onClose={() => !isDeletingVendor && setVendorToDelete(null)}
        title={t("vendors.deleteVendorTitle")}
        description={t("vendors.deleteVendorDesc")}
        maxWidthClassName="max-w-md"
      >
        {vendorToDelete && (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 text-xs dark:border-rose-500/30 dark:bg-rose-500/10">
              <p className="text-slate-700 dark:text-slate-200">
                {t("vendors.deleteVendorConfirmPrefix")}{" "}
                <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {vendorToDelete.name}
                </strong>
                ?
              </p>
              <p className="mt-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
                <strong className="font-semibold">
                  {pricedCountForDeleteTarget}
                </strong>{" "}
                {t("vendors.deleteVendorPricesWarn")}
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVendorToDelete(null)}
                disabled={isDeletingVendor}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmDeleteVendor}
                disabled={isDeletingVendor}
              >
                {isDeletingVendor ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t("vendors.deleteVendorBtn")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
