"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FolderPlus,
  Layers,
  MapPin,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  MOCKUP_REVIEW_RESULTS,
  MOCKUP_STATUSES,
  MockupItem,
  MockupReviewResult,
  MockupStatus,
  Project,
} from "@/lib/types";
import { useAppStore } from "@/lib/store";
import { useMockups } from "@/lib/mockups-store";
import { summarizeMockupSubmittals } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { formatDateShort } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  InlineBanner,
  KpiCard,
  LoadingState,
  MissingValue,
} from "@/components/ui/state-feedback";
import { MockupReviewBadge, MockupStatusBadge } from "./mockup-badges";
import { MockupFormDialog } from "./mockup-form-dialog";
import { MockupDetailView } from "./mockup-detail-view";
import { cn } from "@/lib/utils";

interface MockupTrackerViewProps {
  /** When set, scopes the tracker to a single project (inside project tab). */
  scopedProjectId?: string;
}

const IN_PROGRESS_STATUSES = new Set<MockupStatus>([
  "planned",
  "awaiting_materials",
  "ready",
  "in_progress",
]);

const IN_REVIEW_STATUSES = new Set<MockupStatus>([
  "awaiting_review",
  "review_requested",
]);

export function MockupTrackerView({ scopedProjectId }: MockupTrackerViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const { projects, isLoading: projectsLoading } = useAppStore();
  const {
    mockups,
    isLoading: mockupsLoading,
    isLoaded: mockupsLoaded,
    isSaving,
    error,
    clearError,
    ensureLoaded,
    reload,
    getMockup,
    patchMockup,
    deleteMockup,
  } = useMockups();

  useEffect(() => {
    ensureLoaded();
  }, [ensureLoaded]);

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<MockupStatus | "all">("all");
  const [reviewFilter, setReviewFilter] = useState<MockupReviewResult | "all">(
    "all"
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingMockup, setEditingMockup] = useState<MockupItem | null>(null);
  const [deletingMockup, setDeletingMockup] = useState<MockupItem | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  // URL-synced detail view selection
  const paramMockupId = searchParams.get("mockup");
  const paramProjectId = scopedProjectId ?? searchParams.get("project");

  const selectedDetail = useMemo(() => {
    if (!paramMockupId || !paramProjectId) return null;
    const item = getMockup(paramProjectId, paramMockupId);
    const proj = projectMap.get(paramProjectId);
    if (!item || !proj) return null;
    return { item, project: proj };
  }, [paramMockupId, paramProjectId, getMockup, projectMap]);

  const openDetail = (item: MockupItem) => {
    if (scopedProjectId) {
      router.push(
        `/project?id=${scopedProjectId}&tab=mockups&mockup=${encodeURIComponent(item.id)}`
      );
    } else {
      router.push(
        `/mockups?project=${encodeURIComponent(item.projectId)}&mockup=${encodeURIComponent(item.id)}`
      );
    }
  };

  const closeDetail = () => {
    if (scopedProjectId) {
      router.push(`/project?id=${scopedProjectId}&tab=mockups`);
    } else {
      router.push("/mockups");
    }
  };

  const scopedMockups = useMemo(() => {
    if (!scopedProjectId) return mockups;
    return mockups.filter((m) => m.projectId === scopedProjectId);
  }, [mockups, scopedProjectId]);

  const kpis = useMemo(() => {
    let inProgress = 0;
    let inReview = 0;
    let approved = 0;
    let rejectedRedo = 0;
    for (const m of scopedMockups) {
      if (IN_PROGRESS_STATUSES.has(m.status)) inProgress += 1;
      if (IN_REVIEW_STATUSES.has(m.status)) inReview += 1;
      if (m.status === "approved") approved += 1;
      if (m.status === "rejected_redo") rejectedRedo += 1;
    }
    return {
      total: scopedMockups.length,
      inProgress,
      inReview,
      approved,
      rejectedRedo,
    };
  }, [scopedMockups]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedMockups.filter((m) => {
      if (!scopedProjectId && projectFilter !== "all" && m.projectId !== projectFilter) {
        return false;
      }
      if (statusFilter !== "all" && m.status !== statusFilter) {
        return false;
      }
      if (reviewFilter !== "all" && m.reviewResult !== reviewFilter) {
        return false;
      }
      if (!q) return true;
      const projName = projectMap.get(m.projectId)?.name ?? "";
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.internalOwner.toLowerCase().includes(q) ||
        m.responsibleCompany.toLowerCase().includes(q) ||
        m.reviewer.toLowerCase().includes(q) ||
        m.scope.toLowerCase().includes(q) ||
        m.nextAction.toLowerCase().includes(q) ||
        m.customMaterials.some(
          (cm) =>
            cm.material.toLowerCase().includes(q) ||
            cm.category.toLowerCase().includes(q)
        ) ||
        projName.toLowerCase().includes(q)
      );
    });
  }, [
    scopedMockups,
    scopedProjectId,
    projectFilter,
    statusFilter,
    reviewFilter,
    search,
    projectMap,
  ]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    (!scopedProjectId && projectFilter !== "all") ||
    statusFilter !== "all" ||
    reviewFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setProjectFilter("all");
    setStatusFilter("all");
    setReviewFilter("all");
  };

  const openCreateModal = () => {
    setEditingMockup(null);
    setFormOpen(true);
  };

  const openEditModal = (item: MockupItem) => {
    setEditingMockup(item);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMockup) return;
    const target = deletingMockup;
    const ok = await deleteMockup(target.projectId, target.id);
    if (ok) {
      setDeletingMockup(null);
      if (paramMockupId === target.id) {
        closeDetail();
      }
    }
  };

  const handleUnlinkMissingMaterial = async (
    mockup: MockupItem,
    missingId: string
  ) => {
    await patchMockup(mockup.projectId, mockup.id, {
      materialIds: mockup.materialIds.filter((id) => id !== missingId),
    });
  };

  if (projectsLoading || mockupsLoading || !mockupsLoaded) {
    return <LoadingState label={t("mockups.loading")} />;
  }

  // Detail URL requested, but item is missing (deleted or invalid id)
  if (paramMockupId && !selectedDetail) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          title={t("mockups.notFoundTitle")}
          description={t("mockups.notFoundDesc")}
          actions={
            <Button variant="outline" size="sm" onClick={closeDetail}>
              {t("mockups.backToList")}
            </Button>
          }
        />
      </div>
    );
  }

  const defaultCreateProjectId =
    scopedProjectId ??
    (projectFilter !== "all" ? projectFilter : projects[0]?.id);

  const sharedDialogs = (
    <>
      <MockupFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        mockup={editingMockup}
        projects={projects}
        defaultProjectId={defaultCreateProjectId}
        lockedProjectId={scopedProjectId}
      />

      <Dialog
        open={Boolean(deletingMockup)}
        onClose={() => setDeletingMockup(null)}
        title={t("mockups.deleteTitle")}
        description={t("mockups.deleteDesc")}
        maxWidthClassName="max-w-md"
      >
        {deletingMockup && (
          <div className="space-y-4 text-xs">
            {error && (
              <InlineBanner
                tone="error"
                onDismiss={clearError}
                dismissLabel={t("common.dismiss")}
              >
                {error}
              </InlineBanner>
            )}
            <p className="leading-relaxed text-slate-700 dark:text-slate-200">
              {t("mockups.deleteConfirmPrefix")}{" "}
              <strong className="font-mono font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {deletingMockup.code}
              </strong>{" "}
              —{" "}
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {deletingMockup.name}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingMockup(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSaving}
                onClick={handleConfirmDelete}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.deleteConfirmBtn")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );

  // Detail View
  if (selectedDetail) {
    return (
      <>
        {error && (
          <InlineBanner
            tone="error"
            title={t("portfolio.firestoreWarn")}
            onDismiss={clearError}
            dismissLabel={t("common.dismiss")}
            className="mb-4"
          >
            {error}
          </InlineBanner>
        )}
        <MockupDetailView
          mockup={selectedDetail.item}
          project={selectedDetail.project}
          onBack={closeDetail}
          onEdit={() => openEditModal(selectedDetail.item)}
          onDelete={() => setDeletingMockup(selectedDetail.item)}
          onUnlinkMissingMaterial={(mid) =>
            void handleUnlinkMissingMaterial(selectedDetail.item, mid)
          }
        />
        {sharedDialogs}
      </>
    );
  }

  const renderMobileCard = (item: MockupItem) => {
    const proj = projectMap.get(item.projectId);
    const subSummary = summarizeMockupSubmittals(
      item.materialIds,
      item.materialSupplies,
      item.customMaterials
    );
    return (
      <Card key={item.id}>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="cobalt" className="font-mono text-[11px]">
                  {item.code}
                </Badge>
                {!scopedProjectId && proj && (
                  <span className="truncate text-[11px] font-medium text-slate-600 dark:text-[#94A3B8]">
                    {proj.name}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => openDetail(item)}
                className="text-left text-sm font-semibold text-slate-900 hover:text-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE] cursor-pointer"
              >
                {item.name}
              </button>
              {item.location && (
                <p className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{item.location}</span>
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => openDetail(item)}
                title={t("mockups.viewBtn")}
                aria-label={`${t("mockups.viewBtn")}: ${item.code}`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => openEditModal(item)}
                title={t("mockups.editBtn")}
                aria-label={`${t("mockups.editBtn")}: ${item.code}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDeletingMockup(item)}
                title={t("mockups.deleteBtn")}
                aria-label={`${t("mockups.deleteBtn")}: ${item.code}`}
                className="hover:text-rose-600 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MockupStatusBadge status={item.status} />
            <MockupReviewBadge result={item.reviewResult} />
            <Badge variant="default" className="tabular-nums">
              <Package className="h-3 w-3 shrink-0" aria-hidden="true" />
              {item.materialIds.length + item.customMaterials.length}
            </Badge>
            {subSummary.total > 0 && (
              <Badge
                variant={
                  subSummary.rejected > 0
                    ? "danger"
                    : subSummary.approved === subSummary.total
                      ? "success"
                      : "info"
                }
                className="tabular-nums"
              >
                {subSummary.approved}/{subSummary.total}{" "}
                {t("mockups.submittalsLabel")}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-[#1F2937]">
            <div>
              <span className="text-slate-500 dark:text-[#94A3B8]">
                {t("mockups.companyShort")}:{" "}
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {item.responsibleCompany || "—"}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-[#94A3B8]">
                {t("mockups.plannedShort")}:{" "}
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                {item.plannedDate ? formatDateShort(item.plannedDate) : "—"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {!scopedProjectId && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#22D3EE]">
              {t("mockups.eyebrow")}
            </p>
          )}
          {scopedProjectId ? (
            <h2 className="mt-0.5 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              {t("mockups.title")}
            </h2>
          ) : (
            <h1 className="mt-0.5 font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              {t("mockups.title")}
            </h1>
          )}
          <p className="mt-0.5 text-xs text-slate-600 dark:text-[#94A3B8]">
            {scopedProjectId
              ? t("mockups.projectSubtitle")
              : t("mockups.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={reload}
            title={t("mockups.reloadBtn")}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.reloadBtn")}
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={projects.length === 0}
            onClick={openCreateModal}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.newBtn")}
          </Button>
        </div>
      </div>

      {error && (
        <InlineBanner
          tone="error"
          title={t("portfolio.firestoreWarn")}
          onDismiss={clearError}
          dismissLabel={t("common.dismiss")}
        >
          {error}
        </InlineBanner>
      )}

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label={t("mockups.kpiTotal")}
          icon={
            <ClipboardList
              className="h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
          }
          value={
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
              {kpis.total}
            </span>
          }
          meta={t("mockups.kpiTotalMeta")}
        />

        <KpiCard
          label={t("mockups.kpiInProgress")}
          tone="cobalt"
          icon={
            <Wrench
              className="h-4 w-4 text-[#2563EB] dark:text-[#22D3EE]"
              aria-hidden="true"
            />
          }
          value={
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
              {kpis.inProgress}
            </span>
          }
          meta={t("mockups.kpiInProgressMeta")}
        />

        <KpiCard
          label={t("mockups.kpiInReview")}
          tone="info"
          icon={
            <Clock
              className="h-4 w-4 text-cyan-700 dark:text-cyan-300"
              aria-hidden="true"
            />
          }
          value={
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC] sm:text-[26px] tabular-nums">
              {kpis.inReview}
            </span>
          }
          meta={t("mockups.kpiInReviewMeta")}
        />

        <KpiCard
          label={t("mockups.kpiApproved")}
          tone="success"
          icon={
            <CheckCircle2
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          }
          value={
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-400 sm:text-[26px] tabular-nums">
                {kpis.approved}
              </span>
              {kpis.rejectedRedo > 0 && (
                <Badge variant="danger" className="text-[10px] tabular-nums">
                  {kpis.rejectedRedo} {t("mockups.kpiRejectedBadge")}
                </Badge>
              )}
            </div>
          }
          meta={t("mockups.kpiApprovedMeta")}
        />
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-white p-3 shadow-[var(--shadow-card)] dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div
            className={cn(
              "relative",
              scopedProjectId ? "md:col-span-6" : "md:col-span-4"
            )}
          >
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("mockups.searchPlaceholder")}
              aria-label={t("mockups.searchPlaceholder")}
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("a11y.clearSearch")}
                className="absolute right-1.5 top-1 flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-[#1F2937] dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {!scopedProjectId && (
            <div className="md:col-span-3">
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label={t("mockups.filterProject")}
                className="h-8 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
              >
                <option value="all">{t("mockups.allProjects")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.revision})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={scopedProjectId ? "md:col-span-3" : "md:col-span-3"}>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as MockupStatus | "all")
              }
              aria-label={t("mockups.filterStatus")}
              className="h-8 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
            >
              <option value="all">{t("mockups.allStatuses")}</option>
              {MOCKUP_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`mockups.status.${st}`)}
                </option>
              ))}
            </select>
          </div>

          <div className={scopedProjectId ? "md:col-span-3" : "md:col-span-2"}>
            <select
              value={reviewFilter}
              onChange={(e) =>
                setReviewFilter(e.target.value as MockupReviewResult | "all")
              }
              aria-label={t("mockups.filterReview")}
              className="h-8 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]"
            >
              <option value="all">{t("mockups.allReviews")}</option>
              {MOCKUP_REVIEW_RESULTS.map((rr) => (
                <option key={rr} value={rr}>
                  {t(`mockups.review.${rr}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-[#1F2937]">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]">
              <span className="font-medium">{t("common.activeFilters")}</span>
              {!scopedProjectId && projectFilter !== "all" && (
                <Badge variant="cobalt">
                  {projectMap.get(projectFilter)?.name ?? projectFilter}
                </Badge>
              )}
              {statusFilter !== "all" && (
                <Badge variant="cobalt">
                  {t(`mockups.status.${statusFilter}`)}
                </Badge>
              )}
              {reviewFilter !== "all" && (
                <Badge variant="info">
                  {t(`mockups.review.${reviewFilter}`)}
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
                {t("common.of")} {scopedMockups.length}{" "}
                {scopedMockups.length === 1
                  ? t("mockups.wordSingular")
                  : t("mockups.wordPlural")}
              </span>
            </div>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15 cursor-pointer"
            >
              {t("common.clearFilters")}
            </button>
          </div>
        )}
      </div>

      {/* Empty States / List */}
      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderPlus className="h-5 w-5" aria-hidden="true" />}
          title={t("mockups.emptyNoProjectsTitle")}
          description={t("mockups.emptyNoProjectsDesc")}
          actions={
            <Link href="/">
              <Button variant="outline" size="sm">
                {t("workspace.backToPortfolio")}
              </Button>
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          title={
            scopedMockups.length === 0
              ? t("mockups.emptyZeroTitle")
              : t("mockups.emptyFilterTitle")
          }
          description={
            scopedMockups.length === 0
              ? t("mockups.emptyZeroDesc")
              : t("mockups.emptyFilterDesc")
          }
          actions={
            <>
              {hasActiveFilters && scopedMockups.length > 0 && (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {t("common.clearFilters")}
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.newBtn")}
              </Button>
            </>
          }
        />
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((item) => renderMobileCard(item))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                    <th scope="col" className="px-4 py-3">
                      {t("mockups.colMockup")}
                    </th>
                    {!scopedProjectId && (
                      <th scope="col" className="px-3 py-3">
                        {t("mockups.colProject")}
                      </th>
                    )}
                    <th scope="col" className="px-3 py-3">
                      {t("mockups.colOwners")}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {t("mockups.colStatus")}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {t("mockups.colReview")}
                    </th>
                    <th scope="col" className="px-3 py-3 text-center">
                      {t("mockups.colMaterials")}
                    </th>
                    <th scope="col" className="px-3 py-3">
                      {t("mockups.colDates")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      {t("mockups.colActions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                  {filtered.map((item) => {
                    const proj = projectMap.get(item.projectId);
                    const subSummary = summarizeMockupSubmittals(
                      item.materialIds,
                      item.materialSupplies,
                      item.customMaterials
                    );
                    const totalMatCount =
                      item.materialIds.length + item.customMaterials.length;
                    return (
                      <tr
                        key={item.id}
                        className="group bg-white transition-colors hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => openDetail(item)}
                              className="mt-0.5 shrink-0 rounded font-mono text-[11px] font-semibold text-[#1D4ED8] hover:underline dark:text-[#22D3EE] cursor-pointer"
                            >
                              {item.code}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openDetail(item)}
                                className="text-left font-semibold text-slate-900 hover:text-[#2563EB] dark:text-[#F8FAFC] dark:hover:text-[#22D3EE] cursor-pointer"
                              >
                                {item.name}
                              </button>
                              {item.location && (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                                  <MapPin
                                    className="h-3 w-3 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{item.location}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {!scopedProjectId && (
                          <td className="px-3 py-3.5">
                            {proj ? (
                              <Link
                                href={`/project?id=${proj.id}&tab=mockups`}
                                className="font-medium text-slate-700 hover:text-[#2563EB] hover:underline dark:text-slate-200 dark:hover:text-[#22D3EE]"
                              >
                                {proj.name}
                              </Link>
                            ) : (
                              "—"
                            )}
                          </td>
                        )}

                        <td className="px-3 py-3.5">
                          <div className="space-y-0.5">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {item.responsibleCompany || (
                                <MissingValue label="—" />
                              )}
                            </p>
                            {item.internalOwner && (
                              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                {t("mockups.internalOwnerShort")}:{" "}
                                {item.internalOwner}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <MockupStatusBadge status={item.status} />
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="space-y-1">
                            <MockupReviewBadge result={item.reviewResult} />
                            {item.reviewer && (
                              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                {item.reviewer}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <Badge variant="default" className="tabular-nums">
                              {totalMatCount}
                            </Badge>
                            {subSummary.total > 0 && (
                              <Badge
                                variant={
                                  subSummary.rejected > 0
                                    ? "danger"
                                    : subSummary.approved === subSummary.total
                                      ? "success"
                                      : "info"
                                }
                                title={t("mockups.submittalsSummaryTitle")}
                                className="text-[10px] tabular-nums"
                              >
                                {subSummary.approved}/{subSummary.total}{" "}
                                {t("mockups.submittalsShort")}
                              </Badge>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="space-y-0.5 text-[11px]">
                            <p className="tabular-nums text-slate-700 dark:text-slate-200">
                              <span className="text-slate-500 dark:text-[#94A3B8]">
                                {t("mockups.plannedShort")}:{" "}
                              </span>
                              {item.plannedDate
                                ? formatDateShort(item.plannedDate)
                                : "—"}
                            </p>
                            {(item.nextAction || item.nextActionDate) && (
                              <p className="max-w-[200px] truncate text-slate-600 dark:text-[#94A3B8]">
                                {item.nextAction || t("mockups.nextActionShort")}
                                {item.nextActionDate
                                  ? ` (${formatDateShort(item.nextActionDate)})`
                                  : ""}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openDetail(item)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              {t("mockups.viewBtn")}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditModal(item)}
                              title={t("mockups.editBtn")}
                              aria-label={`${t("mockups.editBtn")}: ${item.code}`}
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingMockup(item)}
                              title={t("mockups.deleteBtn")}
                              aria-label={`${t("mockups.deleteBtn")}: ${item.code}`}
                              className="hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
        </>
      )}

      {sharedDialogs}
    </div>
  );
}
