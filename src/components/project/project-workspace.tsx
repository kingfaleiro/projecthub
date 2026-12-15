"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  LayoutDashboard,
  Scale,
  Settings2,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { computeProjectAnalytics } from "@/lib/calculations";
import { MATERIAL_CATEGORIES, MaterialCategory, ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import { ProjectDashboard } from "./project-dashboard";
import { MaterialCheckTable } from "./material-check-table";
import { VendorComparisonView } from "./vendor-comparison-view";
import { DeleteProjectDialog } from "./delete-project-dialog";
import { cn } from "@/lib/utils";

type ProjectTab = "overview" | "materials" | "vendors";

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const { getProject, updateProject, isLoading } = useAppStore();
  const project = getProject(projectId);

  const rawTab = searchParams.get("tab");
  const activeTab: ProjectTab =
    rawTab === "materials" || rawTab === "vendors" ? rawTab : "overview";

  const rawCategory = searchParams.get("category");
  const initialVendorCategory: MaterialCategory | "summary" | null =
    rawCategory === "summary"
      ? "summary"
      : rawCategory &&
          (MATERIAL_CATEGORIES as readonly string[]).includes(rawCategory)
        ? (rawCategory as MaterialCategory)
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

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500 dark:text-[#94A3B8]">
        {t("workspace.loading")}
      </div>
    );
  }

  if (!project || !analytics) {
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

  return (
    <div className="space-y-5">
      {/* Compact Executive Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 dark:border-[#1F2937] md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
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
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              {project.location}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[#1F2937] dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeTab === "overview"
                  ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
              )}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              {t("nav.overview")}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("materials")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeTab === "materials"
                  ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
              )}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {t("nav.materialCheck")}
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                  activeTab === "materials"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-[#1F2937] dark:text-slate-300"
                )}
              >
                {analytics.totalItems}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("vendors")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeTab === "vendors"
                  ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1F2937] dark:hover:text-[#F8FAFC]"
              )}
            >
              <Scale className="h-3.5 w-3.5" />
              {t("nav.vendorComparison")}
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                  activeTab === "vendors"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-[#1F2937] dark:text-slate-300"
                )}
              >
                {analytics.activeCategoriesCount > 0
                  ? `${analytics.quotedCategoriesCount}/${analytics.activeCategoriesCount}`
                  : project.vendors.length}
              </span>
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={openSettings}>
            <Settings2 className="h-3.5 w-3.5" />
            {t("workspace.budgetBtn")}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setDeleteOpen(true)}
            title={t("deleteProject.tooltip")}
            aria-label={t("deleteProject.tooltip")}
            className="text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:text-[#94A3B8] dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Tab Body */}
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

      {/* Project Budget / Settings Modal */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t("workspace.settingsTitle")}
        description={t("workspace.settingsDesc")}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("workspace.projectName")}
            </label>
            <Input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("workspace.revisionMbt")}
              </label>
              <Input
                value={editRevision}
                onChange={(e) => setEditRevision(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("workspace.location")}
              </label>
              <Input
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("newProject.materialBudgetLabel")}
              </label>
              <Input
                type="number"
                min="0"
                step="0.01"
                className="tabular-nums"
                value={editMatBudget}
                onChange={(e) => setEditMatBudget(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t("newProject.equipBudgetLabel")}
              </label>
              <Input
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
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("workspace.status")}
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC]"
            >
              <option value="active">{t("status.active")}</option>
              <option value="review">{t("status.review")}</option>
              <option value="awarded">{t("status.awarded")}</option>
              <option value="archived">{t("status.archived")}</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200/80 bg-rose-50/60 px-3.5 py-3 dark:border-rose-500/25 dark:bg-rose-500/10">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                {t("deleteProject.dangerZoneTitle")}
              </p>
              <p className="mt-0.5 text-[11px] text-rose-600/90 dark:text-rose-300/80">
                {t("deleteProject.dangerZoneDesc")}
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                setSettingsOpen(false);
                setDeleteOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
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
