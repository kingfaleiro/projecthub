"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ImportReviewWorkspace } from "@/components/project/import-review-workspace";

function ProjectImportContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("id") ?? "";
  return <ImportReviewWorkspace projectId={projectId} />;
}

export default function ProjectImportPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
          Carregando importação...
        </div>
      }
    >
      <ProjectImportContent />
    </Suspense>
  );
}
