import { computeProjectAnalytics } from "./calculations";
import {
  MaterialCategory,
  Project,
  ProjectAnalytics,
  ProjectStatus,
  VendorSummary,
} from "./types";

export type AnalyticsPeriodFilter =
  | "all"
  | "30d"
  | "90d"
  | "365d"
  | `month:${string}`;

export type AnalyticsStatusFilter = "all" | ProjectStatus;

export interface AnalyticsFilterState {
  period: AnalyticsPeriodFilter;
  projectId: string; // "all" or specific project id
  status: AnalyticsStatusFilter;
}

export interface ProjectWithAnalytics {
  project: Project;
  analytics: ProjectAnalytics;
  referenceDate: Date | null;
  referenceDateSource: "quoteDate" | "updatedAt" | "createdAt" | "none";
  referenceMonthKey: string | null; // YYYY-MM
  completeCategoriesCount: number;
  comparableCategoriesCount: number; // categories with >= 2 complete quotes & complete chosen vendor
  partialManualSelectionsCount: number;
  reliablePotentialSavings: number | null; // chosen (Complete) vs next eligible complete offer
  lowestVsSecondCompleteSavings: number | null;
  manualSelectionDeltaVsLowest: number | null; // chosen - lowestComplete (> 0 means paid premium over lowest)
  marketSpread: number | null;
  theoreticalSplitSavings: number | null;
  budgetPosition: "under" | "over" | "unquoted";
  quoteCoverageStatus: "complete" | "partial" | "none";
}

export interface CategoryComparisonDetail {
  projectId: string;
  projectName: string;
  projectStatus: ProjectStatus;
  category: MaterialCategory;
  activeItemsCount: number;
  selectedItemsCount: number;
  totalVendorsCount: number;
  completeVendorsCount: number;
  chosenVendor: VendorSummary | null;
  chosenIsComplete: boolean;
  selectionMode: "manual" | "auto" | "none";
  nextEligibleOffer: VendorSummary | null;
  lowestCompleteOffer: VendorSummary | null;
  deltaVsNextEligible: number | null; // nextEligible.totalQuote - chosenVendor.totalQuote (only when chosen is Complete and >=2 complete)
  spreadHighestMinusLowest: number | null;
  splitOrderSavingsVsChosen: number | null;
  isComparable: boolean;
}

export interface TemporalMonthPoint {
  monthKey: string; // YYYY-MM
  completeQuotesCount: number;
  projectsCount: number;
  categoriesCount: number;
  quotedTotalSum: number;
}

export interface TemporalEvolutionSummary {
  hasSufficientHistory: boolean;
  distinctMonthsCount: number;
  completeQuotesWithDateCount: number;
  totalCompleteQuotesCount: number;
  points: TemporalMonthPoint[];
}

export interface FinancialPerformanceSummary {
  totalProjectsCount: number;
  projects: ProjectWithAnalytics[];

  // Budgets
  totalBudget: number;
  totalMaterialBudget: number;
  totalEquipmentFuelBudget: number;
  budgetOfQuotedProjects: number;
  budgetOfUnquotedProjects: number;

  // Quoted vs. Awarded (Committed)
  quotedProjectsCount: number;
  totalQuotedConsolidated: number | null;
  totalMaterialsSubtotal: number | null;
  totalFreightTotal: number | null;

  awardedProjectsCount: number;
  awardedProjectsWithQuotesCount: number;
  awardedCommittedTotal: number | null;
  awardedBudgetOfQuoted: number;

  // Budget variance (apples-to-apples across quoted projects only)
  balanceVsBudget: number | null;
  balanceVsBudgetPercent: number | null;
  underBudgetProjectsCount: number;
  underBudgetTotalMargin: number;
  overBudgetProjectsCount: number;
  overBudgetTotalVariance: number; // positive magnitude of over-budget variance
  unquotedProjectsCount: number;

  // Savings (strict separation of Realized vs Potential)
  realizedSavingsAvailable: false;
  awardedQuoteBasedDelta: number | null; // strictly labeled as quote-based reference, never invoice-realized
  selectedVsNextEligibleDelta: number | null; // estimated potential savings (can be negative if manual premium exceeds savings)
  lowestVsSecondCompleteSavings: number | null;
  manualSelectionDeltaVsLowest: number | null; // > 0 indicates manual choices above lowest complete quote
  comparableCategoriesCount: number;
  comparableProjectsCount: number;
  partialManualSelectionsCount: number;
  totalMarketSpread: number | null;
  theoreticalSplitSavings: number | null;
  splitComparableCategoriesCount: number;

