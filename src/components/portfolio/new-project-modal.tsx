"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { ProjectStatus } from "@/lib/types";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
}

export function NewProjectModal({ open, onClose }: NewProjectModalProps) {
  const router = useRouter();
  const { createProject } = useAppStore();
  const { t } = useI18n();

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [revision, setRevision] = useState("MBT R1");
  const [materialBudget, setMaterialBudget] = useState("100000");
  const [equipmentFuelBudget, setEquipmentFuelBudget] = useState("15000");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const created = await createProject({
        name,
        location,
        revision,
        materialBudget: Number(materialBudget) || 0,
        equipmentFuelBudget: Number(equipmentFuelBudget) || 0,
        status,
      });
      setName("");
      setLocation("");
      setRevision("MBT R1");
      setMaterialBudget("100000");
      setEquipmentFuelBudget("15000");
      setStatus("active");
      onClose();
      router.push(`/project?id=${created.id}&tab=overview`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("newProject.title")}
      description={t("newProject.desc")}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t("newProject.nameLabel")}
          </label>
          <Input
            required
            placeholder={t("newProject.namePlaceholder")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("newProject.revisionLabel")}
            </label>
            <Input
              placeholder="MBT R5"
              value={revision}
              onChange={(e) => setRevision(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("newProject.locationLabel")}
            </label>
            <Input
              placeholder="Boston, MA"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("newProject.materialBudgetLabel")}
            </label>
            <Input
              type="number"
              min="0"
              step="0.01"
              className="tabular-nums"
              value={materialBudget}
              onChange={(e) => setMaterialBudget(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t("newProject.equipBudgetLabel")}
            </label>
            <Input
              type="number"
              min="0"
              step="0.01"
              className="tabular-nums"
              value={equipmentFuelBudget}
              onChange={(e) => setEquipmentFuelBudget(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t("newProject.statusLabel")}
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#3B82F6] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/30 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6]"
          >
            <option value="active">{t("status.active")}</option>
            <option value="review">{t("status.review")}</option>
            <option value="awarded">{t("status.awarded")}</option>
            <option value="archived">{t("status.archived")}</option>
          </select>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? t("newProject.creating") : t("newProject.submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
