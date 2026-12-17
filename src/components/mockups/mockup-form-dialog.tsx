"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link2, Plus, Trash2 } from "lucide-react";
import {
  MOCKUP_REVIEW_RESULTS,
  MOCKUP_STATUSES,
  MockupEvidenceLink,
  MockupInput,
  MockupItem,
  MockupReviewResult,
  MockupStatus,
  Project,
} from "@/lib/types";
import { useMockups } from "@/lib/mockups-store";
import { useI18n } from "@/lib/i18n";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InlineBanner } from "@/components/ui/state-feedback";
import { MaterialReferencePicker } from "./material-reference-picker";
import { normalizeHttpUrl } from "./mockup-badges";

interface MockupFormDialogProps {
  open: boolean;
  onClose: () => void;
  mockup: MockupItem | null;
  projects: Project[];
  defaultProjectId?: string;
  lockedProjectId?: string;
  onSaved?: (saved: MockupItem) => void;
}

const fieldLabelClass =
  "text-xs font-medium text-slate-700 dark:text-slate-200";
const selectClass =
  "flex h-9 w-full rounded-lg border border-slate-300/90 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-slate-600 dark:focus-visible:border-[#60A5FA] dark:disabled:bg-slate-900/70 dark:disabled:text-slate-400";
const textareaClass =
  "flex w-full rounded-lg border border-slate-300/90 bg-white px-3 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-500 hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:placeholder:text-slate-400 dark:hover:border-slate-600 dark:focus-visible:border-[#60A5FA]";