  // Coverage & completeness
  fullyQuotedProjectsCount: number;
  partiallyQuotedProjectsCount: number;
  projectsWithCompleteQuoteCount: number;
  totalActiveCategoriesCount: number;
  categoriesWithCompleteQuoteCount: number;
  categoriesWithTwoPlusCompleteCount: number;
  categoriesAwaitingCompleteCount: number;

  // Detailed tables & temporal analysis
  categoryRows: CategoryComparisonDetail[];
  temporalEvolution: TemporalEvolutionSummary;
}

/**
 * Parses YYYY-MM-DD, ISO timestamps, or Firestore Timestamp.toString() formats safely.
 */
export function parseFlexibleDate(raw: string | undefined | null): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD (local-safe noon UTC to avoid timezone day-shift)
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    }
    return null;
  }

  // Firestore Timestamp stringified: "Timestamp(seconds=1740000000, nanoseconds=0)"
  const fsMatch = /seconds=(\d+)/.exec(trimmed);
  if (fsMatch) {
    const seconds = Number(fsMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return new Date(seconds * 1000);
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function toMonthKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatMonthKeyLabel(
  monthKey: string,
  locale: "pt-BR" | "en"
): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15));
  const formatted = new Intl.DateTimeFormat(
    locale === "pt-BR" ? "pt-BR" : "en-US",
    {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }
  ).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1).replace(".", "");
}

function getProjectReferenceDate(project: Project): {
  date: Date | null;
  source: "quoteDate" | "updatedAt" | "createdAt" | "none";
} {
  let latestQuoteDate: Date | null = null;
  for (const vendor of project.vendors) {
    const parsed = parseFlexibleDate(vendor.quoteDate);
    if (parsed && (!latestQuoteDate || parsed.getTime() > latestQuoteDate.getTime())) {
      latestQuoteDate = parsed;
    }
  }
  if (latestQuoteDate) {
    return { date: latestQuoteDate, source: "quoteDate" };
  }

  const updated = parseFlexibleDate(project.updatedAt);
  if (updated) return { date: updated, source: "updatedAt" };

  const created = parseFlexibleDate(project.createdAt);
  if (created) return { date: created, source: "createdAt" };

  return { date: null, source: "none" };
}

