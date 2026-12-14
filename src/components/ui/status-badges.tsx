import React from "react";
import { Badge } from "./badge";
import { CheckStatus, ProjectStatus, VendorQuoteStatus } from "@/lib/types";

export function CheckStatusBadge({ status }: { status: CheckStatus }) {
  switch (status) {
    case "Match":
      return <Badge variant="success">Match</Badge>;
    case "Under":
      return <Badge variant="info">Under</Badge>;
    case "Over":
      return <Badge variant="danger">Over</Badge>;
    case "No final qty":
      return <Badge variant="warning">No final qty</Badge>;
    case "No MBT qty":
      return <Badge variant="purple">No MBT qty</Badge>;
    case "Check units":
      return <Badge variant="pink">Check units</Badge>;
    case "Add unit":
      return <Badge variant="danger">Add unit</Badge>;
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
  switch (status) {
    case "active":
      return <Badge variant="info">Em Andamento</Badge>;
    case "review":
      return <Badge variant="warning">Em Revisão</Badge>;
    case "awarded":
      return <Badge variant="success">Fechado</Badge>;
    case "archived":
      return <Badge variant="default">Arquivado</Badge>;
  }
}
