"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  List,
  Plus,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { computeProjectAnalytics } from "@/lib/calculations";
import { formatCurrency, formatPercent } from "@/lib/format";
import { ProjectStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProjectStatusBadge } from "@/components/ui/status-badges";
import { ProjectHealthBar } from "@/components/ui/project-health-bar";
import { NewProjectModal } from "./new-project-modal";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | ProjectStatus | "over_budget";

export function PortfolioView() {
  const {
    projects,
    isLoading,
    isDemoMode,
    syncError,
    seedDemoProjectsToFirestore,
  } = useAppStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [isNewOpen, setIsNewOpen] = useState(false);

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
    let totalAlerts = 0;
    let overBudgetCount = 0;

    for (const { analytics } of enrichedProjects) {
      totalMaterialBudget += analytics.materialBudget;
      totalEquipmentBudget += analytics.equipmentFuelBudget;
      totalAlerts += analytics.alertsCount;

      if (analytics.lowestCompleteQuote) {
        projectsWithCompleteQuote += 1;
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
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Carregando portfólio de projetos...
      </div>
    );
  }

  const isPortfolioBalancePositive =
    portfolioTotals.balance !== null && portfolioTotals.balance >= 0;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-teal-400">
            Visão Consolidada
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Portfólio de Projetos
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Controle financeiro consolidado de orçamentos MBT, saúde de
            conferência e melhores cotações completas.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setIsNewOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Novo Projeto
        </Button>
      </div>

      {syncError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <strong>Aviso Firestore:</strong> {syncError}
        </div>
      )}

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-slate-400">
                Orçamento Total
              </span>
              <Wallet className="h-4 w-4 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(portfolioTotals.totalBudget)}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Mat: {formatCurrency(portfolioTotals.totalMaterialBudget)} • Equip:{" "}
              {formatCurrency(portfolioTotals.totalEquipmentBudget)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-slate-400">
                Total Comprometido
              </span>
              <DollarSign className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {portfolioTotals.projectsWithCompleteQuote > 0
                ? formatCurrency(portfolioTotals.totalCommitted)
                : "—"}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Menor cotação completa em{" "}
              <strong className="font-semibold text-slate-700 dark:text-slate-200">
                {portfolioTotals.projectsWithCompleteQuote} de {projects.length}
              </strong>{" "}
              projetos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-slate-400">
                Saldo vs. Orçamento
              </span>
              {portfolioTotals.balance !== null && !isPortfolioBalancePositive ? (
                <TrendingDown className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              ) : (
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div
              className={cn(
                "mt-2 text-3xl font-bold tracking-tight tabular-nums",
                portfolioTotals.balance === null
                  ? "text-slate-400 dark:text-slate-500"
                  : isPortfolioBalancePositive
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
              )}
            >
              {portfolioTotals.balance !== null
                ? `${portfolioTotals.balance > 0 ? "+" : ""}${formatCurrency(portfolioTotals.balance)}`
                : "—"}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {portfolioTotals.balancePercent !== null ? (
                <>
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
                      ? "abaixo do budget"
                      : "acima do budget"}
                  </strong>{" "}
                  nos projetos cotados
                </>
              ) : (
                "Aguardando cotações completas"
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="uppercase text-xs font-medium tracking-wider text-slate-500 dark:text-slate-400">
                Alertas Pendentes
              </span>
              {portfolioTotals.totalAlerts > 0 ? (
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {portfolioTotals.totalAlerts}
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Itens em revisão/pendentes •{" "}
              <strong
                className={cn(
                  "font-semibold",
                  portfolioTotals.overBudgetCount > 0
                    ? "text-rose-700 dark:text-rose-400"
                    : "text-emerald-700 dark:text-emerald-400"
                )}
              >
                {portfolioTotals.overBudgetCount} projeto(s) em déficit
              </strong>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/90 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { key: "all", label: `Todos (${projects.length})` },
              { key: "active", label: "Em Andamento" },
              { key: "review", label: "Em Revisão" },
              { key: "awarded", label: "Fechado" },
              { key: "over_budget", label: "Em Déficit" },
              { key: "archived", label: "Arquivado" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                statusFilter === tab.key
                  ? "bg-[#0F766E] text-white dark:bg-teal-600"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar projeto ou revisão..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Visualização em tabela"
              className={cn(
                "rounded-md p-1.5 transition-colors cursor-pointer",
                viewMode === "table"
                  ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Visualização em cards"
              className={cn(
                "rounded-md p-1.5 transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Table / Grid / Clean Empty State */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-500">
              <FolderPlus className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {projects.length === 0
                ? "Nenhum projeto cadastrado ainda"
                : "Nenhum projeto encontrado com os filtros atuais"}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {projects.length === 0
                ? "Crie seu primeiro projeto de construção para importar a planilha MBT e comparar cotações de fornecedores."
                : "Limpe a busca ou altere o filtro de status para visualizar outros projetos."}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsNewOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Projeto
              </Button>
              {!isDemoMode && projects.length === 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => seedDemoProjectsToFirestore()}
                >
                  Carregar 3 Projetos de Exemplo no Firestore
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : viewMode === "table" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-3">Projeto</th>
                  <th className="px-3 py-3">Revisão</th>
                  <th className="px-3 py-3 text-right">Material Budget</th>
                  <th className="px-3 py-3 text-right">Equip. / Fuel</th>
                  <th className="px-3 py-3">Saúde do Material Check</th>
                  <th className="px-3 py-3 text-right">Melhor Cotação</th>
                  <th className="px-3 py-3 text-right">Saldo ($ / %)</th>
                  <th className="px-4 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map(({ project, analytics }) => {
                  const isPositive =
                    analytics.balanceVsBudget !== null &&
                    analytics.balanceVsBudget >= 0;

                  return (
                    <tr
                      key={project.id}
                      className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/project?id=${project.id}&tab=overview`}
                          className="text-sm font-semibold text-slate-900 hover:text-[#0F766E] dark:text-slate-100 dark:hover:text-teal-400"
                        >
                          {project.name}
                        </Link>
                        <div className="mt-1 flex items-center gap-2">
                          <ProjectStatusBadge status={project.status} />
                          {project.location && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {project.location}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <Badge variant="default" className="font-mono text-[11px]">
                          {project.revision}
                        </Badge>
                      </td>

                      <td className="px-3 py-3.5 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {formatCurrency(analytics.materialBudget)}
                      </td>

                      <td className="px-3 py-3.5 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {formatCurrency(analytics.equipmentFuelBudget)}
                      </td>

                      <td className="px-3 py-3.5">
                        {analytics.totalItems === 0 ? (
                          <Link
                            href={`/project?id=${project.id}&tab=materials&import=1`}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:underline dark:text-teal-400"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Importar planilha MBT →
                          </Link>
                        ) : (
                          <div className="w-48 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="font-medium text-slate-700 dark:text-slate-200">
                                {analytics.itemsWithBothQty}/{analytics.totalItems}{" "}
                                conferidos
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {analytics.itemsWithBothQtyPercent}%
                              </span>
                            </div>
                            <ProjectHealthBar analytics={analytics} size="sm" />
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-right tabular-nums">
                        {analytics.lowestCompleteQuote ? (
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatCurrency(
                                analytics.lowestCompleteQuote.totalQuote
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {analytics.lowestCompleteQuote.name} (
                              {analytics.completeVendors.length} completa
                              {analytics.completeVendors.length > 1 ? "s" : ""})
                            </div>
                          </div>
                        ) : (
                          <Link
                            href={`/project?id=${project.id}&tab=vendors`}
                            className="text-[11px] font-medium text-[#0F766E] hover:underline dark:text-teal-400"
                          >
                            Adicionar cotações →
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
                                  ? "text-emerald-600 dark:text-emerald-400/90"
                                  : "text-rose-600 dark:text-rose-400/90"
                              )}
                            >
                              {formatPercent(analytics.balanceVsBudgetPercent)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            —
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <Link href={`/project?id=${project.id}&tab=overview`}>
                          <Button variant="outline" size="sm">
                            Abrir
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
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
          {filtered.map(({ project, analytics }) => {
            const isPositive =
              analytics.balanceVsBudget !== null &&
              analytics.balanceVsBudget >= 0;

            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700"
              >
                <CardContent className="p-5 space-y-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="font-mono text-[10px]">
                        {project.revision}
                      </Badge>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    <Link
                      href={`/project?id=${project.id}&tab=overview`}
                      className="mt-2 block text-sm font-semibold text-slate-900 hover:text-[#0F766E] dark:text-slate-100 dark:hover:text-teal-400"
                    >
                      {project.name}
                    </Link>
                    {project.location && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {project.location}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60 tabular-nums">
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Material Budget
                      </span>
                      <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(analytics.materialBudget)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Equip. / Fuel
                      </span>
                      <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(analytics.equipmentFuelBudget)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Melhor Cotação
                      </span>
                      <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {analytics.lowestCompleteQuote
                          ? formatCurrency(analytics.lowestCompleteQuote.totalQuote)
                          : "Aguardando"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Saldo ($ / %)
                      </span>
                      <p
                        className={cn(
                          "mt-0.5 font-semibold",
                          analytics.balanceVsBudget === null
                            ? "text-slate-400 dark:text-slate-500"
                            : isPositive
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                        )}
                      >
                        {analytics.balanceVsBudget !== null
                          ? `${analytics.balanceVsBudget > 0 ? "+" : ""}${formatCurrency(analytics.balanceVsBudget)} (${formatPercent(analytics.balanceVsBudgetPercent)})`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Segmented Project Health Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-slate-600 dark:text-slate-400">
                        Saúde: {analytics.itemsWithBothQty}/{analytics.totalItems}{" "}
                        com ambas qty
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {analytics.itemsWithBothQtyPercent}%
                      </span>
                    </div>
                    <ProjectHealthBar analytics={analytics} size="sm" />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {analytics.alertsCount > 0
                        ? `${analytics.alertsCount} alerta(s) pendente(s)`
                        : "Sem alertas pendentes"}
                    </span>
                    <Link href={`/project?id=${project.id}&tab=overview`}>
                      <Button variant="outline" size="sm">
                        Abrir
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <NewProjectModal open={isNewOpen} onClose={() => setIsNewOpen(false)} />
    </div>
  );
}
