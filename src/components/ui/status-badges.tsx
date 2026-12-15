"use client";

import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDownRight,
  Award,
  CheckCircle2,
  CircleDashed,
  Clock,
  Eye,
  HelpCircle,
  PlayCircle,
} from "lucide-react";
import { Badge } from "./badge";
import { CheckStatus, ProjectStatus, VendorQuoteStatus } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

export function CheckStatusBadge({ status }: { status: CheckStatus }) {
  switch (status) {
    case "Match":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Match</span>
        </Badge>
      );
    case "Under":
      return (
        <Badge variant="info">
          <ArrowDownRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Under</span>
        </Badge>
      );
    case "Over":
      return (
        <Badge variant="danger">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Over</span>
        </Badge>
      );
    case "Check units":
      return (
        <Badge variant="warning">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Check units</span>
        </Badge>
      );
    case "Add unit":
      return (
        <Badge variant="warning">
          <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Add unit</span>
        </Badge>
      );
    case "No final qty":
      return (
        <Badge variant="default">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>No final qty</span>
        </Badge>
      );
    case "No MBT qty":
      return (
        <Badge variant="default">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>No MBT qty</span>
        </Badge>
      );
  }
}

export function VendorStatusBadge({ status }: { status: VendorQuoteStatus }) {
  switch (status) {
    case "Complete":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Complete</span>
        </Badge>
      );
    case "Pending":
      return (
        <Badge variant="warning">
          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Pending</span>
        </Badge>
      );
    case "Awaiting items":
      return (
        <Badge variant="default">
          <CircleDashed className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Awaiting items</span>
        </Badge>
      );
  }
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { t } = useI18n();
  switch (status) {
    case "active":
      return (
        <Badge variant="info">
          <PlayCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("status.active")}</span>
        </Badge>
      );
    case "review":
      return (
        <Badge variant="warning">
          <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("status.review")}</span>
        </Badge>
      );
    case "awarded":
      return (
        <Badge variant="success">
          <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("status.awarded")}</span>
        </Badge>
      );
    case "archived":
      return (
        <Badge variant="default">
          <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t("status.archived")}</span>
        </Badge>
      );
  }
}
