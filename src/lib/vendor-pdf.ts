import {
  CategoryQuoteAnalytics,
  Project,
  ProjectAnalytics,
  VendorQuote,
  VendorSummary,
} from "./types";
import { formatCurrency, formatDateShort, formatNumber } from "./format";
import {
  PDF_COLORS,
  PDF_CONTENT_WIDTH,
  PDF_MARGIN_BOTTOM,
  PDF_MARGIN_TOP,
  PDF_MARGIN_X,
  PDF_PAGE_HEIGHT,
  PdfLocale,
  PdfRgb,
  assemblePdfDocument,
  drawPdfLine,
  drawPdfRect,
  drawPdfText,
  formatPdfTimestamp,
  measurePdfTextWidth,
  slugifyPdfFilenamePart,
  triggerPdfBlobDownload,
  wrapPdfText,
} from "./pdf-core";

export type VendorPdfScope = "summary" | "category";

export interface VendorPdfProjectMeta {
  name: string;
  revision: string;
  code?: string;
  location?: string;
  status: Project["status"];
}

export interface ConsolidatedVendorPdfOptions {
  project: VendorPdfProjectMeta;
  analytics: ProjectAnalytics;
  locale: PdfLocale;
  generatedAt?: Date;
}

export interface CategoryVendorPdfOptions {
  project: VendorPdfProjectMeta;
  categoryData: CategoryQuoteAnalytics;
  locale: PdfLocale;
  generatedAt?: Date;
}

export interface VendorPdfResult {
  bytes: Uint8Array;
  fileName: string;
  pageCount: number;
  scope: VendorPdfScope;
  vendorBandCount: number;
}

const FOOTER_Y = PDF_MARGIN_BOTTOM - 12;
const MIN_BODY_Y = PDF_MARGIN_BOTTOM + 8;
const MAX_VENDORS_PER_BAND = 3;

function getVendorPdfLabels(locale: PdfLocale) {
  if (locale === "pt-BR") {
    return {
      docTitleSummary: "Comparativo de Fornecedores — Resumo Consolidado",
      docTitleCategory: "Comparativo de Fornecedores — Categoria",
      revision: "Revisão",
      generatedAt: "Gerado em",
      scopeSummary: (quoted: number, active: number) =>
        `Escopo: Resumo Consolidado do Projeto (${quoted}/${active} categorias cotadas)`,
      scopeCategory: (
        cat: string,
        selected: number,
        eligible: number,
        vendorsCount: number
      ) =>
        `Escopo: Categoria ${cat} • ${selected}/${eligible} itens selecionados • ${vendorsCount} fornecedor(es)`,
      vendorBandLabel: (
        bandIdx: number,
        totalBands: number,
        startNum: number,
        endNum: number,
        totalVendors: number
      ) =>
        `Bloco ${bandIdx}/${totalBands} — Fornecedores ${startNum} a ${endNum} de ${totalVendors}`,
      kpiConsolidatedTotal: "Total Consolidado",
      kpiBudgetBalance: "Orçamento & Saldo",
      kpiSavings: "Economia vs. 2ª Oferta",
      kpiSplitOrder: "Split Order (Materiais, s/ frete)",
      kpiWinnerAuto: "Vencedor (Menor Completa)",
      kpiChosenManual: "Fornecedor Escolhido (Manual)",
      kpiSpread: "Spread (Maior - Menor Completa)",
      awaitingQuotes: "Aguardando cotações completas",
      needsTwoQuotes: "Requer 2+ cotações completas",
      needsTwoShort: "Requer 2+",
      noUnitPrices: "Sem preços unitários",
      pending: "Pendente",
      unquoted: "Não cotado",
      noQuotes: "Sem cotação",
      noPricesYet: "Sem preços",
      pendingQuoteTotal: "Cotação pendente",
      zeroNotCounted: "$0.00 (não qualifica)",
      noVendorsShort: "Nenhum",
      completeShort: "completas",
      statusComplete: "Complete",
      statusAwaitingItems: "Awaiting items",
      statusPendingZero: "Pendente",
      statusIncomplete: "Incompleta",
      badgeManual: "Manual",
      badgeAuto: "Auto",
      partialLabel: "Parcial",
      catNoEligible: "Sem itens elegíveis",
      catInProgress: "Cotação parcial",
      catReadyToQuote: "Pronta p/ cotar",
      underBudget: "abaixo do budget",
      overBudget: "acima do budget",
      materialsPrefix: "Mat:",
      freightPrefix: "Frete:",
      budgetPrefix: "Orçamento:",
      highestPrefix: "Maior:",
      splitSavingsPrefix: "Economia teórica:",
      colCategory: "Categoria",
      colItems: "Itens",
      colVendors: "Fornecedores",
      colChosenVendor: "Fornecedor Escolhido / Status",
      colMaterials: "Materiais",
      colFreight: "Frete",
      colCategoryTotal: "Total Categoria",
      colSavings: "Economia vs. 2ª",
      grandTotalRow: "TOTAL CONSOLIDADO DO PROJETO",
      noCategoriesNotice:
        "Nenhuma categoria com materiais cadastrados neste projeto.",
      vendorSummaryTitle: "Resumo dos Fornecedores na Categoria",
      colVendorName: "Fornecedor",
      colQuoteDate: "Data Cotação",
      colQuoteStatus: "Status Cotação",
      colSelection: "Seleção",
      colVendorTotal: "Total com Frete",
      colQuoteItem: "Item de Cotação",
      colUnit: "Unid.",
      colQty: "Qtd.",
      colUnitPrice: "Preço Unit.",
      colSubtotal: "Subtotal",
      colLowestUnit: "Menor Unit.",
      colBestVendor: "Melhor Fornecedor",
      tiePrefix: "Empate",
      missingUnit: "Sem unid.",
      itemsSubtotalRow: "Subtotal Materiais",
      freightRow: "Frete (Opcional)",
      totalRow: "TOTAL",
      includedInTotal: "Incluso no TOTAL",
      chosenPrefix: "Escolhido:",
      winnerPrefix: "Vencedor:",
      awaitingComplete: "Aguardando cotação completa",
      noVendorsNotice:
        "Nenhum fornecedor cadastrado nesta categoria. Adicione fornecedores no BuildCore para comparar propostas.",
      noSelectedItemsNotice:
        "Nenhum item selecionado para cotação nesta categoria.",
      footerNoteSummary:
        "BuildCore • Vendor Comparison (Cotação completa = 100% dos itens selecionados com preço > $0; campos vazios nunca viram $0.00)",
      footerNoteCategory:
        "BuildCore • Vendor Comparison (Preços $0.00 não qualificam para menor preço nem Complete; campos vazios exibidos como Não cotado)",
      pageOf: (page: number, total: number) => `Página ${page} de ${total}`,
    };
  }

  return {
    docTitleSummary: "Vendor Comparison — Consolidated Summary",
    docTitleCategory: "Vendor Comparison — Category Breakdown",
    revision: "Revision",
    generatedAt: "Generated",
    scopeSummary: (quoted: number, active: number) =>
      `Scope: Consolidated Project Summary (${quoted}/${active} categories quoted)`,
    scopeCategory: (
      cat: string,
      selected: number,
      eligible: number,
      vendorsCount: number
    ) =>
      `Scope: Category ${cat} • ${selected}/${eligible} items selected • ${vendorsCount} vendor(s)`,
    vendorBandLabel: (
      bandIdx: number,
      totalBands: number,
      startNum: number,
      endNum: number,
      totalVendors: number
    ) =>
      `Band ${bandIdx}/${totalBands} — Vendors ${startNum} to ${endNum} of ${totalVendors}`,
    kpiConsolidatedTotal: "Consolidated Total",
    kpiBudgetBalance: "Budget & Balance",
    kpiSavings: "Savings vs. Next Offer",
    kpiSplitOrder: "Split Order (Materials, excl. freight)",
    kpiWinnerAuto: "Winner (Lowest Complete)",
    kpiChosenManual: "Chosen Vendor (Manual)",
    kpiSpread: "Spread (Highest - Lowest Complete)",
    awaitingQuotes: "Awaiting complete quotes",
    needsTwoQuotes: "Requires 2+ complete quotes",
    needsTwoShort: "Needs 2+",
    noUnitPrices: "No unit prices",
    pending: "Pending",
    unquoted: "Unquoted",
    noQuotes: "No quotes",
    noPricesYet: "No prices",
    pendingQuoteTotal: "Pending quote",
    zeroNotCounted: "$0.00 (not counted)",
    noVendorsShort: "None",
    completeShort: "complete",
    statusComplete: "Complete",
    statusAwaitingItems: "Awaiting items",
    statusPendingZero: "Pending",
    statusIncomplete: "Incomplete",
    badgeManual: "Manual",
    badgeAuto: "Auto",
    partialLabel: "Partial",
    catNoEligible: "No eligible items",
    catInProgress: "In progress",
    catReadyToQuote: "Ready to quote",
    underBudget: "under budget",
    overBudget: "over budget",
    materialsPrefix: "Mat:",
    freightPrefix: "Freight:",
    budgetPrefix: "Budget:",
    highestPrefix: "Highest:",
    splitSavingsPrefix: "Theoretical savings:",
    colCategory: "Category",
    colItems: "Items",
    colVendors: "Vendors",
    colChosenVendor: "Chosen Vendor / Status",
    colMaterials: "Materials",
    colFreight: "Freight",
    colCategoryTotal: "Category Total",
    colSavings: "Savings vs. 2nd",
    grandTotalRow: "CONSOLIDATED PROJECT TOTAL",
    noCategoriesNotice: "No categories with materials in this project yet.",
    vendorSummaryTitle: "Category Vendors Overview",
    colVendorName: "Vendor",
    colQuoteDate: "Quote Date",
    colQuoteStatus: "Quote Status",
    colSelection: "Selection",
    colVendorTotal: "Total incl. Freight",
    colQuoteItem: "Quote Item",
    colUnit: "Unit",
    colQty: "Qty",
    colUnitPrice: "Unit Price",
    colSubtotal: "Subtotal",
    colLowestUnit: "Lowest Unit",
    colBestVendor: "Best Vendor",
    tiePrefix: "Tie",
    missingUnit: "Missing",
    itemsSubtotalRow: "Items Subtotal",
    freightRow: "Freight (Optional)",
    totalRow: "TOTAL",
    includedInTotal: "Included in TOTAL",
    chosenPrefix: "Chosen:",
    winnerPrefix: "Winner:",
    awaitingComplete: "Awaiting complete quote",
    noVendorsNotice:
      "No vendors registered in this category yet. Add vendors in BuildCore to compare quotes.",
    noSelectedItemsNotice:
      "No items selected for quoting in this category yet.",
    footerNoteSummary:
      "BuildCore • Vendor Comparison (Complete quote = 100% of selected items priced > $0; empty cells never convert to $0.00)",
    footerNoteCategory:
      "BuildCore • Vendor Comparison ($0.00 prices do not qualify for lowest price or Complete status; empty cells shown as Unquoted)",
    pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
  };
}