export function MockupFormDialog({
  open,
  onClose,
  mockup,
  projects,
  defaultProjectId,
  lockedProjectId,
  onSaved,
}: MockupFormDialogProps) {
  const { t } = useI18n();
  const {
    createMockup,
    updateMockup,
    nextCodeForProject,
    isCodeTaken,
    isSaving,
  } = useMockups();
  const idPrefix = useId();
  const isEditing = Boolean(mockup);

  const [projectId, setProjectId] = useState("");
  const [code, setCode] = useState("");
  const [codeEditedManually, setCodeEditedManually] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [internalOwner, setInternalOwner] = useState("");
  const [responsibleCompany, setResponsibleCompany] = useState("");
  const [status, setStatus] = useState<MockupStatus>("planned");
  const [reviewer, setReviewer] = useState("");
  const [reviewResult, setReviewResult] =
    useState<MockupReviewResult>("pending");
  const [scope, setScope] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [completedDate, setCompletedDate] = useState("");
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [comments, setComments] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionDate, setNextActionDate] = useState("");
  const [evidenceLinks, setEvidenceLinks] = useState<MockupEvidenceLink[]>([]);
  const [newEvLabel, setNewEvLabel] = useState("");
  const [newEvUrl, setNewEvUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const wasOpenRef = useRef(false);
  const lastMockupIdRef = useRef<string | null>(null);
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      lastMockupIdRef.current = null;
      return;
    }

    const currentMockupId = mockup?.id ?? null;
    const justOpened = !wasOpenRef.current;
    const targetChanged = lastMockupIdRef.current !== currentMockupId;
    if (!justOpened && !targetChanged) return;

    wasOpenRef.current = true;
    lastMockupIdRef.current = currentMockupId;

    setFormError(null);
    setNewEvLabel("");
    setNewEvUrl("");

    if (mockup) {
      setProjectId(mockup.projectId);
      setCode(mockup.code);
      setCodeEditedManually(true);
      setName(mockup.name);
      setLocation(mockup.location);
      setInternalOwner(mockup.internalOwner);
      setResponsibleCompany(mockup.responsibleCompany);
      setStatus(mockup.status);
      setReviewer(mockup.reviewer);
      setReviewResult(mockup.reviewResult);
      setScope(mockup.scope);
      setPlannedDate(mockup.plannedDate);
      setCompletedDate(mockup.completedDate);
      setMaterialIds(mockup.materialIds);
      setComments(mockup.comments);
      setNextAction(mockup.nextAction);
      setNextActionDate(mockup.nextActionDate);
      setEvidenceLinks(mockup.evidenceLinks);
    } else {
      const initialProject =
        lockedProjectId ||
        defaultProjectId ||
        projectsRef.current[0]?.id ||
        "";
      setProjectId(initialProject);
      setCode(initialProject ? nextCodeForProject(initialProject) : "MU-001");
      setCodeEditedManually(false);
      setName("");
      setLocation("");
      setInternalOwner("");
      setResponsibleCompany("");
      setStatus("planned");
      setReviewer("");
      setReviewResult("pending");
      setScope("");
      setPlannedDate("");
      setCompletedDate("");
      setMaterialIds([]);
      setComments("");
      setNextAction("");
      setNextActionDate("");
      setEvidenceLinks([]);
    }
  }, [open, mockup, lockedProjectId, defaultProjectId, nextCodeForProject]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId]
  );

  const handleProjectChange = (nextId: string) => {
    setProjectId(nextId);
    setMaterialIds([]);
    if (!codeEditedManually && nextId) {
      setCode(nextCodeForProject(nextId));
    }
  };

  const handleAddEvidence = () => {
    if (evidenceLinks.length >= 20) return;
    const normalized = normalizeHttpUrl(newEvUrl);
    if (!normalized) {
      setFormError(t("mockups.errEvidenceUrl"));
      return;
    }
    setFormError(null);
    const id = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setEvidenceLinks((prev) => [
      ...prev,
      {
        id,
        label: newEvLabel.trim(),
        url: normalized,
      },
    ]);
    setNewEvLabel("");
    setNewEvUrl("");
  };

  const handleRemoveEvidence = (id: string) => {
    setEvidenceLinks((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!projectId) {
      setFormError(t("mockups.errProjectRequired"));
      return;
    }
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setFormError(t("mockups.errCodeRequired"));
      return;
    }
    if (isCodeTaken(projectId, trimmedCode, mockup?.id)) {
      setFormError(t("mockups.errCodeDuplicate"));
      return;
    }
    if (!name.trim()) {
      setFormError(t("mockups.errNameRequired"));
      return;
    }

    // Include pending evidence draft if the user typed a URL without clicking Add
    let finalEvidence = [...evidenceLinks];
    if (newEvUrl.trim()) {
      const normalized = normalizeHttpUrl(newEvUrl);
      if (!normalized) {
        setFormError(t("mockups.errEvidenceUrl"));
        return;
      }
      if (finalEvidence.length < 20) {
        finalEvidence.push({
          id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          label: newEvLabel.trim(),
          url: normalized,
        });
      }
    }

    const payload: MockupInput = {
      name,
      location,
      internalOwner,
      responsibleCompany,
      materialIds,
      materialSupplies: mockup?.materialSupplies ?? {},
      customMaterials: mockup?.customMaterials ?? [],
      scope,
      plannedDate,
      completedDate,
      submittalsStatus: mockup?.submittalsStatus ?? "not_submitted",
      submittalsDate: mockup?.submittalsDate ?? "",
      reviewer,
      status,
      reviewResult,
      comments,
      evidenceLinks: finalEvidence,
      nextAction,
      nextActionDate,
    };

    if (mockup) {
      const ok = await updateMockup(
        mockup.projectId,
        mockup.id,
        payload,
        trimmedCode
      );
      if (!ok) {
        setFormError(t("nav.syncErrorTip"));
        return;
      }
      onClose();
      onSaved?.({
        ...mockup,
        ...payload,
        code: trimmedCode,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const created = await createMockup(projectId, payload, trimmedCode);
      if (!created) {
        setFormError(t("nav.syncErrorTip"));
        return;
      }
      onClose();
      onSaved?.(created);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEditing ? t("mockups.formEditTitle") : t("mockups.formCreateTitle")}
      description={
        isEditing ? t("mockups.formEditDesc") : t("mockups.formCreateDesc")
      }
      maxWidthClassName="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {formError && (
          <InlineBanner
            tone="error"
            onDismiss={() => setFormError(null)}
            dismissLabel={t("common.dismiss")}
          >
            {formError}
          </InlineBanner>
        )}

        {/* Section 1: Identity & Ownership */}
        <div className="space-y-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secIdentity")}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor={`${idPrefix}-project`} className={fieldLabelClass}>
                {t("mockups.fieldProject")} *
              </label>
              <select
                id={`${idPrefix}-project`}
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                disabled={isEditing || Boolean(lockedProjectId)}
                className={selectClass}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.revision})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-code`} className={fieldLabelClass}>
                {t("mockups.fieldCode")} *
              </label>
              <Input
                id={`${idPrefix}-code`}
                required
                maxLength={40}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setCodeEditedManually(true);
                }}
                placeholder={t("mockups.fieldCodePlaceholder")}
                className="font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-name`} className={fieldLabelClass}>
                {t("mockups.fieldName")} *
              </label>
              <Input
                id={`${idPrefix}-name`}
                required
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("mockups.fieldNamePlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-location`} className={fieldLabelClass}>
                {t("mockups.fieldLocation")}
              </label>
              <Input
                id={`${idPrefix}-location`}
                maxLength={200}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t("mockups.fieldLocationPlaceholder")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-owner`} className={fieldLabelClass}>
                {t("mockups.fieldInternalOwner")}
              </label>
              <Input
                id={`${idPrefix}-owner`}
                maxLength={120}
                value={internalOwner}
                onChange={(e) => setInternalOwner(e.target.value)}
                placeholder={t("mockups.fieldInternalOwnerPlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-company`} className={fieldLabelClass}>
                {t("mockups.fieldCompany")}
              </label>
              <Input
                id={`${idPrefix}-company`}
                maxLength={120}
                value={responsibleCompany}
                onChange={(e) => setResponsibleCompany(e.target.value)}
                placeholder={t("mockups.fieldCompanyPlaceholder")}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Operational Status & Review Result (distinct fields) */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secStatusReview")}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor={`${idPrefix}-status`} className={fieldLabelClass}>
                {t("mockups.fieldStatus")}
              </label>
              <select
                id={`${idPrefix}-status`}
                value={status}
                onChange={(e) => setStatus(e.target.value as MockupStatus)}
                className={selectClass}
              >
                {MOCKUP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`mockups.status.${st}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-review-result`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldReviewResult")}
              </label>
              <select
                id={`${idPrefix}-review-result`}
                value={reviewResult}
                onChange={(e) =>
                  setReviewResult(e.target.value as MockupReviewResult)
                }
                className={selectClass}
              >
                {MOCKUP_REVIEW_RESULTS.map((rr) => (
                  <option key={rr} value={rr}>
                    {t(`mockups.review.${rr}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-reviewer`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldReviewer")}
              </label>
              <Input
                id={`${idPrefix}-reviewer`}
                maxLength={120}
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
                placeholder={t("mockups.fieldReviewerPlaceholder")}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Scope & Schedule */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secScopeDates")}
          </h3>
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-scope`} className={fieldLabelClass}>
              {t("mockups.fieldScope")}
            </label>
            <textarea
              id={`${idPrefix}-scope`}
              rows={3}
              maxLength={2000}
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              placeholder={t("mockups.fieldScopePlaceholder")}
              className={textareaClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-planned-date`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldPlannedDate")}
              </label>
              <Input
                id={`${idPrefix}-planned-date`}
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-completed-date`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldCompletedDate")}
              </label>
              <Input
                id={`${idPrefix}-completed-date`}
                type="date"
                value={completedDate}
                onChange={(e) => setCompletedDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Linked Materials (by reference ID only) */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secMaterials")}
          </h3>
          {selectedProject && (
            <MaterialReferencePicker
              key={selectedProject.id}
              projectId={selectedProject.id}
              materials={selectedProject.materials}
              selectedIds={materialIds}
              onChange={setMaterialIds}
            />
          )}
        </div>

        {/* Section 5: Comments / Issues & Next Action */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secNotesNext")}
          </h3>
          <div className="space-y-1.5">
            <label htmlFor={`${idPrefix}-comments`} className={fieldLabelClass}>
              {t("mockups.fieldComments")}
            </label>
            <textarea
              id={`${idPrefix}-comments`}
              rows={2}
              maxLength={4000}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder={t("mockups.fieldCommentsPlaceholder")}
              className={textareaClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor={`${idPrefix}-next-action`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldNextAction")}
              </label>
              <Input
                id={`${idPrefix}-next-action`}
                maxLength={500}
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder={t("mockups.fieldNextActionPlaceholder")}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor={`${idPrefix}-next-action-date`}
                className={fieldLabelClass}
              >
                {t("mockups.fieldNextActionDate")}
              </label>
              <Input
                id={`${idPrefix}-next-action-date`}
                type="date"
                value={nextActionDate}
                onChange={(e) => setNextActionDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Section 6: Evidence Links */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#1F2937]">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
            {t("mockups.secEvidence")}
          </h3>
          <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
            {t("mockups.evidenceNote")}
          </p>

          {evidenceLinks.length > 0 && (
            <ul className="space-y-1.5">
              {evidenceLinks.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-[#1F2937] dark:bg-[#090D16]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Link2
                      className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#22D3EE]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                        {ev.label || ev.url}
                      </p>
                      {ev.label && (
                        <p className="truncate text-[11px] text-slate-500 dark:text-[#94A3B8]">
                          {ev.url}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveEvidence(ev.id)}
                    aria-label={t("mockups.evidenceRemoveAria")}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {evidenceLinks.length < 20 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <Input
                  value={newEvLabel}
                  onChange={(e) => setNewEvLabel(e.target.value)}
                  maxLength={200}
                  placeholder={t("mockups.evidenceLabelPlaceholder")}
                  aria-label={t("mockups.evidenceLabelPlaceholder")}
                />
              </div>
              <div className="sm:col-span-6">
                <Input
                  value={newEvUrl}
                  onChange={(e) => setNewEvUrl(e.target.value)}
                  maxLength={2000}
                  placeholder={t("mockups.evidenceUrlPlaceholder")}
                  aria-label={t("mockups.evidenceUrlPlaceholder")}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleAddEvidence}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("mockups.evidenceAddBtn")}
                </Button>
              </div>
            </div>
          )}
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
                : t("mockups.saveCreateBtn")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
