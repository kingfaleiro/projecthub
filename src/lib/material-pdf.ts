import { EvaluatedMaterial, Project } from "./types";
import { formatNumber, formatSignedDiff } from "./format";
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

export type { PdfLocale };
export { wrapPdfText };

export type MaterialPdfExportScope = "all" | "filtered";

export interface MaterialPdfFiltersSummary {
  category: string; // "all" or category name
  check: string; // "all" or CheckStatus
  search: string;
}

export interface MaterialPdfOptions {
  project: Pick<Project, "name" | "revision" | "code" | "location" | "status">;
  items: EvaluatedMaterial[];
  totalProjectItemsCount: number;
  scope: MaterialPdfExportScope;
  filters: MaterialPdfFiltersSummary;
  locale: PdfLocale;
  generatedAt?: Date;
}

export interface MaterialPdfResult {
  bytes: Uint8Array;
  fileName: string;
  pageCount: number;
  exportedCount: number;
}

interface PdfColumnDef {
  key:
    | "material"
    | "category"
    | "finish"
    | "unit"
    | "mbtQty"
    | "finalQty"
    | "difference"
    | "check"
    | "quoteItem";
  label: string;
  width: number;
  align: "left" | "right" | "center";
  highlightBg?: boolean;
}

function getTableColumns(locale: PdfLocale): PdfColumnDef[] {
  const isPt = locale === "pt-BR";
  return [
    {
      key: "material",
      label: "Material",
      width: 174,
      align: "left",
    },
    {
      key: "category",
      label: isPt ? "Categoria" : "Category",
      width: 72,
      align: "left",
    },
    {
      key: "finish",
      label: isPt ? "Acabamento" : "Finish",
      width: 78,
      align: "left",
    },
    {
      key: "unit",
      label: isPt ? "Unid." : "Unit",
      width: 50,
      align: "center",
    },
    {
      key: "mbtQty",
      label: "MBT Qty",
      width: 58,
      align: "right",
    },
    {
      key: "finalQty",
      label: "Final Qty *",
      width: 66,
      align: "right",
      highlightBg: true,
    },
    {
      key: "difference",
      label: isPt ? "Diferença" : "Difference",
      width: 68,
      align: "right",
    },
    {
      key: "check",
      label: "Status",
      width: 68,
      align: "center",
    },
    {
      key: "quoteItem",
      label: isPt ? "Item de Cotação" : "Quote Item",
      width: PDF_CONTENT_WIDTH - (174 + 72 + 78 + 50 + 58 + 66 + 68 + 68),
      align: "left",
    },
  ];
}

function getLabels(locale: PdfLocale) {
  if (locale === "pt-BR") {
    return {
      docTitle: "Lista de Materiais — Material Check",
      revision: "Revisão",
      generatedAt: "Gerado em",
      scopeLabel: "Escopo da exportação",
      scopeAll: (total: number) => `Todos os itens do projeto (${total})`,
      scopeFiltered: (shown: number, total: number) =>
        `Resultados filtrados (${shown} de ${total} itens)`,
      activeFiltersLabel: "Filtros ativos",
      filterCategory: "Categoria",
      filterCheck: "Status",
      filterSearch: "Busca",
      noMbt: "Sem MBT",
      pending: "Pendente",
      missingUnit: "Sem unid.",
      emptyField: "Ausente",
      incompleteItem: "Item incompleto",
      zeroExcluded: "0 (não cotar)",
      diffNoBoth: "Sem qtd.",
      diffNoMbt: "Sem MBT",
      diffNoFinal: "Sem Final",
      eligibleLabel: "elegíveis p/ cotação (Final Qty > 0)",
      pageOf: (page: number, total: number) => `Página ${page} de ${total}`,
      emptyListNotice: "Nenhum item encontrado no escopo selecionado.",
      footerNote:
        "BuildCore • Material Check (* Final Qty > 0 elegível para cotação; campos ausentes mantidos como pendentes)",
    };
  }

  return {
    docTitle: "Materials List — Material Check",
    revision: "Revision",
    generatedAt: "Generated",
    scopeLabel: "Export scope",
    scopeAll: (total: number) => `All project items (${total})`,
    scopeFiltered: (shown: number, total: number) =>
      `Filtered results (${shown} of ${total} items)`,
    activeFiltersLabel: "Active filters",
    filterCategory: "Category",
    filterCheck: "Check",
    filterSearch: "Search",
    noMbt: "No MBT",
    pending: "Pending",
    missingUnit: "Missing",
    emptyField: "Empty",
    incompleteItem: "Incomplete item",
    zeroExcluded: "0 (excl.)",
    diffNoBoth: "No qty",
    diffNoMbt: "No MBT",
    diffNoFinal: "No Final",
    eligibleLabel: "eligible for quote (Final Qty > 0)",
    pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
    emptyListNotice: "No items found in the selected export scope.",
    footerNote:
      "BuildCore • Material Check (* Final Qty > 0 eligible for quoting; empty fields preserved as pending)",
  };
}

