"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Layers,
  Link2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import {
  MOCKUP_MATERIAL_SOURCES,
  MOCKUP_MATERIAL_STATUSES,
  MOCKUP_REVIEW_RESULTS,
  MOCKUP_STATUSES,
  MOCKUP_SUBMITTALS_STATUSES,
  MaterialItem,
  MockupItem,
  MockupMaterialSource,
  MockupMaterialStatus,
  MockupMaterialSupply,
  MockupReviewResult,
  MockupStatus,
  MockupSubmittalsStatus,
  Project,
} from "@/lib/types";
import { useMockups } from "@/lib/mockups-store";
import { useI18n } from "@/lib/i18n";
import { formatDateShort, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  InlineBanner,
  LoadingState,
  MissingValue,
} from "@/components/ui/state-feedback";
import { MaterialReferencePicker } from "./material-reference-picker";
import { MockupFormDialog } from "./mockup-form-dialog";
import {
  MockupReviewBadge,
  MockupStatusBadge,
  isSafeHttpUrl,
} from "./mockup-badges";
import { cn } from "@/lib/utils";

type MaterialQuickFilter = "all" | "order" | "office" | "ready";

const DEFAULT_SUPPLY: MockupMaterialSupply = {
  qty: null,
  source: "order",
  status: "pending",
};

const compactSelectClass =
  "h-8 w-full rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-slate-600";

function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function diffDaysIso(targetIso: string, todayIso: string): number {
  const [ty, tm, td] = targetIso.split("-").map(Number);
  const [ny, nm, nd] = todayIso.split("-").map(Number);
  if (!ty || !tm || !td || !ny || !nm || !nd) return 0;
  const targetMs = Date.UTC(ty, tm - 1, td);
  const todayMs = Date.UTC(ny, nm - 1, nd);
  return Math.round((targetMs - todayMs) / 86_400_000);
}

function submittalsBadgeVariant(status: MockupSubmittalsStatus) {
  switch (status) {
    case "approved":
      return "success" as const;
    case "in_review":
      return "info" as const;
    case "rejected":
      return "danger" as const;
    case "not_submitted":
      return "warning" as const;
  }
}

function materialStatusSelectTone(status: MockupMaterialStatus) {
  switch (status) {
    case "ready":
      return "border-emerald-300 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200";
    case "ordered":
      return "border-amber-300 bg-amber-50/70 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200";
    case "pending":
      return "border-slate-300/90 bg-white text-slate-800 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC]";
  }
}

interface QtyCellInputProps {
  value: number | null;
  unit: string;
  placeholder: string;
  ariaLabel: string;
  onCommit: (nextQty: number | null) => void;
}

function QtyCellInput({
  value,
  unit,
  placeholder,
  ariaLabel,
  onCommit,
}: QtyCellInputProps) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));

  useEffect(() => {
    setDraft(value === null ? "" : String(value));
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === "") {
      if (value !== null) onCommit(null);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraft(value === null ? "" : String(value));
      return;
    }
    if (parsed !== value) {
      onCommit(parsed);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <Input
        type="number"
        min="0"
        step="any"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            setDraft(value === null ? "" : String(value));
            e.currentTarget.blur();
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-8 w-24 px-2 text-right text-xs tabular-nums"
      />
      {unit && (
        <span className="shrink-0 font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
          {unit}
        </span>
      )}
    </div>
  );
}