function formatVendorStatusText(
  vSum: VendorSummary,
  labels: ReturnType<typeof getVendorPdfLabels>
): { text: string; color: PdfRgb } {
  if (vSum.status === "Complete") {
    return {
      text: `${labels.statusComplete} (${vSum.quotedItemsCount}/${vSum.totalEligibleItemsCount})`,
      color: PDF_COLORS.emerald,
    };
  }
  if (vSum.status === "Awaiting items") {
    return { text: labels.statusAwaitingItems, color: PDF_COLORS.muted };
  }
  if (vSum.quotedItemsCount === 0) {
    return {
      text: `${labels.statusPendingZero} (0/${vSum.totalEligibleItemsCount})`,
      color: PDF_COLORS.muted,
    };
  }
  return {
    text: `${labels.statusIncomplete} (${vSum.quotedItemsCount}/${vSum.totalEligibleItemsCount})`,
    color: PDF_COLORS.amber,
  };
}

interface KpiBoxSpec {
  label: string;
  value: string;
  valueColor: PdfRgb;
  meta: string;
  tintBg?: PdfRgb;
}

function drawKpiStrip(
  ops: string[],
  topY: number,
  boxes: KpiBoxSpec[]
): number {
  const gap = 8;
  const boxWidth =
    (PDF_CONTENT_WIDTH - gap * (boxes.length - 1)) / boxes.length;
  const padX = 7;
  const padY = 6;

  // Pre-wrap text for consistent equal-height KPI cards
  const prepared = boxes.map((box) => ({
    box,
    labelLines: wrapPdfText(box.label, boxWidth - padX * 2, 7.2, true),
    valueLines: wrapPdfText(box.value, boxWidth - padX * 2, 10, true),
    metaLines: wrapPdfText(box.meta, boxWidth - padX * 2, 7.2, false),
  }));

  const maxH = Math.max(
    ...prepared.map(
      (p) =>
        padY * 2 +
        p.labelLines.length * 9 +
        p.valueLines.length * 12 +
        p.metaLines.length * 9 +
        4
    ),
    48
  );

  const bottomY = topY - maxH;

  prepared.forEach((p, idx) => {
    const x = PDF_MARGIN_X + idx * (boxWidth + gap);
    ops.push(
      drawPdfRect(
        x,
        bottomY,
        boxWidth,
        maxH,
        p.box.tintBg ?? PDF_COLORS.white,
        PDF_COLORS.border,
        0.5
      )
    );

    let y = topY - padY - 7;
    for (const line of p.labelLines) {
      ops.push(drawPdfText(line, x + padX, y, 7.2, "F2", PDF_COLORS.muted));
      y -= 9;
    }
    y -= 2;
    for (const line of p.valueLines) {
      ops.push(drawPdfText(line, x + padX, y, 10, "F2", p.box.valueColor));
      y -= 12;
    }
    y -= 1;
    for (const line of p.metaLines) {
      ops.push(drawPdfText(line, x + padX, y, 7.2, "F1", PDF_COLORS.textSecondary));
      y -= 9;
    }
  });

  return bottomY;
}

function drawDocumentTopBanner(
  ops: string[],
  project: VendorPdfProjectMeta,
  docTitle: string,
  scopeText: string,
  generatedStr: string,
  labels: ReturnType<typeof getVendorPdfLabels>
): number {
  let y = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;
  ops.push(drawPdfRect(PDF_MARGIN_X, y - 3, PDF_CONTENT_WIDTH, 3, PDF_COLORS.cobalt));
  y -= 14;

  ops.push(drawPdfText("BUILDCORE", PDF_MARGIN_X, y, 8, "F2", PDF_COLORS.cobalt));
  const titleW = measurePdfTextWidth(docTitle, 8.5, true);
  ops.push(
    drawPdfText(
      docTitle,
      PDF_MARGIN_X + PDF_CONTENT_WIDTH - titleW,
      y,
      8.5,
      "F2",
      PDF_COLORS.muted
    )
  );
  y -= 15;

  const projectLines = wrapPdfText(project.name, PDF_CONTENT_WIDTH * 0.72, 13.5, true);
  for (const line of projectLines) {
    ops.push(drawPdfText(line, PDF_MARGIN_X, y, 13.5, "F2", PDF_COLORS.text));
    y -= 15;
  }

  const metaLine = [
    `${labels.revision}: ${project.revision}`,
    project.code ? `Code: ${project.code}` : null,
    project.location ? project.location : null,
  ]
    .filter(Boolean)
    .join("  •  ");
  ops.push(drawPdfText(metaLine, PDF_MARGIN_X, y + 3, 8.2, "F1", PDF_COLORS.muted));

  const genLine = `${labels.generatedAt}: ${generatedStr}`;
  const genW = measurePdfTextWidth(genLine, 8, false);
  ops.push(
    drawPdfText(
      genLine,
      PDF_MARGIN_X + PDF_CONTENT_WIDTH - genW,
      y + 3,
      8,
      "F1",
      PDF_COLORS.muted
    )
  );
  y -= 8;

  const scopeLines = wrapPdfText(scopeText, PDF_CONTENT_WIDTH - 16, 8, true);
  const scopeBoxH = 9 + scopeLines.length * 10;
  const scopeBoxBottom = y - scopeBoxH;
  ops.push(
    drawPdfRect(
      PDF_MARGIN_X,
      scopeBoxBottom,
      PDF_CONTENT_WIDTH,
      scopeBoxH,
      PDF_COLORS.headerBg,
      PDF_COLORS.border,
      0.5
    )
  );
  let sy = y - 11;
  for (const line of scopeLines) {
    ops.push(drawPdfText(line, PDF_MARGIN_X + 8, sy, 8, "F2", PDF_COLORS.text));
    sy -= 10;
  }

  return scopeBoxBottom - 8;
}

function drawContinuationHeader(
  ops: string[],
  project: VendorPdfProjectMeta,
  subtitle: string,
  generatedStr: string,
  labels: ReturnType<typeof getVendorPdfLabels>
): number {
  let y = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;
  ops.push(drawPdfRect(PDF_MARGIN_X, y - 3, PDF_CONTENT_WIDTH, 3, PDF_COLORS.cobalt));
  y -= 14;

  const leftText = `${project.name} (${project.revision})  •  ${subtitle}`;
  const leftLines = wrapPdfText(leftText, PDF_CONTENT_WIDTH - 150, 8.3, true);
  ops.push(drawPdfText(leftLines[0], PDF_MARGIN_X, y, 8.3, "F2", PDF_COLORS.text));

  const genLine = `${labels.generatedAt}: ${generatedStr}`;
  const genW = measurePdfTextWidth(genLine, 7.6, false);
  ops.push(
    drawPdfText(
      genLine,
      PDF_MARGIN_X + PDF_CONTENT_WIDTH - genW,
      y,
      7.6,
      "F1",
      PDF_COLORS.muted
    )
  );
  return y - 10;
}

