"use client";

import React, { useState } from "react";
import {
  Award,
  BarChart3,
  CheckSquare,
  DollarSign,
  PieChart as PieChartIcon,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Project, ProjectAnalytics } from "@/lib/types";
import {
  formatCurrency,
  formatDateShort,
  formatPercent,
} from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VendorStatusBadge } from "@/components/ui/status-badges";
import { cn } from "@/lib/utils";

interface ProjectDashboardProps {
  project: Project;
  analytics: ProjectAnalytics;
  onNavigateTab: (tab: "materials" | "vendors") => void;
}

export function ProjectDashboard({
  analytics,
  onNavigateTab,
}: ProjectDashboardProps) {
  const [chartType, setChartType] = useState<"bar" | "donut">("bar");

  const isBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

  const nonZeroDonutData = analytics.dashboardStatusDistribution.filter(
    (d) => d.count > 0
  );

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Total Budget */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Orçamento Total
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300">
                <Wallet className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(analytics.totalBudget)}
            </div>
            <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400 tabular-nums">
              <div className="flex items-center justify-between">
                <span>Material Budget</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {formatCurrency(analytics.materialBudget)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Equipment / Fuel Budget</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {formatCurrency(analytics.equipmentFuelBudget)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Items with both qty */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Items with both qty
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-400">
                <CheckSquare className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {analytics.itemsWithBothQty} de {analytics.totalItems}
              </span>
              <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-400">
                ({analytics.itemsWithBothQtyPercent}%)
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#0F766E] dark:bg-teal-500 transition-all"
                style={{ width: `${analytics.itemsWithBothQtyPercent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{analytics.eligibleForQuoteCount} elegíveis p/ cotação</span>
              <button
                type="button"
                onClick={() => onNavigateTab("materials")}
                className="font-medium text-[#0F766E] hover:underline dark:text-teal-400 cursor-pointer"
              >
                Conferir →
              </button>
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Lowest complete quote + Balance vs Budget */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Lowest complete quote
              </span>
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-lg border",
                  analytics.balanceVsBudget === null
                    ? "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-400"
                    : isBalancePositive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400"
                      : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400"
                )}
              >
                {analytics.balanceVsBudget !== null && !isBalancePositive ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5" />
                )}
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
              {analytics.lowestCompleteQuote
                ? formatCurrency(analytics.lowestCompleteQuote.totalQuote)
                : "—"}
            </div>
            {analytics.lowestCompleteQuote && analytics.balanceVsBudget !== null ? (
              <div
                className={cn(
                  "mt-2.5 flex items-center justify-between rounded-md border px-2.5 py-1 text-[11px] font-medium tabular-nums",
                  isBalancePositive
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400"
                )}
              >
                <span>
                  {isBalancePositive ? "Saldo disponível" : "Faltando (déficit)"}
                </span>
                <span className="font-semibold">
                  {formatCurrency(analytics.balanceVsBudget)} (
                  {formatPercent(analytics.balanceVsBudgetPercent)})
                </span>
              </div>
            ) : (
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                Nenhuma cotação &ldquo;Complete&rdquo; registrada ainda.
              </p>
            )}
          </CardContent>
        </Card>

        {/* KPI 4: Savings vs next offer */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Savings vs. next offer
              </span>
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
                <DollarSign className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400 tabular-nums">
              {analytics.savingsVsNextOffer !== null
                ? formatCurrency(analytics.savingsVsNextOffer)
                : "—"}
            </div>
            <div className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {analytics.lowestCompleteQuote &&
              analytics.secondLowestCompleteQuote ? (
                <span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {analytics.lowestCompleteQuote.name}
                  </strong>{" "}
                  vs. {analytics.secondLowestCompleteQuote.name} (
                  <span className="tabular-nums">
                    {formatCurrency(
                      analytics.secondLowestCompleteQuote.totalQuote
                    )}
                  </span>
                  )
                </span>
              ) : (
                <span>
                  Exibida quando houver{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    2+ cotações completas
                  </strong>{" "}
                  ({analytics.completeVendors.length} atual).
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Section: Material Status Distribution + Vendor Comparison Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Material Status Chart */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle>Distribuição de Status dos Materiais</CardTitle>
              <CardDescription>
                {analytics.totalItems} itens cadastrados no Material Check
              </CardDescription>
            </div>
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setChartType("bar")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "bar"
                    ? "bg-[#0F766E] text-white dark:bg-teal-600"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                <BarChart3 className="h-3 w-3" />
                Barras
              </button>
              <button
                type="button"
                onClick={() => setChartType("donut")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "donut"
                    ? "bg-[#0F766E] text-white dark:bg-teal-600"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                <PieChartIcon className="h-3 w-3" />
                Rosca
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {analytics.totalItems === 0 ? (
              <div className="flex h-60 items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                Adicione ou importe itens em Material Check para visualizar o gráfico.
              </div>
            ) : (
              <>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === "bar" ? (
                      <BarChart
                        data={analytics.dashboardStatusDistribution}
                        margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--chart-grid)"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--chart-cursor)" }}
                          contentStyle={{
                            borderRadius: "8px",
                            backgroundColor: "var(--chart-tooltip-bg)",
                            border: "1px solid var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            fontSize: "12px",
                          }}
                          itemStyle={{ color: "var(--chart-tooltip-text)" }}
                          labelStyle={{
                            color: "var(--chart-tooltip-text)",
                            fontWeight: 600,
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Itens"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={36}
                        >
                          {analytics.dashboardStatusDistribution.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    ) : (
                      <PieChart>
                        <Pie
                          data={nonZeroDonutData}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={86}
                          paddingAngle={3}
                          stroke="var(--bg-surface)"
                          strokeWidth={2}
                        >
                          {nonZeroDonutData.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: "8px",
                            backgroundColor: "var(--chart-tooltip-bg)",
                            border: "1px solid var(--chart-tooltip-border)",
                            color: "var(--chart-tooltip-text)",
                            fontSize: "12px",
                          }}
                          itemStyle={{ color: "var(--chart-tooltip-text)" }}
                        />
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                </div>

                {/* Status Legend Breakdown */}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-3">
                  {analytics.dashboardStatusDistribution.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                          {item.label}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
                {analytics.unitReviewCount > 0 && (
                  <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                    Unit review inclui{" "}
                    <strong>{analytics.statusCounts["Check units"]}</strong> Check
                    units +{" "}
                    <strong>{analytics.statusCounts["Add unit"]}</strong> Add
                    unit.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Vendor Comparative Cards */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Comparativo de Fornecedores</CardTitle>
              <CardDescription>
                Progresso de preenchimento, status da cotação e valor total com frete
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("vendors")}
              className="text-xs font-medium text-[#0F766E] hover:underline dark:text-teal-400 cursor-pointer"
            >
              Editar cotações →
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.vendorSummaries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Nenhum fornecedor cadastrado neste projeto.
              </div>
            ) : (
              analytics.vendorSummaries.map((vendor) => {
                const isWinner =
                  analytics.lowestCompleteQuote?.vendorId === vendor.vendorId;
                const diffFromWinner =
                  analytics.lowestCompleteQuote &&
                  vendor.status === "Complete" &&
                  !isWinner
                    ? vendor.totalQuote - analytics.lowestCompleteQuote.totalQuote
                    : null;

                return (
                  <div
                    key={vendor.vendorId}
                    className={cn(
                      "rounded-lg border p-3.5 transition-colors",
                      isWinner
                        ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/30 dark:bg-emerald-500/10"
                        : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/50"
                    )}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {vendor.name}
                          </span>
                          <VendorStatusBadge status={vendor.status} />
                          {isWinner && (
                            <Badge variant="success">
                              <Award className="h-3 w-3" />
                              Melhor Cotação
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Quote date: {formatDateShort(vendor.quoteDate)} •
                          Itens: {formatCurrency(vendor.itemsSubtotal)} • Frete:{" "}
                          {formatCurrency(vendor.freight)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right tabular-nums">
                        <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {vendor.quotedItemsCount > 0 || vendor.freight > 0
                            ? formatCurrency(vendor.totalQuote)
                            : "—"}
                        </div>
                        {diffFromWinner !== null && (
                          <div className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
                            +{formatCurrency(diffFromWinner)} vs. menor oferta
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Progress bar of quoted items */}
                    <div className="mt-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                        <span>
                          Itens cotados: {vendor.quotedItemsCount} de{" "}
                          {vendor.totalEligibleItemsCount}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {vendor.completionPercent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            vendor.status === "Complete"
                              ? "bg-emerald-600 dark:bg-emerald-500"
                              : vendor.status === "Pending"
                                ? "bg-amber-500"
                                : "bg-slate-300 dark:bg-slate-600"
                          )}
                          style={{ width: `${vendor.completionPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
