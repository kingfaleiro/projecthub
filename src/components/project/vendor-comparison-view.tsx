"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  DownloadCloud,
  Layers,
  ListChecks,
  Lock,
  Plus,
  RotateCcw,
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
} from "@/lib/types";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { VendorStatusBadge } from "@/components/ui/status-badges";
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
  const { t } = useI18n();
  const {
    addVendor,
    updateVendor,
    updateVendorPrice,
    removeVendor,
    setSelectedQuoteItems,
    setCategoryChosenVendor,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<ActiveVendorTab>(
    initialCategory ?? "summary"
  );
  const [pickerOpen, setPickerOpen] = useState(false);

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

  const parsePriceInput = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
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

  return (
    <div className="space-y-4">
      {/* Category Navigation Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Consolidated Project Summary Pill */}
          <button
            type="button"
            onClick={() => setActiveTab("summary")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
              effectiveTab === "summary"
                ? "bg-[#3B82F6] text-white shadow-xs"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200 dark:hover:bg-[#1F2937]"
            )}
          >
            <Layers className="h-3.5 w-3.5" />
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
              {analytics.activeCategoriesCount}
            </span>
          </button>

          {analytics.categoryAnalytics.length > 0 && (
            <div className="mx-1 hidden h-5 w-px bg-slate-200 dark:bg-[#1F2937] sm:block" />
          )}

          {/* Individual Category Pills */}
          {analytics.categoryAnalytics.map((cat) => {
            const isActive = effectiveTab === cat.category;
            const hasChosen = cat.chosenVendor !== null;
            const hasPending =
              !hasChosen &&
              cat.vendorSummaries.some((v) => v.quotedItemsCount > 0);

            return (
              <button
                key={cat.category}
                type="button"
                onClick={() => setActiveTab(cat.category)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  isActive
                    ? "bg-[#3B82F6] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937]"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    hasChosen
                      ? isActive
                        ? "bg-emerald-300"
                        : "bg-emerald-500"
                      : hasPending
                        ? isActive
                          ? "bg-amber-300"
                          : "bg-amber-500"
                        : isActive
                          ? "bg-white/40"
                          : "bg-slate-300 dark:bg-slate-600"
                  )}
                />
                <span>{cat.category}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500 dark:bg-[#1F2937] dark:text-[#94A3B8]"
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
            <Card
              className={cn(
                analytics.consolidatedProjectTotal !== null
                  ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                  : ""
              )}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    {t("vendors.consolidatedTotalLabel")}
                  </span>
                  <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                {analytics.consolidatedProjectTotal !== null ? (
                  <>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      <span className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                        {formatCurrency(analytics.consolidatedProjectTotal)}
                      </span>
                      <Badge variant="success">
                        {analytics.quotedCategoriesCount}/
                        {analytics.activeCategoriesCount}{" "}
                        {t("vendors.categoriesWord")}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      {t("dashboard.materialsLabel")}{" "}
                      {formatCurrency(
                        analytics.consolidatedMaterialsSubtotal ?? 0
                      )}{" "}
                      • {t("dashboard.freightLabel")}{" "}
                      {formatCurrency(analytics.consolidatedFreightTotal ?? 0)}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="mt-2 text-lg font-semibold text-slate-400 dark:text-slate-500">
                      —
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      {t("vendors.consolidatedEmpty")}
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    {t("vendors.balanceLabel")}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    <Wallet className="h-3.5 w-3.5" />
                    {formatCurrency(analytics.totalBudget)}
                  </span>
                </div>
                <div
                  className={cn(
                    "mt-2 text-xl font-bold tabular-nums",
                    analytics.balanceVsBudget === null
                      ? "text-slate-400 dark:text-slate-500"
                      : isConsolidatedBalancePositive
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                  )}
                >
                  {analytics.balanceVsBudget !== null
                    ? `${analytics.balanceVsBudget > 0 ? "+" : ""}${formatCurrency(analytics.balanceVsBudget)}`
                    : "—"}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {analytics.balanceVsBudgetPercent !== null
                    ? `${Math.abs(analytics.balanceVsBudgetPercent).toFixed(1)}% ${isConsolidatedBalancePositive ? t("portfolio.underBudget") : t("portfolio.overBudget")}`
                    : t("vendors.balanceEmpty")}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    {t("vendors.consolidatedSavingsLabel")}
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                </div>
                <div
                  className={cn(
                    "mt-2 text-xl font-bold tabular-nums",
                    analytics.consolidatedSavingsVsNextOffer === null
                      ? "text-slate-400 dark:text-slate-500"
                      : analytics.consolidatedSavingsVsNextOffer >= 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-rose-700 dark:text-rose-400"
                  )}
                >
                  {analytics.consolidatedSavingsVsNextOffer !== null
                    ? formatCurrency(analytics.consolidatedSavingsVsNextOffer)
                    : "—"}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {t("vendors.consolidatedSavingsDesc")}
                </p>
              </CardContent>
            </Card>

            <Card className="border-cyan-200/90 bg-cyan-50/30 dark:border-cyan-500/30 dark:bg-cyan-500/10">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6] dark:text-[#22D3EE]">
                    {t("vendors.consolidatedSplitLabel")}
                  </span>
                  <Split className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                </div>
                <div className="mt-2 text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {analytics.consolidatedSplitOrderTotal !== null
                    ? formatCurrency(analytics.consolidatedSplitOrderTotal)
                    : "—"}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 dark:text-[#22D3EE]/90 tabular-nums">
                  {analytics.splitOrderSavingsVsLowestVendor !== null ? (
                    <>
                      {t("vendors.splitSavingsPrefix")}{" "}
                      <strong>
                        {formatCurrency(
                          analytics.splitOrderSavingsVsLowestVendor
                        )}
                      </strong>{" "}
                      {t("vendors.splitSavingsSuffix")}
                    </>
                  ) : (
                    `${analytics.splitOrderPricedCount} ${t("common.of")} ${analytics.splitOrderSelectedCount} ${t("vendors.splitPricedSuffix")}`
                  )}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Budget Utilization Strip */}
          {analytics.consolidatedProjectTotal !== null &&
            analytics.totalBudget > 0 && (
              <Card>
                <CardContent className="p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {t("vendors.budgetProgressTitle")}
                    </span>
                    <span className="text-slate-500 dark:text-[#94A3B8]">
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
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2937]">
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-[#1F2937] dark:bg-[#090D16]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {t("vendors.categoryBreakdownTitle")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  {t("vendors.categoryBreakdownDesc")}
                </p>
              </div>
            </div>

            {analytics.categoryAnalytics.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
                {t("vendors.noCategoriesYet")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]">
                      <th className="px-4 py-2.5">
                        {t("vendors.colCategory")}
                      </th>
                      <th className="px-3 py-2.5 text-center">
                        {t("vendors.colItemsQuoted")}
                      </th>
                      <th className="px-3 py-2.5 text-center">
                        {t("vendors.colVendorsStatus")}
                      </th>
                      <th className="px-3 py-2.5">
                        {t("vendors.colChosenVendor")}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {t("vendors.colMaterials")}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {t("vendors.colFreight")}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {t("vendors.colCategoryTotal")}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {t("vendors.colSavings")}
                      </th>
                      <th className="px-4 py-2.5 text-right">
                        {t("portfolio.colAction")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {analytics.categoryAnalytics.map((cat) => {
                      const chosen = cat.chosenVendor;
                      return (
                        <tr
                          key={cat.category}
                          className="transition-colors hover:bg-slate-50 dark:hover:bg-[#1F2937]/40"
                        >
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setActiveTab(cat.category)}
                              className="flex items-center gap-2 font-semibold text-slate-900 hover:text-[#3B82F6] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE] cursor-pointer"
                            >
                              <span
                                className={cn(
                                  "h-2 w-2 rounded-full",
                                  chosen
                                    ? "bg-emerald-500"
                                    : cat.vendorSummaries.some(
                                          (v) => v.quotedItemsCount > 0
                                        )
                                      ? "bg-amber-500"
                                      : "bg-slate-300 dark:bg-slate-600"
                                )}
                              />
                              {cat.category}
                            </button>
                          </td>

                          <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {cat.selectedItems.length}/
                            {cat.eligibleItems.length}
                          </td>

                          <td className="px-3 py-3 text-center tabular-nums">
                            {cat.vendors.length === 0 ? (
                              <span className="text-slate-400">0</span>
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
                                    <Lock className="h-3 w-3" />
                                    {t("vendors.badgeManual")}
                                  </Badge>
                                ) : (
                                  <Badge variant="success">
                                    <Award className="h-3 w-3" />
                                    {t("vendors.badgeAuto")}
                                  </Badge>
                                )}
                                {chosen.status !== "Complete" && (
                                  <Badge variant="warning">
                                    {chosen.completionPercent}%
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">
                                {t("vendors.awaitingCategoryQuote")}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {chosen
                              ? formatCurrency(chosen.itemsSubtotal)
                              : "—"}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                            {chosen ? formatCurrency(chosen.freight) : "—"}
                          </td>

                          <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                            {chosen ? formatCurrency(chosen.totalQuote) : "—"}
                          </td>

                          <td className="px-3 py-3 text-right font-mono tabular-nums">
                            {cat.savingsVsNextOffer !== null ? (
                              <span
                                className={cn(
                                  "font-medium",
                                  cat.savingsVsNextOffer >= 0
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                )}
                              >
                                {cat.savingsVsNextOffer > 0 ? "+" : ""}
                                {formatCurrency(cat.savingsVsNextOffer)}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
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
                              <ArrowRight className="h-3 w-3" />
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
                          className="px-4 py-3 text-xs uppercase tracking-wider text-slate-700 dark:text-slate-200"
                        >
                          {t("vendors.grandTotalRow")} (
                          {analytics.quotedCategoriesCount}/
                          {analytics.activeCategoriesCount}{" "}
                          {t("vendors.categoriesWord")})
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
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
                          {analytics.consolidatedSavingsVsNextOffer !== null
                            ? formatCurrency(
                                analytics.consolidatedSavingsVsNextOffer
                              )
                            : "—"}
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
          onImportAllEligible={() =>
            handleImportAllCategoryEligible(activeCategoryData)
          }
          onClearSelection={() =>
            handleClearCategorySelection(activeCategoryData)
          }
          onToggleItem={toggleItemSelection}
          onAddVendor={() =>
            addVendor(project.id, undefined, activeCategoryData.category)
          }
          onUpdateVendor={(vendorId, patch) =>
            updateVendor(project.id, vendorId, patch)
          }
          onUpdateVendorPrice={(vendorId, itemId, price) =>
            updateVendorPrice(project.id, vendorId, itemId, price)
          }
          onRemoveVendor={(vendorId) => removeVendor(project.id, vendorId)}
          onSelectChosenVendor={(vendorId) =>
            setCategoryChosenVendor(
              project.id,
              activeCategoryData.category,
              vendorId
            )
          }
          parsePriceInput={parsePriceInput}
        />
      )}
    </div>
  );
}

interface CategoryComparisonSectionProps {
  project: Project;
  categoryData: CategoryQuoteAnalytics;
  selectedSet: Set<string>;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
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
  onRemoveVendor: (vendorId: string) => void;
  onSelectChosenVendor: (vendorId: string | null) => void;
  parsePriceInput: (raw: string) => number | null;
}

function CategoryComparisonSection({
  categoryData,
  selectedSet,
  pickerOpen,
  setPickerOpen,
  onImportAllEligible,
  onClearSelection,
  onToggleItem,
  onAddVendor,
  onUpdateVendor,
  onUpdateVendorPrice,
  onRemoveVendor,
  onSelectChosenVendor,
  parsePriceInput,
}: CategoryComparisonSectionProps) {
  const { t } = useI18n();

  const summaryByVendorId = useMemo(
    () => new Map(categoryData.vendorSummaries.map((v) => [v.vendorId, v])),
    [categoryData.vendorSummaries]
  );

  const chosen = categoryData.chosenVendor;

  return (
    <div className="space-y-4">
      {/* Category KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          className={cn(
            chosen
              ? categoryData.selectionMode === "manual"
                ? "border-[#3B82F6]/40 bg-blue-50/40 dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/10"
                : "border-emerald-200 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/10"
              : ""
          )}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {categoryData.selectionMode === "manual"
                  ? t("vendors.chosenManualLabel")
                  : t("vendors.winnerLabel")}
              </span>
              {categoryData.selectionMode === "manual" ? (
                <Lock className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
              ) : (
                <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            {chosen ? (
              <>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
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
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  <span>
                    {categoryData.completeVendors.length}{" "}
                    {t("vendors.completeQuotes")} •{" "}
                    {t("vendors.freightIncluded")} (
                    {formatCurrency(chosen.freight)})
                  </span>
                  {categoryData.selectionMode === "manual" && (
                    <button
                      type="button"
                      onClick={() => onSelectChosenVendor(null)}
                      className="inline-flex items-center gap-1 font-medium text-[#3B82F6] hover:underline dark:text-[#22D3EE] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t("vendors.resetAuto")}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-400 dark:text-slate-500">
                  —
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {t("vendors.winnerEmptyCategory")}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("vendors.spreadLabel")}
              </span>
              <TrendingUp className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {categoryData.spreadHighestMinusLowest !== null
                ? formatCurrency(categoryData.spreadHighestMinusLowest)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
              {categoryData.highestCompleteQuote &&
              categoryData.lowestCompleteQuote &&
              categoryData.completeVendors.length >= 2 ? (
                <>
                  {t("vendors.highestPrefix")}{" "}
                  {categoryData.highestCompleteQuote.name} (
                  {formatCurrency(categoryData.highestCompleteQuote.totalQuote)}
                  )
                </>
              ) : (
                t("vendors.spreadEmpty")
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                {t("dashboard.kpiSavings")}
              </span>
              <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div
              className={cn(
                "mt-2 text-xl font-bold tabular-nums",
                categoryData.savingsVsNextOffer === null
                  ? "text-slate-400 dark:text-slate-500"
                  : categoryData.savingsVsNextOffer >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
              )}
            >
              {categoryData.savingsVsNextOffer !== null
                ? formatCurrency(categoryData.savingsVsNextOffer)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
              {categoryData.completeVendors.length >= 2
                ? t("vendors.savingsCategoryHint")
                : t("vendors.spreadEmpty")}
            </p>
          </CardContent>
        </Card>

        <Card className="border-cyan-200/90 bg-cyan-50/30 dark:border-cyan-500/30 dark:bg-cyan-500/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6] dark:text-[#22D3EE]">
                {t("vendors.splitLabel")}
              </span>
              <Split className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
            </div>
            <div className="mt-2 text-xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {categoryData.splitOrderTotal !== null
                ? formatCurrency(categoryData.splitOrderTotal)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 dark:text-[#22D3EE]/90 tabular-nums">
              {categoryData.splitOrderSavingsVsChosen !== null ? (
                <>
                  {t("vendors.splitSavingsPrefix")}{" "}
                  <strong>
                    {formatCurrency(categoryData.splitOrderSavingsVsChosen)}
                  </strong>{" "}
                  {t("vendors.splitSavingsSuffix")}
                </>
              ) : (
                `${categoryData.splitOrderPricedCount} ${t("common.of")} ${categoryData.splitOrderSelectedCount} ${t("vendors.splitPricedSuffix")}`
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category Action Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-[#1F2937] dark:bg-[#111827] sm:flex-row sm:items-center sm:justify-between">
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
            <DownloadCloud className="h-3.5 w-3.5" />
            {t("vendors.importCategoryEligible")} (
            {categoryData.eligibleItems.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPickerOpen(true)}
          >
            <ListChecks className="h-3.5 w-3.5" />
            {t("vendors.selectItems")} ({categoryData.comparisonRows.length}/
            {categoryData.eligibleItems.length})
          </Button>
        </div>

        <Button variant="outline" size="sm" onClick={onAddVendor}>
          <Plus className="h-3.5 w-3.5" />
          {t("vendors.addVendorInCategory")} {categoryData.category}
        </Button>
      </div>

      {/* Category Vendor Matrix */}
      <Card className="overflow-hidden">
        {categoryData.vendors.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {t("vendors.emptyCategoryVendorsTitle")} ({categoryData.category})
            </p>
            <p className="max-w-md text-xs text-slate-500 dark:text-[#94A3B8]">
              {t("vendors.emptyCategoryVendorsDesc")}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="primary" size="sm" onClick={onAddVendor}>
                <Plus className="h-3.5 w-3.5" />
                {t("vendors.addVendorInCategory")} {categoryData.category}
              </Button>
              {categoryData.eligibleItems.length > 0 &&
                categoryData.comparisonRows.length === 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onImportAllEligible}
                  >
                    <DownloadCloud className="h-3.5 w-3.5" />
                    {t("vendors.importCategoryEligible")} (
                    {categoryData.eligibleItems.length})
                  </Button>
                )}
            </div>
          </div>
        ) : (
          <div className="max-h-[calc(100vh-350px)] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#111827]">
                <tr className="border-b border-slate-200 dark:border-[#1F2937]">
                  <th
                    rowSpan={2}
                    className="sticky left-0 top-0 z-30 min-w-[240px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]"
                  >
                    Quote Item
                  </th>
                  <th
                    rowSpan={2}
                    className="w-16 border-r border-slate-200 bg-slate-50 px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]"
                  >
                    Unit
                  </th>
                  <th
                    rowSpan={2}
                    className="w-20 border-r border-slate-200 bg-slate-50 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]"
                  >
                    Qty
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
                        colSpan={2}
                        className={cn(
                          "min-w-[245px] border-r border-slate-200 px-3 py-2.5 align-top dark:border-[#1F2937]",
                          isManualChosen
                            ? "bg-blue-50/70 dark:bg-[#3B82F6]/10"
                            : isChosen
                              ? "bg-emerald-50/70 dark:bg-emerald-500/10"
                              : "bg-slate-50 dark:bg-[#111827]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <input
                            type="text"
                            value={vendor.name}
                            onChange={(e) =>
                              onUpdateVendor(vendor.id, {
                                name: e.target.value,
                              })
                            }
                            className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-900 hover:border-slate-300 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-[#F8FAFC] dark:hover:border-slate-700 dark:focus:bg-[#090D16]"
                          />
                          <button
                            type="button"
                            onClick={() => onRemoveVendor(vendor.id)}
                            title={t("vendors.removeVendor")}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <input
                            type="date"
                            value={vendor.quoteDate}
                            onChange={(e) =>
                              onUpdateVendor(vendor.id, {
                                quoteDate: e.target.value,
                              })
                            }
                            className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8]"
                          />
                          {vSum && <VendorStatusBadge status={vSum.status} />}
                        </div>

                        {/* Optional Manual Chosen Vendor Toggle */}
                        <div className="mt-2 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onSelectChosenVendor(
                                isManualChosen ? null : vendor.id
                              )
                            }
                            className={cn(
                              "inline-flex w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer",
                              isManualChosen
                                ? "border-[#3B82F6] bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                                : isChosen
                                  ? "border-emerald-300 bg-emerald-100/80 text-emerald-800 hover:bg-emerald-200/70 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-[#3B82F6] hover:text-[#3B82F6] dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:border-[#3B82F6] dark:hover:text-[#22D3EE]"
                            )}
                          >
                            {isManualChosen ? (
                              <>
                                <Lock className="h-3 w-3" />
                                {t("vendors.chosenManualBtn")}
                              </>
                            ) : isAutoWinner && !categoryData.manualSelectedVendorId ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                {t("vendors.autoWinnerBtn")}
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" />
                                {t("vendors.chooseVendorBtn")}
                              </>
                            )}
                          </button>
                        </div>
                      </th>
                    );
                  })}

                  <th
                    rowSpan={2}
                    className="w-28 border-r border-slate-200 bg-slate-50 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]"
                  >
                    Lowest Unit
                  </th>
                  <th
                    rowSpan={2}
                    className="min-w-[140px] bg-slate-50 px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#111827] dark:text-[#94A3B8]"
                  >
                    Best Vendor
                  </th>
                </tr>

                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-[#1F2937] dark:bg-[#111827] dark:text-slate-500">
                  {categoryData.vendors.map((vendor) => (
                    <React.Fragment key={`${vendor.id}-sub`}>
                      <th className="w-28 border-r border-slate-100 bg-slate-50 px-2.5 py-1.5 text-right dark:border-[#1F2937] dark:bg-[#111827]">
                        Unit Price
                      </th>
                      <th className="w-28 border-r border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right dark:border-[#1F2937] dark:bg-[#111827]">
                        Subtotal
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
                      className="px-6 py-12 text-center text-sm text-slate-500 dark:text-[#94A3B8]"
                    >
                      {t("vendors.emptyCategoryMatrix")}
                    </td>
                  </tr>
                ) : (
                  categoryData.comparisonRows.map((row) => (
                    <tr
                      key={row.item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#1F2937]/40"
                    >
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2 font-medium text-slate-900 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#F8FAFC]">
                        <div className="max-w-[270px] truncate">
                          {row.item.quoteItem}
                        </div>
                        {row.item.finish && (
                          <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                            {row.item.finish}
                          </div>
                        )}
                      </td>

                      <td className="border-r border-slate-200 px-3 py-2 text-center font-mono text-[11px] font-medium text-slate-600 dark:border-[#1F2937] dark:text-[#94A3B8]">
                        {row.item.unit || "—"}
                      </td>

                      <td className="border-r border-slate-200 px-3 py-2 text-right font-semibold text-slate-800 dark:border-[#1F2937] dark:text-slate-200 tabular-nums">
                        {formatNumber(row.qty)}
                      </td>

                      {categoryData.vendors.map((vendor) => {
                        const cell = row.vendorCells[vendor.id];
                        return (
                          <React.Fragment key={`${row.item.id}-${vendor.id}`}>
                            <td
                              className={cn(
                                "border-r border-slate-100 px-2 py-1.5 dark:border-[#1F2937]",
                                cell?.isLowest &&
                                  "bg-emerald-50/70 dark:bg-emerald-500/15"
                              )}
                            >
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={vendor.prices[row.item.id] ?? ""}
                                placeholder="0.00"
                                onChange={(e) =>
                                  onUpdateVendorPrice(
                                    vendor.id,
                                    row.item.id,
                                    parsePriceInput(e.target.value)
                                  )
                                }
                                className={cn(
                                  "w-full rounded border px-2 py-1 text-right text-xs tabular-nums focus:border-[#3B82F6] focus:outline-none",
                                  cell?.isLowest
                                    ? "border-emerald-300 bg-white font-semibold text-emerald-800 dark:border-emerald-500/40 dark:bg-[#090D16] dark:text-emerald-400"
                                    : "border-slate-200 bg-white text-slate-900 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                )}
                              />
                            </td>
                            <td
                              className={cn(
                                "border-r border-slate-200 px-2.5 py-1.5 text-right tabular-nums dark:border-[#1F2937]",
                                cell?.isLowest
                                  ? "bg-emerald-50/70 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400"
                                  : "text-slate-700 dark:text-slate-300"
                              )}
                            >
                              {cell?.subtotal !== null &&
                              cell?.subtotal !== undefined
                                ? formatCurrency(cell.subtotal)
                                : "—"}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      <td className="border-r border-slate-200 px-3 py-2 text-right font-semibold text-emerald-700 dark:border-[#1F2937] dark:text-emerald-400 tabular-nums">
                        {row.lowestUnit !== null
                          ? formatCurrency(row.lowestUnit)
                          : "—"}
                      </td>

                      <td className="px-3 py-2">
                        {row.lowestVendorNames.length > 0 ? (
                          <Badge
                            variant={
                              row.lowestVendorNames.length === 1
                                ? "success"
                                : "info"
                            }
                          >
                            {row.lowestVendorLabel}
                          </Badge>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              {/* Category Summary Footer */}
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 dark:border-[#1F2937] dark:bg-[#090D16]">
                <tr className="border-b border-slate-200 dark:border-[#1F2937]">
                  <td
                    colSpan={3}
                    className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-300"
                  >
                    Items Subtotal ({categoryData.category})
                  </td>
                  {categoryData.vendors.map((vendor) => {
                    const vSum = summaryByVendorId.get(vendor.id);
                    return (
                      <td
                        key={`${vendor.id}-sub-total`}
                        colSpan={2}
                        className="border-r border-slate-200 px-3 py-2.5 text-right font-semibold text-slate-800 dark:border-[#1F2937] dark:text-slate-200 tabular-nums"
                      >
                        {vSum ? formatCurrency(vSum.itemsSubtotal) : "$0.00"}
                      </td>
                    );
                  })}
                  <td
                    colSpan={2}
                    className="px-3 py-2.5 text-right text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] tabular-nums"
                  >
                    Split:{" "}
                    {categoryData.splitOrderTotal !== null
                      ? formatCurrency(categoryData.splitOrderTotal)
                      : "—"}
                  </td>
                </tr>

                <tr className="border-b border-slate-200 bg-white dark:border-[#1F2937] dark:bg-[#111827]">
                  <td
                    colSpan={3}
                    className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 dark:border-[#1F2937] dark:bg-[#111827] dark:text-[#94A3B8]"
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
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          $
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={vendor.freight}
                          onChange={(e) =>
                            onUpdateVendor(vendor.id, {
                              freight: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className="w-28 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs font-medium text-slate-900 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16] tabular-nums"
                        />
                      </div>
                    </td>
                  ))}
                  <td
                    colSpan={2}
                    className="px-3 py-2 text-right text-[11px] text-slate-400 dark:text-slate-500"
                  >
                    {t("vendors.includedInTotal")}
                  </td>
                </tr>

                <tr className="bg-slate-900 text-white dark:bg-[#05080F]">
                  <td
                    colSpan={3}
                    className="sticky left-0 z-10 border-r border-slate-700 bg-slate-900 px-4 py-3 text-xs font-bold uppercase tracking-wider dark:border-[#1F2937] dark:bg-[#05080F]"
                  >
                    TOTAL ({categoryData.category})
                  </td>
                  {categoryData.vendors.map((vendor) => {
                    const vSum = summaryByVendorId.get(vendor.id);
                    const isChosen = chosen?.vendorId === vendor.id;
                    const isManual =
                      categoryData.manualSelectedVendorId === vendor.id;
                    return (
                      <td
                        key={`${vendor.id}-grand`}
                        colSpan={2}
                        className={cn(
                          "border-r border-slate-700 px-3 py-3 text-right tabular-nums dark:border-[#1F2937]",
                          isManual
                            ? "bg-[#3B82F6]/30 text-blue-200"
                            : isChosen
                              ? "bg-emerald-600/25 text-emerald-300"
                              : ""
                        )}
                      >
                        <div className="text-sm font-bold">
                          {vSum ? formatCurrency(vSum.totalQuote) : "$0.00"}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {vSum
                            ? `${vSum.quotedItemsCount}/${vSum.totalEligibleItemsCount} (${formatPercent(vSum.completionPercent)})`
                            : ""}
                        </div>
                      </td>
                    );
                  })}
                  <td colSpan={2} className="px-3 py-3 text-right text-[11px]">
                    {chosen ? (
                      <span
                        className={cn(
                          "font-semibold",
                          categoryData.selectionMode === "manual"
                            ? "text-blue-300"
                            : "text-emerald-300"
                        )}
                      >
                        {categoryData.selectionMode === "manual"
                          ? t("vendors.chosenPrefix")
                          : t("vendors.winnerPrefix")}{" "}
                        {chosen.name}
                      </span>
                    ) : (
                      <span className="text-slate-400">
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
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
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
              <div className="p-8 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                {t("vendors.pickerEmptyCategory")}
              </div>
            ) : (
              categoryData.eligibleItems.map((item) => {
                const checked = selectedSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleItem(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer",
                      checked
                        ? "bg-blue-50/50 dark:bg-[#3B82F6]/15"
                        : "hover:bg-slate-50 dark:hover:bg-[#1F2937]/60"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          checked
                            ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-[#090D16]"
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                          {item.quoteItem}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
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
    </div>
  );
}