function stampFooters(
  pageStreams: string[][],
  footerNote: string,
  labels: ReturnType<typeof getVendorPdfLabels>
) {
  const totalPages = pageStreams.length;
  pageStreams.forEach((ops, idx) => {
    ops.push(
      drawPdfLine(
        PDF_MARGIN_X,
        FOOTER_Y + 10,
        PDF_MARGIN_X + PDF_CONTENT_WIDTH,
        FOOTER_Y + 10,
        PDF_COLORS.border,
        0.5
      )
    );
    ops.push(
      drawPdfText(footerNote, PDF_MARGIN_X, FOOTER_Y, 7.1, "F1", PDF_COLORS.muted)
    );
    const pageLabel = labels.pageOf(idx + 1, totalPages);
    const pageLabelW = measurePdfTextWidth(pageLabel, 7.5, true);
    ops.push(
      drawPdfText(
        pageLabel,
        PDF_MARGIN_X + PDF_CONTENT_WIDTH - pageLabelW,
        FOOTER_Y,
        7.5,
        "F2",
        PDF_COLORS.muted
      )
    );
  });
}

function buildFileName(
  projectName: string,
  revision: string,
  scopeTag: string,
  generatedAt: Date
): string {
  const y = generatedAt.getFullYear();
  const m = String(generatedAt.getMonth() + 1).padStart(2, "0");
  const d = String(generatedAt.getDate()).padStart(2, "0");
  return `BuildCore_VendorComparison_${slugifyPdfFilenamePart(projectName, 32)}_${slugifyPdfFilenamePart(revision, 16)}_${slugifyPdfFilenamePart(scopeTag, 24)}_${y}${m}${d}.pdf`;
}

/**
 * Generates a Consolidated Summary PDF across all active categories of a project.
 */
export function buildConsolidatedVendorPdf(
  options: ConsolidatedVendorPdfOptions
): VendorPdfResult {
  const { project, analytics, locale, generatedAt = new Date() } = options;
  const labels = getVendorPdfLabels(locale);
  const generatedStr = formatPdfTimestamp(generatedAt, locale);
  const scopeText = labels.scopeSummary(
    analytics.quotedCategoriesCount,
    analytics.activeCategoriesCount
  );

  const cols: {
    label: string;
    width: number;
    align: "left" | "right" | "center";
  }[] = [
    { label: labels.colCategory, width: 112, align: "left" },
    { label: labels.colItems, width: 58, align: "center" },
    { label: labels.colVendors, width: 84, align: "center" },
    { label: labels.colChosenVendor, width: 190, align: "left" },
    { label: labels.colMaterials, width: 84, align: "right" },
    { label: labels.colFreight, width: 72, align: "right" },
    { label: labels.colCategoryTotal, width: 92, align: "right" },
    {
      label: labels.colSavings,
      width: PDF_CONTENT_WIDTH - (112 + 58 + 84 + 190 + 84 + 72 + 92),
      align: "right",
    },
  ];

  const pageStreams: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;
  let hasRowsOnPage = false;

  const HEADER_H = 22;
  const PAD_X = 5;
  const PAD_Y = 4.5;
  const FONT_SIZE = 8;
  const LINE_H = 10.5;

  const drawSummaryTableHeader = () => {
    const topY = cursorY;
    const bottomY = topY - HEADER_H;
    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        bottomY,
        PDF_CONTENT_WIDTH,
        HEADER_H,
        PDF_COLORS.headerBg,
        PDF_COLORS.border,
        0.6
      )
    );
    let x = PDF_MARGIN_X;
    for (const col of cols) {
      if (x > PDF_MARGIN_X) {
        currentOps.push(drawPdfLine(x, bottomY, x, topY, PDF_COLORS.border, 0.4));
      }
      const tw = measurePdfTextWidth(col.label, 7.5, true);
      let tx = x + PAD_X;
      if (col.align === "right") tx = x + col.width - PAD_X - tw;
      else if (col.align === "center") tx = x + (col.width - tw) / 2;
      const ty = bottomY + (HEADER_H - 7.5) / 2 + 1.5;
      currentOps.push(
        drawPdfText(col.label, tx, ty, 7.5, "F2", PDF_COLORS.textSecondary)
      );
      x += col.width;
    }
    cursorY = bottomY;
    hasRowsOnPage = false;
  };

  const startPage = (isFirst: boolean) => {
    if (currentOps.length > 0) pageStreams.push(currentOps);
    currentOps = [];

    if (isFirst) {
      cursorY = drawDocumentTopBanner(
        currentOps,
        project,
        labels.docTitleSummary,
        scopeText,
        generatedStr,
        labels
      );

      const isBalancePos =
        analytics.balanceVsBudget !== null && analytics.balanceVsBudget >= 0;

      const kpiBoxes: KpiBoxSpec[] = [
        {
          label: labels.kpiConsolidatedTotal,
          value:
            analytics.consolidatedProjectTotal !== null
              ? formatCurrency(analytics.consolidatedProjectTotal)
              : labels.awaitingQuotes,
          valueColor:
            analytics.consolidatedProjectTotal !== null
              ? PDF_COLORS.emerald
              : PDF_COLORS.muted,
          meta:
            analytics.consolidatedProjectTotal !== null
              ? `${labels.materialsPrefix} ${formatCurrency(analytics.consolidatedMaterialsSubtotal)} • ${labels.freightPrefix} ${formatCurrency(analytics.consolidatedFreightTotal)}`
              : `${analytics.quotedCategoriesCount}/${analytics.activeCategoriesCount} ${labels.colCategory.toLowerCase()}`,
          tintBg:
            analytics.consolidatedProjectTotal !== null
              ? PDF_COLORS.emeraldBg
              : PDF_COLORS.white,
        },
        {
          label: labels.kpiBudgetBalance,
          value:
            analytics.balanceVsBudget !== null
              ? `${analytics.balanceVsBudget > 0 ? "+" : ""}${formatCurrency(analytics.balanceVsBudget)}`
              : labels.pending,
          valueColor:
            analytics.balanceVsBudget === null
              ? PDF_COLORS.muted
              : isBalancePos
                ? PDF_COLORS.emerald
                : PDF_COLORS.amber,
          meta:
            analytics.balanceVsBudgetPercent !== null
              ? `${labels.budgetPrefix} ${formatCurrency(analytics.totalBudget)} (${Math.abs(analytics.balanceVsBudgetPercent).toFixed(1)}% ${isBalancePos ? labels.underBudget : labels.overBudget})`
              : `${labels.budgetPrefix} ${formatCurrency(analytics.totalBudget)}`,
        },
        {
          label: labels.kpiSavings,
          value:
            analytics.consolidatedSavingsVsNextOffer !== null
              ? `${analytics.consolidatedSavingsVsNextOffer > 0 ? "+" : ""}${formatCurrency(analytics.consolidatedSavingsVsNextOffer)}`
              : labels.needsTwoQuotes,
          valueColor:
            analytics.consolidatedSavingsVsNextOffer === null
              ? PDF_COLORS.muted
              : analytics.consolidatedSavingsVsNextOffer >= 0
                ? PDF_COLORS.emerald
                : PDF_COLORS.rose,
          meta:
            analytics.consolidatedSavingsVsNextOffer !== null
              ? labels.colSavings
              : labels.needsTwoQuotes,
        },
        {
          label: labels.kpiSplitOrder,
          value:
            analytics.consolidatedSplitOrderTotal !== null
              ? formatCurrency(analytics.consolidatedSplitOrderTotal)
              : labels.noUnitPrices,
          valueColor:
            analytics.consolidatedSplitOrderTotal !== null
              ? PDF_COLORS.cyan
              : PDF_COLORS.muted,
          meta:
            analytics.splitOrderSavingsVsLowestVendor !== null
              ? `${labels.splitSavingsPrefix} ${formatCurrency(analytics.splitOrderSavingsVsLowestVendor)}`
              : analytics.splitOrderPricedCount > 0
                ? `${labels.partialLabel}: ${analytics.splitOrderPricedCount}/${analytics.splitOrderSelectedCount}`
                : labels.noUnitPrices,
          tintBg: PDF_COLORS.cobaltBg,
        },
      ];

      cursorY = drawKpiStrip(currentOps, cursorY, kpiBoxes) - 10;
    } else {
      cursorY = drawContinuationHeader(
        currentOps,
        project,
        scopeText,
        generatedStr,
        labels
      );
    }

    drawSummaryTableHeader();
  };

  startPage(true);

  if (analytics.categoryAnalytics.length === 0) {
    const emptyH = 34;
    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        cursorY - emptyH,
        PDF_CONTENT_WIDTH,
        emptyH,
        PDF_COLORS.altBg,
        PDF_COLORS.border,
        0.5
      )
    );
    const mw = measurePdfTextWidth(labels.noCategoriesNotice, 8.8, false);
    currentOps.push(
      drawPdfText(
        labels.noCategoriesNotice,
        PDF_MARGIN_X + (PDF_CONTENT_WIDTH - mw) / 2,
        cursorY - emptyH / 2 - 3,
        8.8,
        "F1",
        PDF_COLORS.muted
      )
    );
  } else {
    analytics.categoryAnalytics.forEach((cat, idx) => {
      const chosen = cat.chosenVendor;
      const hasNoEligible = cat.eligibleItems.length === 0;
      const hasPending =
        !chosen && cat.vendorSummaries.some((v) => v.quotedItemsCount > 0);

      const vendorStatusStr =
        cat.vendors.length === 0
          ? labels.noVendorsShort
          : `${cat.completeVendors.length}/${cat.vendors.length} ${labels.completeShort}`;

      let chosenText: string;
      let chosenColor: PdfRgb;
      if (chosen) {
        const modeTag =
          cat.selectionMode === "manual"
            ? labels.badgeManual
            : labels.badgeAuto;
        const partialTag =
          chosen.status !== "Complete"
            ? ` • ${labels.partialLabel} (${chosen.completionPercent}%)`
            : "";
        chosenText = `${chosen.name} [${modeTag}]${partialTag}`;
        chosenColor =
          chosen.status !== "Complete"
            ? PDF_COLORS.amber
            : cat.selectionMode === "manual"
              ? PDF_COLORS.cobalt
              : PDF_COLORS.emerald;
      } else if (hasNoEligible) {
        chosenText = labels.catNoEligible;
        chosenColor = PDF_COLORS.muted;
      } else if (hasPending) {
        chosenText = labels.catInProgress;
        chosenColor = PDF_COLORS.amber;
      } else {
        chosenText = labels.catReadyToQuote;
        chosenColor = PDF_COLORS.cobalt;
      }

      const cells: { text: string; bold: boolean; color: PdfRgb }[] = [
        { text: cat.category, bold: true, color: PDF_COLORS.text },
        {
          text: `${cat.selectedItems.length}/${cat.eligibleItems.length}`,
          bold: false,
          color: PDF_COLORS.textSecondary,
        },
        {
          text: vendorStatusStr,
          bold: false,
          color:
            cat.completeVendors.length > 0
              ? PDF_COLORS.emerald
              : cat.vendors.length > 0
                ? PDF_COLORS.amber
                : PDF_COLORS.muted,
        },
        { text: chosenText, bold: Boolean(chosen), color: chosenColor },
        {
          text: chosen ? formatCurrency(chosen.itemsSubtotal) : labels.pending,
          bold: false,
          color: chosen ? PDF_COLORS.text : PDF_COLORS.muted,
        },
        {
          text: chosen ? formatCurrency(chosen.freight) : labels.pending,
          bold: false,
          color: chosen ? PDF_COLORS.textSecondary : PDF_COLORS.muted,
        },
        {
          text: chosen ? formatCurrency(chosen.totalQuote) : labels.pending,
          bold: Boolean(chosen),
          color: chosen ? PDF_COLORS.text : PDF_COLORS.muted,
        },
        {
          text:
            cat.savingsVsNextOffer !== null
              ? `${cat.savingsVsNextOffer > 0 ? "+" : ""}${formatCurrency(cat.savingsVsNextOffer)}`
              : labels.needsTwoShort,
          bold: cat.savingsVsNextOffer !== null,
          color:
            cat.savingsVsNextOffer === null
              ? PDF_COLORS.muted
              : cat.savingsVsNextOffer >= 0
                ? PDF_COLORS.emerald
                : PDF_COLORS.rose,
        },
      ];

      const wrapped = cells.map((cell, ci) => ({
        ...cell,
        lines: wrapPdfText(
          cell.text,
          cols[ci].width - PAD_X * 2,
          FONT_SIZE,
          cell.bold
        ),
      }));

      const maxLines = Math.max(...wrapped.map((w) => w.lines.length), 1);
      const rowH = maxLines * LINE_H + PAD_Y * 2;

      if (hasRowsOnPage && cursorY - rowH < MIN_BODY_Y) {
        startPage(false);
      }

      const rowTopY = cursorY;
      const rowBottomY = rowTopY - rowH;
      const isAlt = idx % 2 === 1;

      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rowBottomY,
          PDF_CONTENT_WIDTH,
          rowH,
          isAlt ? PDF_COLORS.altBg : PDF_COLORS.white,
          PDF_COLORS.borderLight,
          0.4
        )
      );

      let x = PDF_MARGIN_X;
      wrapped.forEach((cell, ci) => {
        const col = cols[ci];
        if (x > PDF_MARGIN_X) {
          currentOps.push(
            drawPdfLine(x, rowBottomY, x, rowTopY, PDF_COLORS.borderLight, 0.35)
          );
        }
        let ly = rowTopY - PAD_Y - FONT_SIZE + 1;
        for (const line of cell.lines) {
          const tw = measurePdfTextWidth(line, FONT_SIZE, cell.bold);
          let tx = x + PAD_X;
          if (col.align === "right") tx = x + col.width - PAD_X - tw;
          else if (col.align === "center") tx = x + (col.width - tw) / 2;
          currentOps.push(
            drawPdfText(
              line,
              tx,
              ly,
              FONT_SIZE,
              cell.bold ? "F2" : "F1",
              cell.color
            )
          );
          ly -= LINE_H;
        }
        x += col.width;
      });

      currentOps.push(
        drawPdfLine(
          PDF_MARGIN_X,
          rowBottomY,
          PDF_MARGIN_X + PDF_CONTENT_WIDTH,
          rowBottomY,
          PDF_COLORS.border,
          0.4
        )
      );

      cursorY = rowBottomY;
      hasRowsOnPage = true;
    });

    // Consolidated Grand Total Row
    if (analytics.consolidatedProjectTotal !== null) {
      const totalH = 24;
      if (hasRowsOnPage && cursorY - totalH < MIN_BODY_Y) {
        startPage(false);
      }
      const rowTopY = cursorY;
      const rowBottomY = rowTopY - totalH;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rowBottomY,
          PDF_CONTENT_WIDTH,
          totalH,
          PDF_COLORS.darkBg,
          PDF_COLORS.darkBg,
          0.5
        )
      );

      const labelSpanW = cols[0].width + cols[1].width + cols[2].width + cols[3].width;
      const grandLabel = `${labels.grandTotalRow} (${analytics.quotedCategoriesCount}/${analytics.activeCategoriesCount})`;
      const baseTextY = rowBottomY + (totalH - 8) / 2 + 1.5;

      currentOps.push(
        drawPdfText(
          grandLabel,
          PDF_MARGIN_X + PAD_X,
          baseTextY,
          8,
          "F2",
          PDF_COLORS.white
        )
      );

      const totalCells: { colIdx: number; text: string; color: PdfRgb }[] = [
        {
          colIdx: 4,
          text: formatCurrency(analytics.consolidatedMaterialsSubtotal ?? 0),
          color: PDF_COLORS.white,
        },
        {
          colIdx: 5,
          text: formatCurrency(analytics.consolidatedFreightTotal ?? 0),
          color: [0.8, 0.85, 0.9],
        },
        {
          colIdx: 6,
          text: formatCurrency(analytics.consolidatedProjectTotal),
          color: [0.2, 0.83, 0.6],
        },
        {
          colIdx: 7,
          text:
            analytics.consolidatedSavingsVsNextOffer !== null
              ? `${analytics.consolidatedSavingsVsNextOffer > 0 ? "+" : ""}${formatCurrency(analytics.consolidatedSavingsVsNextOffer)}`
              : labels.needsTwoShort,
          color: [0.2, 0.83, 0.6],
        },
      ];

      let cx = PDF_MARGIN_X + labelSpanW;
      for (const tc of totalCells) {
        const w = cols[tc.colIdx].width;
        const tw = measurePdfTextWidth(tc.text, 8.2, true);
        currentOps.push(
          drawPdfText(
            tc.text,
            cx + w - PAD_X - tw,
            baseTextY,
            8.2,
            "F2",
            tc.color
          )
        );
        cx += w;
      }
      cursorY = rowBottomY;
    }
  }

  if (currentOps.length > 0) pageStreams.push(currentOps);
  stampFooters(pageStreams, labels.footerNoteSummary, labels);

  const bytes = assemblePdfDocument(pageStreams);
  return {
    bytes,
    fileName: buildFileName(
      project.name,
      project.revision,
      "Consolidated",
      generatedAt
    ),
    pageCount: pageStreams.length,
    scope: "summary",
    vendorBandCount: 1,
  };
}