export function ProjectMockupWorkspace({ project }: { project: Project }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const {
    mockups,
    isLoading,
    isLoaded,
    isSaving,
    error,
    clearError,
    ensureLoaded,
    createMockup,
    patchMockup,
    deleteMockup,
  } = useMockups();

  useEffect(() => {
    ensureLoaded();
  }, [ensureLoaded]);

  const projectMockups = useMemo(
    () => mockups.filter((m) => m.projectId === project.id),
    [mockups, project.id]
  );

  const paramMockupId = searchParams.get("mockup");
  const activeMockup: MockupItem | null = useMemo(() => {
    if (projectMockups.length === 0) return null;
    if (paramMockupId) {
      const match = projectMockups.find((m) => m.id === paramMockupId);
      if (match) return match;
    }
    return projectMockups[0];
  }, [projectMockups, paramMockupId]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<MockupItem | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDraftIds, setPickerDraftIds] = useState<string[]>([]);
  const [deletingTarget, setDeletingTarget] = useState<MockupItem | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [materialFilter, setMaterialFilter] =
    useState<MaterialQuickFilter>("all");

  useEffect(() => {
    setMaterialFilter("all");
  }, [activeMockup?.id]);

  const selectActiveMockup = (mockupId: string) => {
    router.replace(
      `/project?id=${project.id}&tab=mockups&mockup=${encodeURIComponent(mockupId)}`
    );
  };

  const handleQuickStart = async () => {
    const created = await createMockup(project.id, {
      name: `${t("mockups.projDefaultNamePrefix")} — ${project.name}`,
      location: project.location ?? "",
      internalOwner: "",
      responsibleCompany: "",
      materialIds: [],
      materialSupplies: {},
      scope: "",
      plannedDate: "",
      completedDate: "",
      submittalsStatus: "not_submitted",
      submittalsDate: "",
      reviewer: "",
      status: "planned",
      reviewResult: "pending",
      comments: "",
      evidenceLinks: [],
      nextAction: "",
      nextActionDate: "",
    });
    if (created) {
      selectActiveMockup(created.id);
    }
  };

  const openNewExtraModal = () => {
    setEditingTarget(null);
    setFormOpen(true);
  };

  const openEditModal = (item: MockupItem) => {
    setEditingTarget(item);
    setFormOpen(true);
  };

  const openMaterialPicker = () => {
    if (!activeMockup) return;
    setPickerDraftIds(activeMockup.materialIds);
    setPickerOpen(true);
  };

  const handleSavePickedMaterials = async () => {
    if (!activeMockup) return;
    const nextIds = Array.from(new Set(pickerDraftIds));
    const nextSupplies: Record<string, MockupMaterialSupply> = {};
    for (const id of nextIds) {
      nextSupplies[id] = activeMockup.materialSupplies[id] ?? {
        ...DEFAULT_SUPPLY,
      };
    }
    const ok = await patchMockup(project.id, activeMockup.id, {
      materialIds: nextIds,
      materialSupplies: nextSupplies,
    });
    if (ok) {
      setPickerOpen(false);
    }
  };

  const handleUpdateSupply = (
    materialId: string,
    patch: Partial<MockupMaterialSupply>
  ) => {
    if (!activeMockup) return;
    const current = activeMockup.materialSupplies[materialId] ?? DEFAULT_SUPPLY;
    void patchMockup(project.id, activeMockup.id, {
      materialSupplies: {
        ...activeMockup.materialSupplies,
        [materialId]: {
          ...current,
          ...patch,
        },
      },
    });
  };

  const handleUnlinkMaterial = (materialId: string) => {
    if (!activeMockup) return;
    const nextIds = activeMockup.materialIds.filter((id) => id !== materialId);
    const nextSupplies = { ...activeMockup.materialSupplies };
    delete nextSupplies[materialId];
    void patchMockup(project.id, activeMockup.id, {
      materialIds: nextIds,
      materialSupplies: nextSupplies,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    const targetId = deletingTarget.id;
    const ok = await deleteMockup(project.id, targetId);
    if (ok) {
      setDeletingTarget(null);
      if (paramMockupId === targetId) {
        router.replace(`/project?id=${project.id}&tab=mockups`);
      }
    }
  };

  const resolvedMaterials = useMemo(() => {
    if (!activeMockup) {
      return {
        linked: [] as { item: MaterialItem; supply: MockupMaterialSupply }[],
        missingIds: [] as string[],
      };
    }
    const byId = new Map<string, MaterialItem>(
      project.materials.map((m) => [m.id, m])
    );
    const linked: { item: MaterialItem; supply: MockupMaterialSupply }[] = [];
    const missingIds: string[] = [];
    for (const id of activeMockup.materialIds) {
      const found = byId.get(id);
      if (found) {
        linked.push({
          item: found,
          supply: activeMockup.materialSupplies[id] ?? DEFAULT_SUPPLY,
        });
      } else {
        missingIds.push(id);
      }
    }
    return { linked, missingIds };
  }, [activeMockup, project.materials]);

  const supplyStats = useMemo(() => {
    let ready = 0;
    let ordered = 0;
    let pending = 0;
    let inOffice = 0;
    let toOrder = 0;
    for (const { supply } of resolvedMaterials.linked) {
      if (supply.status === "ready") ready += 1;
      else if (supply.status === "ordered") ordered += 1;
      else pending += 1;

      if (supply.source === "office") inOffice += 1;
      if (supply.source === "order") toOrder += 1;
    }
    return {
      total: resolvedMaterials.linked.length,
      ready,
      ordered,
      pending,
      inOffice,
      toOrder,
    };
  }, [resolvedMaterials.linked]);

  const filteredMaterials = useMemo(() => {
    if (materialFilter === "all") return resolvedMaterials.linked;
    return resolvedMaterials.linked.filter(({ supply }) => {
      if (materialFilter === "order") return supply.source === "order";
      if (materialFilter === "office") return supply.source === "office";
      return supply.status === "ready";
    });
  }, [resolvedMaterials.linked, materialFilter]);

  const todayIso = getLocalTodayIso();

  const plannedDateInfo = useMemo(() => {
    if (!activeMockup?.plannedDate) return null;
    const diff = diffDaysIso(activeMockup.plannedDate, todayIso);
    if (diff === 0) {
      return { label: t("mockups.projDateToday"), variant: "cobalt" as const };
    }
    if (diff > 0) {
      return {
        label: t("mockups.projDateInDays").replace("{n}", String(diff)),
        variant: "info" as const,
      };
    }
    const isFinished =
      activeMockup.status === "approved" ||
      activeMockup.status === "cancelled" ||
      Boolean(activeMockup.completedDate);
    return {
      label: t("mockups.projDateDaysAgo").replace("{n}", String(Math.abs(diff))),
      variant: isFinished ? ("default" as const) : ("danger" as const),
    };
  }, [activeMockup, todayIso, t]);

  const isNextActionOverdue = Boolean(
    activeMockup?.nextActionDate &&
      activeMockup.nextActionDate < todayIso &&
      activeMockup.status !== "approved" &&
      activeMockup.status !== "cancelled"
  );

  if (isLoading || !isLoaded) {
    return <LoadingState label={t("mockups.loading")} />;
  }

  const sharedModals = (
    <>
      <MockupFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        mockup={editingTarget}
        projects={[project]}
        defaultProjectId={project.id}
        lockedProjectId={project.id}
        onSaved={(saved) => selectActiveMockup(saved.id)}
      />

      <Dialog
        open={Boolean(deletingTarget)}
        onClose={() => setDeletingTarget(null)}
        title={t("mockups.deleteTitle")}
        description={t("mockups.deleteDesc")}
        maxWidthClassName="max-w-md"
      >
        {deletingTarget && (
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
                {deletingTarget.code}
              </strong>{" "}
              —{" "}
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {deletingTarget.name}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingTarget(null)}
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

  // Empty state: project has no mockup yet (1-click start)
  if (!activeMockup) {
    return (
      <div className="space-y-4">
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

        <EmptyState
          icon={<Layers className="h-5 w-5" aria-hidden="true" />}
          title={t("mockups.projEmptyTitle")}
          description={t("mockups.projEmptyDesc")}
          actions={
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={isSaving}
                onClick={handleQuickStart}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.projStartBtn")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openNewExtraModal}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.projStartCustomBtn")}
              </Button>
            </>
          }
        />

        {sharedModals}
      </div>
    );
  }

  return (
    <div className="space-y-4">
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

      {/* Compact Top Bar: Active Mockup Identity + Discreet Multi-Mockup Option */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cobalt" className="font-mono text-xs font-semibold">
              {activeMockup.code}
            </Badge>
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
              {activeMockup.name}
            </h2>
          </div>
          {activeMockup.location && (
            <p className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-[#94A3B8]">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{activeMockup.location}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={openNewExtraModal}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.projAddExtraBtn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openEditModal(activeMockup)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.editBtn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setDeletingTarget(activeMockup)}
            title={t("mockups.deleteBtn")}
            aria-label={`${t("mockups.deleteBtn")}: ${activeMockup.code}`}
            className="text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:text-[#94A3B8] dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Multi-mockup switcher: rendered ONLY when a project actually has 2+ mockups */}
      {projectMockups.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-1.5 dark:border-[#1F2937] dark:bg-[#0B111E]">
          {projectMockups.map((item) => {
            const isSelected = item.id === activeMockup.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectActiveMockup(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  isSelected
                    ? "bg-white font-semibold text-[#1D4ED8] shadow-xs ring-1 ring-slate-200 dark:bg-[#3B82F6]/20 dark:text-[#F8FAFC] dark:ring-[#3B82F6]/40"
                    : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
                )}
              >
                <span className="font-mono text-[11px]">{item.code}</span>
                <span className="max-w-[180px] truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Submittals Readiness Alert Gate (soft warning — does not lock editing) */}
      {activeMockup.submittalsStatus !== "approved" && (
        <InlineBanner
          tone={activeMockup.submittalsStatus === "rejected" ? "error" : "warning"}
          title={
            activeMockup.submittalsStatus === "rejected"
              ? t("mockups.submittalsRejectedTitle")
              : t("mockups.submittalsBlockedTitle")
          }
        >
          {activeMockup.submittalsStatus === "rejected"
            ? t("mockups.submittalsRejectedDesc")
            : t("mockups.submittalsBlockedDesc")}
        </InlineBanner>
      )}

      {/* Readiness Strip: Submittals, Mockup Date, Status & Review, Materials Readiness */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Submittals Gate */}
        <Card
          className={cn(
            activeMockup.submittalsStatus === "approved"
              ? "border-emerald-200/90 bg-emerald-50/25 dark:border-emerald-500/30 dark:bg-emerald-500/10"
              : activeMockup.submittalsStatus === "rejected"
                ? "border-rose-200/90 bg-rose-50/25 dark:border-rose-500/30 dark:bg-rose-500/10"
                : "border-amber-200/90 bg-amber-50/25 dark:border-amber-500/30 dark:bg-amber-500/10"
          )}
        >
          <CardContent className="space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.submittalsLabel")}
              </span>
              <Badge variant={submittalsBadgeVariant(activeMockup.submittalsStatus)}>
                {t(`mockups.submittals.${activeMockup.submittalsStatus}`)}
              </Badge>
            </div>
            <select
              value={activeMockup.submittalsStatus}
              onChange={(e) =>
                void patchMockup(project.id, activeMockup.id, {
                  submittalsStatus: e.target.value as MockupSubmittalsStatus,
                })
              }
              aria-label={t("mockups.submittalsLabel")}
              className={compactSelectClass}
            >
              {MOCKUP_SUBMITTALS_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`mockups.submittals.${st}`)}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {t("mockups.submittalsDateLabel")}:
              </span>
              <Input
                type="date"
                value={activeMockup.submittalsDate}
                onChange={(e) =>
                  void patchMockup(project.id, activeMockup.id, {
                    submittalsDate: e.target.value,
                  })
                }
                aria-label={t("mockups.submittalsDateLabel")}
                className="h-7 px-2 text-[11px] tabular-nums"
              />
            </div>
          </CardContent>
        </Card>

        {/* 2. Mockup Date */}
        <Card>
          <CardContent className="space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.projDateTitle")}
              </span>
              {plannedDateInfo ? (
                <Badge variant={plannedDateInfo.variant} className="tabular-nums">
                  {plannedDateInfo.label}
                </Badge>
              ) : (
                <Badge variant="default">{t("mockups.projDateNotSet")}</Badge>
              )}
            </div>
            <Input
              type="date"
              value={activeMockup.plannedDate}
              onChange={(e) =>
                void patchMockup(project.id, activeMockup.id, {
                  plannedDate: e.target.value,
                })
              }
              aria-label={t("mockups.fieldPlannedDate")}
              className="h-8 text-xs tabular-nums"
            />
            <p className="text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums">
              {t("mockups.completedShort")}:{" "}
              <strong className="font-medium text-slate-800 dark:text-slate-200">
                {activeMockup.completedDate
                  ? formatDateShort(activeMockup.completedDate)
                  : t("mockups.notInformed")}
              </strong>
            </p>
          </CardContent>
        </Card>

        {/* 3. Operational Status & Review Result (independent fields) */}
        <Card>
          <CardContent className="space-y-2 p-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                  {t("mockups.operationalLabel")}
                </span>
                <MockupStatusBadge status={activeMockup.status} />
              </div>
              <select
                value={activeMockup.status}
                onChange={(e) =>
                  void patchMockup(project.id, activeMockup.id, {
                    status: e.target.value as MockupStatus,
                  })
                }
                aria-label={t("mockups.fieldStatus")}
                className={compactSelectClass}
              >
                {MOCKUP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`mockups.status.${st}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                  {t("mockups.reviewLabel")}
                </span>
                <MockupReviewBadge result={activeMockup.reviewResult} />
              </div>
              <select
                value={activeMockup.reviewResult}
                onChange={(e) =>
                  void patchMockup(project.id, activeMockup.id, {
                    reviewResult: e.target.value as MockupReviewResult,
                  })
                }
                aria-label={t("mockups.fieldReviewResult")}
                className={compactSelectClass}
              >
                {MOCKUP_REVIEW_RESULTS.map((rr) => (
                  <option key={rr} value={rr}>
                    {t(`mockups.review.${rr}`)}
                  </option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* 4. Materials Readiness Summary */}
        <Card>
          <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#94A3B8]">
                <Package className="h-3.5 w-3.5" aria-hidden="true" />
                {t("mockups.projReadinessTitle")}
              </span>
              {activeMockup.submittalsStatus === "approved" && (
                <CheckCircle2
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                  aria-label={t("mockups.submittalsReadyHint")}
                />
              )}
            </div>
            {supplyStats.total === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                {t("mockups.projReadinessEmpty")}
              </p>
            ) : (
              <>
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                    {supplyStats.ready}/{supplyStats.total}
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
                    {t("mockups.projReadinessReadyOf")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  <Badge variant="default" className="tabular-nums">
                    {supplyStats.inOffice} {t("mockups.source.office")}
                  </Badge>
                  <Badge variant="warning" className="tabular-nums">
                    {supplyStats.ordered} {t("mockups.matStatus.ordered")}
                  </Badge>
                  {supplyStats.pending > 0 && (
                    <Badge variant="cobalt" className="tabular-nums">
                      {supplyStats.pending} {t("mockups.matStatus.pending")}
                    </Badge>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Primary Card: Mockup Materials List (interactive, linked by ID only) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#1F2937]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{t("mockups.projMaterialsTitle")}</CardTitle>
              <Badge variant="default" className="tabular-nums">
                {activeMockup.materialIds.length}
              </Badge>
            </div>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
              {t("mockups.projMaterialsSubtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/project?id=${project.id}&tab=materials`}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 dark:text-[#22D3EE] dark:hover:bg-[#3B82F6]/15"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("mockups.openMaterialsBtn")}</span>
            </Link>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={openMaterialPicker}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t("mockups.projSelectMaterialsBtn")}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-4">
          {resolvedMaterials.missingIds.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
              {resolvedMaterials.missingIds.map((missingId) => (
                <div
                  key={missingId}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{t("mockups.missingMaterialLabel")}</span>
                    <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[10px] dark:bg-[#090D16]/70">
                      {missingId}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUnlinkMaterial(missingId)}
                    className="font-medium underline hover:opacity-80 cursor-pointer"
                  >
                    {t("mockups.pickerUnlinkMissing")}
                  </button>
                </div>
              ))}
            </div>
          )}

          {resolvedMaterials.linked.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  {
                    key: "all",
                    label: `${t("mockups.projFilterAll")} (${supplyStats.total})`,
                  },
                  {
                    key: "order",
                    label: `${t("mockups.projFilterToOrder")} (${supplyStats.toOrder})`,
                  },
                  {
                    key: "office",
                    label: `${t("mockups.projFilterOffice")} (${supplyStats.inOffice})`,
                  },
                  {
                    key: "ready",
                    label: `${t("mockups.projFilterReady")} (${supplyStats.ready})`,
                  },
                ] as const
              ).map((pill) => {
                const active = materialFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMaterialFilter(pill.key)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-[#2563EB] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    )}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          )}

          {resolvedMaterials.linked.length === 0 ? (
            <EmptyState
              compact
              icon={<Package className="h-5 w-5" aria-hidden="true" />}
              title={t("mockups.projMaterialsEmptyTitle")}
              description={t("mockups.projMaterialsEmptyDesc")}
              actions={
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openMaterialPicker}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("mockups.projSelectMaterialsBtn")}
                </Button>
              }
            />
          ) : filteredMaterials.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-[#1F2937] dark:text-[#94A3B8]">
              {t("mockups.pickerNoMatches")}
            </div>
          ) : (
            <>
              {/* Mobile stacked cards */}
              <div className="grid grid-cols-1 gap-2.5 md:hidden">
                {filteredMaterials.map(({ item, supply }) => (
                  <div
                    key={item.id}
                    className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-[#1F2937] dark:bg-[#090D16]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {item.material || "—"}
                          </span>
                          <Badge variant="default" className="text-[10px]">
                            {item.category}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                          {item.finish ? `${item.finish} • ` : ""}
                          <span className="tabular-nums">
                            {t("mockups.projProjectQtyRef")}{" "}
                            {formatNumber(item.finalQty)} {item.unit}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUnlinkMaterial(item.id)}
                        aria-label={`${t("mockups.projUnlinkAria")}: ${item.material}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                          {t("mockups.projColMockupQty")}
                        </span>
                        <QtyCellInput
                          value={supply.qty}
                          unit={item.unit}
                          placeholder={t("mockups.projQtyPlaceholder")}
                          ariaLabel={`${t("mockups.projColMockupQty")}: ${item.material}`}
                          onCommit={(qty) =>
                            handleUpdateSupply(item.id, { qty })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                          {t("mockups.projColSource")}
                        </span>
                        <select
                          value={supply.source}
                          onChange={(e) =>
                            handleUpdateSupply(item.id, {
                              source: e.target.value as MockupMaterialSource,
                            })
                          }
                          aria-label={`${t("mockups.projColSource")}: ${item.material}`}
                          className={compactSelectClass}
                        >
                          {MOCKUP_MATERIAL_SOURCES.map((src) => (
                            <option key={src} value={src}>
                              {t(`mockups.source.${src}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                          {t("mockups.projColMatStatus")}
                        </span>
                        <select
                          value={supply.status}
                          onChange={(e) =>
                            handleUpdateSupply(item.id, {
                              status: e.target.value as MockupMaterialStatus,
                            })
                          }
                          aria-label={`${t("mockups.projColMatStatus")}: ${item.material}`}
                          className={cn(
                            compactSelectClass,
                            materialStatusSelectTone(supply.status)
                          )}
                        >
                          {MOCKUP_MATERIAL_STATUSES.map((ms) => (
                            <option key={ms} value={ms}>
                              {t(`mockups.matStatus.${ms}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block dark:border-[#1F2937]">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                      <th scope="col" className="px-3.5 py-2.5">
                        Material
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Category
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        {t("mockups.projColMockupQty")}
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        {t("mockups.projColSource")}
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        {t("mockups.projColMatStatus")}
                      </th>
                      <th scope="col" className="w-10 px-2 py-2.5 text-right">
                        <span className="sr-only">{t("mockups.colActions")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                    {filteredMaterials.map(({ item, supply }) => (
                      <tr
                        key={item.id}
                        className="bg-white transition-colors hover:bg-slate-50/90 dark:bg-[#111827] dark:hover:bg-[#182234]"
                      >
                        <td className="px-3.5 py-2.5">
                          <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                            {item.material || "—"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            {item.finish ? `${item.finish} • ` : ""}
                            <span className="tabular-nums">
                              {t("mockups.projProjectQtyRef")}{" "}
                              {formatNumber(item.finalQty)} {item.unit}
                            </span>
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="default" className="text-[10px]">
                            {item.category}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <QtyCellInput
                            value={supply.qty}
                            unit={item.unit}
                            placeholder={t("mockups.projQtyPlaceholder")}
                            ariaLabel={`${t("mockups.projColMockupQty")}: ${item.material}`}
                            onCommit={(qty) =>
                              handleUpdateSupply(item.id, { qty })
                            }
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={supply.source}
                            onChange={(e) =>
                              handleUpdateSupply(item.id, {
                                source: e.target.value as MockupMaterialSource,
                              })
                            }
                            aria-label={`${t("mockups.projColSource")}: ${item.material}`}
                            className={cn(compactSelectClass, "w-40")}
                          >
                            {MOCKUP_MATERIAL_SOURCES.map((src) => (
                              <option key={src} value={src}>
                                {t(`mockups.source.${src}`)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={supply.status}
                            onChange={(e) =>
                              handleUpdateSupply(item.id, {
                                status: e.target.value as MockupMaterialStatus,
                              })
                            }
                            aria-label={`${t("mockups.projColMatStatus")}: ${item.material}`}
                            className={cn(
                              compactSelectClass,
                              "w-32",
                              materialStatusSelectTone(supply.status)
                            )}
                          >
                            {MOCKUP_MATERIAL_STATUSES.map((ms) => (
                              <option key={ms} value={ms}>
                                {t(`mockups.matStatus.${ms}`)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleUnlinkMaterial(item.id)}
                            title={t("mockups.projUnlinkAria")}
                            aria-label={`${t("mockups.projUnlinkAria")}: ${item.material}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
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

      {/* Secondary Collapsible Card: Complementary Details, Review, Evidence, Next Action */}
      <Card>
        <button
          type="button"
          aria-expanded={detailsExpanded}
          onClick={() => setDetailsExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/70 dark:hover:bg-[#182234]/60 cursor-pointer"
        >
          <div className="min-w-0 space-y-1">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {t("mockups.projDetailsTitle")}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-[#94A3B8]">
              {activeMockup.nextAction && (
                <span className="inline-flex items-center gap-1">
                  <strong className="font-medium text-slate-800 dark:text-slate-200">
                    {t("mockups.nextActionShort")}:
                  </strong>
                  <span>{activeMockup.nextAction}</span>
                  {activeMockup.nextActionDate && (
                    <span className="tabular-nums">
                      ({formatDateShort(activeMockup.nextActionDate)})
                    </span>
                  )}
                  {isNextActionOverdue && (
                    <Badge variant="danger" className="text-[10px]">
                      {t("mockups.overdueBadge")}
                    </Badge>
                  )}
                </span>
              )}
              {activeMockup.reviewer && (
                <span>
                  {t("mockups.reviewerShort")}: {activeMockup.reviewer}
                </span>
              )}
              {activeMockup.responsibleCompany && (
                <span>
                  {t("mockups.companyShort")}: {activeMockup.responsibleCompany}
                </span>
              )}
              {activeMockup.evidenceLinks.length > 0 && (
                <span className="tabular-nums">
                  {activeMockup.evidenceLinks.length}{" "}
                  {t("mockups.secEvidence").toLowerCase()}
                </span>
              )}
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#22D3EE]">
            <span className="hidden sm:inline">
              {detailsExpanded
                ? t("mockups.projMoreDetailsHide")
                : t("mockups.projMoreDetailsShow")}
            </span>
            {detailsExpanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {detailsExpanded && (
          <CardContent className="space-y-4 border-t border-slate-100 pt-4 text-xs dark:border-[#1F2937]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-0.5">
                <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  <User className="h-3 w-3" aria-hidden="true" />
                  {t("mockups.fieldInternalOwner")}
                </p>
                <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                  {activeMockup.internalOwner || (
                    <MissingValue label={t("mockups.notInformed")} />
                  )}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  <Building2 className="h-3 w-3" aria-hidden="true" />
                  {t("mockups.fieldCompany")}
                </p>
                <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                  {activeMockup.responsibleCompany || (
                    <MissingValue label={t("mockups.notInformed")} />
                  )}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  <UserCheck className="h-3 w-3" aria-hidden="true" />
                  {t("mockups.fieldReviewer")}
                </p>
                <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                  {activeMockup.reviewer || (
                    <MissingValue label={t("mockups.notInformed")} />
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 md:grid-cols-2 dark:border-[#1F2937]">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.fieldScope")}
                </p>
                {activeMockup.scope ? (
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                    {activeMockup.scope}
                  </p>
                ) : (
                  <MissingValue label={t("mockups.noScope")} />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.fieldComments")}
                </p>
                {activeMockup.comments ? (
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                    {activeMockup.comments}
                  </p>
                ) : (
                  <MissingValue label={t("mockups.noComments")} />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 md:grid-cols-2 dark:border-[#1F2937]">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.fieldNextAction")}
                </p>
                {activeMockup.nextAction ? (
                  <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {activeMockup.nextAction}
                    {activeMockup.nextActionDate
                      ? ` (${formatDateShort(activeMockup.nextActionDate)})`
                      : ""}
                  </p>
                ) : (
                  <MissingValue label={t("mockups.noNextAction")} />
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.secEvidence")}
                </p>
                {activeMockup.evidenceLinks.length === 0 ? (
                  <MissingValue label={t("mockups.noEvidence")} />
                ) : (
                  <ul className="space-y-1">
                    {activeMockup.evidenceLinks.map((ev) =>
                      isSafeHttpUrl(ev.url) ? (
                        <li key={ev.id}>
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
                          >
                            <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{ev.label || ev.url}</span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0 opacity-75"
                              aria-hidden="true"
                            />
                          </a>
                        </li>
                      ) : null
                    )}
                  </ul>
                )}
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Material Reference Picker Dialog */}
      <Dialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t("mockups.projSelectMaterialsTitle")}
        description={t("mockups.projSelectMaterialsDesc")}
        maxWidthClassName="max-w-2xl"
      >
        <div className="space-y-4">
          <MaterialReferencePicker
            key={project.id}
            projectId={project.id}
            materials={project.materials}
            selectedIds={pickerDraftIds}
            onChange={setPickerDraftIds}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={isSaving}
              onClick={handleSavePickedMaterials}
            >
              {isSaving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </div>
      </Dialog>

      {sharedModals}
    </div>
  );
}
