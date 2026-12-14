"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ImportMode,
  ParsedImportRow,
  downloadExcelTemplate,
  mergeImportedMaterials,
  parseSpreadsheetFile,
} from "@/lib/excel";
import { MaterialItem } from "@/lib/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  existingMaterials: MaterialItem[];
  onConfirmImport: (merged: MaterialItem[]) => void;
}

export function ExcelImportModal({
  open,
  onClose,
  existingMaterials,
  onConfirmImport,
}: ExcelImportModalProps) {
  const [mode, setMode] = useState<ImportMode>("both");
  const [fileName, setFileName] = useState<string>("");
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setLoading(true);
    setFileName(file.name);
    try {
      const parsed = await parseSpreadsheetFile(file, mode);
      if (parsed.length === 0) {
        setError(
          "Nenhuma linha válida encontrada. Verifique se há coluna 'Material' (ou 'Item' / 'Description')."
        );
      }
      setRows(parsed);
    } catch (err) {
      console.error(err);
      setError("Não foi possível ler o arquivo. Envie um .xlsx, .xls ou .csv válido.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (rows.length === 0) return;
    const { merged } = mergeImportedMaterials(existingMaterials, rows, mode);
    onConfirmImport(merged);
    setRows([]);
    setFileName("");
    setError("");
    onClose();
  };

  const previewSummary =
    rows.length > 0
      ? mergeImportedMaterials(existingMaterials, rows, mode)
      : null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Importar Planilha Excel (.xlsx / .csv)"
      description="Importe listas de MBT Qty, Final Qty ou ambas em lote. Espaços e unidades (ROLL/ROLLS, PACK/PACKS, BOX/BOXES, PCS/EA) são normalizados automaticamente."
      maxWidthClassName="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Import Mode Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700">
            Modo de Importação
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: "both",
                  title: "Planilha Completa",
                  desc: "Lê colunas MBT Qty e Final Qty",
                },
                {
                  id: "mbt",
                  title: "Somente MBT Qty",
                  desc: "Preenche/atualiza quantidades orçadas",
                },
                {
                  id: "final",
                  title: "Somente Final Qty",
                  desc: "Preenche/atualiza quantidades finais",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all cursor-pointer",
                  mode === opt.id
                    ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                    : "border-slate-200 hover:border-slate-300"
                )}
              >
                <div className="text-xs font-semibold text-slate-900">
                  {opt.title}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Upload Zone */}
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <FileSpreadsheet className="h-8 w-8 text-blue-600" />
          <p className="mt-2 text-sm font-medium text-slate-800">
            {fileName ? fileName : "Selecione um arquivo .xlsx, .xls ou .csv"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Colunas suportadas: Category, Material, Finish, Unit, MBT Qty, Final Qty (ou Qty)
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              {loading ? "Processando..." : "Escolher Arquivo"}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={downloadExcelTemplate}
            >
              <Download className="h-3.5 w-3.5" />
              Baixar Modelo (.xlsx)
            </Button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Preview */}
        {rows.length > 0 && previewSummary && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Pré-visualização ({rows.length} itens normalizados)
              </span>
              <span className="text-slate-500">
                <strong className="text-emerald-700">
                  +{previewSummary.addedCount} novos
                </strong>{" "}
                •{" "}
                <strong className="text-blue-700">
                  {previewSummary.updatedCount} atualizados
                </strong>
              </span>
            </div>

            <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">Finish</th>
                    <th className="px-3 py-2">Unit</th>
                    <th className="px-3 py-2 text-right">MBT Qty</th>
                    <th className="px-3 py-2 text-right">Final Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 50).map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-1.5 text-slate-600">{row.category}</td>
                      <td className="px-3 py-1.5 font-medium text-slate-900">
                        {row.material}
                      </td>
                      <td className="px-3 py-1.5 text-slate-600">{row.finish}</td>
                      <td className="px-3 py-1.5 font-mono text-slate-700">
                        {row.unit || "—"}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatNumber(row.mbtQty)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatNumber(row.finalQty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={rows.length === 0}
            onClick={handleApply}
          >
            Confirmar Importação ({rows.length})
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
