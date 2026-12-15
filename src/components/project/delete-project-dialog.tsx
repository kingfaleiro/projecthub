"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Project } from "@/lib/types";
import { useAppStore } from "@/lib/store";
import { useI18n } from "@/lib/i18n";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DeleteProjectDialogProps {
  project: Project | null;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteProjectDialog({
  project,
  open,
  onClose,
  onDeleted,
}: DeleteProjectDialogProps) {
  const { t } = useI18n();
  const { deleteProject } = useAppStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setIsDeleting(false);
    }
  }, [open, project?.id]);

  if (!project) return null;

  const handleClose = () => {
    if (isDeleting) return;
    onClose();
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteProject(project.id);
      onClose();
      onDeleted?.();
    } catch (err) {
      console.error("Erro ao excluir projeto:", err);
      setError(
        err instanceof Error ? err.message : t("deleteProject.error")
      );
      setIsDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={t("deleteProject.title")}
      description={t("deleteProject.desc")}
      maxWidthClassName="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-500/30 dark:bg-rose-500/10">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-1.5 text-xs">
            <p className="text-slate-700 dark:text-slate-200">
              {t("deleteProject.confirmPrefix")}{" "}
              <strong className="font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {project.name}
              </strong>
              ?
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="default" className="font-mono text-[10px]">
                {project.revision}
              </Badge>
              {project.location && (
                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  {project.location}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8]">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            {t("deleteProject.willRemove")}
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 tabular-nums">
            <li>
              <strong className="font-semibold text-slate-800 dark:text-[#F8FAFC]">
                {project.materials.length}
              </strong>{" "}
              {t("deleteProject.materialsCount")}
            </li>
            <li>
              <strong className="font-semibold text-slate-800 dark:text-[#F8FAFC]">
                {project.vendors.length}
              </strong>{" "}
              {t("deleteProject.vendorsCount")}
            </li>
          </ul>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isDeleting}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleConfirmDelete}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            {isDeleting
              ? t("deleteProject.deleting")
              : t("deleteProject.confirmBtn")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
