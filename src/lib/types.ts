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

export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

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
  vendorSummaries: VendorSummary[];
  completeVendors: VendorSummary[];
  lowestCompleteQuote: VendorSummary | null;
  secondLowestCompleteQuote: VendorSummary | null;
  highestCompleteQuote: VendorSummary | null;
  balanceVsBudget: number | null; // totalBudget - lowestCompleteQuote.totalQuote
  balanceVsBudgetPercent: number | null;
  savingsVsNextOffer: number | null;
  spreadHighestMinusLowest: number | null;
  splitOrderTotal: number | null;
  splitOrderPricedCount: number;
  splitOrderSelectedCount: number;
  splitOrderSavingsVsLowestVendor: number | null;
  comparisonRows: ComparisonRow[];
}
