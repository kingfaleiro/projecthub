import {
  CategoryQuoteAnalytics,
  CheckStatus,
  ComparisonRow,
  EvaluatedMaterial,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  MaterialItem,
  Project,
  ProjectAnalytics,
  VendorQuote,
  VendorQuoteStatus,
  VendorSummary,
} from "./types";

const EPSILON = 1e-9;

function normalizeKey(value: string | undefined | null): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function formatQuoteItem(
  material: string,
  finish: string,
  unit: string
): string {
  const m = material.trim();
  const f = finish.trim();
  const u = unit.trim();

  if (!m && !f && !u) return "";
  const base = f ? `${m} • ${f}` : m;
  return u ? `${base} [${u}]` : base;
}

/**
 * Evaluates all material items in a project applying the EXACT Check column rules
 * in strict priority order:
 * 1. If Unit is empty -> "Add unit"
 * 2. If MBT Qty or Final Qty is missing AND another item with same Material + Finish (case-insensitive) uses a different Unit -> "Check units"
 * 3. If MBT Qty is empty -> "No MBT qty"
 * 4. If Final Qty is empty -> "No final qty"
 * 5. If Difference === 0 -> "Match"
 * 6. If Difference > 0 -> "Over"
 * 7. If Difference < 0 -> "Under"
 */
export function evaluateMaterials(
  materials: MaterialItem[]
): EvaluatedMaterial[] {
  const unitsByMaterialFinish = new Map<string, Set<string>>();

  for (const item of materials) {
    const matKey = normalizeKey(item.material);
    const finKey = normalizeKey(item.finish);
    const unitKey = normalizeKey(item.unit);

    if (!matKey || !unitKey) continue;
    const compositeKey = `${matKey}|||${finKey}`;
    if (!unitsByMaterialFinish.has(compositeKey)) {
      unitsByMaterialFinish.set(compositeKey, new Set<string>());
    }
    unitsByMaterialFinish.get(compositeKey)!.add(unitKey);
  }

  return materials.map((item) => {
    const trimmedUnit = (item.unit ?? "").trim();
    const hasMbt =
      item.mbtQty !== null &&
      item.mbtQty !== undefined &&
      !Number.isNaN(item.mbtQty);
    const hasFinal =
      item.finalQty !== null &&
      item.finalQty !== undefined &&
      !Number.isNaN(item.finalQty);

    const difference =
      hasMbt && hasFinal
        ? Number(((item.finalQty as number) - (item.mbtQty as number)).toFixed(4))
        : null;

    let check: CheckStatus;

    if (trimmedUnit === "") {
      check = "Add unit";
    } else {
      const matKey = normalizeKey(item.material);
      const finKey = normalizeKey(item.finish);
      const unitKey = normalizeKey(trimmedUnit);
      const compositeKey = `${matKey}|||${finKey}`;
      const unitSet = matKey ? unitsByMaterialFinish.get(compositeKey) : undefined;
      const hasDifferentUnitSibling =
        unitSet !== undefined &&
        (unitSet.size > 1 || (unitSet.size === 1 && !unitSet.has(unitKey)));

      if ((!hasMbt || !hasFinal) && hasDifferentUnitSibling) {
        check = "Check units";
      } else if (!hasMbt) {
        check = "No MBT qty";
      } else if (!hasFinal) {
        check = "No final qty";
      } else if (Math.abs(difference as number) < EPSILON) {
        check = "Match";
      } else if ((difference as number) > 0) {
        check = "Over";
      } else {
        check = "Under";
      }
    }

    return {
      ...item,
      difference,
      check,
      quoteItem: formatQuoteItem(item.material, item.finish, item.unit),
    };
  });
}

