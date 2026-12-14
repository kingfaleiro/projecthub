"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addMaterial, updateMaterial, removeMaterial, replaceMaterials } =
    useAppStore();

  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [checkFilter, setCheckFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("import") === "1") {
      setImportOpen(true);
      router.replace(`/project?id=${project.id}&tab=materials`);
    }
  }, [searchParams, project.id, router]);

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
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#1F2937] dark:bg-[#111827]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar material, finish ou quote item..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200 dark:focus:border-[#3B82F6]"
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
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#3B82F6] focus:outline-none dark:border-[#1F2937] dark:bg-[#090D16] dark:text-slate-200 dark:focus:border-[#3B82F6]"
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
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Importar Excel (.xlsx / .csv)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => addMaterial(project.id)}
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Item
            </Button>
          </div>
        </div>

        {/* Quick Check Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-[#1F2937]">
          <button
            type="button"
            onClick={() => setCheckFilter("all")}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums cursor-pointer",
              checkFilter === "all"
                ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-[#1F2937]"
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
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors tabular-nums cursor-pointer",
                checkFilter === st
                  ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:bg-[#1F2937]"
              )}
            >
              {st}: {statusSummary[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Editable High-Density Table with Solid Sticky Header & Sticky Material Column */}
      <Card className="overflow-hidden">
        <div className="max-h-[calc(100vh-310px)] overflow-auto">
          <table className="w-full min-w-[1180px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#111827]">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#1F2937] dark:text-[#94A3B8]">
                <th className="sticky left-0 top-0 z-30 min-w-[230px] border-r border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-[#1F2937] dark:bg-[#111827]">
                  Material
                </th>
                <th className="w-36 bg-slate-50 px-3 py-2.5 dark:bg-[#111827]">
                  Category
                </th>
                <th className="w-36 bg-slate-50 px-3 py-2.5 dark:bg-[#111827]">
                  Finish
                </th>
                <th className="w-24 bg-slate-50 px-3 py-2.5 dark:bg-[#111827]">
                  Unit
                </th>
                <th className="w-28 bg-slate-50 px-3 py-2.5 text-right dark:bg-[#111827]">
                  MBT Qty
                </th>
                <th className="w-32 bg-amber-50 px-3 py-2.5 text-right text-amber-800 dark:bg-[#111827] dark:text-amber-400">
                  Final Qty ★
                </th>
                <th className="w-24 bg-slate-50 px-3 py-2.5 text-right dark:bg-[#111827]">
                  Difference
                </th>
                <th className="w-32 bg-slate-50 px-3 py-2.5 dark:bg-[#111827]">
                  Check
                </th>
                <th className="min-w-[210px] bg-slate-50 px-3 py-2.5 dark:bg-[#111827]">
                  Quote Item
                </th>
                <th className="w-10 bg-slate-50 px-2 py-2.5 text-center dark:bg-[#111827]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-12 text-center text-sm text-slate-500 dark:text-[#94A3B8]"
                  >
                    Nenhum material encontrado. Clique em{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      Novo Item
                    </strong>{" "}
                    ou{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      Importar Excel
                    </strong>{" "}
                    para preencher a lista.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="group bg-white transition-colors hover:bg-slate-50 dark:bg-[#111827] dark:hover:bg-[#1F2937]/60"
                  >
                    {/* Sticky Material Column (solid bg in light & dark) */}
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-2 py-1.5 group-hover:bg-slate-50 dark:border-[#1F2937] dark:bg-[#111827] dark:group-hover:bg-[#182234]">
                      <input
                        type="text"
                        value={item.material}
                        placeholder="Descrição do material..."
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            material: e.target.value,
                          })
                        }
                        className="h-7 w-full rounded border border-transparent bg-transparent px-2 text-xs font-medium text-slate-900 placeholder:text-slate-300 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/25 dark:text-[#F8FAFC] dark:placeholder:text-slate-600 dark:hover:border-slate-700 dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16] dark:focus:ring-[#3B82F6]"
                      />
                    </td>

                    {/* Category */}
                    <td className="px-2 py-1.5">
                      <select
                        value={item.category}
                        onChange={(e) =>
                          updateMaterial(project.id, item.id, {
                            category: e.target.value as MaterialCategory,
                          })
                        }
                        className="h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-xs font-medium text-slate-700 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-slate-300 dark:hover:border-slate-700 dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16]"
                      >
                        {MATERIAL_CATEGORIES.map((cat) => (
                          <option
                            key={cat}
                            value={cat}
                            className="bg-white text-slate-900 dark:bg-[#111827] dark:text-[#F8FAFC]"
                          >
                            {cat}
                          </option>
                        ))}
                      </select>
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
                        className="h-7 w-full rounded border border-transparent bg-transparent px-2 text-xs text-slate-600 placeholder:text-slate-300 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-600 dark:hover:border-slate-700 dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16]"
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
                          "h-7 w-full rounded border px-2 font-mono text-xs uppercase focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16]",
                          item.check === "Add unit" || item.check === "Check units"
                            ? "border-amber-300 bg-amber-50 text-amber-800 placeholder:text-amber-400 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300 dark:placeholder:text-amber-400/60"
                            : "border-transparent bg-transparent text-slate-700 hover:border-slate-200 dark:text-slate-300 dark:hover:border-slate-700"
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
                        className="h-7 w-full rounded border border-transparent bg-transparent px-2 text-right font-medium text-slate-700 tabular-nums placeholder:text-slate-300 hover:border-slate-200 focus:border-[#3B82F6] focus:bg-white focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-600 dark:hover:border-slate-700 dark:focus:border-[#3B82F6] dark:focus:bg-[#090D16]"
                      />
                    </td>

                    {/* Final Qty (highlighted editable column with dark:bg-amber-500/10 & dark:focus:ring-[#3B82F6]) */}
                    <td className="bg-amber-50/45 px-2 py-1.5 dark:bg-amber-500/10">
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
                        className="h-7 w-full rounded border border-amber-200/90 bg-white px-2 text-right font-semibold text-slate-900 tabular-nums placeholder:font-normal placeholder:text-slate-400 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 dark:border-amber-500/30 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-[#3B82F6] dark:focus:ring-[#3B82F6]"
                      />
                    </td>

                    {/* Difference (Final - MBT) */}
                    <td
                      className={cn(
                        "px-3 py-1.5 text-right font-semibold tabular-nums",
                        item.difference === null
                          ? "text-slate-300 dark:text-slate-600"
                          : item.difference > 0
                            ? "text-rose-700 dark:text-rose-400"
                            : item.difference < 0
                              ? "text-cyan-700 dark:text-[#22D3EE]"
                              : "text-emerald-700 dark:text-emerald-400"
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
                      <span className="block max-w-[260px] truncate text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                        {item.quoteItem || "—"}
                      </span>
                    </td>

                    {/* Delete */}
                    <td className="px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeMaterial(project.id, item.id)}
                        title="Remover item"
                        className="rounded p-1 text-slate-400 opacity-60 transition-colors hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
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
