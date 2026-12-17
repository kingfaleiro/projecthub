"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardCheck,
  ExternalLink,
  FolderKanban,
  Link2,
  MapPin,
  Package,
  Pencil,
  Trash2,
  User,
  UserCheck,
} from "lucide-react";
import {
  MaterialItem,
  MockupItem,
  MockupSubmittalsStatus,
  Project,
} from "@/lib/types";
import { summarizeMockupSubmittals } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { formatDateShort, formatNumber } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MissingValue } from "@/components/ui/state-feedback";
import {
  MockupReviewBadge,
  MockupStatusBadge,
  isSafeHttpUrl,
} from "./mockup-badges";

interface MockupDetailViewProps {
  mockup: MockupItem;
  project: Project;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUnlinkMissingMaterial: (materialId: string) => void;
}

export function MockupDetailView({
  mockup,
  project,
  onBack,
  onEdit,
  onDelete,
  onUnlinkMissingMaterial,
}: MockupDetailViewProps) {
  const { t } = useI18n();

  const resolvedMaterials = useMemo(() => {
    const byId = new Map<string, MaterialItem>(
      project.materials.map((m) => [m.id, m])
    );
    const linked: MaterialItem[] = [];
    const missing: string[] = [];
    for (const id of mockup.materialIds) {
      const found = byId.get(id);
      if (found) linked.push(found);
      else missing.push(id);
    }
    return { linked, missing };
  }, [mockup.materialIds, project.materials]);

  const submittalSummary = useMemo(
    () =>
      summarizeMockupSubmittals(
        mockup.materialIds,
        mockup.materialSupplies,
        mockup.customMaterials
      ),
    [mockup.materialIds, mockup.materialSupplies, mockup.customMaterials]
  );

  const submittalsBadgeVariant = (status: MockupSubmittalsStatus) => {
    switch (status) {
      case "approved":
        return "success" as const;
      case "in_review":
        return "info" as const;
      case "rejected":
        return "danger" as const;
      case "not_submitted":
        return "warning" as const;
    }
  };

  const totalMaterialsCount =
    resolvedMaterials.linked.length + mockup.customMaterials.length;

  const isNextActionOverdue = useMemo(() => {
    if (!mockup.nextActionDate) return false;
    if (mockup.status === "approved" || mockup.status === "cancelled") {
      return false;
    }
    const now = new Date();
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    return mockup.nextActionDate < localToday;
  }, [mockup.nextActionDate, mockup.status]);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t("mockups.backToList")}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/project?id=${project.id}&tab=overview`}>
            <Button type="button" variant="outline" size="sm">
              <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
              {t("mockups.openProjectBtn")}
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.editBtn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDelete}
            className="text-rose-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t("mockups.deleteBtn")}
          </Button>
        </div>
      </div>

      {/* Header Card */}
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="cobalt" className="font-mono text-xs font-semibold">
                  {mockup.code}
                </Badge>
                <Link
                  href={`/project?id=${project.id}&tab=overview`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:text-[#2563EB] dark:border-slate-700 dark:bg-[#090D16] dark:text-slate-300 dark:hover:text-[#22D3EE]"
                >
                  <span>{project.name}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    ({project.revision})
                  </span>
                </Link>
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                {mockup.name}
              </h1>
            </div>

            {/* Operational Status & Review Result separated explicitly */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 dark:border-[#1F2937] dark:bg-[#090D16]">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.operationalLabel")}
                </p>
                <MockupStatusBadge status={mockup.status} />
              </div>
              <div className="h-7 w-px bg-slate-200 dark:bg-[#1F2937]" />
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.reviewLabel")}
                </p>
                <MockupReviewBadge result={mockup.reviewResult} />
              </div>
              {submittalSummary.total > 0 && (
                <>
                  <div className="h-7 w-px bg-slate-200 dark:bg-[#1F2937]" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                      {t("mockups.submittalsLabel")}
                    </p>
                    <Badge
                      variant={submittalsBadgeVariant(
                        submittalSummary.aggregateStatus
                      )}
                      className="tabular-nums"
                    >
                      {submittalSummary.approved}/{submittalSummary.total}{" "}
                      {t("mockups.submittalsApprovedShort")}
                    </Badge>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-5 dark:border-[#1F2937]">
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {t("mockups.fieldLocation")}
              </p>
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                {mockup.location || <MissingValue label={t("mockups.notInformed")} />}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <User className="h-3 w-3" aria-hidden="true" />
                {t("mockups.fieldInternalOwner")}
              </p>
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                {mockup.internalOwner || (
                  <MissingValue label={t("mockups.notInformed")} />
                )}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <Building2 className="h-3 w-3" aria-hidden="true" />
                {t("mockups.fieldCompany")}
              </p>
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                {mockup.responsibleCompany || (
                  <MissingValue label={t("mockups.notInformed")} />
                )}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {t("mockups.fieldPlannedDate")}
              </p>
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {mockup.plannedDate ? (
                  formatDateShort(mockup.plannedDate)
                ) : (
                  <MissingValue label={t("mockups.notInformed")} />
                )}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {t("mockups.fieldCompletedDate")}
              </p>
              <p className="font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {mockup.completedDate ? (
                  formatDateShort(mockup.completedDate)
                ) : (
                  <MissingValue label={t("mockups.notInformed")} />
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 cols: Scope + Linked Materials */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("mockups.fieldScope")}</CardTitle>
            </CardHeader>
            <CardContent>
              {mockup.scope ? (
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  {mockup.scope}
                </p>
              ) : (
                <MissingValue label={t("mockups.noScope")} size="md" />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <div className="flex items-center gap-2">
                <CardTitle>{t("mockups.secMaterials")}</CardTitle>
                <Badge variant="default" className="tabular-nums">
                  {totalMaterialsCount}
                </Badge>
              </div>
              <Link
                href={`/project?id=${project.id}&tab=materials`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline dark:text-[#22D3EE]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("mockups.openMaterialsBtn")}</span>
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {resolvedMaterials.missing.length > 0 && (
                <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                  {resolvedMaterials.missing.map((missingId) => (
                    <div
                      key={missingId}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t("mockups.missingMaterialLabel")}</span>
                        <code className="rounded bg-white/70 px-1.5 py-0.5 font-mono text-[10px] dark:bg-[#090D16]/70">
                          {missingId}
                        </code>
                      </span>
                      <button
                        type="button"
                        onClick={() => onUnlinkMissingMaterial(missingId)}
                        className="font-medium underline hover:opacity-80 cursor-pointer"
                      >
                        {t("mockups.pickerUnlinkMissing")}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {totalMaterialsCount === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-5 text-xs text-slate-500 dark:border-[#1F2937] dark:text-[#94A3B8]">
                  <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("mockups.noMaterialsLinked")}</span>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#1F2937]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:border-[#1F2937] dark:bg-[#0D1321] dark:text-[#94A3B8]">
                        <th scope="col" className="px-3 py-2">
                          Category
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Material
                        </th>
                        <th scope="col" className="px-3 py-2">
                          Finish
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          {t("mockups.projColMockupQty")}
                        </th>
                        <th scope="col" className="px-3 py-2">
                          {t("mockups.projColMatStatus")}
                        </th>
                        <th scope="col" className="px-3 py-2">
                          {t("mockups.projColSubmittal")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
                      {resolvedMaterials.linked.map((mat) => {
                        const supply = mockup.materialSupplies[mat.id];
                        const subStatus =
                          supply?.submittalStatus ?? "not_submitted";
                        const subDate = supply?.submittalDate ?? "";
                        return (
                          <tr
                            key={mat.id}
                            className="bg-white dark:bg-[#111827]"
                          >
                            <td className="px-3 py-2">
                              <Badge variant="default" className="text-[10px]">
                                {mat.category}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-[#F8FAFC]">
                              {mat.material || "—"}
                            </td>
                            <td className="px-3 py-2 text-slate-600 dark:text-[#94A3B8]">
                              {mat.finish || "—"}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-800 dark:text-slate-200">
                              {supply?.qty !== null && supply?.qty !== undefined
                                ? `${formatNumber(supply.qty)} ${mat.unit}`
                                : mat.unit || "—"}
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                variant={
                                  supply?.status === "ready"
                                    ? "success"
                                    : supply?.status === "ordered"
                                      ? "warning"
                                      : "default"
                                }
                                className="text-[10px]"
                              >
                                {t(
                                  `mockups.matStatus.${supply?.status ?? "pending"}`
                                )}
                              </Badge>
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-col items-start gap-0.5">
                                <Badge
                                  variant={submittalsBadgeVariant(subStatus)}
                                  className="text-[10px]"
                                >
                                  {t(`mockups.submittals.${subStatus}`)}
                                </Badge>
                                {subDate && (
                                  <span className="text-[10px] text-slate-500 tabular-nums dark:text-[#94A3B8]">
                                    {formatDateShort(subDate)}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {mockup.customMaterials.map((mat) => (
                        <tr
                          key={mat.id}
                          className="bg-white dark:bg-[#111827]"
                        >
                          <td className="px-3 py-2">
                            <Badge variant="default" className="text-[10px]">
                              {mat.category}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-[#F8FAFC]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{mat.material}</span>
                              <Badge variant="cobalt" className="text-[10px]">
                                {t("mockups.manualBadge")}
                              </Badge>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-[#94A3B8]">
                            {mat.finish || "—"}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-800 dark:text-slate-200">
                            {mat.qty !== null
                              ? `${formatNumber(mat.qty)} ${mat.unit}`
                              : mat.unit || "—"}
                          </td>
                          <td className="px-3 py-2">
                            <Badge
                              variant={
                                mat.status === "ready"
                                  ? "success"
                                  : mat.status === "ordered"
                                    ? "warning"
                                    : "default"
                              }
                              className="text-[10px]"
                            >
                              {t(`mockups.matStatus.${mat.status}`)}
                            </Badge>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-col items-start gap-0.5">
                              <Badge
                                variant={submittalsBadgeVariant(
                                  mat.submittalStatus
                                )}
                                className="text-[10px]"
                              >
                                {t(`mockups.submittals.${mat.submittalStatus}`)}
                              </Badge>
                              {mat.submittalDate && (
                                <span className="text-[10px] text-slate-500 tabular-nums dark:text-[#94A3B8]">
                                  {formatDateShort(mat.submittalDate)}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right col: Review & Issues + Next Action + Evidence */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{t("mockups.colReview")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-[#94A3B8]">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("mockups.reviewerShort")}
                </span>
                <span className="font-medium text-slate-900 dark:text-[#F8FAFC]">
                  {mockup.reviewer || (
                    <MissingValue label={t("mockups.notInformed")} />
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-[#94A3B8]">
                  {t("mockups.fieldReviewResult")}
                </span>
                <MockupReviewBadge result={mockup.reviewResult} />
              </div>
              <div className="border-t border-slate-100 pt-3 dark:border-[#1F2937]">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                  {t("mockups.fieldComments")}
                </p>
                {mockup.comments ? (
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200">
                    {mockup.comments}
                  </p>
                ) : (
                  <MissingValue label={t("mockups.noComments")} />
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("mockups.fieldNextAction")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {mockup.nextAction ? (
                <p className="font-medium leading-relaxed text-slate-900 dark:text-[#F8FAFC]">
                  {mockup.nextAction}
                </p>
              ) : (
                <MissingValue label={t("mockups.noNextAction")} />
              )}
              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-[#1F2937]">
                <span className="text-slate-600 dark:text-[#94A3B8]">
                  {t("mockups.fieldNextActionDate")}
                </span>
                <div className="flex items-center gap-1.5">
                  {isNextActionOverdue && (
                    <Badge variant="danger">{t("mockups.overdueBadge")}</Badge>
                  )}
                  <span className="font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    {mockup.nextActionDate ? (
                      formatDateShort(mockup.nextActionDate)
                    ) : (
                      <MissingValue label={t("mockups.notInformed")} />
                    )}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("mockups.secEvidence")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {mockup.evidenceLinks.length === 0 ? (
                <MissingValue label={t("mockups.noEvidence")} />
              ) : (
                <ul className="space-y-1.5">
                  {mockup.evidenceLinks.map((ev) => {
                    const safe = isSafeHttpUrl(ev.url);
                    return (
                      <li key={ev.id}>
                        {safe ? (
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 font-medium text-[#2563EB] transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#22D3EE] dark:hover:bg-[#182234]"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Link2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {ev.label || ev.url}
                              </span>
                            </span>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0 opacity-75"
                              aria-hidden="true"
                            />
                          </a>
                        ) : (
                          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-slate-500 dark:border-[#1F2937] dark:bg-[#090D16] dark:text-[#94A3B8]">
                            <Link2
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {ev.label || ev.url}
                            </span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