function buildComparisonRowsForScope(
  items: EvaluatedMaterial[],
  vendors: VendorQuote[]
): ComparisonRow[] {
  return items.map((item) => {
    const qty = item.finalQty as number;
    let lowestUnit: number | null = null;
    let lowestVendorNames: string[] = [];

    for (const vendor of vendors) {
      const rawPrice = vendor.prices[item.id];
      const validPrice =
        rawPrice !== null &&
        rawPrice !== undefined &&
        !Number.isNaN(rawPrice) &&
        rawPrice > 0
          ? rawPrice
          : null;

      if (validPrice !== null) {
        if (lowestUnit === null || validPrice < lowestUnit - EPSILON) {
          lowestUnit = validPrice;
          lowestVendorNames = [vendor.name];
        } else if (Math.abs(validPrice - lowestUnit) <= EPSILON) {
          lowestVendorNames.push(vendor.name);
        }
      }
    }

    const vendorCells: ComparisonRow["vendorCells"] = {};
    for (const vendor of vendors) {
      const rawPrice = vendor.prices[item.id];
      const validPrice =
        rawPrice !== null &&
        rawPrice !== undefined &&
        !Number.isNaN(rawPrice) &&
        rawPrice > 0
          ? rawPrice
          : null;

      vendorCells[vendor.id] = {
        unitPrice: validPrice,
        subtotal:
          validPrice !== null ? Number((qty * validPrice).toFixed(2)) : null,
        isLowest:
          validPrice !== null &&
          lowestUnit !== null &&
          Math.abs(validPrice - lowestUnit) <= EPSILON,
      };
    }

    return {
      item,
      qty,
      vendorCells,
      lowestUnit,
      lowestVendorNames,
      lowestVendorLabel:
        lowestVendorNames.length === 0
          ? "—"
          : lowestVendorNames.length === 1
            ? lowestVendorNames[0]
            : `Empate (${lowestVendorNames.join(", ")})`,
    };
  });
}

