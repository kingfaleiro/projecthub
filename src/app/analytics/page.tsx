"use client";

import React, { Suspense } from "react";
import { AnalyticsView } from "@/components/analytics/analytics-view";

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-600 dark:text-[#94A3B8]">
          Carregando análises financeiras...
        </div>
      }
    >
      <AnalyticsView />
    </Suspense>
  );
}
