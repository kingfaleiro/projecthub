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
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Total Budget */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Orçamento Total
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(analytics.totalBudget)}
            </div>
            <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500 tabular-nums">
              <div className="flex items-center justify-between">
                <span>Material Budget</span>
                <span className="font-medium text-slate-700">
                  {formatCurrency(analytics.materialBudget)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Equipment / Fuel Budget</span>
                <span className="font-medium text-slate-700">
                  {formatCurrency(analytics.equipmentFuelBudget)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Items with both qty */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Items with both qty
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <CheckSquare className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-bold tracking-tight text-slate-900">
                {analytics.itemsWithBothQty} de {analytics.totalItems}
              </span>
              <span className="text-xs font-semibold text-blue-600">
                ({analytics.itemsWithBothQtyPercent}%)
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${analytics.itemsWithBothQtyPercent}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>{analytics.eligibleForQuoteCount} elegíveis p/ cotação</span>
              <button
                type="button"
                onClick={() => onNavigateTab("materials")}
                className="font-medium text-blue-600 hover:underline cursor-pointer"
              >
                Conferir →
              </button>
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Lowest complete quote + Balance vs Budget */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Lowest complete quote
              </span>
              <div
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg",
                  analytics.balanceVsBudget === null
                    ? "bg-slate-100 text-slate-500"
                    : isBalancePositive
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-rose-50 text-rose-600"
                )}
              >
                {analytics.balanceVsBudget !== null && !isBalancePositive ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {analytics.lowestCompleteQuote
                ? formatCurrency(analytics.lowestCompleteQuote.totalQuote)
                : "—"}
            </div>
            {analytics.lowestCompleteQuote && analytics.balanceVsBudget !== null ? (
              <div
                className={cn(
                  "mt-2.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium tabular-nums",
                  isBalancePositive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                )}
              >
                <span>
                  {isBalancePositive ? "Saldo disponível" : "Faltando (déficit)"}
                </span>
                <span className="font-bold">
                  {formatCurrency(analytics.balanceVsBudget)} (
                  {formatPercent(analytics.balanceVsBudgetPercent)})
                </span>
              </div>
            ) : (
              <p className="mt-2.5 text-[11px] text-slate-500">
                Nenhuma cotação &ldquo;Complete&rdquo; registrada ainda.
              </p>
            )}
          </CardContent>
        </Card>

        {/* KPI 4: Savings vs next offer */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Savings vs. next offer
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-emerald-600 tabular-nums">
              {analytics.savingsVsNextOffer !== null
                ? formatCurrency(analytics.savingsVsNextOffer)
                : "—"}
            </div>
            <div className="mt-2.5 text-[11px] text-slate-500">
              {analytics.lowestCompleteQuote &&
              analytics.secondLowestCompleteQuote ? (
                <span>
                  <strong className="text-slate-800">
                    {analytics.lowestCompleteQuote.name}
                  </strong>{" "}
                  vs. 2ª oferta ({analytics.secondLowestCompleteQuote.name}:{" "}
                  <span className="tabular-nums">
                    {formatCurrency(
                      analytics.secondLowestCompleteQuote.totalQuote
                    )}
                  </span>
                  )
                </span>
              ) : (
                <span>
                  Exibida automaticamente quando houver{" "}
                  <strong className="text-slate-700">2+ cotações completas</strong>{" "}
                  ({analytics.completeVendors.length} atual).
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Section: Material Status Distribution + Vendor Comparison Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Material Status Chart */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle>Distribuição de Status dos Materiais</CardTitle>
              <CardDescription>
                {analytics.totalItems} itens cadastrados no Material Check
              </CardDescription>
            </div>
            <div className="flex rounded-lg border border-slate-200 p-0.5">
              <button
                type="button"
                onClick={() => setChartType("bar")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "bar"
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:text-slate-900"
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Barras
              </button>
              <button
                type="button"
                onClick={() => setChartType("donut")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  chartType === "donut"
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:text-slate-900"
                )}
              >
                <PieChartIcon className="h-3.5 w-3.5" />
                Rosca
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {analytics.totalItems === 0 ? (
              <div className="flex h-60 items-center justify-center text-xs text-slate-400">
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
                          stroke="#e2e8f0"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: "#475569" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "#f8fafc" }}
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                        <Bar dataKey="count" name="Itens" radius={[6, 6, 0, 0]} maxBarSize={38}>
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
                        >
                          {nonZeroDonutData.map((entry) => (
                            <Cell key={entry.key} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    )}
                  </ResponsiveContainer>
                </div>

                {/* Status Legend Breakdown */}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3">
                  {analytics.dashboardStatusDistribution.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-slate-600">
                          {item.label}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
                {analytics.unitReviewCount > 0 && (
                  <p className="mt-2 text-[11px] text-pink-700">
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
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              Editar cotações →
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.vendorSummaries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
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
                      "rounded-xl border p-4 transition-colors",
                      isWinner
                        ? "border-emerald-300 bg-emerald-50/40"
                        : "border-slate-200 bg-white"
                    )}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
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
                        <p className="text-xs text-slate-500 tabular-nums">
                          Quote date: {formatDateShort(vendor.quoteDate)} •
                          Itens: {formatCurrency(vendor.itemsSubtotal)} • Frete:{" "}
                          {formatCurrency(vendor.freight)}
                        </p>
                      </div>

                      <div className="text-left sm:text-right tabular-nums">
                        <div className="text-lg font-bold text-slate-900">
                          {vendor.quotedItemsCount > 0 || vendor.freight > 0
                            ? formatCurrency(vendor.totalQuote)
                            : "—"}
                        </div>
                        {diffFromWinner !== null && (
                          <div className="text-[11px] font-medium text-rose-600">
                            +{formatCurrency(diffFromWinner)} vs. menor oferta
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Progress bar of quoted items */}
                    <div className="mt-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>
                          Itens cotados: {vendor.quotedItemsCount} de{" "}
                          {vendor.totalEligibleItemsCount}
                        </span>
                        <span className="font-semibold">
                          {vendor.completionPercent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            vendor.status === "Complete"
                              ? "bg-emerald-500"
                              : vendor.status === "Pending"
                                ? "bg-amber-500"
                                : "bg-slate-300"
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
