"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  FolderSearch,
  Layers,
  LayoutDashboard,
  MapPin,
  Scale,
  Settings2,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useMockups } from "@/lib/mockups-store";
import { useI18n } from "@/lib/i18n";
import { computeProjectAnalytics } from "@/lib/calculations";
import {
  MaterialCategory,
  ProjectStatus,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import {
  EmptyState,
  InlineBanner,
  LoadingState,
} from "@/components/ui/state-feedback";
import { ProjectDashboard } from "./project-dashboard";
import { MaterialCheckTable } from "./material-check-table";
import { VendorComparisonView } from "./vendor-comparison-view";
import { DeleteProjectDialog } from "./delete-project-dialog";
import { ProjectMockupWorkspace } from "@/components/mockups/project-mockup-workspace";
import { cn } from "@/lib/utils";

type ProjectTab = "overview" | "materials" | "vendors" | "mockups";
const PROJECT_TABS: ProjectTab[] = ["overview", "materials", "vendors", "mockups"];

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const { getProject, updateProject, isLoading, syncError, clearSyncError } =
    useAppStore();
  const { mockups, isLoaded: mockupsLoaded } = useMockups();
  const project = getProject(projectId);
  const idPrefix = useId();

  const rawTab = searchParams.get("tab");
  const activeTab: ProjectTab =
    rawTab === "materials" || rawTab === "vendors" || rawTab === "mockups"
      ? rawTab
      : "overview";

  const rawCategory = searchParams.get("category");
  const initialVendorCategory: MaterialCategory | "summary" | null =
    rawCategory === "summary"
      ? "summary"
      : rawCategory && rawCategory.trim().length > 0
        ? (rawCategory.trim() as MaterialCategory)
        : null;

  const setActiveTab = (
    tab: ProjectTab,
    options?: { openImport?: boolean; category?: MaterialCategory | "summary" }
  ) => {
    if (options?.openImport) {
      router.push(`/project/import?id=${projectId}`);
      return;
    }
    const catParam =
      tab === "vendors" && options?.category
        ? `&category=${encodeURIComponent(options.category)}`
        : "";
    router.replace(`/project?id=${projectId}&tab=${tab}${catParam}`);
  };

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const analytics = useMemo(
    () => (project ? computeProjectAnalytics(project) : null),
    [project]
  );

  const [editName, setEditName] = useState("");
  const [editRevision, setEditRevision] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editMatBudget, setEditMatBudget] = useState("");
  const [editEquipBudget, setEditEquipBudget] = useState("");
  const [editStatus, setEditStatus] = useState<ProjectStatus>("active");

  const openSettings = () => {
    if (!project) return;
    setEditName(project.name);
    setEditRevision(project.revision);
    setEditLocation(project.location ?? "");
    setEditMatBudget(String(project.materialBudget));
    setEditEquipBudget(String(project.equipmentFuelBudget));
    setEditStatus(project.status);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    updateProject(project.id, {
      name: editName.trim() || project.name,
      revision: editRevision.trim() || "MBT R1",
      location: editLocation.trim(),
      materialBudget: Math.max(0, Number(editMatBudget) || 0),
      equipmentFuelBudget: Math.max(0, Number(editEquipBudget) || 0),
      status: editStatus,
    });
    setSettingsOpen(false);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(PROJECT_TABS[(idx + 1) % PROJECT_TABS.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(
        PROJECT_TABS[(idx - 1 + PROJECT_TABS.length) % PROJECT_TABS.length]
      );
    }
  };

  if (isLoading) {
    return <LoadingState label={t("workspace.loading")} />;
  }

  if (!project || !analytics) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState
          icon={<FolderSearch className="h-5 w-5" aria-hidden="true" />}
          title={t("workspace.notFoundTitle")}
          description={t("workspace.notFoundDesc")}
          actions={
            <Link href="/">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {t("workspace.backToPortfolio")}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const tabs = [
    {
      key: "overview" as const,
      label: t("nav.overview"),
      icon: LayoutDashboard,
      badge: null,
    },
    {
      key: "materials" as const,
      label: t("nav.materialCheck"),
      icon: ClipboardCheck,
      badge: String(analytics.totalItems),
    },
    {
      key: "vendors" as const,
      label: t("nav.vendorComparison"),
      icon: Scale,
      badge:
        analytics.activeCategoriesCount > 0
          ? `${analytics.quotedCategoriesCount}/${analytics.activeCategoriesCount}`
          : String(project.vendors.length),
    },
    {
      key: "mockups" as const,
      label: t("nav.mockups"),
      icon: Layers,
      badge: mockupsLoaded
        ? String(mockups.filter((m) => m.projectId === project.id).length)
        : null,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Structured Project Header: Identity + Page Actions, then clean Project Navigation Bar */}
      <div className="space-y-3 border-b border-slate-200 dark:border-[#1F2937]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                {project.name}
              </h1>
              <Badge variant="default" className="font-mono text-[11px]">
                {project.revision}
              </Badge>
              <ProjectStatusBadge status={project.status} />
            </div>
            {project.location && (
              <p className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-[#94A3B8]">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{project.location}</span>
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={openSettings}>
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t("workspace.budgetBtn")}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setDeleteOpen(true)}
              title={t("deleteProject.tooltip")}
              aria-label={`${t("deleteProject.tooltip")}: ${project.name}`}
              className="text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:text-[#94A3B8] dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Project Section Tabs (underline style — distinct from global sidebar nav and page action buttons) */}
        <div
          role="tablist"
          aria-label={t("a11y.projectTabs")}
          className="-mb-px flex items-center gap-1 overflow-x-auto pb-0.5"
        >
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`project-tab-${tab.key}`}
                aria-selected={isSelected}
                aria-controls={`project-panel-${tab.key}`}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] cursor-pointer",
                  isSelected
                    ? "border-[#2563EB] font-semibold text-[#1D4ED8] dark:border-[#38BDF8] dark:text-[#F8FAFC]"
                    : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:border-slate-700 dark:hover:text-[#F8FAFC]"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isSelected ? "text-[#2563EB] dark:text-[#22D3EE]" : ""
                  )}
                />
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                      isSelected
                        ? "bg-blue-50 text-[#1D4ED8] dark:bg-[#3B82F6]/20 dark:text-[#22D3EE]"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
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

      {/* Tab Body */}
      <div
        role="tabpanel"
        id={`project-panel-${activeTab}`}
        aria-labelledby={`project-tab-${activeTab}`}
      >
        {activeTab === "overview" && (
          <ProjectDashboard
            project={project}
            analytics={analytics}
            onNavigateTab={(tab, options) => setActiveTab(tab, options)}
          />
        )}
        {activeTab === "materials" && <MaterialCheckTable project={project} />}
        {activeTab === "vendors" && (
          <VendorComparisonView
            project={project}
            analytics={analytics}
            initialCategory={initialVendorCategory}
          />
        )}
        {activeTab === "mockups" && <ProjectMockupWorkspace project={project} />}
      </div>

      {/* Project Budget / Settings Modal */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t("workspace.settingsTitle")}
        description={t("workspace.settingsDesc")}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor={`${idPrefix}-name`}
              className="text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {t("workspace.projectName")}
            </label>
            <Input
              id={`${idPrefix}-name`}
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-revision`}
                className="text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t("workspace.revisionMbt")}
              </label>
              <Input
                id={`${idPrefix}-revision`}
                value={editRevision}
                onChange={(e) => setEditRevision(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-location`}
                className="text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t("workspace.location")}
              </label>
              <Input
                id={`${idPrefix}-location`}
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-mat-budget`}
                className="text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t("newProject.materialBudgetLabel")}
              </label>
              <Input
                id={`${idPrefix}-mat-budget`}
                type="number"
                min="0"
                step="0.01"
                className="tabular-nums"
                value={editMatBudget}
                onChange={(e) => setEditMatBudget(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-equip-budget`}
                className="text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {t("newProject.equipBudgetLabel")}
              </label>
              <Input
                id={`${idPrefix}-equip-budget`}
                type="number"
                min="0"
                step="0.01"
                className="tabular-nums"
                value={editEquipBudget}
                onChange={(e) => setEditEquipBudget(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={`${idPrefix}-status`}
              className="text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {t("workspace.status")}
            </label>
            <select
              id={`${idPrefix}-status`}
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
              className="flex h-9 w-full rounded-lg border border-slate-300/90 bg-white px-3 text-sm text-slate-900 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus-visible:border-[#60A5FA]"
            >
              <option value="active">{t("status.active")}</option>
              <option value="review">{t("status.review")}</option>
              <option value="awarded">{t("status.awarded")}</option>
              <option value="archived">{t("status.archived")}</option>
            </select>
          </div>
          <div className="flex flex-col gap-3 rounded-lg border border-rose-200/90 bg-rose-50/70 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                {t("deleteProject.dangerZoneTitle")}
              </p>
              <p className="mt-0.5 text-[11px] text-rose-700 dark:text-rose-300/90">
                {t("deleteProject.dangerZoneDesc")}
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="shrink-0 self-start sm:self-auto"
              onClick={() => {
                setSettingsOpen(false);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t("deleteProject.btn")}
            </Button>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettingsOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="primary">
              {t("common.save")}
            </Button>
          </div>
        </form>
      </Dialog>

      <DeleteProjectDialog
        project={project}
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.replace("/")}
      />
    </div>
  );
}