export function evaluateProjectForAnalytics(
  project: Project
): ProjectWithAnalytics {
  const analytics = computeProjectAnalytics(project);
  const { date: referenceDate, source: referenceDateSource } =
    getProjectReferenceDate(project);
  const referenceMonthKey = referenceDate ? toMonthKey(referenceDate) : null;

  let completeCategoriesCount = 0;
  let comparableCategoriesCount = 0;
  let partialManualSelectionsCount = 0;
  let reliableSavingsAccum = 0;
  let lowestVsSecondAccum = 0;
  let lowestVsSecondCount = 0;
  let manualDeltaAccum = 0;
  let manualDeltaCount = 0;
  let spreadAccum = 0;
  let spreadCount = 0;
  let splitSavingsAccum = 0;
  let splitSavingsCount = 0;

  for (const cat of analytics.categoryAnalytics) {
    if (cat.completeVendors.length >= 1) {
      completeCategoriesCount += 1;
    }

    const chosenIsComplete =
      cat.chosenVendor !== null && cat.chosenVendor.status === "Complete";

    if (
      cat.selectionMode === "manual" &&
      cat.chosenVendor !== null &&
      !chosenIsComplete
    ) {
      partialManualSelectionsCount += 1;
    }

    if (cat.completeVendors.length >= 2) {
      if (cat.lowestCompleteQuote && cat.secondLowestCompleteQuote) {
        lowestVsSecondAccum +=
          cat.secondLowestCompleteQuote.totalQuote -
          cat.lowestCompleteQuote.totalQuote;
        lowestVsSecondCount += 1;
      }

      if (cat.spreadHighestMinusLowest !== null) {
        spreadAccum += cat.spreadHighestMinusLowest;
        spreadCount += 1;
      }

      if (chosenIsComplete && cat.savingsVsNextOffer !== null) {
        reliableSavingsAccum += cat.savingsVsNextOffer;
        comparableCategoriesCount += 1;
      }
    }

    if (
      cat.selectionMode === "manual" &&
      chosenIsComplete &&
      cat.chosenVendor &&
      cat.lowestCompleteQuote &&
      cat.chosenVendor.vendorId !== cat.lowestCompleteQuote.vendorId
    ) {
      manualDeltaAccum +=
        cat.chosenVendor.totalQuote - cat.lowestCompleteQuote.totalQuote;
      manualDeltaCount += 1;
    }

    if (chosenIsComplete && cat.splitOrderSavingsVsChosen !== null) {
      splitSavingsAccum += cat.splitOrderSavingsVsChosen;
      splitSavingsCount += 1;
    }
  }

  const budgetPosition: "under" | "over" | "unquoted" =
    analytics.consolidatedProjectTotal === null ||
    analytics.balanceVsBudget === null
      ? "unquoted"
      : analytics.balanceVsBudget >= 0
        ? "under"
        : "over";

  const quoteCoverageStatus: "complete" | "partial" | "none" =
    analytics.activeCategoriesCount > 0 &&
    completeCategoriesCount >= analytics.activeCategoriesCount
      ? "complete"
      : completeCategoriesCount > 0
        ? "partial"
        : "none";

  return {
    project,
    analytics,
    referenceDate,
    referenceDateSource,
    referenceMonthKey,
    completeCategoriesCount,
    comparableCategoriesCount,
    partialManualSelectionsCount,
    reliablePotentialSavings:
      comparableCategoriesCount > 0
        ? Number(reliableSavingsAccum.toFixed(2))
        : null,
    lowestVsSecondCompleteSavings:
      lowestVsSecondCount > 0
        ? Number(lowestVsSecondAccum.toFixed(2))
        : null,
    manualSelectionDeltaVsLowest:
      manualDeltaCount > 0 ? Number(manualDeltaAccum.toFixed(2)) : null,
    marketSpread: spreadCount > 0 ? Number(spreadAccum.toFixed(2)) : null,
    theoreticalSplitSavings:
      splitSavingsCount > 0 ? Number(splitSavingsAccum.toFixed(2)) : null,
    budgetPosition,
    quoteCoverageStatus,
  };
}

