"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardCheck,
  LayoutDashboard,
  Scale,
  Settings2,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { computeProjectAnalytics } from "@/lib/calculations";
import { ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import { ProjectDashboard } from "./project-dashboard";
import { MaterialCheckTable } from "./material-check-table";
import { VendorComparisonView } from "./vendor-comparison-view";
import { cn } from "@/lib/utils";

type ProjectTab = "dashboard" | "materials" | "vendors";

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const { getProject, updateProject, isLoading } = useAppStore();
  const project = getProject(projectId);

  const [activeTab, setActiveTab] = useState<ProjectTab>("dashboard");
  const [settingsOpen, setSettingsOpen] = useState(false);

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
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        Carregando projeto...
      </div>
    );
  }

  if (!project || !analytics) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-base font-semibold text-slate-900">
          Projeto não encontrado
        </p>
        <p className="text-xs text-slate-500">
          O projeto pode ter sido removido ou o endereço está incorreto.
        </p>
        <Link href="/">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Portfólio
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Portfólio de Projetos
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {project.name}
            </h1>
            <Badge variant="default" className="font-mono text-xs">
              {project.revision}
            </Badge>
            <ProjectStatusBadge status={project.status} />
          </div>
          {project.location && (
            <p className="text-xs text-slate-500">{project.location}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openSettings}>
            <Settings2 className="h-4 w-4" />
            Editar Orçamento / Dados
          </Button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-2xs w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("dashboard")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "dashboard"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          )}
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          Dashboard
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("materials")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "materials"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          )}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          Material Check
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
              activeTab === "materials"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            )}
          >
            {analytics.totalItems}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("vendors")}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "vendors"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          )}
        >
          <Scale className="h-3.5 w-3.5" />
          Vendor Comparison
          <span
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
              activeTab === "vendors"
                ? "bg-white/20 text-white"
                : "bg-slate-100 text-slate-700"
            )}
          >
            {project.vendors.length}
          </span>
        </button>
      </div>

      {/* Tab Body */}
      {activeTab === "dashboard" && (
        <ProjectDashboard
          project={project}
          analytics={analytics}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      )}
      {activeTab === "materials" && <MaterialCheckTable project={project} />}
      {activeTab === "vendors" && (
        <VendorComparisonView project={project} analytics={analytics} />
      )}

      {/* Project Budget / Settings Modal */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Configurações & Orçamento do Projeto"
        description="Atualize revisão MBT, orçamentos de Material e Equipment/Fuel ou status do projeto."
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">
              Nome do Projeto
            </label>
            <Input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Revisão MBT
              </label>
              <Input
                value={editRevision}
                onChange={(e) => setEditRevision(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Localização
              </label>
              <Input
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">
                Material Budget (USD)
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
              <label className="text-xs font-medium text-slate-700">
                Equipment / Fuel Budget (USD)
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
            <label className="text-xs font-medium text-slate-700">Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
            >
              <option value="active">Em Andamento</option>
              <option value="review">Em Revisão</option>
              <option value="awarded">Fechado</option>
              <option value="archived">Arquivado</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSettingsOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary">
              Salvar Alterações
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
