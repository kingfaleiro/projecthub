"use client";

import React from "react";
import { Badge } from "./badge";
import { CheckStatus, ProjectStatus, VendorQuoteStatus } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

export function CheckStatusBadge({ status }: { status: CheckStatus }) {
  switch (status) {
    case "Match":
      return <Badge variant="success">Match</Badge>;
    case "Under":
      return <Badge variant="info">Under</Badge>;
    case "Over":
      return <Badge variant="danger">Over</Badge>;
    case "Check units":
      return <Badge variant="warning">Check units</Badge>;
    case "Add unit":
      return <Badge variant="warning">Add unit</Badge>;
    case "No final qty":
      return <Badge variant="default">No final qty</Badge>;
    case "No MBT qty":
      return <Badge variant="default">No MBT qty</Badge>;
  }
}

export function VendorStatusBadge({ status }: { status: VendorQuoteStatus }) {
  switch (status) {
    case "Complete":
      return <Badge variant="success">Complete</Badge>;
    case "Pending":
      return <Badge variant="warning">Pending</Badge>;
    case "Awaiting items":
      return <Badge variant="default">Awaiting items</Badge>;
  }
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const { t } = useI18n();
  switch (status) {
    case "active":
      return <Badge variant="info">{t("status.active")}</Badge>;
    case "review":
      return <Badge variant="warning">{t("status.review")}</Badge>;
    case "awarded":
      return <Badge variant="success">{t("status.awarded")}</Badge>;
    case "archived":
      return <Badge variant="default">{t("status.archived")}</Badge>;
  }
}