export function getAvailableReferenceMonths(
  evaluatedProjects: ProjectWithAnalytics[]
): string[] {
  const months = new Set<string>();
  for (const item of evaluatedProjects) {
    if (item.referenceMonthKey) {
      months.add(item.referenceMonthKey);
    }
    for (const v of item.project.vendors) {
      const parsed = parseFlexibleDate(v.quoteDate);
      if (parsed) months.add(toMonthKey(parsed));
    }
  }
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function filterEvaluatedProjects(
  evaluatedProjects: ProjectWithAnalytics[],
  filters: AnalyticsFilterState,
  now: Date = new Date()
): ProjectWithAnalytics[] {
  return evaluatedProjects.filter((entry) => {
    if (
      filters.projectId !== "all" &&
      entry.project.id !== filters.projectId
    ) {
      return false;
    }

    if (
      filters.status !== "all" &&
      entry.project.status !== filters.status
    ) {
      return false;
    }

    if (filters.period !== "all") {
      if (filters.period.startsWith("month:")) {
        const targetMonth = filters.period.slice("month:".length);
        const matchesRef = entry.referenceMonthKey === targetMonth;
        const matchesAnyQuote = entry.project.vendors.some((v) => {
          const parsed = parseFlexibleDate(v.quoteDate);
          return parsed ? toMonthKey(parsed) === targetMonth : false;
        });
        if (!matchesRef && !matchesAnyQuote) return false;
      } else {
        if (!entry.referenceDate) return false;
        const days =
          filters.period === "30d"
            ? 30
            : filters.period === "90d"
              ? 90
              : 365;
        const cutoffMs = now.getTime() - days * 24 * 60 * 60 * 1000;
        if (entry.referenceDate.getTime() < cutoffMs) return false;
      }
    }

    return true;
  });
}

export function computeFinancialPerformance(
  filteredProjects: ProjectWithAnalytics[]
): FinancialPerformanceSummary {
  let totalMaterialBudget = 0;
  let totalEquipmentFuelBudget = 0;
  let budgetOfQuotedProjects = 0;
  let budgetOfUnquotedProjects = 0;

  let quotedProjectsCount = 0;
  let totalQuotedAccum = 0;
  let totalMaterialsAccum = 0;
  let totalFreightAccum = 0;

  let awardedProjectsCount = 0;
  let awardedProjectsWithQuotesCount = 0;
  let awardedCommittedAccum = 0;
  let awardedBudgetOfQuoted = 0;
  let awardedQuoteDeltaAccum = 0;
  let awardedQuoteDeltaCount = 0;

  let underBudgetProjectsCount = 0;
  let underBudgetTotalMargin = 0;
  let overBudgetProjectsCount = 0;
  let overBudgetTotalVariance = 0;
  let unquotedProjectsCount = 0;

  let selectedVsNextAccum = 0;
  let comparableCategoriesCount = 0;
  let comparableProjectsCount = 0;
  let lowestVsSecondAccum = 0;
  let lowestVsSecondCount = 0;
  let manualDeltaAccum = 0;
  let manualDeltaCount = 0;
  let partialManualSelectionsCount = 0;
  let spreadAccum = 0;
  let spreadCount = 0;
  let splitSavingsAccum = 0;
  let splitComparableCategoriesCount = 0;

  let fullyQuotedProjectsCount = 0;
  let partiallyQuotedProjectsCount = 0;
  let projectsWithCompleteQuoteCount = 0;
  let totalActiveCategoriesCount = 0;
  let categoriesWithCompleteQuoteCount = 0;
  let categoriesWithTwoPlusCompleteCount = 0;

  const categoryRows: CategoryComparisonDetail[] = [];

  // Temporal aggregation by vendor quoteDate (only Complete vendor quotes)
  const monthBuckets = new Map<
    string,
    {
      completeQuotesCount: number;
      projectIds: Set<string>;
      categoryKeys: Set<string>;
      quotedTotalSum: number;
    }
  >();
  let totalCompleteQuotesCount = 0;
  let completeQuotesWithDateCount = 0;

  for (const entry of filteredProjects) {
    const { project, analytics } = entry;

    totalMaterialBudget += analytics.materialBudget;
    totalEquipmentFuelBudget += analytics.equipmentFuelBudget;

    if (project.status === "awarded") {
      awardedProjectsCount += 1;
    }

    if (analytics.consolidatedProjectTotal !== null) {
      quotedProjectsCount += 1;
      totalQuotedAccum += analytics.consolidatedProjectTotal;
      totalMaterialsAccum += analytics.consolidatedMaterialsSubtotal ?? 0;
      totalFreightAccum += analytics.consolidatedFreightTotal ?? 0;
      budgetOfQuotedProjects += analytics.totalBudget;

      if (project.status === "awarded") {
        awardedProjectsWithQuotesCount += 1;
        awardedCommittedAccum += analytics.consolidatedProjectTotal;
        awardedBudgetOfQuoted += analytics.totalBudget;
      }

      if (analytics.balanceVsBudget !== null) {
        if (analytics.balanceVsBudget >= 0) {
          underBudgetProjectsCount += 1;
          underBudgetTotalMargin += analytics.balanceVsBudget;
        } else {
          overBudgetProjectsCount += 1;
          overBudgetTotalVariance += Math.abs(analytics.balanceVsBudget);
        }
      }
    } else {
      unquotedProjectsCount += 1;
      budgetOfUnquotedProjects += analytics.totalBudget;
    }

    if (entry.quoteCoverageStatus === "complete") {
      fullyQuotedProjectsCount += 1;
      projectsWithCompleteQuoteCount += 1;
    } else if (entry.quoteCoverageStatus === "partial") {
      partiallyQuotedProjectsCount += 1;
      projectsWithCompleteQuoteCount += 1;
    }

    if (entry.comparableCategoriesCount > 0) {
      comparableProjectsCount += 1;
    }

    partialManualSelectionsCount += entry.partialManualSelectionsCount;

    if (
      project.status === "awarded" &&
      entry.reliablePotentialSavings !== null
    ) {
      awardedQuoteDeltaAccum += entry.reliablePotentialSavings;
      awardedQuoteDeltaCount += 1;
    }

    for (const cat of analytics.categoryAnalytics) {
      if (cat.totalMaterialsCount > 0) {
        totalActiveCategoriesCount += 1;
      }

      const completeCount = cat.completeVendors.length;
      if (completeCount >= 1 && cat.totalMaterialsCount > 0) {
        categoriesWithCompleteQuoteCount += 1;
      }
      if (completeCount >= 2 && cat.totalMaterialsCount > 0) {
        categoriesWithTwoPlusCompleteCount += 1;
      }

      const chosenIsComplete =
        cat.chosenVendor !== null && cat.chosenVendor.status === "Complete";

      const nextEligibleOffer =
        cat.chosenVendor && completeCount >= 2
          ? cat.completeVendors.find(
              (v) => v.vendorId !== cat.chosenVendor!.vendorId
            ) ?? null
          : null;

      const isComparable =
        chosenIsComplete && completeCount >= 2 && nextEligibleOffer !== null;

      const deltaVsNextEligible =
        isComparable && cat.chosenVendor && nextEligibleOffer
          ? Number(
              (
                nextEligibleOffer.totalQuote - cat.chosenVendor.totalQuote
              ).toFixed(2)
            )
          : null;

      if (deltaVsNextEligible !== null) {
        selectedVsNextAccum += deltaVsNextEligible;
        comparableCategoriesCount += 1;
      }

      if (
        completeCount >= 2 &&
        cat.lowestCompleteQuote &&
        cat.secondLowestCompleteQuote
      ) {
        lowestVsSecondAccum +=
          cat.secondLowestCompleteQuote.totalQuote -
          cat.lowestCompleteQuote.totalQuote;
        lowestVsSecondCount += 1;
      }

      if (
        cat.selectionMode === "manual" &&
        chosenIsComplete &&
        cat.chosenVendor &&
        cat.lowestCompleteQuote &&
        cat.chosenVendor.vendorId !== cat.lowestCompleteQuote.vendorId
      ) {
        manualDeltaAccum +=
          cat.chosenVendor.totalQuote - cat.lowestCompleteQuote.totalQuote;
        manualDeltaCount += 1;
      }

      if (cat.spreadHighestMinusLowest !== null) {
        spreadAccum += cat.spreadHighestMinusLowest;
        spreadCount += 1;
      }

      if (chosenIsComplete && cat.splitOrderSavingsVsChosen !== null) {
        splitSavingsAccum += cat.splitOrderSavingsVsChosen;
        splitComparableCategoriesCount += 1;
      }

      categoryRows.push({
        projectId: project.id,
        projectName: project.name,
        projectStatus: project.status,
        category: cat.category,
        activeItemsCount: cat.totalMaterialsCount,
        selectedItemsCount: cat.selectedItems.length,
        totalVendorsCount: cat.vendors.length,
        completeVendorsCount: completeCount,
        chosenVendor: cat.chosenVendor,
        chosenIsComplete,
        selectionMode: cat.selectionMode,
        nextEligibleOffer,
        lowestCompleteOffer: cat.lowestCompleteQuote,
        deltaVsNextEligible,
        spreadHighestMinusLowest: cat.spreadHighestMinusLowest,
        splitOrderSavingsVsChosen: chosenIsComplete
          ? cat.splitOrderSavingsVsChosen
          : null,
        isComparable,
      });

      // Temporal tracking on Complete vendor quotes
      for (const completeVendor of cat.completeVendors) {
        totalCompleteQuotesCount += 1;
        const parsedDate = parseFlexibleDate(completeVendor.quoteDate);
        if (parsedDate) {
          completeQuotesWithDateCount += 1;
          const mKey = toMonthKey(parsedDate);
          if (!monthBuckets.has(mKey)) {
            monthBuckets.set(mKey, {
              completeQuotesCount: 0,
              projectIds: new Set<string>(),
              categoryKeys: new Set<string>(),
              quotedTotalSum: 0,
            });
          }
          const bucket = monthBuckets.get(mKey)!;
          bucket.completeQuotesCount += 1;
          bucket.projectIds.add(project.id);
          bucket.categoryKeys.add(`${project.id}::${cat.category}`);
          bucket.quotedTotalSum += completeVendor.totalQuote;
        }
      }
    }
  }

  const totalBudget = Number(
    (totalMaterialBudget + totalEquipmentFuelBudget).toFixed(2)
  );
  const totalQuotedConsolidated =
    quotedProjectsCount > 0 ? Number(totalQuotedAccum.toFixed(2)) : null;
  const totalMaterialsSubtotal =
    quotedProjectsCount > 0 ? Number(totalMaterialsAccum.toFixed(2)) : null;
  const totalFreightTotal =
    quotedProjectsCount > 0 ? Number(totalFreightAccum.toFixed(2)) : null;

  const awardedCommittedTotal =
    awardedProjectsWithQuotesCount > 0
      ? Number(awardedCommittedAccum.toFixed(2))
      : null;

  const balanceVsBudget =
    totalQuotedConsolidated !== null
      ? Number((budgetOfQuotedProjects - totalQuotedConsolidated).toFixed(2))
      : null;

  const balanceVsBudgetPercent =
    balanceVsBudget !== null && budgetOfQuotedProjects > 0
      ? Number(((balanceVsBudget / budgetOfQuotedProjects) * 100).toFixed(2))
      : null;

  const sortedPoints: TemporalMonthPoint[] = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, data]) => ({
      monthKey,
      completeQuotesCount: data.completeQuotesCount,
      projectsCount: data.projectIds.size,
      categoriesCount: data.categoryKeys.size,
      quotedTotalSum: Number(data.quotedTotalSum.toFixed(2)),
    }));

  const categoriesAwaitingCompleteCount = Math.max(
    0,
    totalActiveCategoriesCount - categoriesWithCompleteQuoteCount
  );

  return {
    totalProjectsCount: filteredProjects.length,
    projects: filteredProjects,

    totalBudget,
    totalMaterialBudget: Number(totalMaterialBudget.toFixed(2)),
    totalEquipmentFuelBudget: Number(totalEquipmentFuelBudget.toFixed(2)),
    budgetOfQuotedProjects: Number(budgetOfQuotedProjects.toFixed(2)),
    budgetOfUnquotedProjects: Number(budgetOfUnquotedProjects.toFixed(2)),

    quotedProjectsCount,
    totalQuotedConsolidated,
    totalMaterialsSubtotal,
    totalFreightTotal,

    awardedProjectsCount,
    awardedProjectsWithQuotesCount,
    awardedCommittedTotal,
    awardedBudgetOfQuoted: Number(awardedBudgetOfQuoted.toFixed(2)),

    balanceVsBudget,
    balanceVsBudgetPercent,
    underBudgetProjectsCount,
    underBudgetTotalMargin: Number(underBudgetTotalMargin.toFixed(2)),
    overBudgetProjectsCount,
    overBudgetTotalVariance: Number(overBudgetTotalVariance.toFixed(2)),
    unquotedProjectsCount,

    realizedSavingsAvailable: false,
    awardedQuoteBasedDelta:
      awardedQuoteDeltaCount > 0
        ? Number(awardedQuoteDeltaAccum.toFixed(2))
        : null,
    selectedVsNextEligibleDelta:
      comparableCategoriesCount > 0
        ? Number(selectedVsNextAccum.toFixed(2))
        : null,
    lowestVsSecondCompleteSavings:
      lowestVsSecondCount > 0
        ? Number(lowestVsSecondAccum.toFixed(2))
        : null,
    manualSelectionDeltaVsLowest:
      manualDeltaCount > 0 ? Number(manualDeltaAccum.toFixed(2)) : null,
    comparableCategoriesCount,
    comparableProjectsCount,
    partialManualSelectionsCount,
    totalMarketSpread:
      spreadCount > 0 ? Number(spreadAccum.toFixed(2)) : null,
    theoreticalSplitSavings:
      splitComparableCategoriesCount > 0
        ? Number(splitSavingsAccum.toFixed(2))
        : null,
    splitComparableCategoriesCount,

    fullyQuotedProjectsCount,
    partiallyQuotedProjectsCount,
    projectsWithCompleteQuoteCount,
    totalActiveCategoriesCount,
    categoriesWithCompleteQuoteCount,
    categoriesWithTwoPlusCompleteCount,
    categoriesAwaitingCompleteCount,

    categoryRows,
    temporalEvolution: {
      hasSufficientHistory: sortedPoints.length >= 2,
      distinctMonthsCount: sortedPoints.length,
      completeQuotesWithDateCount,
      totalCompleteQuotesCount,
      points: sortedPoints,
    },
  };
}
