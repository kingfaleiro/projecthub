"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import {
  MOCKUP_MATERIAL_SOURCES,
  MOCKUP_MATERIAL_STATUSES,
  MOCKUP_SUBMITTALS_STATUSES,
  MockupCustomMaterial,
  MockupMaterialSource,
  MockupMaterialStatus,
  MockupSubmittalsStatus,
  Project,
} from "@/lib/types";
import {
  loadSavedMaterialCategories,
  resolveProjectCategories,
} from "@/lib/material-categories";
import { useI18n } from "@/lib/i18n";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineBanner } from "@/components/ui/state-feedback";

interface ManualMaterialDialogProps {
  open: boolean;
  onClose: () => void;
  project: Project;
  initialItem: MockupCustomMaterial | null;
  isSaving: boolean;
  onSave: (item: MockupCustomMaterial) => Promise<boolean> | boolean;
}

const fieldLabelClass =
  "text-xs font-medium text-slate-700 dark:text-slate-200";
const selectClass =
  "flex h-9 w-full rounded-lg border border-slate-300/90 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-slate-600 dark:focus-visible:border-[#60A5FA]";

export function ManualMaterialDialog({
  open,
  onClose,
  project,
  initialItem,
  isSaving,
  onSave,
}: ManualMaterialDialogProps) {
  const { t } = useI18n();
  const idPrefix = useId();
  const isEditing = Boolean(initialItem);

  const categories = useMemo(() => {
    const base = resolveProjectCategories(
      loadSavedMaterialCategories(),
      project
    );
    if (
      initialItem?.category &&
      !base.some(
        (c) => c.toLowerCase() === initialItem.category.trim().toLowerCase()
      )
    ) {
      return [...base, initialItem.category.trim()];
    }
    return base;
  }, [project, initialItem]);

  const [material, setMaterial] = useState("");
  const [category, setCategory] = useState("Other");
  const [finish, setFinish] = useState("");
  const [unit, setUnit] = useState("");
  const [qtyText, setQtyText] = useState("");
  const [source, setSource] = useState<MockupMaterialSource>("order");
  const [status, setStatus] = useState<MockupMaterialStatus>("pending");
  const [submittalStatus, setSubmittalStatus] =
    useState<MockupSubmittalsStatus>("not_submitted");
  const [submittalDate, setSubmittalDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (initialItem) {
      setMaterial(initialItem.material);
      setCategory(initialItem.category || "Other");
      setFinish(initialItem.finish);
      setUnit(initialItem.unit);
      setQtyText(initialItem.qty === null ? "" : String(initialItem.qty));
      setSource(initialItem.source);
      setStatus(initialItem.status);
      setSubmittalStatus(initialItem.submittalStatus);
      setSubmittalDate(initialItem.submittalDate);
    } else {
      setMaterial("");
      setCategory(
        categories.includes("Other") ? "Other" : (categories[0] ?? "Other")
      );
      setFinish("");
      setUnit("");
      setQtyText("");
      setSource("order");
      setStatus("pending");
      setSubmittalStatus("not_submitted");
      setSubmittalDate("");
    }
  }, [open, initialItem, categories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedMaterial = material.trim();
    if (!trimmedMaterial) {
      setFormError(t("mockups.manualErrMaterialRequired"));
      return;
    }

    let qty: number | null = null;
    const trimmedQty = qtyText.trim();
    if (trimmedQty !== "") {
      const parsed = Number(trimmedQty);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setFormError(t("mockups.manualErrQtyInvalid"));
        return;
      }
      qty = parsed;
    }

    const item: MockupCustomMaterial = {
      id:
        initialItem?.id ??
        `mcm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category: (category.trim() || "Other").slice(0, 80),
      material: trimmedMaterial.slice(0, 200),
      finish: finish.trim().slice(0, 120),
      unit: unit.trim().slice(0, 40),
      qty,
      source,
      status,
      submittalStatus,
      submittalDate: submittalDate.trim().slice(0, 30),
    };

    const ok = await onSave(item);
    if (ok) {
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? t("mockups.manualEditTitle")
          : t("mockups.manualAddTitle")
      }
      description={t("mockups.manualDialogDesc")}
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <InlineBanner
            tone="error"
            onDismiss={() => setFormError(null)}
            dismissLabel={t("common.dismiss")}
          >
            {formError}
          </InlineBanner>
        )}

        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-material`} className={fieldLabelClass}>
            {t("mockups.manualFieldMaterial")} *
          </label>
          <Input
            id={`${idPrefix}-material`}
            required
            maxLength={200}
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder={t("mockups.manualFieldMaterialPlaceholder")}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-category`} className={fieldLabelClass}>
              {t("mockups.manualFieldCategory")}
            </label>
            <select
              id={`${idPrefix}-category`}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={selectClass}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-finish`} className={fieldLabelClass}>
              {t("mockups.manualFieldFinish")}
            </label>
            <Input
              id={`${idPrefix}-finish`}
              maxLength={120}
              value={finish}
              onChange={(e) => setFinish(e.target.value)}
              placeholder={t("mockups.manualFieldFinishPlaceholder")}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-qty`} className={fieldLabelClass}>
              {t("mockups.projColMockupQty")}
            </label>
            <Input
              id={`${idPrefix}-qty`}
              type="number"
              min="0"
              step="any"
              value={qtyText}
              onChange={(e) => setQtyText(e.target.value)}
              placeholder={t("mockups.projQtyPlaceholder")}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-unit`} className={fieldLabelClass}>
              {t("mockups.manualFieldUnit")}
            </label>
            <Input
              id={`${idPrefix}-unit`}
              maxLength={40}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder={t("mockups.manualFieldUnitPlaceholder")}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 dark:border-[#1F2937]">
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-source`} className={fieldLabelClass}>
              {t("mockups.projColSource")}
            </label>
            <select
              id={`${idPrefix}-source`}
              value={source}
              onChange={(e) =>
                setSource(e.target.value as MockupMaterialSource)
              }
              className={selectClass}
            >
              {MOCKUP_MATERIAL_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {t(`mockups.source.${src}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-status`} className={fieldLabelClass}>
              {t("mockups.projColMatStatus")}
            </label>
            <select
              id={`${idPrefix}-status`}
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as MockupMaterialStatus)
              }
              className={selectClass}
            >
              {MOCKUP_MATERIAL_STATUSES.map((ms) => (
                <option key={ms} value={ms}>
                  {t(`mockups.matStatus.${ms}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 dark:border-[#1F2937]">
          <div className="space-y-1.5">
            <label
              htmlFor={`${idPrefix}-submittal-status`}
              className={fieldLabelClass}
            >
              {t("mockups.projColSubmittal")}
            </label>
            <select
              id={`${idPrefix}-submittal-status`}
              value={submittalStatus}
              onChange={(e) =>
                setSubmittalStatus(e.target.value as MockupSubmittalsStatus)
              }
              className={selectClass}
            >
              {MOCKUP_SUBMITTALS_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`mockups.submittals.${st}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor={`${idPrefix}-submittal-date`}
              className={fieldLabelClass}
            >
              {t("mockups.submittalsDateLabel")}
            </label>
            <Input
              id={`${idPrefix}-submittal-date`}
              type="date"
              value={submittalDate}
              onChange={(e) => setSubmittalDate(e.target.value)}
              className="tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" disabled={isSaving}>
            {isSaving
              ? t("common.saving")
              : isEditing
                ? t("common.save")
                : t("mockups.manualAddConfirmBtn")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