/**
 * Generates a Category Vendor Comparison PDF with:
 * - Executive KPI strip (explicit states when insufficient data)
 * - Full Vendors Overview table on Page 1
 * - Item-by-item comparison matrix chunked into horizontal bands of up to 3 vendors
 *   for wide tables, with repeating 2-row headers across pages and full 3-row summary footers.
 */
export function buildCategoryVendorPdf(
  options: CategoryVendorPdfOptions
): VendorPdfResult {
  const { project, categoryData, locale, generatedAt = new Date() } = options;
  const labels = getVendorPdfLabels(locale);
  const generatedStr = formatPdfTimestamp(generatedAt, locale);

  const summaryByVendorId = new Map<string, VendorSummary>(
    categoryData.vendorSummaries.map((v) => [v.vendorId, v])
  );
  const chosen = categoryData.chosenVendor;

  const scopeText = labels.scopeCategory(
    categoryData.category,
    categoryData.selectedItems.length,
    categoryData.eligibleItems.length,
    categoryData.vendors.length
  );

  // Split vendors into readable horizontal bands (up to 3 vendors per band)
  const vendorBands: VendorQuote[][] = [];
  if (categoryData.vendors.length === 0) {
    vendorBands.push([]);
  } else {
    for (
      let i = 0;
      i < categoryData.vendors.length;
      i += MAX_VENDORS_PER_BAND
    ) {
      vendorBands.push(categoryData.vendors.slice(i, i + MAX_VENDORS_PER_BAND));
    }
  }

  const pageStreams: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;
  let hasRowsOnPage = false;

  const PAD_X = 4.5;
  const PAD_Y = 4;
  const FONT_SIZE = 7.6;
  const LINE_H = 10;

  const commitPage = () => {
    if (currentOps.length > 0) {
      pageStreams.push(currentOps);
      currentOps = [];
    }
  };

  // Start Page 1: Banner + KPIs + All-Vendors Overview Table
  cursorY = drawDocumentTopBanner(
    currentOps,
    project,
    `${labels.docTitleCategory}: ${categoryData.category}`,
    scopeText,
    generatedStr,
    labels
  );

  const kpiBoxes: KpiBoxSpec[] = [
    {
      label:
        categoryData.selectionMode === "manual"
          ? labels.kpiChosenManual
          : labels.kpiWinnerAuto,
      value: chosen
        ? `${formatCurrency(chosen.totalQuote)} (${chosen.name})`
        : labels.awaitingQuotes,
      valueColor: chosen
        ? categoryData.selectionMode === "manual"
          ? PDF_COLORS.cobalt
          : PDF_COLORS.emerald
        : PDF_COLORS.muted,
      meta: chosen
        ? `${categoryData.completeVendors.length} ${labels.completeShort} • ${labels.freightPrefix} ${formatCurrency(chosen.freight)}${chosen.status !== "Complete" ? ` • ${labels.partialLabel} (${chosen.completionPercent}%)` : ""}`
        : labels.awaitingComplete,
      tintBg: chosen
        ? categoryData.selectionMode === "manual"
          ? PDF_COLORS.cobaltBg
          : PDF_COLORS.emeraldBg
        : PDF_COLORS.white,
    },
    {
      label: labels.kpiSpread,
      value:
        categoryData.spreadHighestMinusLowest !== null
          ? formatCurrency(categoryData.spreadHighestMinusLowest)
          : labels.needsTwoQuotes,
      valueColor:
        categoryData.spreadHighestMinusLowest !== null
          ? PDF_COLORS.text
          : PDF_COLORS.muted,
      meta:
        categoryData.highestCompleteQuote &&
        categoryData.completeVendors.length >= 2
          ? `${labels.highestPrefix} ${categoryData.highestCompleteQuote.name} (${formatCurrency(categoryData.highestCompleteQuote.totalQuote)})`
          : labels.needsTwoQuotes,
    },
    {
      label: labels.kpiSavings,
      value:
        categoryData.savingsVsNextOffer !== null
          ? `${categoryData.savingsVsNextOffer > 0 ? "+" : ""}${formatCurrency(categoryData.savingsVsNextOffer)}`
          : labels.needsTwoQuotes,
      valueColor:
        categoryData.savingsVsNextOffer === null
          ? PDF_COLORS.muted
          : categoryData.savingsVsNextOffer >= 0
            ? PDF_COLORS.emerald
            : PDF_COLORS.rose,
      meta:
        categoryData.completeVendors.length >= 2
          ? labels.colSavings
          : labels.needsTwoQuotes,
    },
    {
      label: labels.kpiSplitOrder,
      value:
        categoryData.splitOrderTotal !== null
          ? formatCurrency(categoryData.splitOrderTotal)
          : labels.noUnitPrices,
      valueColor:
        categoryData.splitOrderTotal !== null
          ? PDF_COLORS.cyan
          : PDF_COLORS.muted,
      meta:
        categoryData.splitOrderSavingsVsChosen !== null
          ? `${labels.splitSavingsPrefix} ${formatCurrency(categoryData.splitOrderSavingsVsChosen)}`
          : categoryData.splitOrderPricedCount > 0
            ? `${labels.partialLabel}: ${categoryData.splitOrderPricedCount}/${categoryData.splitOrderSelectedCount}`
            : labels.noUnitPrices,
      tintBg: PDF_COLORS.cobaltBg,
    },
  ];

  cursorY = drawKpiStrip(currentOps, cursorY, kpiBoxes) - 10;

  // Handle 0 vendors cleanly
  if (categoryData.vendors.length === 0) {
    const noticeH = 38;
    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        cursorY - noticeH,
        PDF_CONTENT_WIDTH,
        noticeH,
        PDF_COLORS.altBg,
        PDF_COLORS.border,
        0.5
      )
    );
    const noticeLines = wrapPdfText(
      labels.noVendorsNotice,
      PDF_CONTENT_WIDTH - 24,
      8.5,
      false
    );
    let ny = cursorY - 14;
    for (const line of noticeLines) {
      currentOps.push(
        drawPdfText(line, PDF_MARGIN_X + 12, ny, 8.5, "F1", PDF_COLORS.muted)
      );
      ny -= 11;
    }
    commitPage();
    stampFooters(pageStreams, labels.footerNoteCategory, labels);
    return {
      bytes: assemblePdfDocument(pageStreams),
      fileName: buildFileName(
        project.name,
        project.revision,
        categoryData.category,
        generatedAt
      ),
      pageCount: pageStreams.length,
      scope: "category",
      vendorBandCount: 0,
    };
  }

  // Draw Compact All-Vendors Overview Table on Page 1 (great for 4+ vendors wide comparisons!)
  const overviewCols: {
    label: string;
    width: number;
    align: "left" | "right" | "center";
  }[] = [
    { label: labels.colVendorName, width: 175, align: "left" },
    { label: labels.colQuoteDate, width: 78, align: "center" },
    { label: labels.colQuoteStatus, width: 132, align: "center" },
    { label: labels.colSelection, width: 112, align: "center" },
    { label: labels.colMaterials, width: 95, align: "right" },
    { label: labels.colFreight, width: 82, align: "right" },
    {
      label: labels.colVendorTotal,
      width: PDF_CONTENT_WIDTH - (175 + 78 + 132 + 112 + 95 + 82),
      align: "right",
    },
  ];

  currentOps.push(
    drawPdfText(
      labels.vendorSummaryTitle,
      PDF_MARGIN_X,
      cursorY - 2,
      8.5,
      "F2",
      PDF_COLORS.text
    )
  );
  cursorY -= 8;

  // Overview table header
  const ovHeaderH = 19;
  currentOps.push(
    drawPdfRect(
      PDF_MARGIN_X,
      cursorY - ovHeaderH,
      PDF_CONTENT_WIDTH,
      ovHeaderH,
      PDF_COLORS.headerBg,
      PDF_COLORS.border,
      0.5
    )
  );
  let ox = PDF_MARGIN_X;
  for (const col of overviewCols) {
    if (ox > PDF_MARGIN_X) {
      currentOps.push(
        drawPdfLine(ox, cursorY - ovHeaderH, ox, cursorY, PDF_COLORS.border, 0.35)
      );
    }
    const tw = measurePdfTextWidth(col.label, 7.2, true);
    let tx = ox + PAD_X;
    if (col.align === "right") tx = ox + col.width - PAD_X - tw;
    else if (col.align === "center") tx = ox + (col.width - tw) / 2;
    currentOps.push(
      drawPdfText(
        col.label,
        tx,
        cursorY - ovHeaderH + 6,
        7.2,
        "F2",
        PDF_COLORS.textSecondary
      )
    );
    ox += col.width;
  }
  cursorY -= ovHeaderH;

  categoryData.vendors.forEach((vendor, vIdx) => {
    const vSum = summaryByVendorId.get(vendor.id);
    const statusInfo = vSum
      ? formatVendorStatusText(vSum, labels)
      : { text: labels.pending, color: PDF_COLORS.muted };
    const isManual = categoryData.manualSelectedVendorId === vendor.id;
    const isChosen = chosen?.vendorId === vendor.id;
    const hasPrices = (vSum?.quotedItemsCount ?? 0) > 0;
    const hasPricesOrFreight = hasPrices || (vSum?.freight ?? 0) > 0;

    const selectionText = isManual
      ? `${labels.badgeManual}${vSum && vSum.status !== "Complete" ? ` (${labels.partialLabel})` : ""}`
      : isChosen
        ? `${labels.badgeAuto} (${labels.kpiWinnerAuto.split(" ")[0]})`
        : "—";

    const cells: { text: string; bold: boolean; color: PdfRgb }[] = [
      { text: vendor.name, bold: true, color: PDF_COLORS.text },
      {
        text: vendor.quoteDate ? formatDateShort(vendor.quoteDate) : "—",
        bold: false,
        color: PDF_COLORS.textSecondary,
      },
      { text: statusInfo.text, bold: true, color: statusInfo.color },
      {
        text: selectionText,
        bold: isChosen,
        color: isManual
          ? PDF_COLORS.cobalt
          : isChosen
            ? PDF_COLORS.emerald
            : PDF_COLORS.muted,
      },
      {
        text:
          vSum && hasPrices
            ? formatCurrency(vSum.itemsSubtotal)
            : labels.noPricesYet,
        bold: false,
        color: hasPrices ? PDF_COLORS.text : PDF_COLORS.muted,
      },
      {
        text: vSum ? formatCurrency(vSum.freight) : formatCurrency(vendor.freight),
        bold: false,
        color: PDF_COLORS.textSecondary,
      },
      {
        text:
          vSum && hasPricesOrFreight
            ? formatCurrency(vSum.totalQuote)
            : labels.pendingQuoteTotal,
        bold: hasPricesOrFreight,
        color: !hasPricesOrFreight
          ? PDF_COLORS.muted
          : isChosen
            ? PDF_COLORS.emerald
            : PDF_COLORS.text,
      },
    ];

    const wrapped = cells.map((c, ci) => ({
      ...c,
      lines: wrapPdfText(
        c.text,
        overviewCols[ci].width - PAD_X * 2,
        7.5,
        c.bold
      ),
    }));
    const rowH = Math.max(...wrapped.map((w) => w.lines.length), 1) * 9.5 + 7;

    if (cursorY - rowH < MIN_BODY_Y) {
      commitPage();
      cursorY = drawContinuationHeader(
        currentOps,
        project,
        `${categoryData.category} • ${labels.vendorSummaryTitle}`,
        generatedStr,
        labels
      );
    }

    const rTop = cursorY;
    const rBot = rTop - rowH;
    const rowBg = isManual
      ? PDF_COLORS.cobaltBg
      : isChosen
        ? PDF_COLORS.emeraldBg
        : vIdx % 2 === 1
          ? PDF_COLORS.altBg
          : PDF_COLORS.white;
    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        rBot,
        PDF_CONTENT_WIDTH,
        rowH,
        rowBg,
        PDF_COLORS.borderLight,
        0.4
      )
    );

    let cx = PDF_MARGIN_X;
    wrapped.forEach((cell, ci) => {
      const col = overviewCols[ci];
      if (cx > PDF_MARGIN_X) {
        currentOps.push(
          drawPdfLine(cx, rBot, cx, rTop, PDF_COLORS.borderLight, 0.35)
        );
      }
      let ly = rTop - 3.5 - 7.5 + 1;
      for (const line of cell.lines) {
        const tw = measurePdfTextWidth(line, 7.5, cell.bold);
        let tx = cx + PAD_X;
        if (col.align === "right") tx = cx + col.width - PAD_X - tw;
        else if (col.align === "center") tx = cx + (col.width - tw) / 2;
        currentOps.push(
          drawPdfText(line, tx, ly, 7.5, cell.bold ? "F2" : "F1", cell.color)
        );
        ly -= 9.5;
      }
      cx += col.width;
    });
    cursorY = rBot;
  });

  cursorY -= 12;

  // Render Item-by-Item Matrix for each horizontal vendor band (1..N bands of up to 3 vendors)
  vendorBands.forEach((bandVendors, bandIndex) => {
    const startVendorNum = bandIndex * MAX_VENDORS_PER_BAND + 1;
    const endVendorNum = startVendorNum + bandVendors.length - 1;
    const bandSubtitle =
      vendorBands.length > 1
        ? `${categoryData.category} • ${labels.vendorBandLabel(bandIndex + 1, vendorBands.length, startVendorNum, endVendorNum, categoryData.vendors.length)}`
        : `${categoryData.category} • ${scopeText}`;

    // Dynamic widths so 1, 2, or 3 vendors cleanly fill CONTENT_WIDTH
    const unitColW = 40;
    const qtyColW = 44;
    const lowestColW = 62;
    const bestColW = 86;
    const vendorPairW =
      bandVendors.length === 1
        ? 176
        : bandVendors.length === 2
          ? 148
          : 122;
    const unitPriceW = Math.round(vendorPairW * 0.46);
    const subtotalW = vendorPairW - unitPriceW;
    const itemColW =
      PDF_CONTENT_WIDTH -
      (unitColW +
        qtyColW +
        lowestColW +
        bestColW +
        bandVendors.length * vendorPairW);

    const drawMatrixHeader = () => {
      // Compute dynamic height of vendor group header row 1 to fit full untruncated vendor names
      const vendorHeaderSpecs = bandVendors.map((v) => {
        const vSum = summaryByVendorId.get(v.id);
        const statusInfo = vSum
          ? formatVendorStatusText(vSum, labels)
          : { text: labels.pending, color: PDF_COLORS.muted };
        const isManual = categoryData.manualSelectedVendorId === v.id;
        const isChosen = chosen?.vendorId === v.id;
        const nameLines = wrapPdfText(v.name, vendorPairW - PAD_X * 2, 7.8, true);
        const subMeta = [
          v.quoteDate ? formatDateShort(v.quoteDate) : null,
          statusInfo.text,
          isManual
            ? `[${labels.badgeManual}]`
            : isChosen
              ? `[${labels.badgeAuto}]`
              : null,
        ]
          .filter(Boolean)
          .join(" • ");
        const metaLines = wrapPdfText(subMeta, vendorPairW - PAD_X * 2, 6.7, false);
        return {
          vendor: v,
          isManual,
          isChosen,
          nameLines,
          metaLines,
          statusColor: statusInfo.color,
        };
      });

      const row1H = Math.max(
        22,
        ...vendorHeaderSpecs.map(
          (s) => 6 + s.nameLines.length * 9.5 + s.metaLines.length * 8.2
        )
      );
      const row2H = 15;
      const totalHeaderH = row1H + row2H;

      // Ensure band title + 2-row header + at least 1 data row fits; otherwise start fresh page
      if (cursorY - (totalHeaderH + 40) < MIN_BODY_Y) {
        commitPage();
        cursorY = drawContinuationHeader(
          currentOps,
          project,
          bandSubtitle,
          generatedStr,
          labels
        );
      } else if (vendorBands.length > 1) {
        currentOps.push(
          drawPdfText(
            labels.vendorBandLabel(
              bandIndex + 1,
              vendorBands.length,
              startVendorNum,
              endVendorNum,
              categoryData.vendors.length
            ),
            PDF_MARGIN_X,
            cursorY - 2,
            8,
            "F2",
            PDF_COLORS.cobalt
          )
        );
        cursorY -= 8;
      }

      const topY = cursorY;
      const midY = topY - row1H;
      const botY = topY - totalHeaderH;

      // Full header backdrop
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          botY,
          PDF_CONTENT_WIDTH,
          totalHeaderH,
          PDF_COLORS.headerBg,
          PDF_COLORS.border,
          0.6
        )
      );

      // Fixed left columns (rowSpan=2)
      let x = PDF_MARGIN_X;
      const fixedLeft: { label: string; w: number; align: "left" | "center" | "right" }[] = [
        { label: labels.colQuoteItem, w: itemColW, align: "left" },
        { label: labels.colUnit, w: unitColW, align: "center" },
        { label: labels.colQty, w: qtyColW, align: "right" },
      ];
      for (const fc of fixedLeft) {
        if (x > PDF_MARGIN_X) {
          currentOps.push(drawPdfLine(x, botY, x, topY, PDF_COLORS.border, 0.45));
        }
        const tw = measurePdfTextWidth(fc.label, 7.3, true);
        let tx = x + PAD_X;
        if (fc.align === "right") tx = x + fc.w - PAD_X - tw;
        else if (fc.align === "center") tx = x + (fc.w - tw) / 2;
        currentOps.push(
          drawPdfText(
            fc.label,
            tx,
            botY + (totalHeaderH - 7.3) / 2 + 1,
            7.3,
            "F2",
            PDF_COLORS.textSecondary
          )
        );
        x += fc.w;
      }

      // Vendor group columns (row 1 = Vendor name + status, row 2 = Unit Price | Subtotal)
      for (const spec of vendorHeaderSpecs) {
        const bg = spec.isManual
          ? PDF_COLORS.cobaltBg
          : spec.isChosen
            ? PDF_COLORS.emeraldBg
            : PDF_COLORS.headerBg;
        currentOps.push(
          drawPdfRect(x, midY, vendorPairW, row1H, bg, PDF_COLORS.border, 0.45)
        );
        currentOps.push(
          drawPdfRect(
            x,
            botY,
            vendorPairW,
            row2H,
            PDF_COLORS.headerBg,
            PDF_COLORS.border,
            0.45
          )
        );
        currentOps.push(
          drawPdfLine(
            x + unitPriceW,
            botY,
            x + unitPriceW,
            midY,
            PDF_COLORS.border,
            0.35
          )
        );

        let vy = topY - 3 - 7.8 + 1;
        for (const line of spec.nameLines) {
          currentOps.push(
            drawPdfText(line, x + PAD_X, vy, 7.8, "F2", PDF_COLORS.text)
          );
          vy -= 9.5;
        }
        for (const line of spec.metaLines) {
          currentOps.push(
            drawPdfText(line, x + PAD_X, vy, 6.7, "F1", spec.statusColor)
          );
          vy -= 8.2;
        }

        // Sub-headers
        const upW = measurePdfTextWidth(labels.colUnitPrice, 6.8, true);
        currentOps.push(
          drawPdfText(
            labels.colUnitPrice,
            x + unitPriceW - PAD_X - upW,
            botY + 4.5,
            6.8,
            "F2",
            PDF_COLORS.textSecondary
          )
        );
        const stW = measurePdfTextWidth(labels.colSubtotal, 6.8, true);
        currentOps.push(
          drawPdfText(
            labels.colSubtotal,
            x + vendorPairW - PAD_X - stW,
            botY + 4.5,
            6.8,
            "F2",
            PDF_COLORS.textSecondary
          )
        );

        x += vendorPairW;
      }

      // Fixed right columns (rowSpan=2)
      const fixedRight: { label: string; w: number; align: "left" | "right" }[] = [
        { label: labels.colLowestUnit, w: lowestColW, align: "right" },
        { label: labels.colBestVendor, w: bestColW, align: "left" },
      ];
      for (const fc of fixedRight) {
        currentOps.push(drawPdfLine(x, botY, x, topY, PDF_COLORS.border, 0.45));
        const lines = wrapPdfText(fc.label, fc.w - PAD_X * 2, 7.2, true);
        let ly =
          botY +
          (totalHeaderH + (lines.length - 1) * 8.5 - 7.2) / 2 +
          1;
        for (const line of lines) {
          const tw = measurePdfTextWidth(line, 7.2, true);
          const tx = fc.align === "right" ? x + fc.w - PAD_X - tw : x + PAD_X;
          currentOps.push(
            drawPdfText(line, tx, ly, 7.2, "F2", PDF_COLORS.textSecondary)
          );
          ly -= 8.5;
        }
        x += fc.w;
      }

      cursorY = botY;
      hasRowsOnPage = false;
    };

    // Start new page for subsequent bands (Band 2+) so every wide vendor band starts cleanly
    if (bandIndex > 0) {
      commitPage();
      cursorY = drawContinuationHeader(
        currentOps,
        project,
        bandSubtitle,
        generatedStr,
        labels
      );
    }

    drawMatrixHeader();

    if (categoryData.comparisonRows.length === 0) {
      const emptyH = 28;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          cursorY - emptyH,
          PDF_CONTENT_WIDTH,
          emptyH,
          PDF_COLORS.altBg,
          PDF_COLORS.border,
          0.45
        )
      );
      const mw = measurePdfTextWidth(labels.noSelectedItemsNotice, 8, false);
      currentOps.push(
        drawPdfText(
          labels.noSelectedItemsNotice,
          PDF_MARGIN_X + (PDF_CONTENT_WIDTH - mw) / 2,
          cursorY - emptyH / 2 - 2.5,
          8,
          "F1",
          PDF_COLORS.muted
        )
      );
      cursorY -= emptyH;
    } else {
      categoryData.comparisonRows.forEach((row, rIdx) => {
        const itemLabel = row.item.quoteItem || row.item.material;
        const itemFullText =
          row.item.finish && !itemLabel.includes(row.item.finish)
            ? `${itemLabel} (${row.item.finish})`
            : itemLabel;
        const unitText = row.item.unit.trim() || labels.missingUnit;
        const qtyText = formatNumber(row.qty);
        const lowestUnitText =
          row.lowestUnit !== null
            ? formatCurrency(row.lowestUnit)
            : labels.unquoted;
        const bestVendorText =
          row.lowestVendorNames.length === 1
            ? row.lowestVendorNames[0]
            : row.lowestVendorNames.length > 1
              ? `${labels.tiePrefix} (${row.lowestVendorNames.join(", ")})`
              : labels.noQuotes;

        interface CellRender {
          x: number;
          w: number;
          align: "left" | "right" | "center";
          lines: string[];
          bold: boolean;
          color: PdfRgb;
          bg?: PdfRgb;
          rightBorderColor: PdfRgb;
        }

        const cells: CellRender[] = [];
        let cx = PDF_MARGIN_X;

        cells.push({
          x: cx,
          w: itemColW,
          align: "left",
          lines: wrapPdfText(itemFullText, itemColW - PAD_X * 2, FONT_SIZE, true),
          bold: true,
          color: PDF_COLORS.text,
          rightBorderColor: PDF_COLORS.border,
        });
        cx += itemColW;

        cells.push({
          x: cx,
          w: unitColW,
          align: "center",
          lines: wrapPdfText(unitText, unitColW - PAD_X * 2, FONT_SIZE, false),
          bold: false,
          color: row.item.unit.trim() ? PDF_COLORS.textSecondary : PDF_COLORS.amber,
          rightBorderColor: PDF_COLORS.border,
        });
        cx += unitColW;

        cells.push({
          x: cx,
          w: qtyColW,
          align: "right",
          lines: wrapPdfText(qtyText, qtyColW - PAD_X * 2, FONT_SIZE, true),
          bold: true,
          color: PDF_COLORS.text,
          rightBorderColor: PDF_COLORS.border,
        });
        cx += qtyColW;

        for (const vendor of bandVendors) {
          const cell = row.vendorCells[vendor.id];
          const rawPrice = vendor.prices[row.item.id];
          const isEnteredZero = rawPrice === 0;
          const isLowest = Boolean(cell?.isLowest);

          const upText =
            cell?.unitPrice !== null && cell?.unitPrice !== undefined
              ? formatCurrency(cell.unitPrice)
              : isEnteredZero
                ? formatCurrency(0)
                : labels.unquoted;

          const subText =
            cell?.subtotal !== null && cell?.subtotal !== undefined
              ? formatCurrency(cell.subtotal)
              : isEnteredZero
                ? labels.zeroNotCounted
                : labels.unquoted;

          const cellBg = isLowest
            ? PDF_COLORS.emeraldBg
            : isEnteredZero
              ? PDF_COLORS.amberBg
              : undefined;

          cells.push({
            x: cx,
            w: unitPriceW,
            align: "right",
            lines: wrapPdfText(
              upText,
              unitPriceW - PAD_X * 2,
              FONT_SIZE,
              isLowest || isEnteredZero
            ),
            bold: isLowest || isEnteredZero,
            color: isLowest
              ? PDF_COLORS.emerald
              : isEnteredZero
                ? PDF_COLORS.amberDark
                : cell?.unitPrice !== null && cell?.unitPrice !== undefined
                  ? PDF_COLORS.text
                  : PDF_COLORS.muted,
            bg: cellBg,
            rightBorderColor: PDF_COLORS.borderLight,
          });
          cx += unitPriceW;

          cells.push({
            x: cx,
            w: subtotalW,
            align: "right",
            lines: wrapPdfText(
              subText,
              subtotalW - PAD_X * 2,
              isEnteredZero ? FONT_SIZE - 0.6 : FONT_SIZE,
              isLowest
            ),
            bold: isLowest,
            color: isLowest
              ? PDF_COLORS.emerald
              : isEnteredZero
                ? PDF_COLORS.amberDark
                : cell?.subtotal !== null && cell?.subtotal !== undefined
                  ? PDF_COLORS.textSecondary
                  : PDF_COLORS.muted,
            bg: cellBg,
            rightBorderColor: PDF_COLORS.border,
          });
          cx += subtotalW;
        }

        cells.push({
          x: cx,
          w: lowestColW,
          align: "right",
          lines: wrapPdfText(
            lowestUnitText,
            lowestColW - PAD_X * 2,
            FONT_SIZE,
            row.lowestUnit !== null
          ),
          bold: row.lowestUnit !== null,
          color:
            row.lowestUnit !== null ? PDF_COLORS.emerald : PDF_COLORS.muted,
          rightBorderColor: PDF_COLORS.border,
        });
        cx += lowestColW;

        cells.push({
          x: cx,
          w: bestColW,
          align: "left",
          lines: wrapPdfText(
            bestVendorText,
            bestColW - PAD_X * 2,
            FONT_SIZE - 0.2,
            row.lowestVendorNames.length > 0
          ),
          bold: row.lowestVendorNames.length > 0,
          color:
            row.lowestVendorNames.length === 1
              ? PDF_COLORS.emerald
              : row.lowestVendorNames.length > 1
                ? PDF_COLORS.cyan
                : PDF_COLORS.muted,
          rightBorderColor: PDF_COLORS.border,
        });

        const maxLines = Math.max(...cells.map((c) => c.lines.length), 1);
        const rowH = maxLines * LINE_H + PAD_Y * 2;

        if (hasRowsOnPage && cursorY - rowH < MIN_BODY_Y) {
          commitPage();
          cursorY = drawContinuationHeader(
            currentOps,
            project,
            bandSubtitle,
            generatedStr,
            labels
          );
          drawMatrixHeader();
        }

        const rTop = cursorY;
        const rBot = rTop - rowH;
        const baseBg = rIdx % 2 === 1 ? PDF_COLORS.altBg : PDF_COLORS.white;

        currentOps.push(
          drawPdfRect(
            PDF_MARGIN_X,
            rBot,
            PDF_CONTENT_WIDTH,
            rowH,
            baseBg,
            PDF_COLORS.borderLight,
            0.35
          )
        );

        for (const c of cells) {
          if (c.bg) {
            currentOps.push(drawPdfRect(c.x, rBot, c.w, rowH, c.bg));
          }
          if (c.x > PDF_MARGIN_X) {
            currentOps.push(
              drawPdfLine(c.x, rBot, c.x, rTop, PDF_COLORS.borderLight, 0.35)
            );
          }
          const fSize = c.lines.length > 0 && c.w === subtotalW && c.color === PDF_COLORS.amberDark
            ? FONT_SIZE - 0.6
            : FONT_SIZE;
          let ly = rTop - PAD_Y - fSize + 1;
          for (const line of c.lines) {
            const tw = measurePdfTextWidth(line, fSize, c.bold);
            let tx = c.x + PAD_X;
            if (c.align === "right") tx = c.x + c.w - PAD_X - tw;
            else if (c.align === "center") tx = c.x + (c.w - tw) / 2;
            currentOps.push(
              drawPdfText(line, tx, ly, fSize, c.bold ? "F2" : "F1", c.color)
            );
            ly -= LINE_H;
          }
        }

        currentOps.push(
          drawPdfLine(
            PDF_MARGIN_X,
            rBot,
            PDF_MARGIN_X + PDF_CONTENT_WIDTH,
            rBot,
            PDF_COLORS.border,
            0.4
          )
        );

        cursorY = rBot;
        hasRowsOnPage = true;
      });
    }

    // 3-Row Band Summary Footer (Items Subtotal, Freight, TOTAL)
    const footerBlockH = 20 + 20 + 28;
    if (cursorY - footerBlockH < MIN_BODY_Y) {
      commitPage();
      cursorY = drawContinuationHeader(
        currentOps,
        project,
        bandSubtitle,
        generatedStr,
        labels
      );
      drawMatrixHeader();
    }

    const leftSpanW = itemColW + unitColW + qtyColW;
    const rightSpanW = lowestColW + bestColW;

    // Row 1: Items Subtotal
    {
      const rh = 20;
      const rTop = cursorY;
      const rBot = rTop - rh;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rBot,
          PDF_CONTENT_WIDTH,
          rh,
          PDF_COLORS.headerBg,
          PDF_COLORS.border,
          0.5
        )
      );
      currentOps.push(
        drawPdfText(
          `${labels.itemsSubtotalRow} (${categoryData.category})`,
          PDF_MARGIN_X + PAD_X,
          rBot + 6.5,
          7.6,
          "F2",
          PDF_COLORS.text
        )
      );
      let cx = PDF_MARGIN_X + leftSpanW;
      for (const vendor of bandVendors) {
        currentOps.push(drawPdfLine(cx, rBot, cx, rTop, PDF_COLORS.border, 0.4));
        const vSum = summaryByVendorId.get(vendor.id);
        const hasAny = (vSum?.quotedItemsCount ?? 0) > 0;
        const txt =
          vSum && hasAny
            ? formatCurrency(vSum.itemsSubtotal)
            : labels.noPricesYet;
        const tw = measurePdfTextWidth(txt, 7.6, hasAny);
        currentOps.push(
          drawPdfText(
            txt,
            cx + vendorPairW - PAD_X - tw,
            rBot + 6.5,
            7.6,
            hasAny ? "F2" : "F1",
            hasAny ? PDF_COLORS.text : PDF_COLORS.muted
          )
        );
        cx += vendorPairW;
      }
      currentOps.push(drawPdfLine(cx, rBot, cx, rTop, PDF_COLORS.border, 0.4));
      const splitTxt = `Split: ${categoryData.splitOrderTotal !== null ? formatCurrency(categoryData.splitOrderTotal) : labels.noUnitPrices}`;
      const stw = measurePdfTextWidth(splitTxt, 7.2, false);
      currentOps.push(
        drawPdfText(
          splitTxt,
          cx + rightSpanW - PAD_X - stw,
          rBot + 6.5,
          7.2,
          "F1",
          PDF_COLORS.textSecondary
        )
      );
      cursorY = rBot;
    }

    // Row 2: Freight
    {
      const rh = 20;
      const rTop = cursorY;
      const rBot = rTop - rh;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rBot,
          PDF_CONTENT_WIDTH,
          rh,
          PDF_COLORS.white,
          PDF_COLORS.border,
          0.5
        )
      );
      currentOps.push(
        drawPdfText(
          `${labels.freightRow} (${categoryData.category})`,
          PDF_MARGIN_X + PAD_X,
          rBot + 6.5,
          7.5,
          "F1",
          PDF_COLORS.textSecondary
        )
      );
      let cx = PDF_MARGIN_X + leftSpanW;
      for (const vendor of bandVendors) {
        currentOps.push(drawPdfLine(cx, rBot, cx, rTop, PDF_COLORS.border, 0.4));
        const vSum = summaryByVendorId.get(vendor.id);
        const txt = formatCurrency(vSum ? vSum.freight : vendor.freight);
        const tw = measurePdfTextWidth(txt, 7.5, false);
        currentOps.push(
          drawPdfText(
            txt,
            cx + vendorPairW - PAD_X - tw,
            rBot + 6.5,
            7.5,
            "F1",
            PDF_COLORS.textSecondary
          )
        );
        cx += vendorPairW;
      }
      currentOps.push(drawPdfLine(cx, rBot, cx, rTop, PDF_COLORS.border, 0.4));
      const incW = measurePdfTextWidth(labels.includedInTotal, 7, false);
      currentOps.push(
        drawPdfText(
          labels.includedInTotal,
          cx + rightSpanW - PAD_X - incW,
          rBot + 6.5,
          7,
          "F1",
          PDF_COLORS.muted
        )
      );
      cursorY = rBot;
    }

    // Row 3: TOTAL
    {
      const rightTxt = chosen
        ? `${categoryData.selectionMode === "manual" ? labels.chosenPrefix : labels.winnerPrefix} ${chosen.name}`
        : labels.awaitingComplete;
      const rightLines = wrapPdfText(
        rightTxt,
        rightSpanW - PAD_X * 2,
        7.2,
        Boolean(chosen)
      );
      const rh = Math.max(28, 10 + rightLines.length * 9);
      const rTop = cursorY;
      const rBot = rTop - rh;
      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rBot,
          PDF_CONTENT_WIDTH,
          rh,
          PDF_COLORS.darkBg,
          PDF_COLORS.darkBg,
          0.5
        )
      );
      currentOps.push(
        drawPdfText(
          `${labels.totalRow} (${categoryData.category})`,
          PDF_MARGIN_X + PAD_X,
          rBot + (rh - 8) / 2 + 1,
          8,
          "F2",
          PDF_COLORS.white
        )
      );

      let cx = PDF_MARGIN_X + leftSpanW;
      for (const vendor of bandVendors) {
        const vSum = summaryByVendorId.get(vendor.id);
        const isManual = categoryData.manualSelectedVendorId === vendor.id;
        const isChosen = chosen?.vendorId === vendor.id;
        const hasAny =
          (vSum?.quotedItemsCount ?? 0) > 0 || (vSum?.freight ?? 0) > 0;

        if (isManual) {
          currentOps.push(
            drawPdfRect(cx, rBot, vendorPairW, rh, [0.12, 0.27, 0.56])
          );
        } else if (isChosen) {
          currentOps.push(
            drawPdfRect(cx, rBot, vendorPairW, rh, [0.06, 0.35, 0.25])
          );
        }
        currentOps.push(
          drawPdfLine(cx, rBot, cx, rTop, [0.22, 0.28, 0.38], 0.45)
        );

        const mainTxt =
          vSum && hasAny
            ? formatCurrency(vSum.totalQuote)
            : labels.pendingQuoteTotal;
        const subTxt = vSum
          ? `${vSum.quotedItemsCount}/${vSum.totalEligibleItemsCount} (${vSum.completionPercent}%)`
          : "";
        const mainColor: PdfRgb = !hasAny
          ? [0.75, 0.8, 0.86]
          : isManual
            ? [0.86, 0.92, 1.0]
            : isChosen
              ? [0.65, 0.95, 0.82]
              : PDF_COLORS.white;

        const mtw = measurePdfTextWidth(mainTxt, 8.2, true);
        currentOps.push(
          drawPdfText(
            mainTxt,
            cx + vendorPairW - PAD_X - mtw,
            rBot + rh / 2 + 1,
            8.2,
            "F2",
            mainColor
          )
        );
        if (subTxt) {
          const stw = measurePdfTextWidth(subTxt, 6.8, false);
          currentOps.push(
            drawPdfText(
              subTxt,
              cx + vendorPairW - PAD_X - stw,
              rBot + rh / 2 - 9,
              6.8,
              "F1",
              [0.75, 0.8, 0.86]
            )
          );
        }

        cx += vendorPairW;
      }

      currentOps.push(drawPdfLine(cx, rBot, cx, rTop, [0.22, 0.28, 0.38], 0.45));
      const rightColor: PdfRgb = chosen
        ? categoryData.selectionMode === "manual"
          ? [0.75, 0.86, 1.0]
          : [0.43, 0.91, 0.72]
        : [0.75, 0.8, 0.86];
      let ry = rTop - 6 - 7.2 + 1;
      for (const line of rightLines) {
        const lw = measurePdfTextWidth(line, 7.2, Boolean(chosen));
        currentOps.push(
          drawPdfText(
            line,
            cx + rightSpanW - PAD_X - lw,
            ry,
            7.2,
            chosen ? "F2" : "F1",
            rightColor
          )
        );
        ry -= 9;
      }

      cursorY = rBot;
    }
  });

  commitPage();
  stampFooters(pageStreams, labels.footerNoteCategory, labels);

  const bytes = assemblePdfDocument(pageStreams);
  return {
    bytes,
    fileName: buildFileName(
      project.name,
      project.revision,
      categoryData.category,
      generatedAt
    ),
    pageCount: pageStreams.length,
    scope: "category",
    vendorBandCount: vendorBands.length,
  };
}

export function triggerVendorPdfDownload(result: VendorPdfResult): void {
  triggerPdfBlobDownload(result.bytes, result.fileName);
}
