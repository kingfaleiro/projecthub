"use client";

import React, { Suspense } from "react";
import { MockupTrackerView } from "@/components/mockups/mockup-tracker-view";

export default function MockupsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-600 dark:text-[#94A3B8]">
          Carregando Mockup Tracker...
        </div>
      }
    >
      <MockupTrackerView />
    </Suspense>
  );
}
