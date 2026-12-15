"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Filter,
  Layers,
  Merge,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Split,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  IgnoredImportRow,
  IgnoredReason,
  ImportAlertFlag,
  ImportMode,
  ParsedImportSession,
  ReviewImportItem,
  SimilarityGroup,
  SimilarityReason,
  detectSimilarGroups,
  downloadExcelTemplate,
  mergeImportedMaterials,
  mergeReviewItems,
  normalizeFinishForKey,
  normalizeUnit,
  parseImportSession,
  rescueIgnoredRow,
  reviewItemsToParsedRows,
  splitReviewItem,
  switchTakeoffItemsMode,
} from "@/lib/excel";
import { MaterialCategory } from "@/lib/types";
import {
  getDefaultMaterialCategories,
  loadSavedMaterialCategories,
  resolveProjectCategories,
} from "@/lib/material-categories";
import { formatCurrency, formatNumber } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ImportReviewWorkspaceProps {
  projectId: string;
}

interface MergeModalState {
  ids: string[];
  material: string;
  category: MaterialCategory;
  finish: string;
  unit: string;
  sumQuantities: boolean;
}

type MaterialFilterTab = "all" | "included" | "flagged" | "merged";

export function ImportReviewWorkspace({
  projectId,
}: ImportReviewWorkspaceProps) {
  const router = useRouter();
  const { t } = useI18n();
  const { getProject, replaceMaterials, isLoading } = useAppStore();
  const project = getProject(projectId);

  const [mode, setMode] = useState<ImportMode>("mbt");
  const [session, setSession] = useState<ParsedImportSession | null>(null);
  const [items, setItems] = useState<ReviewImportItem[]>([]);
  const [ignored, setIgnored] = useState<IgnoredImportRow[]>([]);
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);

  // Review Workspace controls
  const [activeView, setActiveView] = useState<"materials" | "ignored">(
    "materials"
  );
  const [filterTab, setFilterTab] = useState<MaterialFilterTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [ignoredReasonFilter, setIgnoredReasonFilter] = useState<
    "all" | IgnoredReason
  >("budget_or_freight");
  const [ignoredSearch, setIgnoredSearch] = useState("");
  const [showSimilarPanel, setShowSimilarPanel] = useState(true);
  const [dismissedSimKeys, setDismissedSimKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [batchSelectedIds, setBatchSelectedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [mergeModal, setMergeModal] = useState<MergeModalState | null>(null);

  const existingKeySet = useMemo(() => {
    const set = new Set<string>();
    if (!project) return set;
    for (const m of project.materials) {
      set.add(
        `${m.material.trim().toLowerCase()}|||${normalizeFinishForKey(m.finish)}|||${normalizeUnit(m.unit).toLowerCase()}`
      );
    }
    return set;
  }, [project]);

  const isUpdatingExisting = (item: ReviewImportItem): boolean => {
    const key = `${item.material.trim().toLowerCase()}|||${normalizeFinishForKey(item.finish)}|||${normalizeUnit(item.unit).toLowerCase()}`;
    return existingKeySet.has(key);
  };

  const similarityGroups = useMemo(() => {
    const groups = detectSimilarGroups(items);
    return groups.filter((g) => !dismissedSimKeys.has(g.id));
  }, [items, dismissedSimKeys]);

  const counts = useMemo(() => {
    let included = 0;
    let unchecked = 0;
    let merged = 0;
    for (const it of items) {
      if (it.included) included += 1;
      else unchecked += 1;
      if (it.sourceRows.length > 1) merged += 1;
    }
    return { included, unchecked, merged };
  }, [items]);

  const ignoredCounts = useMemo(() => {
    const map: Record<IgnoredReason, number> = {
      breakdown_no_qty: 0,
      budget_or_freight: 0,
      zero_qty: 0,
    };
    for (const row of ignored) {
      map[row.reason] += 1;
    }
    return map;
  }, [ignored]);

  const mergePreview = useMemo(() => {
    if (!project) return null;
    const parsedRows = reviewItemsToParsedRows(items);
    return mergeImportedMaterials(project.materials, parsedRows, mode);
  }, [project, items, mode]);

  const availableCategories = useMemo(
    () =>
      resolveProjectCategories(
        typeof window !== "undefined"
          ? loadSavedMaterialCategories()
          : getDefaultMaterialCategories(),
        project
      ),
    [project]
  );

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (filterTab === "included" && !it.included) return false;
      if (filterTab === "flagged" && it.included && it.flags.length === 0) {
        return false;
      }
      if (filterTab === "merged" && it.sourceRows.length <= 1) return false;
      if (categoryFilter !== "all" && it.category !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${it.material} ${it.category} ${it.finish} ${it.unit} ${it.section} ${it.notes.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterTab, categoryFilter, search]);

  const filteredIgnored = useMemo(() => {
    return ignored.filter((row) => {
      if (
        ignoredReasonFilter !== "all" &&
        row.reason !== ignoredReasonFilter
      ) {
        return false;
      }
      if (ignoredSearch.trim()) {
        const q = ignoredSearch.toLowerCase();
        const hay = `${row.material} ${row.suggestedCategory} ${row.finish} ${row.sourceRow.section} ${row.sourceRow.rawComments}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ignored, ignoredReasonFilter, ignoredSearch]);

  const processFile = async (file: File) => {
    setError("");
    setLoadingFile(true);
    try {
      const parsed = await parseImportSession(file, mode);
      if (parsed.items.length === 0 && parsed.ignored.length === 0) {
        setError(t("excel.errNoRows"));
      } else {
        setSession(parsed);
        setItems(parsed.items);
        setIgnored(parsed.ignored);
        setDismissedSimKeys(new Set());
        setBatchSelectedIds(new Set());
        setExpandedIds(new Set());
        setFilterTab("all");
        setCategoryFilter("all");
        setSearch("");
        setActiveView("materials");
        setShowSimilarPanel(true);
        // Default ignored filter to non-breakdown if available
        const hasBudgetOrZero = parsed.ignored.some(
          (ig) => ig.reason !== "breakdown_no_qty"
        );
        setIgnoredReasonFilter(
          hasBudgetOrZero ? "budget_or_freight" : "all"
        );
      }
    } catch {
      setError(t("excel.errRead"));
    } finally {
      setLoadingFile(false);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    e.target.value = "";
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleModeSwitch = (nextMode: ImportMode) => {
    setMode(nextMode);
    if (session && session.detectedFormat === "takeoff") {
      setItems((prev) => switchTakeoffItemsMode(prev, nextMode));
    }
  };

  const updateItem = (
    id: string,
    patch: Partial<Omit<ReviewImportItem, "id">>
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  const removeItemsByIds = (ids: string[]) => {
    const set = new Set(ids);
    setItems((prev) => prev.filter((it) => !set.has(it.id)));
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
  };

  const toggleBatchSelect = (id: string) => {
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddManualItem = () => {
    const newItem: ReviewImportItem = {
      id: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      included: true,
      category: "Other",
      material: "",
      finish: "",
      unit: "EA",
      mbtQty: mode === "final" ? null : 1,
      finalQty: mode === "final" ? 1 : null,
      flags: [],
      section: "Manual",
      notes: [],
      sourceRows: [],
      isManual: true,
    };
    setItems((prev) => [newItem, ...prev]);
    setFilterTab("all");
    setCategoryFilter("all");
    setSearch("");
  };

  const openMergeModalForIds = (ids: string[]) => {
    const targets = items.filter((it) => ids.includes(it.id));
    if (targets.length < 2) return;
    const primary =
      targets.find((it) => it.included && it.flags.length === 0) ??
      targets.find((it) => it.included) ??
      targets[0];
    setMergeModal({
      ids,
      material: primary.material,
      category: primary.category,
      finish: primary.finish || targets.find((x) => x.finish)?.finish || "",
      unit: primary.unit,
      sumQuantities: true,
    });
  };

  const handleQuickMergeGroup = (group: SimilarityGroup) => {
    setItems((prev) =>
      mergeReviewItems(prev, group.itemIds, {
        sumQuantities: true,
        included: true,
      })
    );
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of group.itemIds) next.delete(id);
      return next;
    });
  };

  const handleConfirmMergeModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeModal) return;
    setItems((prev) =>
      mergeReviewItems(prev, mergeModal.ids, {
        material: mergeModal.material,
        category: mergeModal.category,
        finish: mergeModal.finish,
        unit: mergeModal.unit,
        sumQuantities: mergeModal.sumQuantities,
        included: true,
      })
    );
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of mergeModal.ids) next.delete(id);
      return next;
    });
    setMergeModal(null);
  };

  const handleSplitItem = (itemId: string) => {
    setItems((prev) => splitReviewItem(prev, itemId, mode));
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
    setBatchSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
  };

  const handleRescueIgnored = (row: IgnoredImportRow) => {
    const rescued = rescueIgnoredRow(row, mode);
    setIgnored((prev) => prev.filter((x) => x.id !== row.id));
    setItems((prev) => [rescued, ...prev]);
  };

  const handleConfirmImport = async () => {
    if (!project || !mergePreview) return;
    const validIncluded = reviewItemsToParsedRows(items);
    if (validIncluded.length === 0) return;
    setError("");
    const saved = await replaceMaterials(project.id, mergePreview.merged);
    if (!saved) {
      setError(t("nav.syncErrorTip"));
      return;
    }
    router.push(
      `/project?id=${project.id}&tab=materials&imported=${validIncluded.length}`
    );
  };

  const parseNumberInput = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  const flagBadge = (flag: ImportAlertFlag) => {
    switch (flag) {
      case "attic_stock":
        return (
          <Badge key={flag} variant="warning">
            {t("importReview.flagAtticStock")}
          </Badge>
        );
      case "mock_up":
        return (
          <Badge key={flag} variant="warning">
            {t("importReview.flagMockUp")}
          </Badge>
        );
      case "no_total_cost":
        return (
          <Badge key={flag} variant="warning">
            {t("importReview.flagNoTotalCost")}
          </Badge>
        );
      case "in_lieu_of":
        return (
          <Badge key={flag} variant="info">
            {t("importReview.flagInLieuOf")}
          </Badge>
        );
      case "credit":
        return (
          <Badge key={flag} variant="default">
            {t("importReview.flagCredit")}
          </Badge>
        );
      case "qty_anomaly":
        return (
          <Badge key={flag} variant="danger">
            <AlertTriangle className="h-3 w-3" />
            {t("importReview.flagQtyAnomaly")}
          </Badge>
        );
    }
  };

  const similarityReasonLabel = (reason: SimilarityReason) => {
    if (reason === "suffix_variant") return t("importReview.simReasonSuffix");
    if (reason === "attic_or_special") return t("importReview.simReasonAttic");
    return t("importReview.simReasonName");
  };

  const ignoredReasonLabel = (reason: IgnoredReason) => {
    if (reason === "budget_or_freight")
      return t("importReview.ignoredBudget");
    if (reason === "zero_qty") return t("importReview.ignoredZeroQty");
    return t("importReview.ignoredBreakdown");
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500 dark:text-[#94A3B8]">
        {t("workspace.loading")}
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
          {t("workspace.notFoundTitle")}
        </p>
        <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
          {t("workspace.notFoundDesc")}
        </p>
        <Link href="/">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("workspace.backToPortfolio")}
          </Button>
        </Link>
      </div>
    );
  }

  const mergeTargets = mergeModal
    ? items.filter((it) => mergeModal.ids.includes(it.id))
    : [];

  return (
    <div className="space-y-5 pb-24">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-[#1F2937] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/project?id=${project.id}&tab=materials`}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("importReview.backToMaterials")}
            </Link>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {project.name}
            </span>
            <Badge variant="default" className="font-mono text-[11px]">
              {project.revision}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              {session
                ? t("importReview.reviewTitle")
                : t("importReview.uploadTitle")}
            </h1>
            {session && (
              <>
                <Badge
                  variant={
                    session.detectedFormat === "takeoff" ? "cobalt" : "default"
                  }
                >
                  {session.detectedFormat === "takeoff"
                    ? t("importReview.formatTakeoff")
                    : t("importReview.formatStandard")}
                </Badge>
                <span className="max-w-xs truncate text-xs text-slate-500 dark:text-[#94A3B8]">
                  {session.fileName}
                </span>
              </>
            )}
          </div>
        </div>

        {session && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Mode Switcher */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#1F2937] dark:bg-[#111827]">
              {(
                [
                  { id: "mbt", label: "MBT Qty" },
                  { id: "final", label: "Final Qty" },
                  { id: "both", label: t("importReview.modeBothShort") },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeSwitch(opt.id)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    mode === opt.id
                      ? "bg-[#3B82F6] text-white"
                      : "text-slate-600 hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#1F2937]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSession(null);
                setItems([]);
                setIgnored([]);
                setError("");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t("importReview.changeFile")}
            </Button>

            <Button
              variant="primary"
              size="sm"
              disabled={counts.included === 0}
              onClick={handleConfirmImport}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t("excel.confirmBtn")} ({counts.included})
            </Button>
          </div>
        )}
      </div>

      {/* STEP 1: Upload View */}
      {!session && (
        <div className="mx-auto max-w-3xl space-y-5 pt-2">
          <Card className="p-6 space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t("excel.modeLabel")}
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "mbt",
                      title: t("excel.modeMbtTitle"),
                      desc: t("excel.modeMbtDesc"),
                    },
                    {
                      id: "final",
                      title: t("excel.modeFinalTitle"),
                      desc: t("excel.modeFinalDesc"),
                    },
                    {
                      id: "both",
                      title: t("excel.modeBothTitle"),
                      desc: t("excel.modeBothDesc"),
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={cn(
                      "rounded-lg border p-3.5 text-left transition-all cursor-pointer",
                      mode === opt.id
                        ? "border-[#3B82F6] bg-blue-50/50 ring-1 ring-[#3B82F6] dark:border-[#3B82F6] dark:bg-[#3B82F6]/15 dark:ring-[#3B82F6]"
                        : "border-slate-200 hover:border-slate-300 dark:border-[#1F2937] dark:hover:border-slate-700"
                    )}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {opt.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-colors",
                dragActive
                  ? "border-[#3B82F6] bg-blue-50/50 dark:bg-[#3B82F6]/10"
                  : "border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-[#090D16]"
              )}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#3B82F6] dark:bg-[#3B82F6]/15 dark:text-[#22D3EE]">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {t("importReview.dropTitle")}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-[#94A3B8]">
                {t("importReview.dropDesc")}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2563EB]">
                  <Upload className="h-3.5 w-3.5" />
                  {loadingFile ? t("excel.processing") : t("excel.chooseFile")}
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileInput}
                    className="hidden"
                  />
                </label>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={downloadExcelTemplate}
                >
                  <Download className="h-3.5 w-3.5" />
                  {t("excel.downloadTemplate")}
                </Button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-[#1F2937] dark:text-[#94A3B8] sm:grid-cols-3">
              <div className="space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("importReview.feat1Title")}
                </p>
                <p className="text-[11px]">{t("importReview.feat1Desc")}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("importReview.feat2Title")}
                </p>
                <p className="text-[11px]">{t("importReview.feat2Desc")}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {t("importReview.feat3Title")}
                </p>
                <p className="text-[11px]">{t("importReview.feat3Desc")}</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* STEP 2: Full-Page Review & Consolidation Workspace */}
      {session && (
        <div className="space-y-4">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setActiveView("materials");
                setFilterTab("included");
              }}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-emerald-300 dark:border-[#1F2937] dark:bg-[#111827] dark:hover:border-emerald-500/40 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <span>{t("importReview.kpiIncluded")}</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                {counts.included}
              </div>
              {mergePreview && (
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    +{mergePreview.addedCount} {t("excel.newCount")}
                  </span>{" "}
                  •{" "}
                  <span className="font-medium text-[#3B82F6] dark:text-[#22D3EE]">
                    {mergePreview.updatedCount} {t("excel.updatedCount")}
                  </span>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView("materials");
                setFilterTab("flagged");
              }}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-amber-300 dark:border-[#1F2937] dark:bg-[#111827] dark:hover:border-amber-500/40 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <span>{t("importReview.kpiUnchecked")}</span>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {counts.unchecked}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {t("importReview.kpiUncheckedHint")}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView("materials");
                setShowSimilarPanel((prev) => !prev);
              }}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-[#3B82F6] dark:border-[#1F2937] dark:bg-[#111827] dark:hover:border-[#3B82F6]/50 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <span>{t("importReview.kpiSimilar")}</span>
                <Sparkles className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
              </div>
              <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#3B82F6] dark:text-[#22D3EE]">
                {similarityGroups.length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {similarityGroups.length > 0
                  ? t("importReview.kpiSimilarHint")
                  : t("importReview.kpiSimilarEmpty")}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("ignored")}
              className="rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-slate-400 dark:border-[#1F2937] dark:bg-[#111827] dark:hover:border-slate-600 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <span>{t("importReview.kpiIgnored")}</span>
                <Layers className="h-4 w-4 text-slate-400" />
              </div>
              <div className="mt-1.5 text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-300">
                {ignored.length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {t("importReview.kpiIgnoredHint")}
              </div>
            </button>
          </div>

          {/* Similarity Suggestions Panel */}
          {similarityGroups.length > 0 && (
            <Card className="overflow-hidden border-[#3B82F6]/30 dark:border-[#3B82F6]/30">
              <div className="flex items-center justify-between border-b border-slate-200 bg-blue-50/60 px-4 py-2.5 dark:border-[#1F2937] dark:bg-[#3B82F6]/10">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#3B82F6] dark:text-[#22D3EE]" />
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("importReview.simPanelTitle")} ({similarityGroups.length})
                  </span>
                  <span className="hidden text-[11px] text-slate-500 dark:text-[#94A3B8] sm:inline">
                    — {t("importReview.simPanelDesc")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSimilarPanel((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white/60 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] cursor-pointer"
                >
                  {showSimilarPanel
                    ? t("importReview.hidePanel")
                    : t("importReview.showPanel")}
                  {showSimilarPanel ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showSimilarPanel && (
                <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-2">
                  {similarityGroups.map((group) => {
                    const groupItems = group.itemIds
                      .map((id) => items.find((x) => x.id === id))
                      .filter((x): x is ReviewImportItem => Boolean(x));
                    if (groupItems.length < 2) return null;

                    const summedQty = groupItems.reduce(
                      (acc, it) =>
                        acc + ((mode === "final" ? it.finalQty : it.mbtQty) ?? 0),
                      0
                    );
                    const roundedSum = Math.round(summedQty * 100) / 100;
                    const primaryUnit = groupItems[0].unit;

                    return (
                      <div
                        key={group.id}
                        className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-[#1F2937] dark:bg-[#090D16]"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="cobalt">
                                {group.confidence}% •{" "}
                                {similarityReasonLabel(group.reason)}
                              </Badge>
                              {group.hasUncheckedItem && (
                                <Badge variant="warning">
                                  {t("importReview.includesUnchecked")}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="divide-y divide-slate-100 rounded-md border border-slate-100 dark:divide-[#1F2937] dark:border-[#1F2937]">
                            {groupItems.map((it) => {
                              const qty =
                                mode === "final" ? it.finalQty : it.mbtQty;
                              return (
                                <div
                                  key={it.id}
                                  className={cn(
                                    "flex items-start justify-between gap-3 px-2.5 py-2 text-xs",
                                    !it.included &&
                                      "bg-amber-50/40 dark:bg-amber-500/5"
                                  )}
                                >
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={cn(
                                          "h-1.5 w-1.5 shrink-0 rounded-full",
                                          it.included
                                            ? "bg-emerald-500"
                                            : "bg-amber-500"
                                        )}
                                      />
                                      <span className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                                        {it.material}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 pl-3 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                      <span>{it.category}</span>
                                      {it.finish && (
                                        <>
                                          <span>•</span>
                                          <span>{it.finish}</span>
                                        </>
                                      )}
                                      {it.flags.map((f) => flagBadge(f))}
                                    </div>
                                  </div>
                                  <div className="shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                    {formatNumber(qty)}{" "}
                                    <span className="text-[10px] font-normal text-slate-500">
                                      {it.unit}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setDismissedSimKeys((prev) => {
                                const next = new Set(prev);
                                next.add(group.id);
                                return next;
                              })
                            }
                          >
                            {t("importReview.keepSeparate")}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openMergeModalForIds(group.itemIds)}
                          >
                            {t("importReview.customizeMerge")}
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => handleQuickMergeGroup(group)}
                          >
                            <Merge className="h-3.5 w-3.5" />
                            {t("importReview.mergeSum")} (
                            {formatNumber(roundedSum)} {primaryUnit})
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {/* View Switcher + Filter Toolbar */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F2937] dark:bg-[#111827]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-[#1F2937] dark:bg-[#090D16]">
                <button
                  type="button"
                  onClick={() => setActiveView("materials")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    activeView === "materials"
                      ? "bg-[#3B82F6] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                  )}
                >
                  {t("importReview.tabMaterials")}
                  <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                    {items.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("ignored")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    activeView === "ignored"
                      ? "bg-[#3B82F6] text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                  )}
                >
                  {t("importReview.tabIgnored")}
                  <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                    {ignored.length}
                  </span>
                </button>
              </div>

              {activeView === "materials" ? (
                <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                  <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t("importReview.searchPlaceholder")}
                      className="h-8 pl-8 text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5 text-slate-400" />
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200"
                    >
                      <option value="all">{t("materials.allCategories")}</option>
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddManualItem}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("importReview.addItem")}
                  </Button>
                </div>
              ) : (
                <div className="relative min-w-[220px] sm:w-72">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    value={ignoredSearch}
                    onChange={(e) => setIgnoredSearch(e.target.value)}
                    placeholder={t("importReview.searchIgnoredPlaceholder")}
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              )}
            </div>

            {/* Sub-filter Pills */}
            {activeView === "materials" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-[#1F2937]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {
                        id: "all",
                        label: `${t("common.all")} (${items.length})`,
                      },
                      {
                        id: "included",
                        label: `${t("importReview.filterIncluded")} (${counts.included})`,
                      },
                      {
                        id: "flagged",
                        label: `${t("importReview.filterFlagged")} (${counts.unchecked})`,
                      },
                      {
                        id: "merged",
                        label: `${t("importReview.filterMerged")} (${counts.merged})`,
                      },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setFilterTab(pill.id)}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums cursor-pointer",
                        filterTab === pill.id
                          ? "bg-[#3B82F6] text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-[#1F2937]"
                      )}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* Batch Actions when rows are selected */}
                {batchSelectedIds.size > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#3B82F6]/30 bg-blue-50/70 px-2.5 py-1 dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15">
                    <span className="text-[11px] font-semibold text-[#3B82F6] dark:text-[#22D3EE] tabular-nums">
                      {batchSelectedIds.size} {t("importReview.selectedCount")}
                    </span>

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      disabled={batchSelectedIds.size < 2}
                      onClick={() =>
                        openMergeModalForIds(Array.from(batchSelectedIds))
                      }
                    >
                      <Merge className="h-3 w-3" />
                      {t("importReview.mergeSelected")}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => {
                        setItems((prev) =>
                          prev.map((it) =>
                            batchSelectedIds.has(it.id)
                              ? { ...it, included: true }
                              : it
                          )
                        );
                      }}
                    >
                      {t("importReview.markInclude")}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => {
                        setItems((prev) =>
                          prev.map((it) =>
                            batchSelectedIds.has(it.id)
                              ? { ...it, included: false }
                              : it
                          )
                        );
                      }}
                    >
                      {t("importReview.markExclude")}
                    </Button>

                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() =>
                        removeItemsByIds(Array.from(batchSelectedIds))
                      }
                    >
                      <Trash2 className="h-3 w-3" />
                      {t("importReview.deleteSelected")}
                    </Button>

                    <button
                      type="button"
                      onClick={() => setBatchSelectedIds(new Set())}
                      title={t("common.close")}
                      className="rounded p-1 text-slate-500 hover:bg-white/60 dark:text-slate-300 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-[#1F2937]">
                {(
                  [
                    {
                      id: "all",
                      label: `${t("common.all")} (${ignored.length})`,
                    },
                    {
                      id: "budget_or_freight",
                      label: `${t("importReview.ignoredBudget")} (${ignoredCounts.budget_or_freight})`,
                    },
                    {
                      id: "zero_qty",
                      label: `${t("importReview.ignoredZeroQty")} (${ignoredCounts.zero_qty})`,
                    },
                    {
                      id: "breakdown_no_qty",
                      label: `${t("importReview.ignoredBreakdown")} (${ignoredCounts.breakdown_no_qty})`,
                    },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setIgnoredReasonFilter(pill.id)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums cursor-pointer",
                      ignoredReasonFilter === pill.id
                        ? "bg-[#3B82F6] text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-[#1F2937]"
                    )}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* MAIN TABLE: Extracted Materials */}
          {activeView === "materials" && (
            <Card className="overflow-hidden">
              <div className="max-h-[calc(100vh-300px)] overflow-auto">
                <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#111827]">
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:text-[#94A3B8]">
                      <th className="w-10 px-2.5 py-2.5 text-center" title={t("importReview.batchSelectHint")}>
                        <input
                          type="checkbox"
                          aria-label={t("importReview.batchSelectHint")}
                          checked={
                            filteredItems.length > 0 &&
                            filteredItems.every((it) =>
                              batchSelectedIds.has(it.id)
                            )
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setBatchSelectedIds(
                                new Set(filteredItems.map((it) => it.id))
                              );
                            } else {
                              setBatchSelectedIds(new Set());
                            }
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-[#3B82F6] cursor-pointer"
                        />
                      </th>
                      <th className="w-20 px-2 py-2.5 text-center">
                        {t("importReview.colImport")}
                      </th>
                      <th className="min-w-[320px] px-3 py-2.5">Material</th>
                      <th className="w-36 px-2.5 py-2.5">Category</th>
                      <th className="w-40 px-2.5 py-2.5">Finish / Color</th>
                      <th className="w-24 px-2.5 py-2.5">Unit</th>
                      {(mode === "mbt" || mode === "both") && (
                        <th className="w-28 px-2.5 py-2.5 text-right">
                          MBT Qty
                        </th>
                      )}
                      {(mode === "final" || mode === "both") && (
                        <th className="w-28 px-2.5 py-2.5 text-right">
                          Final Qty
                        </th>
                      )}
                      <th className="w-24 px-2.5 py-2.5 text-right">
                        {t("importReview.colActions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {filteredItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={mode === "both" ? 9 : 8}
                          className="px-6 py-12 text-center text-sm text-slate-500 dark:text-[#94A3B8]"
                        >
                          {t("importReview.emptyFiltered")}
                        </td>
                      </tr>
                    ) : (
                      filteredItems.map((item) => {
                        const isBatchChecked = batchSelectedIds.has(item.id);
                        const isExpanded = expandedIds.has(item.id);
                        const isConsolidated = item.sourceRows.length > 1;
                        const updatesExisting = isUpdatingExisting(item);

                        return (
                          <React.Fragment key={item.id}>
                            <tr
                              className={cn(
                                "group transition-colors",
                                isBatchChecked
                                  ? "bg-blue-50/50 dark:bg-[#3B82F6]/10"
                                  : !item.included
                                    ? "bg-slate-50/70 opacity-75 hover:opacity-100 dark:bg-[#090D16]/70"
                                    : "bg-white hover:bg-slate-50/70 dark:bg-[#111827] dark:hover:bg-[#1F2937]/40"
                              )}
                            >
                              {/* Batch Select Checkbox */}
                              <td className="px-2.5 py-2 text-center align-top pt-3">
                                <input
                                  type="checkbox"
                                  checked={isBatchChecked}
                                  onChange={() => toggleBatchSelect(item.id)}
                                  className="h-3.5 w-3.5 rounded border-slate-300 accent-[#3B82F6] cursor-pointer"
                                />
                              </td>

                              {/* Include Toggle Switch */}
                              <td className="px-2 py-2 text-center align-top pt-2.5">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={item.included}
                                  onClick={() =>
                                    updateItem(item.id, {
                                      included: !item.included,
                                    })
                                  }
                                  className={cn(
                                    "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer",
                                    item.included
                                      ? "bg-emerald-500 dark:bg-emerald-500"
                                      : "bg-slate-300 dark:bg-slate-700"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform",
                                      item.included
                                        ? "translate-x-4.5"
                                        : "translate-x-1"
                                    )}
                                  />
                                </button>
                              </td>

                              {/* Material + Badges */}
                              <td className="px-3 py-2 align-top">
                                <div className="space-y-1.5">
                                  <input
                                    type="text"
                                    value={item.material}
                                    onChange={(e) =>
                                      updateItem(item.id, {
                                        material: e.target.value,
                                      })
                                    }
                                    placeholder={t(
                                      "materials.materialPlaceholder"
                                    )}
                                    className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-slate-900 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-[#F8FAFC] dark:hover:border-slate-700 dark:focus:bg-[#090D16]"
                                  />

                                  <div className="flex flex-wrap items-center gap-1 px-1.5">
                                    {item.sourceRows.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => toggleExpand(item.id)}
                                        className={cn(
                                          "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                                          isConsolidated
                                            ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-[#3B82F6]/30 dark:bg-[#3B82F6]/15 dark:text-[#22D3EE]"
                                            : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-[#1F2937] dark:text-[#94A3B8]"
                                        )}
                                      >
                                        {isExpanded ? (
                                          <ChevronDown className="h-3 w-3" />
                                        ) : (
                                          <ChevronRight className="h-3 w-3" />
                                        )}
                                        {isConsolidated
                                          ? `${item.sourceRows.length} ${t("importReview.mergedLines")}`
                                          : `L${item.sourceRows[0].rowNumber}`}
                                      </button>
                                    )}

                                    {item.isManual && (
                                      <Badge variant="cobalt">Manual</Badge>
                                    )}

                                    {item.included && (
                                      <Badge
                                        variant={
                                          updatesExisting ? "info" : "success"
                                        }
                                      >
                                        {updatesExisting
                                          ? t("importReview.badgeUpdates")
                                          : t("importReview.badgeNew")}
                                      </Badge>
                                    )}

                                    {item.flags.map((f) => flagBadge(f))}

                                    {item.notes.length > 0 && (
                                      <span
                                        title={item.notes.join(" | ")}
                                        className="max-w-[260px] truncate text-[10px] text-slate-400 dark:text-slate-500"
                                      >
                                        • {item.notes[0]}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Category */}
                              <td className="px-2.5 py-2 align-top">
                                <select
                                  value={item.category}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      category: e.target
                                        .value as MaterialCategory,
                                    })
                                  }
                                  className="h-7 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200"
                                >
                                  {availableCategories.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </td>

                              {/* Finish / Color */}
                              <td className="px-2.5 py-2 align-top">
                                <input
                                  type="text"
                                  value={item.finish}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      finish: e.target.value,
                                    })
                                  }
                                  placeholder="—"
                                  className="h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-xs text-slate-700 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-slate-300 dark:hover:border-slate-700 dark:focus:bg-[#090D16]"
                                />
                              </td>

                              {/* Unit */}
                              <td className="px-2.5 py-2 align-top">
                                <input
                                  type="text"
                                  value={item.unit}
                                  onChange={(e) =>
                                    updateItem(item.id, {
                                      unit: e.target.value.toUpperCase(),
                                    })
                                  }
                                  placeholder="EA"
                                  className="h-7 w-full rounded border border-transparent bg-transparent px-1.5 font-mono text-xs uppercase text-slate-700 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-slate-200 dark:hover:border-slate-700 dark:focus:bg-[#090D16]"
                                />
                              </td>

                              {/* MBT Qty */}
                              {(mode === "mbt" || mode === "both") && (
                                <td className="px-2.5 py-2 align-top">
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={item.mbtQty ?? ""}
                                    onChange={(e) =>
                                      updateItem(item.id, {
                                        mbtQty: parseNumberInput(
                                          e.target.value
                                        ),
                                      })
                                    }
                                    className={cn(
                                      "h-7 w-full rounded border px-2 text-right font-mono text-xs tabular-nums focus:border-[#3B82F6] focus:outline-none",
                                      item.flags.includes("qty_anomaly")
                                        ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                                        : "border-slate-200 bg-white text-slate-900 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                    )}
                                  />
                                </td>
                              )}

                              {/* Final Qty */}
                              {(mode === "final" || mode === "both") && (
                                <td className="px-2.5 py-2 align-top">
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={item.finalQty ?? ""}
                                    onChange={(e) =>
                                      updateItem(item.id, {
                                        finalQty: parseNumberInput(
                                          e.target.value
                                        ),
                                      })
                                    }
                                    className="h-7 w-full rounded border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC]"
                                  />
                                </td>
                              )}

                              {/* Actions */}
                              <td className="px-2.5 py-2 align-top">
                                <div className="flex items-center justify-end gap-1">
                                  {isConsolidated && (
                                    <button
                                      type="button"
                                      onClick={() => handleSplitItem(item.id)}
                                      title={t("importReview.splitItem")}
                                      className="rounded p-1 text-slate-500 transition-colors hover:bg-blue-50 hover:text-[#3B82F6] dark:text-[#94A3B8] dark:hover:bg-[#3B82F6]/15 dark:hover:text-[#22D3EE] cursor-pointer"
                                    >
                                      <Split className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => removeItemsByIds([item.id])}
                                    title={t("materials.removeItem")}
                                    className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Expanded Source CSV Lines Drawer */}
                            {isExpanded && item.sourceRows.length > 0 && (
                              <tr className="bg-slate-50/90 dark:bg-[#090D16]">
                                <td
                                  colSpan={mode === "both" ? 9 : 8}
                                  className="px-6 py-3"
                                >
                                  <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-[#1F2937] dark:bg-[#111827]">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                                        {t("importReview.sourceRowsTitle")} (
                                        {item.sourceRows.length})
                                      </span>
                                      {isConsolidated && (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-7 text-[11px]"
                                          onClick={() =>
                                            handleSplitItem(item.id)
                                          }
                                        >
                                          <Split className="h-3 w-3" />
                                          {t("importReview.splitInto")}{" "}
                                          {item.sourceRows.length}{" "}
                                          {t("common.items")}
                                        </Button>
                                      )}
                                    </div>
                                    <div className="max-h-52 overflow-auto">
                                      <table className="w-full text-left text-[11px]">
                                        <thead className="border-b border-slate-100 text-[10px] uppercase text-slate-400 dark:border-[#1F2937]">
                                          <tr>
                                            <th className="py-1 pr-2">Linha</th>
                                            <th className="py-1 pr-2">Seção</th>
                                            <th className="py-1 pr-2">
                                              Descrição CSV
                                            </th>
                                            <th className="py-1 pr-2 text-right">
                                              QTY
                                            </th>
                                            <th className="py-1 pr-2 text-right">
                                              Total Cost
                                            </th>
                                            <th className="py-1">
                                              Detail / Comments
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                                          {item.sourceRows.map((sr, i) => (
                                            <tr key={`${sr.rowNumber}-${i}`}>
                                              <td className="py-1 pr-2 font-mono text-slate-500">
                                                L{sr.rowNumber}
                                              </td>
                                              <td className="py-1 pr-2 text-slate-500">
                                                {sr.section || "—"}
                                              </td>
                                              <td className="py-1 pr-2 font-medium text-slate-800 dark:text-slate-200">
                                                {sr.rawDescription}
                                              </td>
                                              <td className="py-1 pr-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                                {formatNumber(sr.qty)} {sr.unit}
                                              </td>
                                              <td className="py-1 pr-2 text-right font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                                                {sr.totalCost !== null
                                                  ? formatCurrency(sr.totalCost)
                                                  : "—"}
                                              </td>
                                              <td className="py-1 text-slate-500 dark:text-[#94A3B8]">
                                                {[
                                                  sr.rawColor,
                                                  sr.rawDetail,
                                                  sr.rawComments,
                                                ]
                                                  .filter(Boolean)
                                                  .join(" • ") || "—"}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* IGNORED / NO QTY TABLE */}
          {activeView === "ignored" && (
            <Card className="overflow-hidden">
              <div className="max-h-[calc(100vh-300px)] overflow-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#111827]">
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:text-[#94A3B8]">
                      <th className="w-16 px-3 py-2.5">Linha</th>
                      <th className="w-40 px-3 py-2.5">
                        {t("importReview.colReason")}
                      </th>
                      <th className="min-w-[280px] px-3 py-2.5">Material</th>
                      <th className="w-32 px-3 py-2.5">Seção</th>
                      <th className="w-28 px-3 py-2.5 text-right">MSRMNT</th>
                      <th className="w-28 px-3 py-2.5 text-right">Total Cost</th>
                      <th className="w-32 px-3 py-2.5 text-right">
                        {t("importReview.colActions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {filteredIgnored.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-6 py-10 text-center text-sm text-slate-500 dark:text-[#94A3B8]"
                        >
                          {t("importReview.emptyIgnored")}
                        </td>
                      </tr>
                    ) : (
                      filteredIgnored.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50 dark:hover:bg-[#1F2937]/40"
                        >
                          <td className="px-3 py-2 font-mono text-slate-500">
                            L{row.sourceRow.rowNumber}
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                row.reason === "budget_or_freight"
                                  ? "warning"
                                  : row.reason === "zero_qty"
                                    ? "info"
                                    : "default"
                              }
                            >
                              {ignoredReasonLabel(row.reason)}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                              {row.material}
                            </div>
                            {row.sourceRow.rawComments && (
                              <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                {row.sourceRow.rawComments}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-slate-500 dark:text-[#94A3B8]">
                            {row.sourceRow.section || "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {row.sourceRow.msrmnt !== null
                              ? `${formatNumber(row.sourceRow.msrmnt)} ${row.sourceRow.msrmntUnit}`
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {row.sourceRow.totalCost !== null
                              ? formatCurrency(row.sourceRow.totalCost)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-[11px]"
                              onClick={() => handleRescueIgnored(row)}
                            >
                              <Plus className="h-3 w-3" />
                              {t("importReview.rescueItem")}
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Sticky Bottom Confirmation Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-[#1F2937] dark:bg-[#111827]/95 lg:px-8">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {counts.included} {t("importReview.readyToImport")}
                </span>
                {mergePreview && (
                  <span className="text-slate-500 dark:text-[#94A3B8] tabular-nums">
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      +{mergePreview.addedCount} {t("excel.newCount")}
                    </strong>{" "}
                    •{" "}
                    <strong className="text-[#3B82F6] dark:text-[#22D3EE]">
                      {mergePreview.updatedCount} {t("excel.updatedCount")}
                    </strong>
                  </span>
                )}
                {counts.unchecked > 0 && (
                  <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                    ({counts.unchecked} {t("importReview.excludedSummary")})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Link href={`/project?id=${project.id}&tab=materials`}>
                  <Button type="button" variant="outline" size="sm">
                    {t("common.cancel")}
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={counts.included === 0}
                  onClick={handleConfirmImport}
                >
                  <Check className="h-3.5 w-3.5" />
                  {t("excel.confirmBtn")} ({counts.included})
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Merge Items Modal */}
      <Dialog
        open={mergeModal !== null}
        onClose={() => setMergeModal(null)}
        title={t("importReview.mergeDialogTitle")}
        description={t("importReview.mergeDialogDesc")}
        maxWidthClassName="max-w-xl"
      >
        {mergeModal && (
          <form onSubmit={handleConfirmMergeModal} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("importReview.itemsBeingMerged")} ({mergeTargets.length})
              </label>
              <div className="max-h-36 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200 bg-slate-50 dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#090D16]">
                {mergeTargets.map((it) => {
                  const qty = mode === "final" ? it.finalQty : it.mbtQty;
                  return (
                    <div
                      key={it.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {it.material}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                        {formatNumber(qty)} {it.unit}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("importReview.mergedNameLabel")}
              </label>
              <Input
                required
                value={mergeModal.material}
                onChange={(e) =>
                  setMergeModal({ ...mergeModal, material: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  value={mergeModal.category}
                  onChange={(e) =>
                    setMergeModal({
                      ...mergeModal,
                      category: e.target.value as MaterialCategory,
                    })
                  }
                  className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC]"
                >
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Finish / Color
                </label>
                <Input
                  value={mergeModal.finish}
                  onChange={(e) =>
                    setMergeModal({ ...mergeModal, finish: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Unit
                </label>
                <Input
                  value={mergeModal.unit}
                  onChange={(e) =>
                    setMergeModal({
                      ...mergeModal,
                      unit: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("importReview.qtyStrategyLabel")}
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    setMergeModal({ ...mergeModal, sumQuantities: true })
                  }
                  className={cn(
                    "rounded-lg border p-2.5 text-left text-xs transition-all cursor-pointer",
                    mergeModal.sumQuantities
                      ? "border-[#3B82F6] bg-blue-50/60 ring-1 ring-[#3B82F6] dark:bg-[#3B82F6]/15"
                      : "border-slate-200 dark:border-[#1F2937]"
                  )}
                >
                  <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("importReview.qtySumTitle")}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {t("importReview.qtySumDesc")}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMergeModal({ ...mergeModal, sumQuantities: false })
                  }
                  className={cn(
                    "rounded-lg border p-2.5 text-left text-xs transition-all cursor-pointer",
                    !mergeModal.sumQuantities
                      ? "border-[#3B82F6] bg-blue-50/60 ring-1 ring-[#3B82F6] dark:bg-[#3B82F6]/15"
                      : "border-slate-200 dark:border-[#1F2937]"
                  )}
                >
                  <div className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {t("importReview.qtyKeepPrimaryTitle")}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {t("importReview.qtyKeepPrimaryDesc")}
                  </div>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMergeModal(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="primary">
                <Merge className="h-3.5 w-3.5" />
                {t("importReview.confirmMergeBtn")}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
