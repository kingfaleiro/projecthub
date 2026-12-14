"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Check,
  DownloadCloud,
  ListChecks,
  Plus,
  Split,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Project, ProjectAnalytics } from "@/lib/types";
import { evaluateMaterials } from "@/lib/calculations";
import {
  formatCurrency,
  formatNumber,
  formatPercent,
} from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { VendorStatusBadge } from "@/components/ui/status-badges";
import { cn } from "@/lib/utils";

interface VendorComparisonViewProps {
  project: Project;
  analytics: ProjectAnalytics;
}

export function VendorComparisonView({
  project,
  analytics,
}: VendorComparisonViewProps) {
  const {
    addVendor,
    updateVendor,
    updateVendorPrice,
    removeVendor,
    setSelectedQuoteItems,
  } = useAppStore();

  const [pickerOpen, setPickerOpen] = useState(false);

  const eligibleItems = useMemo(() => {
    return evaluateMaterials(project.materials).filter(
      (item) => item.finalQty !== null && item.finalQty > 0
    );
  }, [project.materials]);

  const selectedSet = useMemo(
    () => new Set(project.selectedQuoteItemIds),
    [project.selectedQuoteItemIds]
  );

  const handleImportAllEligible = () => {
    setSelectedQuoteItems(
      project.id,
      eligibleItems.map((m) => m.id)
    );
  };

  const toggleItemSelection = (itemId: string) => {
    const next = new Set(project.selectedQuoteItemIds);
    if (next.has(itemId)) {
      next.delete(itemId);
    } else {
      next.add(itemId);
    }
    setSelectedQuoteItems(project.id, Array.from(next));
  };

  const parsePriceInput = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  const summaryByVendorId = useMemo(
    () => new Map(analytics.vendorSummaries.map((v) => [v.vendorId, v])),
    [analytics.vendorSummaries]
  );

  const isBalancePositive =
    analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

  return (
    <div className="space-y-4">
      {/* Top Executive Comparison Strip (Complete Quotes Only + Split Order) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Winner */}
        <Card
          className={cn(
            analytics.lowestCompleteQuote
              ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-500/30 dark:bg-emerald-500/10"
              : ""
          )}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Vencedor (Completas)
              </span>
              <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            {analytics.lowestCompleteQuote ? (
              <>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatCurrency(analytics.lowestCompleteQuote.totalQuote)}
                  </span>
                  <Badge variant="success">
                    {analytics.lowestCompleteQuote.name}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {analytics.completeVendors.length} cotação(ões) completa(s) •
                  Frete ({formatCurrency(analytics.lowestCompleteQuote.freight)})
                </p>
              </>
            ) : (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-400 dark:text-slate-500">
                  —
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Preencha todos os preços de ao menos 1 fornecedor para
                  classificar como Complete.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Spread Highest - Lowest */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Spread (Highest − Lowest)
              </span>
              <TrendingUp className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
            </div>
            <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {analytics.spreadHighestMinusLowest !== null
                ? formatCurrency(analytics.spreadHighestMinusLowest)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.highestCompleteQuote &&
              analytics.lowestCompleteQuote &&
              analytics.completeVendors.length >= 2 ? (
                <>
                  Maior: {analytics.highestCompleteQuote.name} (
                  {formatCurrency(analytics.highestCompleteQuote.totalQuote)})
                </>
              ) : (
                "Requer 2+ cotações Complete para calcular spread."
              )}
            </p>
          </CardContent>
        </Card>

        {/* Balance vs Budget */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Saldo vs. Orçamento
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {formatCurrency(analytics.totalBudget)}
              </span>
            </div>
            <div
              className={cn(
                "mt-2 text-xl font-semibold tabular-nums",
                analytics.balanceVsBudget === null
                  ? "text-slate-400 dark:text-slate-500"
                  : isBalancePositive
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
              )}
            >
              {analytics.balanceVsBudget !== null
                ? formatCurrency(analytics.balanceVsBudget)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {analytics.balanceVsBudgetPercent !== null
                ? `${formatPercent(analytics.balanceVsBudgetPercent)} ${isBalancePositive ? "abaixo do orçamento" : "acima do orçamento"}`
                : "Calculado sobre a menor cotação completa"}
            </p>
          </CardContent>
        </Card>

        {/* Split Order (Theoretical Best Price Per Item) */}
        <Card className="border-teal-200/90 bg-teal-50/30 dark:border-teal-500/30 dark:bg-teal-500/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E] dark:text-teal-400">
                Split Order (Melhor / Item)
              </span>
              <Split className="h-4 w-4 text-[#0F766E] dark:text-teal-400" />
            </div>
            <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {analytics.splitOrderTotal !== null
                ? formatCurrency(analytics.splitOrderTotal)
                : "—"}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 dark:text-teal-300/90 tabular-nums">
              {analytics.splitOrderSavingsVsLowestVendor !== null ? (
                <>
                  Economia teórica de{" "}
                  <strong>
                    {formatCurrency(analytics.splitOrderSavingsVsLowestVendor)}
                  </strong>{" "}
                  nos materiais (sem frete)
                </>
              ) : (
                `${analytics.splitOrderPricedCount} de ${analytics.splitOrderSelectedCount} itens com preço unitário`
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Action Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/90 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={handleImportAllEligible}
            disabled={eligibleItems.length === 0}
          >
            <DownloadCloud className="h-3.5 w-3.5" />
            Importar todos com Final Qty &gt; 0 ({eligibleItems.length})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPickerOpen(true)}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Selecionar Itens ({analytics.comparisonRows.length}/
            {eligibleItems.length})
          </Button>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => addVendor(project.id)}
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar Fornecedor
        </Button>
      </div>

      {/* Vendor Matrix Table with Solid Sticky Headers & Sticky Quote Item Column */}
      <Card className="overflow-hidden">
        <div className="max-h-[calc(100vh-330px)] overflow-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900">
              {/* Row 1: Vendor Header Controls */}
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th
                  rowSpan={2}
                  className="sticky left-0 top-0 z-30 min-w-[240px] border-r border-slate-200 bg-slate-50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                >
                  Quote Item
                </th>
                <th
                  rowSpan={2}
                  className="w-16 border-r border-slate-200 bg-slate-50 px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                >
                  Unit
                </th>
                <th
                  rowSpan={2}
                  className="w-20 border-r border-slate-200 bg-slate-50 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                >
                  Qty
                </th>

                {project.vendors.map((vendor) => {
                  const vSum = summaryByVendorId.get(vendor.id);
                  const isWinner =
                    analytics.lowestCompleteQuote?.vendorId === vendor.id;
                  return (
                    <th
                      key={vendor.id}
                      colSpan={2}
                      className={cn(
                        "min-w-[230px] border-r border-slate-200 px-3 py-2.5 align-top dark:border-slate-800",
                        isWinner
                          ? "bg-emerald-50 dark:bg-slate-900"
                          : "bg-slate-50 dark:bg-slate-900"
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <input
                          type="text"
                          value={vendor.name}
                          onChange={(e) =>
                            updateVendor(project.id, vendor.id, {
                              name: e.target.value,
                            })
                          }
                          className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-sm font-semibold text-slate-900 hover:border-slate-300 focus:border-[#0F766E] focus:bg-white focus:outline-none dark:text-slate-100 dark:hover:border-slate-700 dark:focus:border-teal-500 dark:focus:bg-slate-950"
                        />
                        {project.vendors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeVendor(project.id, vendor.id)}
                            title="Remover fornecedor"
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <input
                          type="date"
                          value={vendor.quoteDate}
                          onChange={(e) =>
                            updateVendor(project.id, vendor.id, {
                              quoteDate: e.target.value,
                            })
                          }
                          aria-label={`Quote date ${vendor.name}`}
                          className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] text-slate-600 tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:focus:border-teal-500"
                        />
                        {vSum && <VendorStatusBadge status={vSum.status} />}
                      </div>
                    </th>
                  );
                })}

                <th
                  rowSpan={2}
                  className="w-28 border-r border-slate-200 bg-slate-100 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                >
                  Lowest unit
                </th>
                <th
                  rowSpan={2}
                  className="min-w-[130px] bg-slate-100 px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-900 dark:text-slate-300"
                >
                  Lowest vendor
                </th>
              </tr>

              {/* Row 2: Sub-headers for each vendor */}
              <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                {project.vendors.map((vendor) => (
                  <React.Fragment key={`${vendor.id}-sub`}>
                    <th className="w-28 border-r border-slate-100 bg-slate-50 px-3 py-2 text-right dark:border-slate-800/80 dark:bg-slate-900">
                      Unit price
                    </th>
                    <th className="w-28 border-r border-slate-200 bg-slate-50 px-3 py-2 text-right dark:border-slate-800 dark:bg-slate-900">
                      Subtotal
                    </th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {analytics.comparisonRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5 + project.vendors.length * 2}
                    className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    Nenhum item selecionado para cotação. Clique em{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      Importar todos com Final Qty &gt; 0
                    </strong>{" "}
                    ou{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      Selecionar Itens
                    </strong>{" "}
                    acima.
                  </td>
                </tr>
              ) : (
                analytics.comparisonRows.map((row) => (
                  <tr
                    key={row.item.id}
                    className="group bg-white transition-colors hover:bg-slate-50 dark:bg-slate-900/90 dark:hover:bg-slate-800/50"
                  >
                    {/* Solid Sticky Quote Item Column */}
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2 group-hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:bg-slate-800">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {row.item.quoteItem}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        {row.item.category}
                      </div>
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 text-center font-mono text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      {row.item.unit || "—"}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2 text-right font-semibold text-slate-800 dark:border-slate-800 dark:text-slate-200 tabular-nums">
                      {formatNumber(row.qty)}
                    </td>

                    {project.vendors.map((vendor) => {
                      const cell = row.vendorCells[vendor.id];
                      const rawVal = vendor.prices[row.item.id];
                      return (
                        <React.Fragment key={`${row.item.id}-${vendor.id}`}>
                          <td
                            className={cn(
                              "border-r border-slate-100 px-2 py-1.5 dark:border-slate-800/70",
                              cell?.isLowest
                                ? "bg-emerald-50/70 dark:bg-emerald-500/15"
                                : ""
                            )}
                          >
                            <div className="relative">
                              <span className="pointer-events-none absolute left-2 top-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                                $
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={rawVal ?? ""}
                                placeholder="0.00"
                                onChange={(e) =>
                                  updateVendorPrice(
                                    project.id,
                                    vendor.id,
                                    row.item.id,
                                    parsePriceInput(e.target.value)
                                  )
                                }
                                className={cn(
                                  "h-7 w-full rounded border bg-white pl-5 pr-2 text-right text-xs tabular-nums focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-teal-600/25 dark:bg-slate-950 dark:focus:border-teal-500 dark:focus:ring-teal-500",
                                  cell?.isLowest
                                    ? "border-emerald-300 font-semibold text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400"
                                    : "border-slate-200 text-slate-900 dark:border-slate-800 dark:text-slate-100"
                                )}
                              />
                            </div>
                          </td>
                          <td
                            className={cn(
                              "border-r border-slate-200 px-3 py-2 text-right tabular-nums dark:border-slate-800",
                              cell?.isLowest
                                ? "bg-emerald-50/70 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                                : "text-slate-600 dark:text-slate-300"
                            )}
                          >
                            {cell?.subtotal !== null
                              ? formatCurrency(cell.subtotal)
                              : "—"}
                          </td>
                        </React.Fragment>
                      );
                    })}

                    <td className="border-r border-slate-200 bg-slate-50/80 px-3 py-2 text-right font-semibold text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-emerald-400 tabular-nums">
                      {row.lowestUnit !== null
                        ? formatCurrency(row.lowestUnit)
                        : "—"}
                    </td>
                    <td className="bg-slate-50/80 px-3 py-2 font-medium text-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                      {row.lowestVendorLabel}
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {/* Totals Footer with Solid Sticky Left Labels */}
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs dark:border-slate-800 dark:bg-slate-900">
              {/* Items Subtotal */}
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <td
                  colSpan={3}
                  className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-4 py-2.5 text-right font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                >
                  Items Subtotal
                </td>
                {project.vendors.map((vendor) => {
                  const vSum = summaryByVendorId.get(vendor.id);
                  return (
                    <td
                      key={`${vendor.id}-sub`}
                      colSpan={2}
                      className="border-r border-slate-200 px-3 py-2.5 text-right font-semibold text-slate-800 dark:border-slate-800 dark:text-slate-200 tabular-nums"
                    >
                      {formatCurrency(vSum?.itemsSubtotal ?? 0)}
                    </td>
                  );
                })}
                <td
                  colSpan={2}
                  className="px-3 py-2.5 text-right text-[11px] font-medium text-[#0F766E] dark:text-teal-400 tabular-nums"
                >
                  Split: {formatCurrency(analytics.splitOrderTotal)}
                </td>
              </tr>

              {/* Freight */}
              <tr className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/70">
                <td
                  colSpan={3}
                  className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2 text-right font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                >
                  Freight (Opcional)
                </td>
                {project.vendors.map((vendor) => (
                  <td
                    key={`${vendor.id}-freight`}
                    colSpan={2}
                    className="border-r border-slate-200 px-3 py-1.5 dark:border-slate-800"
                  >
                    <div className="relative ml-auto max-w-[140px]">
                      <span className="pointer-events-none absolute left-2 top-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                        $
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={vendor.freight || ""}
                        placeholder="0.00"
                        onChange={(e) =>
                          updateVendor(project.id, vendor.id, {
                            freight: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="h-7 w-full rounded border border-slate-200 bg-white pl-5 pr-2 text-right text-xs font-medium text-slate-800 tabular-nums focus:border-[#0F766E] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-teal-500"
                      />
                    </div>
                  </td>
                ))}
                <td
                  colSpan={2}
                  className="px-3 py-2 text-right text-[11px] text-slate-400 dark:text-slate-500"
                >
                  Incluso no TOTAL QUOTE
                </td>
              </tr>

              {/* TOTAL QUOTE */}
              <tr className="bg-slate-100 dark:bg-slate-900">
                <td
                  colSpan={3}
                  className="sticky left-0 z-10 border-r border-slate-200 bg-slate-100 px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  TOTAL QUOTE
                </td>
                {project.vendors.map((vendor) => {
                  const vSum = summaryByVendorId.get(vendor.id);
                  const isWinner =
                    analytics.lowestCompleteQuote?.vendorId === vendor.id;
                  return (
                    <td
                      key={`${vendor.id}-total`}
                      colSpan={2}
                      className={cn(
                        "border-r border-slate-200 px-3 py-3 text-right tabular-nums dark:border-slate-800",
                        isWinner
                          ? "bg-emerald-50 dark:bg-emerald-500/15"
                          : ""
                      )}
                    >
                      <div
                        className={cn(
                          "text-sm font-bold",
                          isWinner
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-900 dark:text-slate-100"
                        )}
                      >
                        {formatCurrency(vSum?.totalQuote ?? 0)}
                      </div>
                      {vSum && (
                        <div className="mt-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {vSum.quotedItemsCount}/{vSum.totalEligibleItemsCount}{" "}
                          itens • {vSum.status}
                        </div>
                      )}
                    </td>
                  );
                })}
                <td
                  colSpan={2}
                  className="px-3 py-3 text-right text-[11px] text-slate-500 dark:text-slate-400"
                >
                  {analytics.lowestCompleteQuote
                    ? `Vencedor: ${analytics.lowestCompleteQuote.name}`
                    : "Aguardando cotação completa"}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {/* Item Picker Modal */}
      <Dialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Selecionar Itens Elegíveis para Cotação"
        description="Apenas materiais com Final Qty > 0 no Material Check aparecem aqui. Unit e Qty são sincronizados automaticamente."
        maxWidthClassName="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedSet.size} selecionados de {eligibleItems.length} elegíveis
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setSelectedQuoteItems(
                    project.id,
                    eligibleItems.map((i) => i.id)
                  )
                }
              >
                Marcar Todos
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedQuoteItems(project.id, [])}
              >
                Limpar Seleção
              </Button>
            </div>
          </div>

          {eligibleItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum item possui <strong>Final Qty &gt; 0</strong> na aba
              Material Check ainda.
            </div>
          ) : (
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {eligibleItems.map((item) => {
                const checked = selectedSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleItemSelection(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between px-4 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer",
                      checked ? "bg-teal-50/40 dark:bg-teal-500/10" : ""
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          checked
                            ? "border-[#0F766E] bg-[#0F766E] text-white dark:border-teal-500 dark:bg-teal-500"
                            : "border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950"
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <div>
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {item.quoteItem}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.category}
                        </div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatNumber(item.finalQty)}
                      </span>{" "}
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
            <Button variant="primary" onClick={() => setPickerOpen(false)}>
              Concluir
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
