import {
  CheckStatus,
  ComparisonRow,
  EvaluatedMaterial,
  MaterialItem,
  Project,
  ProjectAnalytics,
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
  // Group distinct non-empty units by (material, finish) key (case-insensitive)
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

    // 1. Unit empty -> "Add unit"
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

      // 2. Missing one of the quantities (MBT or Final) AND another item with same Material + Finish uses a different Unit -> "Check units"
      if ((!hasMbt || !hasFinal) && hasDifferentUnitSibling) {
        check = "Check units";
      } else if (!hasMbt) {
        // 3. MBT Qty empty -> "No MBT qty"
        check = "No MBT qty";
      } else if (!hasFinal) {
        // 4. Final Qty empty -> "No final qty"
        check = "No final qty";
      } else if (Math.abs(difference as number) < EPSILON) {
        // 5. Difference === 0 -> "Match"
        check = "Match";
      } else if ((difference as number) > 0) {
        // 6. Difference > 0 -> "Over"
        check = "Over";
      } else {
        // 7. Difference < 0 -> "Under"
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
    if (item.finalQty !== null && item.finalQty !== undefined && item.finalQty > 0) {
      eligibleForQuoteCount += 1;
    }
  }

  const unitReviewCount = statusCounts["Check units"] + statusCounts["Add unit"];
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
      color: "#10b981",
    },
    {
      key: "Under",
      label: "Under",
      count: statusCounts["Under"],
      color: "#0f766e",
    },
    {
      key: "Over",
      label: "Over",
      count: statusCounts["Over"],
      color: "#f43f5e",
    },
    {
      key: "Unit review",
      label: "Unit review",
      count: unitReviewCount,
      color: "#f59e0b",
    },
    {
      key: "No final qty",
      label: "No final qty",
      count: statusCounts["No final qty"],
      color: "#64748b",
    },
    {
      key: "No MBT qty",
      label: "No MBT qty",
      count: statusCounts["No MBT qty"],
      color: "#94a3b8",
    },
  ];

  // Selected quote items that exist and have Final Qty > 0
  const selectedEligibleItems: EvaluatedMaterial[] = [];
  const seenIds = new Set<string>();
  for (const itemId of project.selectedQuoteItemIds) {
    if (seenIds.has(itemId)) continue;
    const item = materialMap.get(itemId);
    if (item && item.finalQty !== null && item.finalQty > 0) {
      selectedEligibleItems.push(item);
      seenIds.add(itemId);
    }
  }

  // Build comparison rows
  const comparisonRows: ComparisonRow[] = selectedEligibleItems.map((item) => {
    const qty = item.finalQty as number;
    let lowestUnit: number | null = null;
    let lowestVendorNames: string[] = [];

    for (const vendor of project.vendors) {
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
    for (const vendor of project.vendors) {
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
        subtotal: validPrice !== null ? Number((qty * validPrice).toFixed(2)) : null,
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

  // Compute vendor summaries
  const totalSelectedCount = comparisonRows.length;

  const vendorSummaries: VendorSummary[] = project.vendors.map((vendor) => {
    let quotedItemsCount = 0;
    let itemsSubtotal = 0;

    for (const row of comparisonRows) {
      const cell = row.vendorCells[vendor.id];
      if (cell && cell.unitPrice !== null && cell.unitPrice > 0) {
        quotedItemsCount += 1;
        itemsSubtotal += cell.subtotal ?? 0;
      }
    }

    const freight = Number.isFinite(vendor.freight) ? Math.max(0, vendor.freight) : 0;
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

  // Only "Complete" quotes participate in winner & spread calculations
  const completeVendors = [...vendorSummaries]
    .filter((v) => v.status === "Complete")
    .sort((a, b) => a.totalQuote - b.totalQuote);

  const lowestCompleteQuote = completeVendors[0] ?? null;
  const secondLowestCompleteQuote = completeVendors[1] ?? null;
  const highestCompleteQuote =
    completeVendors.length > 0
      ? completeVendors[completeVendors.length - 1]
      : null;

  const totalBudget = Number(
    (project.materialBudget + project.equipmentFuelBudget).toFixed(2)
  );

  const balanceVsBudget = lowestCompleteQuote
    ? Number((totalBudget - lowestCompleteQuote.totalQuote).toFixed(2))
    : null;

  const balanceVsBudgetPercent =
    balanceVsBudget !== null && totalBudget > 0
      ? Number(((balanceVsBudget / totalBudget) * 100).toFixed(2))
      : null;

  const savingsVsNextOffer =
    lowestCompleteQuote && secondLowestCompleteQuote
      ? Number(
          (
            secondLowestCompleteQuote.totalQuote - lowestCompleteQuote.totalQuote
          ).toFixed(2)
        )
      : null;

  const spreadHighestMinusLowest =
    lowestCompleteQuote && highestCompleteQuote && completeVendors.length >= 2
      ? Number(
          (highestCompleteQuote.totalQuote - lowestCompleteQuote.totalQuote).toFixed(2)
        )
      : null;

  // Theoretical Split Order ("Melhor preço por item")
  let splitOrderAccum = 0;
  let splitOrderPricedCount = 0;
  for (const row of comparisonRows) {
    if (row.lowestUnit !== null) {
      splitOrderAccum += row.qty * row.lowestUnit;
      splitOrderPricedCount += 1;
    }
  }
  const splitOrderTotal =
    splitOrderPricedCount > 0 ? Number(splitOrderAccum.toFixed(2)) : null;

  const splitOrderSavingsVsLowestVendor =
    splitOrderTotal !== null &&
    lowestCompleteQuote !== null &&
    splitOrderPricedCount === totalSelectedCount
      ? Number((lowestCompleteQuote.itemsSubtotal - splitOrderTotal).toFixed(2))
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
    vendorSummaries,
    completeVendors,
    lowestCompleteQuote,
    secondLowestCompleteQuote,
    highestCompleteQuote,
    balanceVsBudget,
    balanceVsBudgetPercent,
    savingsVsNextOffer,
    spreadHighestMinusLowest,
    splitOrderTotal,
    splitOrderPricedCount,
    splitOrderSelectedCount: totalSelectedCount,
    splitOrderSavingsVsLowestVendor,
    comparisonRows,
  };
}
