"use client";

import React, { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  Filter,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  CheckStatus,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  Project,
} from "@/lib/types";
import { evaluateMaterials } from "@/lib/calculations";
import { formatSignedDiff } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CheckStatusBadge } from "@/components/ui/status-badges";
import { ExcelImportModal } from "./excel-import-modal";
import { cn } from "@/lib/utils";

const ALL_CHECK_STATUSES: CheckStatus[] = [
  "Add unit",
  "Check units",
  "No MBT qty",
  "No final qty",
  "Over",
  "Under",
  "Match",
];

interface MaterialCheckTableProps {
  project: Project;
}

export function MaterialCheckTable({ project }: MaterialCheckTableProps) {
  const { addMaterial, updateMaterial, removeMaterial, replaceMaterials } =
    useAppStore();

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [checkFilter, setCheckFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  const evaluated = useMemo(
    () => evaluateMaterials(project.materials),
    [project.materials]
  );

  const filtered = useMemo(() => {
    return evaluated.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (checkFilter !== "all" && item.check !== checkFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.category} ${item.material} ${item.finish} ${item.unit} ${item.quoteItem}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [evaluated, categoryFilter, checkFilter, search]);

  const statusSummary = useMemo(() => {
    const counts: Record<CheckStatus, number> = {
      "Add unit": 0,
      "Check units": 0,
      "No MBT qty": 0,
      "No final qty": 0,
      Match: 0,
      Over: 0,
      Under: 0,
    };
    for (const item of evaluated) counts[item.check] += 1;
    return counts;
  }, [evaluated]);

  const parseNumberInput = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "") return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar material, finish ou quote item..."
                className="pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">Todas Categorias</option>
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={checkFilter}
                onChange={(e) => setCheckFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">Todos Check ({evaluated.length})</option>
                {ALL_CHECK_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st} ({statusSummary[st]})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Importar Excel (.xlsx / .csv)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => addMaterial(project.id)}
            >
              <Plus className="h-4 w-4" />
              Novo Item
            </Button>
          </div>
        </div>

        {/* Quick Check Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setCheckFilter("all")}
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
              checkFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            )}
          >
            Todos ({evaluated.length})
          </button>
          {ALL_CHECK_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() =>
                setCheckFilter(checkFilter === st ? "all" : st)
              }
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums cursor-pointer",
                checkFilter === st
                  ? "bg-slate-900 text-white"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
              )}
            >
              {st}: {statusSummary[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Editable Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="w-36 px-3 py-3">Category</th>
                <th className="min-w-[210px] px-3 py-3">Material</th>
                <th className="w-36 px-3 py-3">Finish</th>
                <th className="w-24 px-3 py-3">Unit</th>
                <th className="w-28 px-3 py-3 text-right">MBT Qty</th>
                <th className="w-32 bg-blue-50/70 px-3 py-3 text-right text-blue-800">
                  Final Qty ★
                </th>
                <th className="w-24 px-3 py-3 text-right">Difference</th>
                <th className="w-32 px-3 py-3">Check</th>
                <th className="min-w-[210px] px-3 py-3">Quote Item</th>
                <th className="w-10 px-2 py-3 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    Nenhum material encontrado. Clique em{" "}
                    <strong>Novo Item</strong> ou{" "}
                    <strong>Importar Excel</strong> para preencher a lista.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="group transition-colors hover:bg-slate-50/70"
                  >
                    {/* Category */}
                    <td className="px-2 py-1.5">
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            category: e.target.value as MaterialCategory,
                          })
                        }
                        className="h-8 w-full rounded-md border border-transparent bg-transparent px-1.5 text-xs font-medium text-slate-700 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
                      >
                        {MATERIAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Material */}
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={item.material}
                        placeholder="Descrição do material..."
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            material: e.target.value,
                          })
                        }
                        className="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-xs font-medium text-slate-900 placeholder:text-slate-300 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </td>

                    {/* Finish */}
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={item.finish}
                        placeholder="Acabamento..."
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            finish: e.target.value,
                          })
                        }
                        className="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-xs text-slate-700 placeholder:text-slate-300 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </td>

                    {/* Unit */}
                    <td className="px-2 py-1.5">
                      <input
                        type="text"
                        value={item.unit}
                        placeholder="UNIT"
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            unit: e.target.value,
                          })
                        }
                        className={cn(
                          "h-8 w-full rounded-md border px-2 font-mono text-xs uppercase focus:border-blue-500 focus:bg-white focus:outline-none",
                          item.check === "Add unit" || item.check === "Check units"
                            ? "border-pink-300 bg-pink-50/70 text-pink-800 placeholder:text-pink-400"
                            : "border-transparent bg-transparent text-slate-700 hover:border-slate-200"
                        )}
                      />
                    </td>

                    {/* MBT Qty */}
                    <td className="px-2 py-1.5">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.mbtQty ?? ""}
                        placeholder="—"
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            mbtQty: parseNumberInput(e.target.value),
                          })
                        }
                        className="h-8 w-full rounded-md border border-transparent bg-transparent px-2 text-right font-medium text-slate-700 tabular-nums placeholder:text-slate-300 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </td>

                    {/* Final Qty (highlighted editable column) */}
                    <td className="bg-blue-50/40 px-2 py-1.5">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={item.finalQty ?? ""}
                        placeholder="Editar..."
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            finalQty: parseNumberInput(e.target.value),
                          })
                        }
                        className="h-8 w-full rounded-md border border-blue-200/90 bg-white px-2 text-right font-semibold text-blue-950 tabular-nums shadow-2xs placeholder:font-normal placeholder:text-blue-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </td>

                    {/* Difference (Final - MBT) */}
                    <td
                      className={cn(
                        "px-3 py-1.5 text-right font-semibold tabular-nums",
                        item.difference === null
                          ? "text-slate-300"
                          : item.difference > 0
                            ? "text-rose-600"
                            : item.difference < 0
                              ? "text-sky-600"
                              : "text-emerald-600"
                      )}
                    >
                      {formatSignedDiff(item.difference)}
                    </td>

                    {/* Check Badge */}
                    <td className="px-3 py-1.5">
                      <CheckStatusBadge status={item.check} />
                    </td>

                    {/* Quote Item */}
                    <td className="px-3 py-1.5">
                      <span className="block max-w-[260px] truncate text-[11px] font-medium text-slate-600">
                        {item.quoteItem || "—"}
                      </span>
                    </td>

                    {/* Delete */}
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeMaterial(project.id, item.id)}
                        title="Remover item"
                        className="rounded-md p-1.5 text-slate-300 opacity-70 transition-colors hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        existingMaterials={project.materials}
        onConfirmImport={(merged) => replaceMaterials(project.id, merged)}
      />
    </div>
  );
}
