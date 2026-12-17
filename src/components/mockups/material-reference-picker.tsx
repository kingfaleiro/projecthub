"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, Package, Search, X } from "lucide-react";
import { MaterialItem } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface MaterialReferencePickerProps {
  projectId: string;
  materials: MaterialItem[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

export function MaterialReferencePicker({
  projectId,
  materials,
  selectedIds,
  onChange,
}: MaterialReferencePickerProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const m of materials) {
      if (m.category) set.add(m.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [materials]);

  const missingIds = useMemo(() => {
    const valid = new Set(materials.map((m) => m.id));
    return selectedIds.filter((id) => !valid.has(id));
  }, [materials, selectedIds]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.material.toLowerCase().includes(q) ||
        item.finish.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q)
      );
    });
  }, [materials, categoryFilter, search]);

  const toggleId = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  if (materials.length === 0 && missingIds.length === 0) {
    return (
      <div className="flex flex-col items-start justify-between gap-2 rounded-lg border border-dashed border-slate-300/80 bg-slate-50/70 p-3 text-xs text-slate-600 sm:flex-row sm:items-center dark:border-slate-700/80 dark:bg-[#090D16]/70 dark:text-[#94A3B8]">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>{t("mockups.pickerEmptyProject")}</span>
        </div>
        <Link
          href={`/project?id=${projectId}&tab=materials`}
          className="inline-flex shrink-0 items-center gap-1 font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
        >
          <span>{t("mockups.pickerOpenMaterials")}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {missingIds.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t("mockups.pickerMissingTitle")}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {missingIds.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/80 bg-white/80 px-2 py-0.5 font-mono text-[11px] dark:border-amber-500/40 dark:bg-[#090D16]/70"
              >
                <span>{id}</span>
                <button
                  type="button"
                  onClick={() => onChange(selectedIds.filter((x) => x !== id))}
                  className="font-sans font-medium text-amber-800 underline hover:text-amber-950 dark:text-amber-300 dark:hover:text-white cursor-pointer"
                >
                  {t("mockups.pickerUnlinkMissing")}
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {materials.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 dark:border-[#1F2937] dark:bg-[#090D16]/60">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("mockups.pickerSearchPlaceholder")}
                aria-label={t("mockups.pickerSearchPlaceholder")}
                className="h-8 pl-8 pr-7 text-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label={t("a11y.clearSearch")}
                  className="absolute right-1.5 top-1 flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-[#1F2937] dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t("mockups.pickerAllCategories")}
              className="h-8 rounded-lg border border-slate-300/90 bg-white px-2.5 text-xs text-slate-800 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#111827] dark:text-[#F8FAFC]"
            >
              <option value="all">{t("mockups.pickerAllCategories")}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex items-center justify-between px-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {selectedIds.length}
              </strong>{" "}
              {t("mockups.pickerSelectedCount")}
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE] cursor-pointer"
              >
                {t("mockups.pickerClearBtn")}
              </button>
            )}
          </div>

          <div className="mt-2 max-h-56 divide-y divide-slate-200/80 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:divide-[#1F2937] dark:border-[#1F2937] dark:bg-[#111827]">
            {filteredMaterials.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-[#94A3B8]">
                {t("mockups.pickerNoMatches")}
              </div>
            ) : (
              filteredMaterials.map((item) => {
                const checked = selectedSet.has(item.id);
                return (
                  <label
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 px-3 py-2 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-[#182234]",
                      checked && "bg-blue-50/50 dark:bg-[#3B82F6]/10"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(item.id)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB] dark:border-slate-600 dark:bg-[#090D16]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                          {item.material || "—"}
                        </span>
                        <Badge variant="default" className="text-[10px]">
                          {item.category}
                        </Badge>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                        {item.finish && <span>{item.finish}</span>}
                        <span className="tabular-nums">
                          {item.unit || "—"} • MBT: {formatNumber(item.mbtQty)} • Final:{" "}
                          {formatNumber(item.finalQty)}
                        </span>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