function statusRgb(status: EvaluatedMaterial["check"]): PdfRgb {
  switch (status) {
    case "Match":
      return PDF_COLORS.emerald;
    case "Under":
      return PDF_COLORS.cyan;
    case "Over":
      return PDF_COLORS.rose;
    case "Add unit":
    case "Check units":
      return PDF_COLORS.amber;
    default:
      return PDF_COLORS.muted;
  }
}

function buildSafeFileName(
  projectName: string,
  revision: string,
  scope: MaterialPdfExportScope,
  generatedAt: Date
): string {
  const y = generatedAt.getFullYear();
  const m = String(generatedAt.getMonth() + 1).padStart(2, "0");
  const d = String(generatedAt.getDate()).padStart(2, "0");
  const scopeTag = scope === "filtered" ? "Filtered" : "All";

  return `BuildCore_MaterialCheck_${slugifyPdfFilenamePart(projectName)}_${slugifyPdfFilenamePart(revision, 20)}_${scopeTag}_${y}${m}${d}.pdf`;
}

export function buildMaterialCheckPdf(
  options: MaterialPdfOptions
): MaterialPdfResult {
  const {
    project,
    items,
    totalProjectItemsCount,
    scope,
    filters,
    locale,
    generatedAt = new Date(),
  } = options;

  const labels = getLabels(locale);
  const columns = getTableColumns(locale);
  const generatedStr = formatPdfTimestamp(generatedAt, locale);

  const activeFilterParts: string[] = [];
  if (scope === "filtered") {
    if (filters.category !== "all") {
      activeFilterParts.push(`${labels.filterCategory}: ${filters.category}`);
    }
    if (filters.check !== "all") {
      activeFilterParts.push(`${labels.filterCheck}: ${filters.check}`);
    }
    if (filters.search.trim()) {
      activeFilterParts.push(
        `${labels.filterSearch}: "${filters.search.trim()}"`
      );
    }
  }

  const scopeText =
    scope === "filtered"
      ? labels.scopeFiltered(items.length, totalProjectItemsCount)
      : labels.scopeAll(totalProjectItemsCount);

  const eligibleInExport = items.filter(
    (item) => item.finalQty !== null && item.finalQty > 0
  ).length;

  const pageStreams: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;
  let hasRowsOnCurrentPage = false;

  const TABLE_HEADER_HEIGHT = 22;
  const CELL_PAD_X = 5;
  const CELL_PAD_Y = 4.5;
  const BODY_FONT_SIZE = 8;
  const BODY_LINE_HEIGHT = 10.5;
  const FOOTER_Y = PDF_MARGIN_BOTTOM - 12;
  const MIN_TABLE_Y = PDF_MARGIN_BOTTOM + 8;

  const drawTableHeader = () => {
    const headerTopY = cursorY;
    const headerBottomY = headerTopY - TABLE_HEADER_HEIGHT;

    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        headerBottomY,
        PDF_CONTENT_WIDTH,
        TABLE_HEADER_HEIGHT,
        PDF_COLORS.headerBg,
        PDF_COLORS.border,
        0.6
      )
    );

    let colX = PDF_MARGIN_X;
    for (const col of columns) {
      if (col.highlightBg) {
        currentOps.push(
          drawPdfRect(
            colX,
            headerBottomY,
            col.width,
            TABLE_HEADER_HEIGHT,
            PDF_COLORS.amberBg,
            PDF_COLORS.border,
            0.5
          )
        );
      }
      if (colX > PDF_MARGIN_X) {
        currentOps.push(
          drawPdfLine(
            colX,
            headerBottomY,
            colX,
            headerTopY,
            PDF_COLORS.border,
            0.4
          )
        );
      }

      const headerColor = col.highlightBg
        ? PDF_COLORS.amberDark
        : PDF_COLORS.textSecondary;
      const textWidth = measurePdfTextWidth(col.label, 7.5, true);
      let tx = colX + CELL_PAD_X;
      if (col.align === "right") {
        tx = colX + col.width - CELL_PAD_X - textWidth;
      } else if (col.align === "center") {
        tx = colX + (col.width - textWidth) / 2;
      }
      const ty = headerBottomY + (TABLE_HEADER_HEIGHT - 7.5) / 2 + 1.5;
      currentOps.push(drawPdfText(col.label, tx, ty, 7.5, "F2", headerColor));

      colX += col.width;
    }

    cursorY = headerBottomY;
  };

  const startNewPage = (isFirstPage: boolean) => {
    if (currentOps.length > 0) {
      pageStreams.push(currentOps);
    }
    currentOps = [];
    cursorY = PDF_PAGE_HEIGHT - PDF_MARGIN_TOP;

    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        cursorY - 3,
        PDF_CONTENT_WIDTH,
        3,
        PDF_COLORS.cobalt
      )
    );
    cursorY -= 14;

    if (isFirstPage) {
      const projectMetaLine = [
        `${labels.revision}: ${project.revision}`,
        project.code ? `Code: ${project.code}` : null,
        project.location ? project.location : null,
      ]
        .filter(Boolean)
        .join("  •  ");

      currentOps.push(
        drawPdfText("BUILDCORE", PDF_MARGIN_X, cursorY, 8, "F2", PDF_COLORS.cobalt)
      );
      const docTitleWidth = measurePdfTextWidth(labels.docTitle, 8.5, true);
      currentOps.push(
        drawPdfText(
          labels.docTitle,
          PDF_MARGIN_X + PDF_CONTENT_WIDTH - docTitleWidth,
          cursorY,
          8.5,
          "F2",
          PDF_COLORS.muted
        )
      );
      cursorY -= 15;

      const projectTitleLines = wrapPdfText(
        project.name,
        PDF_CONTENT_WIDTH * 0.72,
        13.5,
        true
      );
      for (const line of projectTitleLines) {
        currentOps.push(
          drawPdfText(line, PDF_MARGIN_X, cursorY, 13.5, "F2", PDF_COLORS.text)
        );
        cursorY -= 15;
      }

      currentOps.push(
        drawPdfText(
          projectMetaLine,
          PDF_MARGIN_X,
          cursorY + 3,
          8.5,
          "F1",
          PDF_COLORS.muted
        )
      );
      const genText = `${labels.generatedAt}: ${generatedStr}`;
      const genWidth = measurePdfTextWidth(genText, 8, false);
      currentOps.push(
        drawPdfText(
          genText,
          PDF_MARGIN_X + PDF_CONTENT_WIDTH - genWidth,
          cursorY + 3,
          8,
          "F1",
          PDF_COLORS.muted
        )
      );
      cursorY -= 8;

      const scopeLineText = `${labels.scopeLabel}: ${scopeText}  •  ${eligibleInExport} ${labels.eligibleLabel}`;
      const scopeLines = wrapPdfText(
        scopeLineText,
        PDF_CONTENT_WIDTH - 16,
        8,
        true
      );
      const filterLines =
        activeFilterParts.length > 0
          ? wrapPdfText(
              `${labels.activeFiltersLabel}: ${activeFilterParts.join("  |  ")}`,
              PDF_CONTENT_WIDTH - 16,
              7.8,
              false
            )
          : [];

      const metaBoxHeight =
        10 +
        scopeLines.length * 10.5 +
        (filterLines.length > 0 ? filterLines.length * 10 + 3 : 0);
      const metaBoxBottom = cursorY - metaBoxHeight;

      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          metaBoxBottom,
          PDF_CONTENT_WIDTH,
          metaBoxHeight,
          PDF_COLORS.headerBg,
          PDF_COLORS.border,
          0.5
        )
      );

      let metaY = cursorY - 11.5;
      for (const line of scopeLines) {
        currentOps.push(
          drawPdfText(line, PDF_MARGIN_X + 8, metaY, 8, "F2", PDF_COLORS.text)
        );
        metaY -= 10.5;
      }
      if (filterLines.length > 0) {
        metaY -= 1.5;
        for (const line of filterLines) {
          currentOps.push(
            drawPdfText(
              line,
              PDF_MARGIN_X + 8,
              metaY,
              7.8,
              "F1",
              PDF_COLORS.cobalt
            )
          );
          metaY -= 10;
        }
      }

      cursorY = metaBoxBottom - 10;
    } else {
      const contLeft = `${project.name} (${project.revision})  •  ${scopeText}`;
      const contLeftLines = wrapPdfText(
        contLeft,
        PDF_CONTENT_WIDTH - 160,
        8.5,
        true
      );
      currentOps.push(
        drawPdfText(
          contLeftLines[0],
          PDF_MARGIN_X,
          cursorY,
          8.5,
          "F2",
          PDF_COLORS.text
        )
      );
      const genText = `${labels.generatedAt}: ${generatedStr}`;
      const genWidth = measurePdfTextWidth(genText, 7.8, false);
      currentOps.push(
        drawPdfText(
          genText,
          PDF_MARGIN_X + PDF_CONTENT_WIDTH - genWidth,
          cursorY,
          7.8,
          "F1",
          PDF_COLORS.muted
        )
      );
      cursorY -= 10;
    }

    drawTableHeader();
    hasRowsOnCurrentPage = false;
  };

  startNewPage(true);

  if (items.length === 0) {
    const emptyBoxH = 34;
    currentOps.push(
      drawPdfRect(
        PDF_MARGIN_X,
        cursorY - emptyBoxH,
        PDF_CONTENT_WIDTH,
        emptyBoxH,
        PDF_COLORS.altBg,
        PDF_COLORS.border,
        0.5
      )
    );
    const msgWidth = measurePdfTextWidth(labels.emptyListNotice, 9, false);
    currentOps.push(
      drawPdfText(
        labels.emptyListNotice,
        PDF_MARGIN_X + (PDF_CONTENT_WIDTH - msgWidth) / 2,
        cursorY - emptyBoxH / 2 - 3,
        9,
        "F1",
        PDF_COLORS.muted
      )
    );
  } else {
    items.forEach((item, rowIndex) => {
      const materialText = item.material.trim() || labels.incompleteItem;
      const categoryText = item.category;
      const finishText = item.finish.trim() || labels.emptyField;
      const unitText = item.unit.trim() || labels.missingUnit;
      const mbtText =
        item.mbtQty !== null ? formatNumber(item.mbtQty) : labels.noMbt;
      const finalText =
        item.finalQty === null
          ? labels.pending
          : item.finalQty === 0
            ? labels.zeroExcluded
            : formatNumber(item.finalQty);
      const diffText =
        item.difference !== null
          ? formatSignedDiff(item.difference)
          : item.mbtQty === null && item.finalQty === null
            ? labels.diffNoBoth
            : item.mbtQty === null
              ? labels.diffNoMbt
              : labels.diffNoFinal;
      const checkText = item.check;
      const quoteItemText = item.quoteItem || labels.incompleteItem;

      const cellSpecs: {
        col: PdfColumnDef;
        lines: string[];
        bold: boolean;
        color: PdfRgb;
      }[] = [
        {
          col: columns[0],
          lines: wrapPdfText(
            materialText,
            columns[0].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            true
          ),
          bold: Boolean(item.material.trim()),
          color: item.material.trim() ? PDF_COLORS.text : PDF_COLORS.muted,
        },
        {
          col: columns[1],
          lines: wrapPdfText(
            categoryText,
            columns[1].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            false
          ),
          bold: false,
          color: PDF_COLORS.text,
        },
        {
          col: columns[2],
          lines: wrapPdfText(
            finishText,
            columns[2].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            false
          ),
          bold: false,
          color: item.finish.trim() ? PDF_COLORS.text : PDF_COLORS.muted,
        },
        {
          col: columns[3],
          lines: wrapPdfText(
            unitText,
            columns[3].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            false
          ),
          bold: false,
          color: item.unit.trim() ? PDF_COLORS.text : PDF_COLORS.amber,
        },
        {
          col: columns[4],
          lines: wrapPdfText(
            mbtText,
            columns[4].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            false
          ),
          bold: false,
          color: item.mbtQty !== null ? PDF_COLORS.text : PDF_COLORS.muted,
        },
        {
          col: columns[5],
          lines: wrapPdfText(
            finalText,
            columns[5].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            item.finalQty !== null
          ),
          bold: item.finalQty !== null,
          color: item.finalQty !== null ? PDF_COLORS.text : PDF_COLORS.amber,
        },
        {
          col: columns[6],
          lines: wrapPdfText(
            diffText,
            columns[6].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE,
            item.difference !== null
          ),
          bold: item.difference !== null,
          color:
            item.difference === null
              ? PDF_COLORS.muted
              : item.difference > 0
                ? PDF_COLORS.rose
                : item.difference < 0
                  ? PDF_COLORS.cyan
                  : PDF_COLORS.emerald,
        },
        {
          col: columns[7],
          lines: wrapPdfText(
            checkText,
            columns[7].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE - 0.3,
            true
          ),
          bold: true,
          color: statusRgb(item.check),
        },
        {
          col: columns[8],
          lines: wrapPdfText(
            quoteItemText,
            columns[8].width - CELL_PAD_X * 2,
            BODY_FONT_SIZE - 0.2,
            false
          ),
          bold: false,
          color: item.quoteItem ? PDF_COLORS.textSecondary : PDF_COLORS.muted,
        },
      ];

      const maxLines = Math.max(...cellSpecs.map((c) => c.lines.length), 1);
      const rowHeight = maxLines * BODY_LINE_HEIGHT + CELL_PAD_Y * 2;

      if (hasRowsOnCurrentPage && cursorY - rowHeight < MIN_TABLE_Y) {
        startNewPage(false);
      }

      const rowTopY = cursorY;
      const rowBottomY = rowTopY - rowHeight;
      const isAlt = rowIndex % 2 === 1;

      currentOps.push(
        drawPdfRect(
          PDF_MARGIN_X,
          rowBottomY,
          PDF_CONTENT_WIDTH,
          rowHeight,
          isAlt ? PDF_COLORS.altBg : PDF_COLORS.white,
          PDF_COLORS.borderLight,
          0.4
        )
      );

      let colX = PDF_MARGIN_X;
      for (const spec of cellSpecs) {
        const { col, lines, bold, color } = spec;

        if (col.highlightBg) {
          currentOps.push(
            drawPdfRect(
              colX,
              rowBottomY,
              col.width,
              rowHeight,
              isAlt ? [0.996, 0.975, 0.89] : PDF_COLORS.amberBg
            )
          );
        }

        if (colX > PDF_MARGIN_X) {
          currentOps.push(
            drawPdfLine(
              colX,
              rowBottomY,
              colX,
              rowTopY,
              PDF_COLORS.borderLight,
              0.35
            )
          );
        }

        const fontKey: "F1" | "F2" = bold ? "F2" : "F1";
        const fontSize =
          col.key === "check"
            ? BODY_FONT_SIZE - 0.3
            : col.key === "quoteItem"
              ? BODY_FONT_SIZE - 0.2
              : BODY_FONT_SIZE;

        let lineY = rowTopY - CELL_PAD_Y - fontSize + 1;
        for (const line of lines) {
          const lineWidth = measurePdfTextWidth(line, fontSize, bold);
          let tx = colX + CELL_PAD_X;
          if (col.align === "right") {
            tx = colX + col.width - CELL_PAD_X - lineWidth;
          } else if (col.align === "center") {
            tx = colX + (col.width - lineWidth) / 2;
          }
          currentOps.push(drawPdfText(line, tx, lineY, fontSize, fontKey, color));
          lineY -= BODY_LINE_HEIGHT;
        }

        colX += col.width;
      }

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
      hasRowsOnCurrentPage = true;
    });
  }

  if (currentOps.length > 0) {
    pageStreams.push(currentOps);
  }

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
      drawPdfText(
        labels.footerNote,
        PDF_MARGIN_X,
        FOOTER_Y,
        7.2,
        "F1",
        PDF_COLORS.muted
      )
    );
    const pageLabel = labels.pageOf(idx + 1, totalPages);
    const pageLabelWidth = measurePdfTextWidth(pageLabel, 7.5, true);
    ops.push(
      drawPdfText(
        pageLabel,
        PDF_MARGIN_X + PDF_CONTENT_WIDTH - pageLabelWidth,
        FOOTER_Y,
        7.5,
        "F2",
        PDF_COLORS.muted
      )
    );
  });

  const bytes = assemblePdfDocument(pageStreams);

  return {
    bytes,
    fileName: buildSafeFileName(
      project.name,
      project.revision,
      scope,
      generatedAt
    ),
    pageCount: totalPages,
    exportedCount: items.length,
  };
}

export function triggerMaterialPdfDownload(result: MaterialPdfResult): void {
  triggerPdfBlobDownload(result.bytes, result.fileName);
}
