"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProjectWorkspace } from "@/components/project/project-workspace";

function ProjectPageContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("id") ?? "";
  return <ProjectWorkspace projectId={projectId} />;
}

export default function ProjectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-600 dark:text-[#94A3B8]">
          Carregando projeto...
        </div>
      }
    >
      <ProjectPageContent />
    </Suspense>
  );
}
