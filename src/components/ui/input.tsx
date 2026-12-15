import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-9 w-full rounded-lg border border-slate-300/90 bg-white px-3 py-1.5 text-sm text-slate-900 transition-colors placeholder:text-slate-500 hover:border-slate-400 focus-visible:border-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-600 dark:border-slate-700/80 dark:bg-[#090D16] dark:text-[#F8FAFC] dark:placeholder:text-slate-400 dark:hover:border-slate-600 dark:focus-visible:border-[#60A5FA] dark:focus-visible:ring-[#60A5FA]/35 dark:disabled:border-slate-800 dark:disabled:bg-slate-900/70 dark:disabled:text-slate-400",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";
