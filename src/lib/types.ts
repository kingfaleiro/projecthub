export const MATERIAL_CATEGORIES = [
  "James Hardie",
  "AWB",
  "CertainTeed",
  "Equipment",
  "Fasteners",
  "Fry Reglet",
  "Nichiha",
  "Wood",
  "Other",
] as const;

export type DefaultMaterialCategory = (typeof MATERIAL_CATEGORIES)[number];
export type MaterialCategory = string;

export type CheckStatus =
  | "Add unit"
  | "Check units"
  | "No MBT qty"
  | "No final qty"
  | "Match"
  | "Over"
  | "Under";

export type VendorQuoteStatus = "Awaiting items" | "Pending" | "Complete";

export type ProjectStatus = "active" | "review" | "awarded" | "archived";

export interface MaterialItem {
  id: string;
  category: MaterialCategory;
  material: string;
  finish: string;
  unit: string;
  mbtQty: number | null;
  finalQty: number | null;
  sortOrder: number;
}

export interface VendorQuote {
  id: string;
  category?: MaterialCategory; // Scopes quote & freight to a product category (undefined = legacy)
  name: string;
  quoteDate: string; // YYYY-MM-DD
  freight: number;
  prices: Record<string, number | null>; // itemId -> unit price
}

export interface Project {
  id: string;
  name: string;
  code?: string;
  location?: string;
  revision: string; // e.g., "MBT R5"
  materialBudget: number;
  equipmentFuelBudget: number;
  ownerId: string;
  status: ProjectStatus;
  selectedQuoteItemIds: string[];
  selectedVendorByCategory?: Partial<Record<MaterialCategory, string>>; // Optional manual chosen vendor per category
  materials: MaterialItem[];
  vendors: VendorQuote[];
  createdAt: string;
  updatedAt: string;
}

export interface EvaluatedMaterial extends MaterialItem {
  difference: number | null;
  check: CheckStatus;
  quoteItem: string;
}

export interface VendorSummary {
  vendorId: string;
  category?: MaterialCategory;
  name: string;
  quoteDate: string;
  freight: number;
  quotedItemsCount: number;
  totalEligibleItemsCount: number;
  completionPercent: number;
  itemsSubtotal: number;
  totalQuote: number;
  status: VendorQuoteStatus;
}

export interface ComparisonRow {
  item: EvaluatedMaterial;
  qty: number;
  vendorCells: Record<
    string,
    {
      unitPrice: number | null;
      subtotal: number | null;
      isLowest: boolean;
    }
  >;
  lowestUnit: number | null;
  lowestVendorNames: string[];
  lowestVendorLabel: string;
}

export interface CategoryQuoteAnalytics {
  category: MaterialCategory;
  totalMaterialsCount: number;
  eligibleItems: EvaluatedMaterial[];
  selectedItems: EvaluatedMaterial[];
  comparisonRows: ComparisonRow[];
  vendors: VendorQuote[];
  vendorSummaries: VendorSummary[];
  completeVendors: VendorSummary[];
  lowestCompleteQuote: VendorSummary | null;
  secondLowestCompleteQuote: VendorSummary | null;
  highestCompleteQuote: VendorSummary | null;
  manualSelectedVendorId: string | null;
  chosenVendor: VendorSummary | null;
  selectionMode: "manual" | "auto" | "none";
  spreadHighestMinusLowest: number | null;
  savingsVsNextOffer: number | null;
  splitOrderTotal: number | null;
  splitOrderPricedCount: number;
  splitOrderSelectedCount: number;
  splitOrderSavingsVsChosen: number | null;
}

export interface ProjectAnalytics {
  totalBudget: number;
  materialBudget: number;
  equipmentFuelBudget: number;
  totalItems: number;
  itemsWithBothQty: number;
  itemsWithBothQtyPercent: number;
  eligibleForQuoteCount: number;
  statusCounts: Record<CheckStatus, number>;
  dashboardStatusDistribution: {
    key: string;
    label: string;
    count: number;
    color: string;
  }[];
  alertsCount: number;
  unitReviewCount: number;

  // Per-category quoting & consolidated project dashboard
  categoryAnalytics: CategoryQuoteAnalytics[];
  activeCategoriesCount: number;
  quotedCategoriesCount: number;
  consolidatedMaterialsSubtotal: number | null;
  consolidatedFreightTotal: number | null;
  consolidatedProjectTotal: number | null;
  consolidatedSavingsVsNextOffer: number | null;
  consolidatedSplitOrderTotal: number | null;

  // Project-level summary fields (aligned with consolidated multi-category totals)
  vendorSummaries: VendorSummary[];
  completeVendors: VendorSummary[];
  lowestCompleteQuote: VendorSummary | null;
  secondLowestCompleteQuote: VendorSummary | null;
  highestCompleteQuote: VendorSummary | null;
  balanceVsBudget: number | null; // totalBudget - consolidatedProjectTotal
  balanceVsBudgetPercent: number | null;
  savingsVsNextOffer: number | null;
  spreadHighestMinusLowest: number | null;
  splitOrderTotal: number | null;
  splitOrderPricedCount: number;
  splitOrderSelectedCount: number;
  splitOrderSavingsVsLowestVendor: number | null;
  comparisonRows: ComparisonRow[];
}
