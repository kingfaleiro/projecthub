"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  Filter,
  Info,
  Loader2,
  MoveHorizontal,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CheckStatus,
  EvaluatedMaterial,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  Project,
} from "@/lib/types";
import { evaluateMaterials } from "@/lib/calculations";
import { formatNumber, formatSignedDiff } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CheckStatusBadge } from "@/components/ui/status-badges";
import {
  EmptyState,
  InlineBanner,
  MissingValue,
} from "@/components/ui/state-feedback";
import { cn } from "@/lib/utils";

const ALL_CHECK_STATUSES: CheckStatus[] = [
  "Add unit",
  "Check units",
  "No MBT qty",
  "No final qty",
  "Over",
  "Under",
  "Match",
];

interface MaterialCheckTableProps {
  project: Project;
}

export function MaterialCheckTable({ project }: MaterialCheckTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const {
    addMaterial,
    updateMaterial,
    removeMaterial,
    syncStatus,
    isDemoMode,
  } = useAppStore();

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [checkFilter, setCheckFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<EvaluatedMaterial | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "warning";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (searchParams.get("import") === "1") {
      router.replace(`/project/import?id=${project.id}`);
      return;
    }
    const importedCount = searchParams.get("imported");
    if (importedCount) {
      setFeedback({
        tone: "success",
        text: `${t("materials.importSuccessPrefix")} ${importedCount} ${t("common.items")}.`,
      });
    }
  }, [searchParams, project.id, router, t]);

  const evaluated = useMemo(
    () => evaluateMaterials(project.materials),
    [project.materials]
  );

  const inspectedItem = useMemo(
    () =>
      inspectedItemId
        ? evaluated.find((m) => m.id === inspectedItemId) ?? null
        : null,
    [evaluated, inspectedItemId]
  );

  const filtered = useMemo(() => {
    return evaluated.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (checkFilter !== "all" && item.check !== checkFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay =
          `${item.category} ${item.material} ${item.finish} ${item.unit} ${item.quoteItem}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [evaluated, categoryFilter, checkFilter, search]);

  const statusSummary = useMemo(() => {
    const counts: Record<CheckStatus, number> = {
      "Add unit": 0,
      "Check units": 0,
      "No MBT qty": 0,
      "No final qty": 0,
      Match: 0,
      Over: 0,
      Under: 0,
    };
    for (const item of evaluated) counts[item.check] += 1;
    return counts;
  }, [evaluated]);

  const eligibleCount = useMemo(
    () =>
      evaluated.filter(
        (item) => item.finalQty !== null && item.finalQty > 0
      ).length,
    [evaluated]
  );

  const hasActiveFilters =
    categoryFilter !== "all" || checkFilter !== "all" || search.trim() !== "";

  const handleQtyChange = (
    itemId: string,
    field: "mbtQty" | "finalQty",
    raw: string
  ) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      setFeedback(null);
      updateMaterial(project.id, itemId, { [field]: null });
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      setFeedback({ tone: "warning", text: t("materials.invalidQtyError") });
      return;
    }
    setFeedback(null);
    updateMaterial(project.id, itemId, { [field]: num });
  };

  const handleAddMaterial = async () => {
    setFeedback(null);
    const ok = await addMaterial(project.id);
    if (ok) {
      setFeedback({ tone: "success", text: t("materials.itemAddedSuccess") });
    } else {
      setFeedback({ tone: "error", text: t("nav.syncErrorTip") });
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    const ok = await removeMaterial(project.id, itemToDelete.id);
    setIsDeleting(false);
    if (ok) {
      if (inspectedItemId === itemToDelete.id) setInspectedItemId(null);
      setItemToDelete(null);
      setFeedback({ tone: "success", text: t("materials.itemDeletedSuccess") });
    } else {
      setFeedback({ tone: "error", text: t("materials.itemDeleteError") });
    }
  };

  const renderMissingDifference = (item: EvaluatedMaterial) => {
    if (item.mbtQty === null && item.finalQty === null) {
      return (
        <MissingValue
          label={t("materials.diffNoBoth")}
          tooltip={t("state.missingQtyTip")}
        />
      );
    }
    if (item.mbtQty === null) {
      return (
        <MissingValue
          label={t("materials.diffNoMbt")}
          tooltip={t("state.missingQtyTip")}
        />
      );
    }
    return (
      <MissingValue
        label={t("materials.diffNoFinal")}
        tooltip={t("state.missingQtyTip")}
      />
    );
  };

  return (
    <div className="space-y-4">
      {/* Action / Validation Feedback Banner */}
      {feedback && (
        <InlineBanner
          tone={feedback.tone}
          onDismiss={() => setFeedback(null)}
          dismissLabel={t("common.dismiss")}
        >
          {feedback.text}
        </InlineBanner>
      )}

      {/* Top Toolbar: Search, Category, Status, Save State & Actions */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative w-full sm:min-w-[220px] sm:max-w-xs sm:flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("materials.searchPlaceholder")}
                aria-label={t("materials.searchPlaceholder")}
                className="h-8 pl-8 pr-8 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={t("a11y.clearSearch")}
                  className="absolute right-1.5 top-1 flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-400 dark:hover:bg-[#1F2937] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter
                className="hidden h-3.5 w-3.5 text-slate-500 sm:block dark:text-slate-400"
                aria-hidden="true"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label={t("a11y.filterCategory")}
                className="h-8 flex-1 rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 sm:flex-none dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-200 dark:focus-visible:border-[#60A5FA]"
              >
                <option value="all">{t("materials.allCategories")}</option>
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={checkFilter}
                onChange={(e) => setCheckFilter(e.target.value)}
                aria-label={t("a11y.filterCheckStatus")}
                className="h-8 flex-1 rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 sm:flex-none dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-200 dark:focus-visible:border-[#60A5FA]"
              >
                <option value="all">
                  {t("materials.allChecks")} ({evaluated.length})
                </option>
                {ALL_CHECK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st} ({statusSummary[st]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Real Persistence Feedback Pill */}
            {syncStatus === "saving" && (
              <Badge variant="cobalt" role="status" aria-live="polite">
                <Loader2
                  className="h-3 w-3 animate-spin"
                  aria-hidden="true"
                />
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

            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/project/import?id=${project.id}`)}
            >
              <FileSpreadsheet
                className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              {t("materials.importExcel")}
            </Button>
            <Button variant="primary" size="sm" onClick={handleAddMaterial}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t("materials.newItem")}
            </Button>
          </div>
        </div>

        {/* Quick Check Filter Chips + Explicit Scope Note */}
        <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-[#1F2937]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label={t("a11y.filterCheckStatus")}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={checkFilter === "all"}
                onClick={() => setCheckFilter("all")}
                className={cn(
                  "min-h-7 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] tabular-nums cursor-pointer",
                  checkFilter === "all"
                    ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937]"
                )}
              >
                {t("common.all")} ({evaluated.length})
              </button>
              {ALL_CHECK_STATUSES.map((st) => {
                const active = checkFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCheckFilter(active ? "all" : st)}
                    className={cn(
                      "min-h-7 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] tabular-nums cursor-pointer",
                      active
                        ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-slate-300 dark:hover:bg-[#1F2937]"
                    )}
                  >
                    {st}: {statusSummary[st]}
                  </button>
                );
              })}
            </div>

            <span className="shrink-0 text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
              {t("materials.countsScopeNote")}{" "}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                {evaluated.length}
              </strong>{" "}
              {t("materials.countsScopeSuffix")}
            </span>
          </div>

          {/* Active Filters + Eligible Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
              <span>
                {t("common.showing")}{" "}
                <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {filtered.length}
                </strong>{" "}
                {t("common.of")} {evaluated.length} •{" "}
                <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {eligibleCount}
                </strong>{" "}
                {t("materials.showingSummary")}
              </span>
              {hasActiveFilters && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="font-medium">
                    {t("common.activeFilters")}
                  </span>
                  {categoryFilter !== "all" && (
                    <Badge variant="cobalt">{categoryFilter}</Badge>
                  )}
                  {checkFilter !== "all" && (
                    <Badge variant="cobalt">{checkFilter}</Badge>
                  )}
                  {search.trim() && (
                    <Badge variant="default">&ldquo;{search.trim()}&rdquo;</Badge>
                  )}
                </>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setCheckFilter("all");
                  setSearch("");
                }}
                className="rounded px-2 py-0.5 font-sans font-medium text-[#2563EB] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15 cursor-pointer"
              >
                {t("common.clearFilters")}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Formula & Field Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-[11px] text-slate-700 dark:border-slate-800 dark:bg-[#0D1321] dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
            <Info
              className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
            {t("materials.legendFormula")}
          </span>
          <span aria-hidden="true" className="text-slate-400">
            •
          </span>
          <span className="font-medium text-amber-800 dark:text-amber-300">
            {t("materials.legendFinalRule")}
          </span>
          <span aria-hidden="true" className="hidden text-slate-400 sm:inline">
            •
          </span>
          <span className="text-slate-600 dark:text-[#94A3B8]">
            {t("materials.legendZeroRule")}
          </span>
        </div>

        {filtered.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-slate-600 xl:hidden dark:text-[#94A3B8]">
            <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {t("state.scrollTableHint")}
          </span>
        )}
      </div>

      {/* Inline Full-Text Item Inspector (keeps table visible below) */}
      {inspectedItem && (
        <Card className="border-blue-200 bg-blue-50/40 dark:border-blue-500/35 dark:bg-blue-500/10">
          <div className="flex items-start justify-between gap-3 p-3.5">
            <div className="min-w-0 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-[#22D3EE]">
                  {t("materials.inspectorTitle")}
                </span>
                <Badge variant="default">{inspectedItem.category}</Badge>
                <CheckStatusBadge status={inspectedItem.check} />
              </div>
              <p className="break-words text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {inspectedItem.material || t("state.incompleteItem")}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 dark:text-slate-300 tabular-nums">
                <span>
                  <strong className="font-sans font-medium text-slate-500 dark:text-slate-400">
                    Finish:
                  </strong>{" "}
                  {inspectedItem.finish || t("state.emptyQtyPlaceholder")}
                </span>
                <span>
                  <strong className="font-sans font-medium text-slate-500 dark:text-slate-400">
                    Unit:
                  </strong>{" "}
                  {inspectedItem.unit || t("state.missingUnit")}
                </span>
                <span>
                  <strong className="font-sans font-medium text-slate-500 dark:text-slate-400">
                    MBT Qty:
                  </strong>{" "}
                  {inspectedItem.mbtQty !== null
                    ? formatNumber(inspectedItem.mbtQty)
                    : t("materials.noMbtPlaceholder")}
                </span>
                <span>
                  <strong className="font-sans font-medium text-slate-500 dark:text-slate-400">
                    Final Qty:
                  </strong>{" "}
                  {inspectedItem.finalQty !== null
                    ? formatNumber(inspectedItem.finalQty)
                    : t("state.pending")}
                </span>
              </div>
              {inspectedItem.quoteItem && (
                <p className="break-words text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  <strong className="font-medium text-slate-700 dark:text-slate-300">
                    Quote Item:
                  </strong>{" "}
                  {inspectedItem.quoteItem}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInspectedItemId(null)}
              aria-label={t("common.close")}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-blue-100/80 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-300 dark:hover:bg-blue-500/20 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </Card>
      )}

      {/* Inline Editable High-Density Table */}
      {filtered.length === 0 ? (
        <EmptyState
          compact
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
          title={
            evaluated.length === 0
              ? t("dashboard.emptyMaterialsTitle")
              : t("importReview.emptyFiltered")
          }
          description={
            evaluated.length === 0
              ? t("materials.emptyState")
              : t("portfolio.emptyDescFilter")
          }
          actions={
            evaluated.length === 0 ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    router.push(`/project/import?id=${project.id}`)
                  }
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("materials.importExcel")}
                </Button>
                <Button variant="outline" size="sm" onClick={handleAddMaterial}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("materials.newItem")}
                </Button>
              </>
            ) : (
              hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCategoryFilter("all");
                    setCheckFilter("all");
                    setSearch("");
                  }}
                >
                  {t("common.clearFilters")}
                </Button>
              )
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="max-h-[calc(100vh-310px)] overflow-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0D1321]">
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:text-[#94A3B8]">
                  <th
                    scope="col"
                    className="sticky left-0 top-0 z-30 min-w-[185px] border-r border-slate-200 bg-slate-50 px-3 py-2.5 sm:min-w-[225px] dark:border-[#1F2937] dark:bg-[#0D1321]"
                  >
                    Material
                  </th>
                  <th
                    scope="col"
                    className="min-w-[128px] bg-slate-50 px-2.5 py-2.5 dark:bg-[#0D1321]"
                  >
                    Category
                  </th>
                  <th
                    scope="col"
                    className="min-w-[120px] bg-slate-50 px-2.5 py-2.5 dark:bg-[#0D1321]"
                  >
                    Finish
                  </th>
                  <th
                    scope="col"
                    className="min-w-[82px] bg-slate-50 px-2.5 py-2.5 dark:bg-[#0D1321]"
                  >
                    Unit
                  </th>
                  <th
                    scope="col"
                    title={t("materials.mbtHeaderTip")}
                    className="min-w-[104px] bg-slate-50 px-2.5 py-2.5 text-right dark:bg-[#0D1321]"
                  >
                    MBT Qty
                  </th>
                  <th
                    scope="col"
                    title={t("materials.finalHeaderTip")}
                    className="min-w-[116px] bg-amber-50 px-2.5 py-2.5 text-right text-amber-900 dark:bg-[#1E1A0F] dark:text-amber-300"
                  >
                    Final Qty ★
                  </th>
                  <th
                    scope="col"
                    title={t("materials.diffHeaderTip")}
                    className="min-w-[110px] bg-slate-50 px-2.5 py-2.5 text-right dark:bg-[#0D1321]"
                  >
                    Difference
                  </th>
                  <th
                    scope="col"
                    className="min-w-[124px] bg-slate-50 px-2.5 py-2.5 dark:bg-[#0D1321]"
                  >
                    Check
                  </th>
                  <th
                    scope="col"
                    className="min-w-[165px] bg-slate-50 px-2.5 py-2.5 dark:bg-[#0D1321]"
                  >
                    Quote Item
                  </th>
                  <th
                    scope="col"
                    className="min-w-[76px] bg-slate-50 px-2 py-2.5 text-center dark:bg-[#0D1321]"
                  >
                    <span className="sr-only">{t("portfolio.colAction")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                {filtered.map((item) => {
                  const rowLabel =
                    item.material.trim() || t("materials.newItem");
                  const isInspected = inspectedItemId === item.id;
                  const isFinalZero = item.finalQty === 0;
                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        "group transition-colors",
                        isInspected
                          ? "bg-blue-50/50 dark:bg-blue-500/10"
                          : "bg-white hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                      )}
                    >
                      <td
                        className={cn(
                          "sticky left-0 z-10 border-r border-slate-200 px-2 py-1.5 dark:border-[#1F2937]",
                          isInspected
                            ? "bg-blue-50 dark:bg-[#142038]"
                            : "bg-white group-hover:bg-slate-50 dark:bg-[#111827] dark:group-hover:bg-[#182234]"
                        )}
                      >
                        <input
                          type="text"
                          value={item.material}
                          title={item.material || undefined}
                          placeholder={t("materials.materialPlaceholder")}
                          aria-label={`${t("a11y.materialName")}: ${rowLabel}`}
                          onChange={(e) =>
                            updateMaterial(project.id, item.id, {
                              material: e.target.value,
                            })
                          }
                          className="h-8 w-full truncate rounded border border-transparent bg-transparent px-2 text-xs font-medium text-slate-900 placeholder:text-slate-500 hover:border-slate-300 focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:hover:border-slate-700 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]"
                        />
                      </td>

                      <td className="px-2 py-1.5">
                        <select
                          value={item.category}
                          aria-label={`${t("a11y.categoryFor")} ${rowLabel}`}
                          onChange={(e) =>
                            updateMaterial(project.id, item.id, {
                              category: e.target.value as MaterialCategory,
                            })
                          }
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1.5 text-xs font-medium text-slate-800 hover:border-slate-300 focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:text-slate-200 dark:hover:border-slate-700 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]"
                        >
                          {MATERIAL_CATEGORIES.map((cat) => (
                            <option
                              key={cat}
                              value={cat}
                              className="bg-white text-slate-900 dark:bg-[#111827] dark:text-[#F8FAFC]"
                            >
                              {cat}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          value={item.finish}
                          title={item.finish || undefined}
                          placeholder={t("materials.finishPlaceholder")}
                          aria-label={`${t("a11y.finishFor")} ${rowLabel}`}
                          onChange={(e) =>
                            updateMaterial(project.id, item.id, {
                              finish: e.target.value,
                            })
                          }
                          className="h-8 w-full truncate rounded border border-transparent bg-transparent px-2 text-xs text-slate-700 placeholder:text-slate-500 hover:border-slate-300 focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:text-slate-300 dark:placeholder:text-slate-500 dark:hover:border-slate-700 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]"
                        />
                      </td>

                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          value={item.unit}
                          placeholder="UNIT"
                          aria-label={`${t("a11y.unitFor")} ${rowLabel}`}
                          onChange={(e) =>
                            updateMaterial(project.id, item.id, {
                              unit: e.target.value,
                            })
                          }
                          className={cn(
                            "h-8 w-full rounded border px-2 font-mono text-xs uppercase focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]",
                            item.check === "Add unit" ||
                              item.check === "Check units"
                              ? "border-amber-300 bg-amber-50 text-amber-900 placeholder:text-amber-600 dark:border-amber-500/45 dark:bg-amber-500/15 dark:text-amber-200 dark:placeholder:text-amber-400/80"
                              : "border-transparent bg-transparent text-slate-800 hover:border-slate-300 dark:text-slate-200 dark:hover:border-slate-700"
                          )}
                        />
                      </td>

                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={item.mbtQty ?? ""}
                          placeholder={t("materials.noMbtPlaceholder")}
                          aria-label={`${t("a11y.mbtQtyFor")} ${rowLabel}`}
                          onChange={(e) =>
                            handleQtyChange(item.id, "mbtQty", e.target.value)
                          }
                          className={cn(
                            "h-8 w-full rounded border px-2 text-right font-medium tabular-nums placeholder:font-sans placeholder:text-[11px] focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]",
                            item.mbtQty === null
                              ? "border-dashed border-slate-300/80 bg-slate-50/50 text-slate-800 placeholder:text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200"
                              : "border-transparent bg-transparent text-slate-800 hover:border-slate-300 dark:text-slate-200 dark:hover:border-slate-700"
                          )}
                        />
                      </td>

                      <td className="bg-amber-50/40 px-2 py-1.5 dark:bg-amber-500/10">
                        <div className="space-y-0.5">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={item.finalQty ?? ""}
                            placeholder={t("materials.finalRequiredPlaceholder")}
                            title={
                              item.finalQty === null
                                ? t("materials.finalEmptyTip")
                                : t("materials.finalFilledTip")
                            }
                            aria-label={`${t("a11y.finalQtyFor")} ${rowLabel}`}
                            onChange={(e) =>
                              handleQtyChange(
                                item.id,
                                "finalQty",
                                e.target.value
                              )
                            }
                            className={cn(
                              "h-8 w-full rounded border px-2 text-right tabular-nums transition-colors placeholder:font-sans placeholder:text-[11px] placeholder:font-normal focus-visible:border-[#2563EB] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35 dark:focus-visible:border-[#60A5FA] dark:focus-visible:bg-[#090D16]",
                              item.finalQty === null
                                ? "border-dashed border-amber-400/90 bg-amber-50/70 font-normal text-slate-900 placeholder:text-amber-800/80 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-[#F8FAFC] dark:placeholder:text-amber-300/80"
                                : isFinalZero
                                  ? "border-slate-300 bg-slate-100/80 font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-200"
                                  : "border-slate-300/90 bg-white font-semibold text-slate-900 hover:border-slate-400 dark:border-slate-600 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-slate-500"
                            )}
                          />
                          {isFinalZero && (
                            <div className="text-right text-[10px] font-medium text-slate-600 dark:text-slate-400">
                              {t("materials.zeroExcludedBadge")}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-1.5 text-right">
                        {item.difference === null ? (
                          renderMissingDifference(item)
                        ) : (
                          <span
                            className={cn(
                              "font-semibold tabular-nums",
                              item.difference > 0
                                ? "text-rose-700 dark:text-rose-400"
                                : item.difference < 0
                                  ? "text-cyan-800 dark:text-[#22D3EE]"
                                  : "text-emerald-700 dark:text-emerald-400"
                            )}
                          >
                            {formatSignedDiff(item.difference)}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-1.5">
                        <CheckStatusBadge status={item.check} />
                      </td>

                      <td className="px-3 py-1.5">
                        {item.quoteItem ? (
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedItemId(isInspected ? null : item.id)
                            }
                            title={item.quoteItem}
                            className="block max-w-[180px] truncate rounded text-left text-xs font-medium text-slate-700 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-slate-300 dark:hover:text-[#22D3EE] cursor-pointer"
                          >
                            {item.quoteItem}
                          </button>
                        ) : (
                          <MissingValue label={t("state.incompleteItem")} />
                        )}
                      </td>

                      <td className="px-2 py-1.5 text-center">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedItemId(isInspected ? null : item.id)
                            }
                            title={t("materials.inspectItem")}
                            aria-label={`${t("materials.inspectItem")}: ${rowLabel}`}
                            aria-pressed={isInspected}
                            className={cn(
                              "inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer",
                              isInspected
                                ? "bg-blue-100 text-[#1D4ED8] dark:bg-blue-500/20 dark:text-[#22D3EE]"
                                : "text-slate-500 opacity-75 hover:bg-slate-100 hover:text-slate-900 hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-[#1F2937] dark:hover:text-slate-100"
                            )}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItemToDelete(item)}
                            title={t("materials.removeItem")}
                            aria-label={`${t("materials.removeItem")}: ${rowLabel}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 opacity-75 transition-colors hover:bg-rose-50 hover:text-rose-700 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Confirmation Dialog before deleting a Material Item */}
      <Dialog
        open={Boolean(itemToDelete)}
        onClose={() => !isDeleting && setItemToDelete(null)}
        title={t("materials.deleteTitle")}
        description={t("materials.deleteDesc")}
        maxWidthClassName="max-w-md"
      >
        {itemToDelete && (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 text-xs dark:border-rose-500/30 dark:bg-rose-500/10">
              <p className="text-slate-700 dark:text-slate-200">
                {t("materials.deleteConfirmPrefix")}{" "}
                <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {itemToDelete.material || t("state.incompleteItem")}
                </strong>
                ?
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="default">{itemToDelete.category}</Badge>
                {itemToDelete.unit && (
                  <Badge variant="default" className="font-mono">
                    {itemToDelete.unit}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setItemToDelete(null)}
                disabled={isDeleting}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t("materials.deleteConfirmBtn")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
