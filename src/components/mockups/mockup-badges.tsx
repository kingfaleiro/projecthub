"use client";

import React from "react";
import {
  AlertCircle,
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  Package,
  PlayCircle,
  RotateCcw,
  Send,
  Wrench,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import { MockupReviewResult, MockupStatus } from "@/lib/types";

export function MockupStatusBadge({ status }: { status: MockupStatus }) {
  const { t } = useI18n();
  switch (status) {
    case "planned":
      return (
        <Badge variant="default">
          <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.planned")}</span>
        </Badge>
      );
    case "awaiting_materials":
      return (
        <Badge variant="warning">
          <Package className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.awaiting_materials")}</span>
        </Badge>
      );
    case "ready":
      return (
        <Badge variant="info">
          <PlayCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.ready")}</span>
        </Badge>
      );
    case "in_progress":
      return (
        <Badge variant="cobalt">
          <Wrench className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.in_progress")}</span>
        </Badge>
      );
    case "awaiting_review":
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.awaiting_review")}</span>
        </Badge>
      );
    case "review_requested":
      return (
        <Badge variant="info">
          <Send className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.review_requested")}</span>
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.approved")}</span>
        </Badge>
      );
    case "rejected_redo":
      return (
        <Badge variant="danger">
          <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.rejected_redo")}</span>
        </Badge>
      );
    case "cancelled":
      return (
        <Badge variant="default" className="opacity-80">
          <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.status.cancelled")}</span>
        </Badge>
      );
  }
}

export function MockupReviewBadge({ result }: { result: MockupReviewResult }) {
  const { t } = useI18n();
  switch (result) {
    case "pending":
      return (
        <Badge variant="default">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.review.pending")}</span>
        </Badge>
      );
    case "approved":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.review.approved")}</span>
        </Badge>
      );
    case "approved_with_notes":
      return (
        <Badge variant="warning">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.review.approved_with_notes")}</span>
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="danger">
          <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("mockups.review.rejected")}</span>
        </Badge>
      );
  }
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Normalizes user-entered URLs: prepends https:// only when the user omitted
 * a scheme and entered a domain-like value; rejects unsafe schemes like
 * javascript: or data:.
 */
export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? trimmed : null;
  }
  if (!trimmed.includes(".") || /\s/.test(trimmed)) {
    return null;
  }
  const candidate = `https://${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}