export function computeProjectAnalytics(project: Project): ProjectAnalytics {
  const evaluated = evaluateMaterials(project.materials);
  const materialMap = new Map<string, EvaluatedMaterial>(
    evaluated.map((m) => [m.id, m])
  );

  const statusCounts: Record<CheckStatus, number> = {
    "Add unit": 0,
    "Check units": 0,
    "No MBT qty": 0,
    "No final qty": 0,
    Match: 0,
    Over: 0,
    Under: 0,
  };

  let itemsWithBothQty = 0;
  let eligibleForQuoteCount = 0;

  for (const item of evaluated) {
    statusCounts[item.check] += 1;
    if (
      item.mbtQty !== null &&
      item.mbtQty !== undefined &&
      item.finalQty !== null &&
      item.finalQty !== undefined
    ) {
      itemsWithBothQty += 1;
    }
    if (
      item.finalQty !== null &&
      item.finalQty !== undefined &&
      item.finalQty > 0
    ) {
      eligibleForQuoteCount += 1;
    }
  }

  const unitReviewCount =
    statusCounts["Check units"] + statusCounts["Add unit"];
  const alertsCount =
    unitReviewCount +
    statusCounts["No MBT qty"] +
    statusCounts["No final qty"] +
    statusCounts["Over"];

  const dashboardStatusDistribution = [
    {
      key: "Match",
      label: "Match",
      count: statusCounts["Match"],
      color: "#34D399",
    },
    {
      key: "Under",
      label: "Under",
      count: statusCounts["Under"],
      color: "#22D3EE",
    },
    {
      key: "Over",
      label: "Over",
      count: statusCounts["Over"],
      color: "#FB7185",
    },
    {
      key: "Unit review",
      label: "Unit review",
      count: unitReviewCount,
      color: "#FBBF24",
    },
    {
      key: "No final qty",
      label: "No final qty",
      count: statusCounts["No final qty"],
      color: "#64748B",
    },
    {
      key: "No MBT qty",
      label: "No MBT qty",
      count: statusCounts["No MBT qty"],
      color: "#475569",
    },
  ];

  // Selected quote items that exist and have Final Qty > 0
  const selectedIdSet = new Set<string>();
  const selectedEligibleItems: EvaluatedMaterial[] = [];
  for (const itemId of project.selectedQuoteItemIds) {
    if (selectedIdSet.has(itemId)) continue;
    const item = materialMap.get(itemId);
    if (item && item.finalQty !== null && item.finalQty > 0) {
      selectedEligibleItems.push(item);
      selectedIdSet.add(itemId);
    }
  }

  // Group materials by category
  const materialsByCategory = new Map<MaterialCategory, EvaluatedMaterial[]>();
  for (const item of evaluated) {
    if (!materialsByCategory.has(item.category)) {
      materialsByCategory.set(item.category, []);
    }
    materialsByCategory.get(item.category)!.push(item);
  }

  // Determine active categories (any category with >= 1 material OR >= 1 explicitly scoped vendor)
  const explicitVendorCategories = new Set<MaterialCategory>();
  for (const v of project.vendors) {
    if (v.category) explicitVendorCategories.add(v.category);
  }

  const defaultCategoriesSet = new Set<string>(MATERIAL_CATEGORIES);
  const customCategories = new Set<string>();
  for (const cat of materialsByCategory.keys()) {
    if (!defaultCategoriesSet.has(cat)) customCategories.add(cat);
  }
  for (const cat of explicitVendorCategories) {
    if (!defaultCategoriesSet.has(cat)) customCategories.add(cat);
  }

  const orderedCategories: MaterialCategory[] = [
    ...MATERIAL_CATEGORIES.filter(
      (cat) =>
        (materialsByCategory.get(cat)?.length ?? 0) > 0 ||
        explicitVendorCategories.has(cat)
    ),
    ...Array.from(customCategories).sort((a, b) => a.localeCompare(b)),
  ];

  // Track legacy uncategorized vendors so their single legacy freight is never double-counted across categories
  const legacyVendors = project.vendors.filter((v) => !v.category);
  const legacyFreightAssigned = new Set<string>();

  const categoryAnalytics: CategoryQuoteAnalytics[] = orderedCategories.map(
    (category) => {
      const catAllMaterials = materialsByCategory.get(category) ?? [];
      const eligibleItems = catAllMaterials.filter(
        (m) => m.finalQty !== null && m.finalQty > 0
      );
      const selectedItems = eligibleItems.filter((m) =>
        selectedIdSet.has(m.id)
      );
      const catItemIds = new Set(catAllMaterials.map((m) => m.id));

      // Vendors scoped explicitly to this category + legacy vendors that have priced items in this category
      // (or all legacy vendors if no categorized vendors exist yet for this category and legacy vendors exist)
      const explicitVendors = project.vendors.filter(
        (v) => v.category === category
      );
      const relevantLegacyVendors = legacyVendors.filter((v) => {
        const hasPriceInCat = Object.entries(v.prices).some(
          ([itemId, price]) =>
            catItemIds.has(itemId) &&
            price !== null &&
            price !== undefined &&
            price > 0
        );
        if (hasPriceInCat) return true;
        return explicitVendors.length === 0 && catAllMaterials.length > 0;
      });

      const catVendors = [...explicitVendors, ...relevantLegacyVendors];
      const catComparisonRows = buildComparisonRowsForScope(
        selectedItems,
        catVendors
      );
      const totalSelectedCount = catComparisonRows.length;

      const catVendorSummaries: VendorSummary[] = catVendors.map((vendor) => {
        let quotedItemsCount = 0;
        let itemsSubtotal = 0;

        for (const row of catComparisonRows) {
          const cell = row.vendorCells[vendor.id];
          if (cell && cell.unitPrice !== null && cell.unitPrice > 0) {
            quotedItemsCount += 1;
            itemsSubtotal += cell.subtotal ?? 0;
          }
        }

        // For category-scoped vendors, always use their freight.
        // For legacy uncategorized vendors, only count freight once on their first category with prices.
        let freight = 0;
        const rawFreight = Number.isFinite(vendor.freight)
          ? Math.max(0, vendor.freight)
          : 0;
        if (vendor.category) {
          freight = rawFreight;
        } else if (
          quotedItemsCount > 0 &&
          !legacyFreightAssigned.has(vendor.id)
        ) {
          freight = rawFreight;
          legacyFreightAssigned.add(vendor.id);
        }

        const totalQuote = Number((itemsSubtotal + freight).toFixed(2));

        let status: VendorQuoteStatus;
        if (totalSelectedCount === 0) {
          status = "Awaiting items";
        } else if (quotedItemsCount === totalSelectedCount) {
          status = "Complete";
        } else {
          status = "Pending";
        }

        const completionPercent =
          totalSelectedCount > 0
            ? Math.round((quotedItemsCount / totalSelectedCount) * 100)
            : 0;

        return {
          vendorId: vendor.id,
          category,
          name: vendor.name,
          quoteDate: vendor.quoteDate,
          freight,
          quotedItemsCount,
          totalEligibleItemsCount: totalSelectedCount,
          completionPercent,
          itemsSubtotal: Number(itemsSubtotal.toFixed(2)),
          totalQuote,
          status,
        };
      });

      const completeVendors = [...catVendorSummaries]
        .filter((v) => v.status === "Complete")
        .sort((a, b) => a.totalQuote - b.totalQuote);

      const lowestCompleteQuote = completeVendors[0] ?? null;
      const secondLowestCompleteQuote = completeVendors[1] ?? null;
      const highestCompleteQuote =
        completeVendors.length > 0
          ? completeVendors[completeVendors.length - 1]
          : null;

      // Optional manual chosen vendor override for this category
      const manualSelectedVendorId =
        project.selectedVendorByCategory?.[category] ?? null;
      const manualVendorSummary = manualSelectedVendorId
        ? catVendorSummaries.find(
            (v) => v.vendorId === manualSelectedVendorId
          ) ?? null
        : null;

      let chosenVendor: VendorSummary | null = null;
      let selectionMode: "manual" | "auto" | "none" = "none";
      if (manualVendorSummary) {
        chosenVendor = manualVendorSummary;
        selectionMode = "manual";
      } else if (lowestCompleteQuote) {
        chosenVendor = lowestCompleteQuote;
        selectionMode = "auto";
      }

      const spreadHighestMinusLowest =
        lowestCompleteQuote &&
        highestCompleteQuote &&
        completeVendors.length >= 2
          ? Number(
              (
                highestCompleteQuote.totalQuote - lowestCompleteQuote.totalQuote
              ).toFixed(2)
            )
          : null;

      // Savings vs next best complete offer (positive when chosen is cheaper than next offer)
      let savingsVsNextOffer: number | null = null;
      if (chosenVendor && completeVendors.length >= 2) {
        const nextBestOther = completeVendors.find(
          (v) => v.vendorId !== chosenVendor.vendorId
        );
        if (nextBestOther) {
          savingsVsNextOffer = Number(
            (nextBestOther.totalQuote - chosenVendor.totalQuote).toFixed(2)
          );
        }
      }

      // Split Order within this category
      let splitOrderAccum = 0;
      let splitOrderPricedCount = 0;
      for (const row of catComparisonRows) {
        if (row.lowestUnit !== null) {
          splitOrderAccum += row.qty * row.lowestUnit;
          splitOrderPricedCount += 1;
        }
      }
      const splitOrderTotal =
        splitOrderPricedCount > 0
          ? Number(splitOrderAccum.toFixed(2))
          : null;

      const splitOrderSavingsVsChosen =
        splitOrderTotal !== null &&
        chosenVendor !== null &&
        splitOrderPricedCount === totalSelectedCount
          ? Number((chosenVendor.itemsSubtotal - splitOrderTotal).toFixed(2))
          : null;

      return {
        category,
        totalMaterialsCount: catAllMaterials.length,
        eligibleItems,
        selectedItems,
        comparisonRows: catComparisonRows,
        vendors: catVendors,
        vendorSummaries: catVendorSummaries,
        completeVendors,
        lowestCompleteQuote,
        secondLowestCompleteQuote,
        highestCompleteQuote,
        manualSelectedVendorId: manualVendorSummary
          ? manualVendorSummary.vendorId
          : null,
        chosenVendor,
        selectionMode,
        spreadHighestMinusLowest,
        savingsVsNextOffer,
        splitOrderTotal,
        splitOrderPricedCount,
        splitOrderSelectedCount: totalSelectedCount,
        splitOrderSavingsVsChosen,
      };
    }
  );

  // Consolidated Project Totals across all categories
  const activeCategoriesCount = categoryAnalytics.filter(
    (c) => c.totalMaterialsCount > 0
  ).length;
  const quotedCategories = categoryAnalytics.filter(
    (c) => c.chosenVendor !== null
  );
  const quotedCategoriesCount = quotedCategories.length;

  const consolidatedMaterialsSubtotal =
    quotedCategoriesCount > 0
      ? Number(
          quotedCategories
            .reduce((acc, c) => acc + (c.chosenVendor?.itemsSubtotal ?? 0), 0)
            .toFixed(2)
        )
      : null;

  const consolidatedFreightTotal =
    quotedCategoriesCount > 0
      ? Number(
          quotedCategories
            .reduce((acc, c) => acc + (c.chosenVendor?.freight ?? 0), 0)
            .toFixed(2)
        )
      : null;

  const consolidatedProjectTotal =
    quotedCategoriesCount > 0
      ? Number(
          quotedCategories
            .reduce((acc, c) => acc + (c.chosenVendor?.totalQuote ?? 0), 0)
            .toFixed(2)
        )
      : null;

  const categoriesWithSavings = categoryAnalytics.filter(
    (c) => c.savingsVsNextOffer !== null
  );
  const consolidatedSavingsVsNextOffer =
    categoriesWithSavings.length > 0
      ? Number(
          categoriesWithSavings
            .reduce((acc, c) => acc + (c.savingsVsNextOffer ?? 0), 0)
            .toFixed(2)
        )
      : null;

  const categoriesWithSplit = categoryAnalytics.filter(
    (c) => c.splitOrderTotal !== null
  );
  const consolidatedSplitOrderTotal =
    categoriesWithSplit.length > 0
      ? Number(
          categoriesWithSplit
            .reduce((acc, c) => acc + (c.splitOrderTotal ?? 0), 0)
            .toFixed(2)
        )
      : null;

  const totalBudget = Number(
    (project.materialBudget + project.equipmentFuelBudget).toFixed(2)
  );

  const balanceVsBudget =
    consolidatedProjectTotal !== null
      ? Number((totalBudget - consolidatedProjectTotal).toFixed(2))
      : null;

  const balanceVsBudgetPercent =
    balanceVsBudget !== null && totalBudget > 0
      ? Number(((balanceVsBudget / totalBudget) * 100).toFixed(2))
      : null;

  // Flat rollups for backwards-compatible consumers
  const allVendorSummaries = categoryAnalytics.flatMap((c) => c.vendorSummaries);
  const allCompleteVendors = categoryAnalytics.flatMap((c) => c.completeVendors);
  const allComparisonRows = categoryAnalytics.flatMap((c) => c.comparisonRows);

  const syntheticConsolidatedSummary: VendorSummary | null =
    consolidatedProjectTotal !== null &&
    consolidatedMaterialsSubtotal !== null &&
    consolidatedFreightTotal !== null
      ? {
          vendorId: "consolidated",
          name:
            quotedCategoriesCount === 1
              ? quotedCategories[0].chosenVendor!.name
              : `${quotedCategoriesCount} categorias`,
          quoteDate: "",
          freight: consolidatedFreightTotal,
          quotedItemsCount: quotedCategories.reduce(
            (acc, c) => acc + (c.chosenVendor?.quotedItemsCount ?? 0),
            0
          ),
          totalEligibleItemsCount: selectedEligibleItems.length,
          completionPercent:
            activeCategoriesCount > 0
              ? Math.round(
                  (quotedCategoriesCount / activeCategoriesCount) * 100
                )
              : 0,
          itemsSubtotal: consolidatedMaterialsSubtotal,
          totalQuote: consolidatedProjectTotal,
          status:
            activeCategoriesCount > 0 &&
            quotedCategoriesCount >= activeCategoriesCount
              ? "Complete"
              : "Pending",
        }
      : null;

  const splitOrderPricedCount = categoryAnalytics.reduce(
    (acc, c) => acc + c.splitOrderPricedCount,
    0
  );
  const splitOrderSelectedCount = categoryAnalytics.reduce(
    (acc, c) => acc + c.splitOrderSelectedCount,
    0
  );
  const splitOrderSavingsVsLowestVendor =
    consolidatedSplitOrderTotal !== null &&
    consolidatedMaterialsSubtotal !== null &&
    splitOrderPricedCount === splitOrderSelectedCount &&
    splitOrderSelectedCount > 0
      ? Number(
          (consolidatedMaterialsSubtotal - consolidatedSplitOrderTotal).toFixed(
            2
          )
        )
      : null;

  const categoriesWithSpread = categoryAnalytics.filter(
    (c) => c.spreadHighestMinusLowest !== null
  );
  const consolidatedSpread =
    categoriesWithSpread.length > 0
      ? Number(
          categoriesWithSpread
            .reduce((acc, c) => acc + (c.spreadHighestMinusLowest ?? 0), 0)
            .toFixed(2)
        )
      : null;

  return {
    totalBudget,
    materialBudget: project.materialBudget,
    equipmentFuelBudget: project.equipmentFuelBudget,
    totalItems: evaluated.length,
    itemsWithBothQty,
    itemsWithBothQtyPercent:
      evaluated.length > 0
        ? Math.round((itemsWithBothQty / evaluated.length) * 100)
        : 0,
    eligibleForQuoteCount,
    statusCounts,
    dashboardStatusDistribution,
    alertsCount,
    unitReviewCount,

    categoryAnalytics,
    activeCategoriesCount,
    quotedCategoriesCount,
    consolidatedMaterialsSubtotal,
    consolidatedFreightTotal,
    consolidatedProjectTotal,
    consolidatedSavingsVsNextOffer,
    consolidatedSplitOrderTotal,

    vendorSummaries: allVendorSummaries,
    completeVendors: allCompleteVendors,
    lowestCompleteQuote: syntheticConsolidatedSummary,
    secondLowestCompleteQuote: null,
    highestCompleteQuote: null,
    balanceVsBudget,
    balanceVsBudgetPercent,
    savingsVsNextOffer: consolidatedSavingsVsNextOffer,
    spreadHighestMinusLowest: consolidatedSpread,
    splitOrderTotal: consolidatedSplitOrderTotal,
    splitOrderPricedCount,
    splitOrderSelectedCount,
    splitOrderSavingsVsLowestVendor,
    comparisonRows: allComparisonRows,
  };
}
